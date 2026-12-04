/**
 * Wireless phone controller relay.
 *
 * PARADOX is a static single-page game, so the dev server also hosts a tiny
 * in-memory relay instead of a backend: the desktop keeps a Server-Sent Events
 * stream open for its session, the phone POSTs its pad state, and the relay
 * forwards every packet instantly. No database, no third-party service and no
 * extra dependency — the whole transport is Node's own http server.
 *
 * Routes (mounted under /__phone):
 *   GET  /ping                 -> { ok: true } when the relay is available
 *   GET  /stream?session=ID    -> Server-Sent Events feed for the desktop
 *   POST /input                -> { session, dirs, presses } from the phone
 */

const SESSION_PATTERN = /^[A-Z0-9]{4,12}$/;
const IDLE_MS = 60_000;
const MAX_BODY = 4096;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function frame(payload) {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export function phoneBridge() {
  /** session id -> { streams: Set<res>, last: packet|null, lastSeen: number } */
  const sessions = new Map();

  const entryFor = (id) => {
    let entry = sessions.get(id);
    if (!entry) {
      entry = { streams: new Set(), last: null, lastSeen: 0 };
      sessions.set(id, entry);
    }
    return entry;
  };

  const middleware = (req, res, next) => {
    const url = new URL(req.url || '/', 'http://relay.local');
    const route = url.pathname;
    const query = (url.searchParams.get('session') || '').toUpperCase();

    if (route === '/ping') {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (route === '/stream' && req.method === 'GET') {
      if (!SESSION_PATTERN.test(query)) {
        sendJson(res, 400, { ok: false, error: 'invalid session' });
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write(': relay ready\n\n');
      const entry = entryFor(query);
      entry.streams.add(res);
      // a reconnecting desktop picks up the last known pad state immediately
      if (entry.last) res.write(frame(entry.last));
      const drop = () => entry.streams.delete(res);
      req.on('close', drop);
      res.on('close', drop);
      return;
    }

    if (route === '/input' && req.method === 'POST') {
      readBody(req)
        .then((raw) => {
          let packet = null;
          try {
            packet = JSON.parse(raw);
          } catch {
            sendJson(res, 400, { ok: false, error: 'invalid json' });
            return;
          }
          const id = String((packet && packet.session) || query).toUpperCase();
          if (!SESSION_PATTERN.test(id)) {
            sendJson(res, 400, { ok: false, error: 'invalid session' });
            return;
          }
          const entry = entryFor(id);
          entry.last = packet;
          entry.lastSeen = Date.now();
          const body = frame(packet);
          for (const stream of entry.streams) {
            try {
              stream.write(body);
            } catch {
              entry.streams.delete(stream);
            }
          }
          sendJson(res, 200, { ok: true, linked: entry.streams.size > 0 });
        })
        .catch(() => {
          if (!res.headersSent) sendJson(res, 413, { ok: false, error: 'payload too large' });
        });
      return;
    }

    next();
  };

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [id, entry] of sessions) {
      if (entry.streams.size === 0 && now - entry.lastSeen > IDLE_MS) sessions.delete(id);
    }
  }, 30_000);
  sweep.unref?.();

  const heartbeat = setInterval(() => {
    for (const entry of sessions.values()) {
      for (const stream of entry.streams) {
        try {
          stream.write(': ping\n\n');
        } catch {
          entry.streams.delete(stream);
        }
      }
    }
  }, 15_000);
  heartbeat.unref?.();

  const attach = (server) => {
    server.middlewares.use('/__phone', middleware);
    server.httpServer?.once('close', () => {
      clearInterval(sweep);
      clearInterval(heartbeat);
    });
  };

  return {
    name: 'paradox-phone-bridge',
    configureServer: attach,
    configurePreviewServer: attach,
  };
}

export default phoneBridge;
