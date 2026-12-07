/* ============================================================
   AI刁钻评委 · API 代理（Cloudflare Pages Functions）
   路径：/api/chat  →  转发到 DeepSeek
   Key 存在 Pages 项目的环境变量（DEEPSEEK_API_KEY），前端不可见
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

export async function onRequestOptions() {
  return new Response(null, { headers: CORS })
}

export async function onRequestPost(context) {
  const { request, env } = context

  if (!env.DEEPSEEK_API_KEY) {
    return json({ error: { message: 'Server key not configured' } }, 500)
  }

  const body = await request.text()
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

    // 流式（SSE）透传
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
