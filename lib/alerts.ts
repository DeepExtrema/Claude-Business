import { prisma } from './prisma'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

interface AlertCondition {
  type: 'error_rate' | 'response_time' | 'request_volume'
  threshold: number
  window: number // in minutes
}

/**
 * Check and trigger alerts for a project
 */
export async function checkAlerts(projectId: string) {
  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        alerts: {
          where: { isActive: true },
        },
        user: {
          select: {
            email: true,
            name: true,
          },
        },
      },
    })

    if (!project || project.alerts.length === 0) {
      return
    }

    for (const alert of project.alerts) {
      const condition = alert.condition as AlertCondition

      let shouldTrigger = false
      let message = ''

      if (condition.type === 'error_rate') {
        const result = await checkErrorRate(
          projectId,
          condition.threshold,
          condition.window
        )
        shouldTrigger = result.shouldTrigger
        message = result.message
      } else if (condition.type === 'response_time') {
        const result = await checkResponseTime(
          projectId,
          condition.threshold,
          condition.window
        )
        shouldTrigger = result.shouldTrigger
        message = result.message
      } else if (condition.type === 'request_volume') {
        const result = await checkRequestVolume(
          projectId,
          condition.threshold,
          condition.window
        )
        shouldTrigger = result.shouldTrigger
        message = result.message
      }

      if (shouldTrigger) {
        // Check if alert was recently triggered (within last hour)
        const lastTriggered = alert.lastTriggered
        const oneHourAgo = new Date(Date.now() - 3600000)

        if (lastTriggered && lastTriggered > oneHourAgo) {
          continue // Skip if already triggered recently
        }

        // Send email alert
        if (alert.email) {
          await sendEmailAlert(alert.email, project.name, message)
        }

        // Trigger webhook if configured
        if (alert.webhookUrl) {
          await triggerWebhook(alert.webhookUrl, {
            projectId,
            projectName: project.name,
            alertType: condition.type,
            message,
            timestamp: new Date().toISOString(),
          })
        }

        // Update last triggered timestamp
        await prisma.alert.update({
          where: { id: alert.id },
          data: { lastTriggered: new Date() },
        })
      }
    }
  } catch (error) {
    console.error('Alert check error:', error)
  }
}

async function checkErrorRate(
  projectId: string,
  threshold: number,
  windowMinutes: number
) {
  const windowStart = new Date(Date.now() - windowMinutes * 60000)

  const events = await prisma.event.findMany({
    where: {
      projectId,
      timestamp: {
        gte: windowStart,
      },
    },
  })

  if (events.length === 0) {
    return { shouldTrigger: false, message: '' }
  }

  const errorCount = events.filter((e) => e.statusCode >= 400).length
  const errorRate = (errorCount / events.length) * 100

  if (errorRate > threshold) {
    return {
      shouldTrigger: true,
      message: `Error rate is ${errorRate.toFixed(2)}% (threshold: ${threshold}%) over the last ${windowMinutes} minutes`,
    }
  }

  return { shouldTrigger: false, message: '' }
}

async function checkResponseTime(
  projectId: string,
  threshold: number,
  windowMinutes: number
) {
  const windowStart = new Date(Date.now() - windowMinutes * 60000)

  const events = await prisma.event.findMany({
    where: {
      projectId,
      timestamp: {
        gte: windowStart,
      },
    },
  })

  if (events.length === 0) {
    return { shouldTrigger: false, message: '' }
  }

  const avgResponseTime =
    events.reduce((sum, e) => sum + e.responseTime, 0) / events.length

  if (avgResponseTime > threshold) {
    return {
      shouldTrigger: true,
      message: `Average response time is ${Math.round(avgResponseTime)}ms (threshold: ${threshold}ms) over the last ${windowMinutes} minutes`,
    }
  }

  return { shouldTrigger: false, message: '' }
}

async function checkRequestVolume(
  projectId: string,
  threshold: number,
  windowMinutes: number
) {
  const windowStart = new Date(Date.now() - windowMinutes * 60000)

  const count = await prisma.event.count({
    where: {
      projectId,
      timestamp: {
        gte: windowStart,
      },
    },
  })

  if (count < threshold) {
    return {
      shouldTrigger: true,
      message: `Request volume dropped to ${count} requests (threshold: ${threshold}) over the last ${windowMinutes} minutes`,
    }
  }

  return { shouldTrigger: false, message: '' }
}

async function sendEmailAlert(to: string, projectName: string, message: string) {
  try {
    await resend.emails.send({
      from: process.env.FROM_EMAIL || 'alerts@apimetrics.com',
      to,
      subject: `Alert: ${projectName}`,
      html: `
        <h2>APImetrics Alert</h2>
        <p><strong>Project:</strong> ${projectName}</p>
        <p><strong>Alert:</strong> ${message}</p>
        <p>Check your dashboard for more details.</p>
      `,
    })

    console.log(`Alert email sent to ${to}`)
  } catch (error) {
    console.error('Failed to send alert email:', error)
  }
}

async function triggerWebhook(url: string, data: any) {
  try {
    await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    })

    console.log(`Webhook triggered: ${url}`)
  } catch (error) {
    console.error('Failed to trigger webhook:', error)
  }
}
