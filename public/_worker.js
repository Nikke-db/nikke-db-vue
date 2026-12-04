export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname.startsWith('/zai-proxy/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': request.headers.get('Access-Control-Request-Headers') || 'Content-Type, Authorization'
          }
        })
      }

      const targetPath = url.pathname.replace(/^\/zai-proxy/, '')
      const targetUrl = `https://api.z.ai${targetPath}${url.search}`

      const headers = new Headers()
      const auth = request.headers.get('Authorization')
      if (auth) headers.set('Authorization', auth)
      const contentType = request.headers.get('Content-Type')
      if (contentType) headers.set('Content-Type', contentType)
      const accept = request.headers.get('Accept')
      if (accept) headers.set('Accept', accept)

      const upstreamResponse = await fetch(targetUrl, {
        method: request.method,
        headers,
        body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body
      })

      const responseHeaders = new Headers(upstreamResponse.headers)
      responseHeaders.set('Access-Control-Allow-Origin', '*')

      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders
      })
    }

    return env.ASSETS.fetch(request)
  }
}
