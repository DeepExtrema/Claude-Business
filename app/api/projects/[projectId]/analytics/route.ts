import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { subDays, startOfDay, endOfDay } from 'date-fns'

export async function GET(
  req: Request,
  { params }: { params: { projectId: string } }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const project = await prisma.project.findFirst({
      where: {
        id: params.projectId,
        userId: session.user.id,
      },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const { searchParams } = new URL(req.url)
    const days = parseInt(searchParams.get('days') || '7')

    const startDate = startOfDay(subDays(new Date(), days))
    const endDate = endOfDay(new Date())

    // Get all events for the period
    const events = await prisma.event.findMany({
      where: {
        projectId: params.projectId,
        timestamp: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: {
        timestamp: 'asc',
      },
    })

    // Calculate metrics
    const totalRequests = events.length
    const successRequests = events.filter((e) => e.statusCode < 400).length
    const errorRequests = events.filter((e) => e.statusCode >= 400).length

    const responseTimes = events.map((e) => e.responseTime)
    const avgResponseTime =
      responseTimes.length > 0
        ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
        : 0

    const sortedResponseTimes = [...responseTimes].sort((a, b) => a - b)
    const p50 =
      sortedResponseTimes[Math.floor(sortedResponseTimes.length * 0.5)] || 0
    const p95 =
      sortedResponseTimes[Math.floor(sortedResponseTimes.length * 0.95)] || 0
    const p99 =
      sortedResponseTimes[Math.floor(sortedResponseTimes.length * 0.99)] || 0

    // Group by day
    const eventsByDay = new Map<string, any[]>()
    events.forEach((event) => {
      const day = startOfDay(event.timestamp).toISOString()
      if (!eventsByDay.has(day)) {
        eventsByDay.set(day, [])
      }
      eventsByDay.get(day)!.push(event)
    })

    const timeSeriesData = Array.from(eventsByDay.entries()).map(
      ([day, dayEvents]) => ({
        date: day,
        requests: dayEvents.length,
        errors: dayEvents.filter((e) => e.statusCode >= 400).length,
        avgResponseTime:
          dayEvents.reduce((sum, e) => sum + e.responseTime, 0) /
          dayEvents.length,
      })
    )

    // Top endpoints
    const endpointStats = new Map<string, any>()
    events.forEach((event) => {
      const key = `${event.method} ${event.path}`
      if (!endpointStats.has(key)) {
        endpointStats.set(key, {
          method: event.method,
          path: event.path,
          count: 0,
          errors: 0,
          totalResponseTime: 0,
        })
      }
      const stats = endpointStats.get(key)!
      stats.count++
      if (event.statusCode >= 400) stats.errors++
      stats.totalResponseTime += event.responseTime
    })

    const topEndpoints = Array.from(endpointStats.values())
      .map((stats) => ({
        method: stats.method,
        path: stats.path,
        count: stats.count,
        errorRate: (stats.errors / stats.count) * 100,
        avgResponseTime: stats.totalResponseTime / stats.count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)

    // Status code distribution
    const statusCodes = new Map<number, number>()
    events.forEach((event) => {
      statusCodes.set(
        event.statusCode,
        (statusCodes.get(event.statusCode) || 0) + 1
      )
    })

    const statusCodeDistribution = Array.from(statusCodes.entries())
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count)

    return NextResponse.json({
      summary: {
        totalRequests,
        successRequests,
        errorRequests,
        errorRate: totalRequests > 0 ? (errorRequests / totalRequests) * 100 : 0,
        avgResponseTime,
        p50ResponseTime: p50,
        p95ResponseTime: p95,
        p99ResponseTime: p99,
      },
      timeSeries: timeSeriesData,
      topEndpoints,
      statusCodeDistribution,
    })
  } catch (error) {
    console.error('Analytics error:', error)
    return NextResponse.json(
      { error: 'Something went wrong' },
      { status: 500 }
    )
  }
}
