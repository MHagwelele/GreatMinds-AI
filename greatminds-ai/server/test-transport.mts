// Keep real HTTP as the default. In restricted CI, exercise the same request
// listener and Node body stream without opening a port.
import { IncomingMessage, type Server, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { once } from 'node:events';

export async function testTransport(server: Server) {
  if (process.env.GM_TEST_HTTP !== 'memory') {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing test port.');
    return { origin:'http://127.0.0.1:'+address.port, fetch:globalThis.fetch,
      close: () => new Promise<void>(resolve => server.close(() => resolve())) };
  }
  const dispatch: typeof fetch = async (input, options = {}) => {
    const url = new URL(String(input));
    const req = new IncomingMessage(new Socket());
    req.url = url.pathname+url.search; req.method = options.method || 'GET';
    req.headers = Object.fromEntries(new Headers(options.headers));
    const res = new ServerResponse(req);
    return new Promise<Response>((resolve,reject) => {
      res.end = ((body?: string) => {
        const headers = new Headers();
        for (const [k,v] of Object.entries(res.getHeaders())) if (v !== undefined) headers.set(k,String(v));
        resolve(new Response(body ?? null,{ status:res.statusCode,headers }));
        return res;
      }) as typeof res.end;
      req.on('error',reject);
      server.emit('request',req,res);
      if (options.body) req.push(Buffer.from(String(options.body)));
      req.push(null);
    });
  };
  return { origin:'http://127.0.0.1',fetch:dispatch,close:async () => {} };
}
