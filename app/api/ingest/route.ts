import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const eventSchema = z.object({
  method: z.string(),
  path: z.string(),
  statusCode: z.number(),
  responseTime: z.number(),
  timestamp: z.string().optional(),
  userAgent: z.string().optional(),
  ipAddress: z.string().optional(),
  country: z.string().optional(),
  errorMessage: z.string().optional(),
  errorStack: z.string().optional(),
  metadata: z.record(z.any()).optional(),
})

export async function POST(req: Request) {
  try {
    const apiKey = req.headers.get('x-api-key')

    if (!apiKey) {
      return NextResponse.json(
        { error: 'API key is required' },
        { status: 401 }
      )
    }

    const key = await prisma.apiKey.findUnique({
      where: { key: apiKey },
      include: {
        project: {
          include: {
            user: {
              select: {
                stripeCurrentPeriodEnd: true,
                stripePriceId: true,
              },
            },
          },
        },
      },
    })

    if (!key || !key.isActive) {
      return NextResponse.json({ error: 'Invalid API key' }, { status: 401 })
    }

    // Check subscription and rate limits
    const now = new Date()
    const user = key.project.user

    // Check if subscription is active
    if (user.stripeCurrentPeriodEnd && user.stripeCurrentPeriodEnd < now) {
      return NextResponse.json(
        { error: 'Subscription expired' },
        { status: 402 }
      )
    }

    // Get current month's request count
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const requestCount = await prisma.event.count({
      where: {
        projectId: key.projectId,
        timestamp: {
          gte: startOfMonth,
        },
      },
    })

    // Rate limiting based on plan
    const limits = {
      free: 10000,
      pro: 1000000,
      business: 10000000,
    }

    const plan = user.stripePriceId?.includes('pro')
      ? 'pro'
      : user.stripePriceId?.includes('business')
      ? 'business'
      : 'free'

    if (requestCount >= limits[plan]) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429 }
      )
    }

    const body = await req.json()
    const data = eventSchema.parse(body)

    const event = await prisma.event.create({
      data: {
        projectId: key.projectId,
        method: data.method,
        path: data.path,
        statusCode: data.statusCode,
        responseTime: data.responseTime,
        timestamp: data.timestamp ? new Date(data.timestamp) : new Date(),
        userAgent: data.userAgent,
        ipAddress: data.ipAddress,
        country: data.country,
        errorMessage: data.errorMessage,
        errorStack: data.errorStack,
        metadata: data.metadata,
      },
    })

    // Update API key last used timestamp
    await prisma.apiKey.update({
      where: { id: key.id },
      data: { lastUsedAt: new Date() },
    })

    // Check for alerts
    const alerts = await prisma.alert.findMany({
      where: {
        projectId: key.projectId,
        isActive: true,
      },
    })

    // Process alerts asynchronously (simplified)
    for (const alert of alerts) {
      if (alert.type === 'error_rate' && data.statusCode >= 500) {
        // Could trigger email or webhook here
      }
    }

    return NextResponse.json({ success: true, eventId: event.id })
  } catch (error) {
    console.error('Ingest error:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 })
    }

    return NextResponse.json(
      { error: 'Something went wrong' },
      { status: 500 }
    )
  }
}
