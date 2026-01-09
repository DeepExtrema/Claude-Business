import { prisma } from './prisma'
import { subDays } from 'date-fns'

/**
 * Automated data retention and cleanup
 * Run this as a cron job or scheduled task
 */
export async function cleanupOldEvents() {
  try {
    // Get all users with their retention periods
    const users = await prisma.user.findMany({
      select: {
        id: true,
        stripePriceId: true,
        projects: {
          select: {
            id: true,
          },
        },
      },
    })

    for (const user of users) {
      // Determine retention period based on plan
      let retentionDays = 7 // Free plan: 7 days

      if (user.stripePriceId?.includes('pro')) {
        retentionDays = 90 // Pro plan: 90 days
      } else if (user.stripePriceId?.includes('business')) {
        retentionDays = 365 // Business plan: 1 year
      }

      const cutoffDate = subDays(new Date(), retentionDays)

      // Delete old events for each project
      for (const project of user.projects) {
        const deleted = await prisma.event.deleteMany({
          where: {
            projectId: project.id,
            timestamp: {
              lt: cutoffDate,
            },
          },
        })

        console.log(
          `Deleted ${deleted.count} old events for project ${project.id} (retention: ${retentionDays} days)`
        )
      }
    }

    // Also clean up old aggregates older than 1 year
    const aggregateCutoff = subDays(new Date(), 365)
    const deletedAggregates = await prisma.aggregate.deleteMany({
      where: {
        date: {
          lt: aggregateCutoff,
        },
      },
    })

    console.log(`Deleted ${deletedAggregates.count} old aggregates`)

    return {
      success: true,
      message: 'Cleanup completed successfully',
    }
  } catch (error) {
    console.error('Cleanup error:', error)
    throw error
  }
}

/**
 * Aggregate hourly data for better performance
 * Run this hourly
 */
export async function aggregateHourlyData() {
  try {
    const oneHourAgo = subDays(new Date(), 0)
    oneHourAgo.setMinutes(0, 0, 0)

    const projects = await prisma.project.findMany({
      select: { id: true },
    })

    for (const project of projects) {
      const events = await prisma.event.findMany({
        where: {
          projectId: project.id,
          timestamp: {
            gte: oneHourAgo,
            lt: new Date(oneHourAgo.getTime() + 3600000),
          },
        },
      })

      if (events.length === 0) continue

      const totalRequests = events.length
      const successRequests = events.filter((e) => e.statusCode < 400).length
      const errorRequests = events.filter((e) => e.statusCode >= 400).length

      const responseTimes = events.map((e) => e.responseTime).sort((a, b) => a - b)
      const avgResponseTime =
        responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length

      await prisma.aggregate.upsert({
        where: {
          projectId_date_hour: {
            projectId: project.id,
            date: oneHourAgo,
            hour: oneHourAgo.getHours(),
          },
        },
        create: {
          projectId: project.id,
          date: oneHourAgo,
          hour: oneHourAgo.getHours(),
          totalRequests,
          successRequests,
          errorRequests,
          avgResponseTime,
          p50ResponseTime:
            responseTimes[Math.floor(responseTimes.length * 0.5)] || 0,
          p95ResponseTime:
            responseTimes[Math.floor(responseTimes.length * 0.95)] || 0,
          p99ResponseTime:
            responseTimes[Math.floor(responseTimes.length * 0.99)] || 0,
        },
        update: {
          totalRequests,
          successRequests,
          errorRequests,
          avgResponseTime,
          p50ResponseTime:
            responseTimes[Math.floor(responseTimes.length * 0.5)] || 0,
          p95ResponseTime:
            responseTimes[Math.floor(responseTimes.length * 0.95)] || 0,
          p99ResponseTime:
            responseTimes[Math.floor(responseTimes.length * 0.99)] || 0,
        },
      })
    }

    console.log('Hourly aggregation completed')

    return {
      success: true,
      message: 'Aggregation completed successfully',
    }
  } catch (error) {
    console.error('Aggregation error:', error)
    throw error
  }
}
