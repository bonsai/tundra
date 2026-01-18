import app from './index'

const port = process.env.PORT || 3000

console.log(`🔥 Hono server running on http://localhost:${port}`)

export default {
  port,
  fetch: app.fetch,
}
