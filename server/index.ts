import { Hono } from 'hono'
import { serveStatic } from 'hono/bun'
import { cors } from 'hono/cors'

const app = new Hono()

// CORS設定
app.use('/*', cors())

// API routes
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Hydraコードの保存・読み込み用API（例）
app.post('/api/save', async (c) => {
  const body = await c.req.json()
  // TODO: ファイルシステムやDBに保存
  return c.json({ success: true, id: Date.now() })
})

app.get('/api/load/:id', (c) => {
  const id = c.req.param('id')
  // TODO: ファイルシステムやDBから読み込み
  return c.json({ id, code: '// saved code here' })
})

// 静的ファイル配信（本番環境用）
app.use('/*', serveStatic({ root: './dist' }))
app.use('/*', serveStatic({ path: './dist/index.html' }))

export default app
