/**
 * APImetrics SDK for Node.js and Express
 * Track your API performance automatically
 */

class APImetrics {
  constructor(apiKey, options = {}) {
    this.apiKey = apiKey
    this.endpoint = options.endpoint || 'https://your-domain.com/api/ingest'
    this.batchSize = options.batchSize || 10
    this.flushInterval = options.flushInterval || 5000
    this.queue = []
    this.timer = null
  }

  /**
   * Express middleware to automatically track all requests
   */
  middleware() {
    return (req, res, next) => {
      const startTime = Date.now()

      const originalSend = res.send
      const originalJson = res.json

      res.send = function (data) {
        res.send = originalSend
        res.send(data)
        trackRequest(res.statusCode, data)
      }

      res.json = function (data) {
        res.json = originalJson
        res.json(data)
        trackRequest(res.statusCode, JSON.stringify(data))
      }

      const trackRequest = (statusCode, responseBody) => {
        const responseTime = Date.now() - startTime

        this.track({
          method: req.method,
          path: req.path || req.url,
          statusCode,
          responseTime,
          userAgent: req.get('user-agent'),
          ipAddress: req.ip || req.connection.remoteAddress,
        })
      }

      res.on('finish', () => {
        if (!res.headersSent) return

        const responseTime = Date.now() - startTime
        this.track({
          method: req.method,
          path: req.path || req.url,
          statusCode: res.statusCode,
          responseTime,
          userAgent: req.get('user-agent'),
          ipAddress: req.ip || req.connection.remoteAddress,
        })
      })

      next()
    }
  }

  /**
   * Manually track an API call
   */
  track(data) {
    const event = {
      method: data.method,
      path: data.path,
      statusCode: data.statusCode,
      responseTime: data.responseTime,
      timestamp: data.timestamp || new Date().toISOString(),
      userAgent: data.userAgent,
      ipAddress: data.ipAddress,
      country: data.country,
      errorMessage: data.errorMessage,
      errorStack: data.errorStack,
      metadata: data.metadata,
    }

    this.queue.push(event)

    if (this.queue.length >= this.batchSize) {
      this.flush()
    } else if (!this.timer) {
      this.timer = setTimeout(() => this.flush(), this.flushInterval)
    }
  }

  /**
   * Send queued events to APImetrics
   */
  async flush() {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }

    if (this.queue.length === 0) return

    const events = [...this.queue]
    this.queue = []

    try {
      for (const event of events) {
        await fetch(this.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': this.apiKey,
          },
          body: JSON.stringify(event),
        })
      }
    } catch (error) {
      console.error('APImetrics: Failed to send events', error)
      this.queue.unshift(...events)
    }
  }

  /**
   * Track an error
   */
  trackError(error, context = {}) {
    this.track({
      ...context,
      statusCode: context.statusCode || 500,
      responseTime: context.responseTime || 0,
      errorMessage: error.message,
      errorStack: error.stack,
    })
  }
}

module.exports = APImetrics
