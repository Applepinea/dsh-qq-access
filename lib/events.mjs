import { createServer } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';

export function validSignature(bytes, header, secret) {
  if (typeof secret !== 'string' || !secret) return false;
  if (typeof header !== 'string' || !/^sha1=[0-9a-f]{40}$/i.test(header)) return false;
  const expected = createHmac('sha1', secret).update(bytes).digest();
  const received = Buffer.from(header.slice(5), 'hex');
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/**
 * 端口 bind 失败时的可读说明。
 *
 * 只认 EADDRINUSE 是不够的：Windows 会把一段端口交给 WinNAT / Hyper-V / Docker
 * 做「保留段」，落在那段里的端口 bind 得到的是 EACCES（permission denied），
 * 看起来像权限问题、其实是被系统留走了。线上真出过：事件端口 5701 被保留段
 * 5631–5730 圈住，面板只显示「未连接」，日志里只有一行英文堆栈。
 *
 * 这里把三种常见失败都翻成「谁占了 / 怎么改」，并带上 code 让上层能结构化展示。
 */
export function portListenError(error, { port, host = '127.0.0.1' } = {}) {
  const code = String(error?.code ?? '');
  const where = host + ':' + port;
  let message;
  if (code === 'EADDRINUSE') {
    message = `事件端口 ${port} 已被占用（${where}）；请关掉占用它的程序，或改 events.port。`;
  } else if (code === 'EACCES') {
    message = `事件端口 ${port} 被系统保留，无法监听（${where}）。`
      + '常见原因是 Windows 的 Hyper-V / WSL / Docker 把这段端口留走了：'
      + `换一个端口（改 events.port，例如 ${Number(port) + 1000}），或在管理员 PowerShell 里执行 net stop winnat 后重开 DSH。`;
  } else if (code === 'EADDRNOTAVAIL') {
    message = `事件端口绑不上 ${where}：本机没有这个地址，检查 events.host 是否是 127.0.0.1。`;
  } else {
    message = `事件端口监听失败（${where}）：${String(error?.message ?? error)}`;
  }
  const wrapped = new Error(message);
  wrapped.code = code || 'EVENT_LISTEN';
  wrapped.port = Number(port);
  wrapped.host = host;
  wrapped.cause = error;
  return wrapped;
}

export async function startEventServer(config, onEvent) {
  const server = createServer(async (req, res) => {
    const respond = (code, body, extraHeaders) => {
      if (!res.destroyed && !res.headersSent) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders }); res.end(JSON.stringify(body)); }
    };
    if (req.url === '/healthz' && req.method === 'GET') return respond(200, { status: 'ok' });
    if (req.url !== '/onebot' || req.method !== 'POST') return respond(404, { error: 'not_found' });
    if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) return respond(415, { error: 'json_required' });
    if (Number(req.headers['content-length'] ?? 0) > config.maxBytes) { respond(413, { error: 'too_large' }, { Connection: 'close' }); req.destroy(); return; }
    const chunks = []; let length = 0;
    try {
      for await (const chunk of req) {
        length += chunk.length;
        if (length > config.maxBytes) { respond(413, { error: 'too_large' }, { Connection: 'close' }); req.destroy(); return; }
        chunks.push(chunk);
      }
      const bytes = Buffer.concat(chunks);
      if (!validSignature(bytes, req.headers['x-signature'], config.secret)) return respond(401, { error: 'bad_signature' });
      let event;
      try { event = JSON.parse(bytes.toString('utf8')); }
      catch { return respond(400, { error: 'invalid_json' }); }
      if (!event || typeof event !== 'object' || Array.isArray(event)) return respond(400, { error: 'object_required' });
      const result = await onEvent(event);
      respond(result?.busy ? 503 : 200, result?.busy ? { error: 'queue_full' } : {});
    } catch { respond(500, { error: 'event_failed' }); }
  });
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  server.listen(config.port, config.host);
    // 必须同时等 error。
    //
    // 以前只 await once(server, 'listening')。端口被占用（EADDRINUSE）走的是
    // 'error' 事件，没有监听器时 Node 会把它抛成未捕获异常，
    // 而 'listening' 那个 Promise 永远不完成 ——
    // 于是 runtime.start() 想把端口冲突收成 bootError 留住面板，这条路径接不住，
    // 托管模式的表现就是「扫码完了接入自己崩了」。
    try {
      await new Promise((resolve, reject) => {
        const onListening = () => { server.off('error', onError); resolve(); };
        const onError = (error) => { server.off('listening', onListening); reject(error); };
        server.once('listening', onListening);
        server.once('error', onError);
      });
    } catch (error) {
      try { server.close(); } catch {}
      throw portListenError(error, config);
    }
  return {
    port: server.address().port,
    close: () => new Promise(resolve => { server.close(resolve); server.closeIdleConnections?.(); server.closeAllConnections?.(); }),
  };
}
