/* ============================================================
   AI刁钻评委 · API 代理（Cloudflare Worker）
   作用：前端不持有任何 Key；本代理注入服务端 secret 后转发到 DeepSeek
   部署：wrangler deploy worker/api-proxy.js --name aij-api
   配置：wrangler secret put DEEPSEEK_API_KEY --name aij-api
   ============================================================ */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' }
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    // CORS 预检
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS })
    }
    if (request.method !== 'POST') {
      return json({ error: { message: 'Method Not Allowed' } }, 405)
    }
    // 只允许 chat/completions 路径，避免被当成通用代理
    if (!url.pathname.endsWith('/chat/completions')) {
      return json({ error: { message: 'Not Found' } }, 404)
    }
    if (!env.DEEPSEEK_API_KEY) {
      return json({ error: { message: 'Server key not configured' } }, 500)
    }

    const body = await request.text()
    // 基础防护：限制请求体大小（约 200KB，够长对话）
    if (body.length > 200_000) {
      return json({ error: { message: 'Payload too large' } }, 413)
    }

    const upstreamBase = (env.UPSTREAM_BASE || 'https://api.deepseek.com/v1').replace(/\/+$/, '')

    try {
      const resp = await fetch(upstreamBase + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + env.DEEPSEEK_API_KEY
        },
        body
      })

      // 流式（SSE）响应原样透传
      return new Response(resp.body, {
        status: resp.status,
        headers: {
          ...CORS,
          'Content-Type': resp.headers.get('Content-Type') || 'application/json',
          'Cache-Control': 'no-store'
        }
      })
    } catch (e) {
      return json({ error: { message: 'Upstream error: ' + String(e) } }, 502)
    }
  }
}
