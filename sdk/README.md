# APImetrics SDK

Track your API performance automatically with the APImetrics SDK.

## Installation

```bash
npm install ./sdk/apimetrics.js
```

Or copy the `apimetrics.js` file to your project.

## Quick Start

### Express.js Integration

```javascript
const express = require('express')
const APImetrics = require('./apimetrics')

const app = express()

// Initialize APImetrics with your API key
const metrics = new APImetrics('your-api-key-here', {
  endpoint: 'https://your-domain.com/api/ingest', // Your APImetrics instance
})

// Add the middleware to track all requests automatically
app.use(metrics.middleware())

// Your routes...
app.get('/api/users', (req, res) => {
  res.json({ users: [] })
})

app.listen(3000)
```

### Manual Tracking

```javascript
const APImetrics = require('./apimetrics')

const metrics = new APImetrics('your-api-key-here')

// Track a request manually
metrics.track({
  method: 'GET',
  path: '/api/users',
  statusCode: 200,
  responseTime: 45,
  userAgent: 'Mozilla/5.0...',
  ipAddress: '192.168.1.1',
})

// Track an error
try {
  // Your code...
} catch (error) {
  metrics.trackError(error, {
    method: 'POST',
    path: '/api/users',
    responseTime: 100,
  })
}
```

## Configuration Options

```javascript
const metrics = new APImetrics('your-api-key', {
  endpoint: 'https://your-domain.com/api/ingest', // APImetrics ingest endpoint
  batchSize: 10, // Number of events to batch before sending (default: 10)
  flushInterval: 5000, // Time in ms before auto-flushing queue (default: 5000)
})
```

## API Reference

### `middleware()`

Express middleware that automatically tracks all incoming requests.

### `track(data)`

Manually track an API call.

**Parameters:**
- `method` (string): HTTP method (GET, POST, etc.)
- `path` (string): Request path
- `statusCode` (number): HTTP status code
- `responseTime` (number): Response time in milliseconds
- `timestamp` (string, optional): ISO timestamp
- `userAgent` (string, optional): User agent string
- `ipAddress` (string, optional): Client IP address
- `errorMessage` (string, optional): Error message
- `metadata` (object, optional): Additional metadata

### `trackError(error, context)`

Track an error with context.

**Parameters:**
- `error` (Error): JavaScript Error object
- `context` (object): Additional context (method, path, etc.)

### `flush()`

Manually flush the event queue to send all pending events immediately.

## License

MIT
