import { createServer } from 'node:http';

const healthPath = '/api/v1/health';

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

export function createBackendServer() {
  return createServer((request, response) => {
    const path = request.url.split('?', 1)[0];
    if (path !== healthPath) {
      sendJson(response, 404, { error: { code: 'not_found' } });
      return;
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD');
      sendJson(response, 405, { error: { code: 'method_not_allowed' } });
      return;
    }

    sendJson(response, 200, { status: 'ok' });
  });
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535');
  }

  const server = createBackendServer();
  server.listen(port, () => console.info(`Wealth Crescent backend listening on port ${port}`));
  process.once('SIGTERM', () => server.close());
  process.once('SIGINT', () => server.close());
}
