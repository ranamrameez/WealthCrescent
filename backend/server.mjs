import { createServer } from 'node:http';
import { AccountSummaryAuthenticationError } from './src/account-summary-workbooks.mjs';
import { configureFirebaseAccountSummary } from './src/firebase-account-summary.mjs';

const healthPath = '/api/v1/health';
const accountSummaryPath = '/api/v1/account-summary';
const tokenRejectionCodes = new Set([
  'auth/argument-error',
  'auth/invalid-id-token',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/user-disabled',
  'auth/user-not-found',
]);

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(body);
}

function sendUnauthorized(response) {
  response.setHeader('WWW-Authenticate', 'Bearer');
  sendJson(response, 401, { error: { code: 'unauthenticated' } });
}

async function sendAccountSummary(request, response, getAccountSummary) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    sendJson(response, 405, { error: { code: 'method_not_allowed' } });
    return;
  }

  const credentials = request.headersDistinct.authorization ?? [];
  const token = credentials.length === 1
    ? /^Bearer +([^\s,]+)$/i.exec(credentials[0])?.[1]
    : undefined;
  if (!token) {
    sendUnauthorized(response);
    return;
  }

  try {
    const summary = await getAccountSummary(token);
    sendJson(response, 200, summary);
  } catch (error) {
    if (error instanceof AccountSummaryAuthenticationError || tokenRejectionCodes.has(error?.code)) {
      sendUnauthorized(response);
    } else {
      sendJson(response, 503, { error: { code: 'account_summary_unavailable' } });
    }
  }
}

function parseBrowserOrigins(value = '') {
  const origins = value.split(',').map((origin) => origin.trim()).filter(Boolean);
  for (const origin of origins) {
    const url = URL.parse(origin);
    if (!url || !['https:', 'http:'].includes(url.protocol) || url.origin !== origin) {
      throw new Error('BROWSER_ORIGINS must contain comma-separated HTTP or HTTPS origins');
    }
  }
  return origins;
}

function applyAccountSummaryCors(request, response, allowedOrigins) {
  const origin = request.headers.origin;
  const allowed = allowedOrigins.has(origin);
  const preflight = request.method === 'OPTIONS' && origin !== undefined;
  response.setHeader('Vary', preflight
    ? 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers'
    : 'Origin');

  if (!preflight) {
    if (allowed) response.setHeader('Access-Control-Allow-Origin', origin);
    return false;
  }

  const headers = request.headers['access-control-request-headers'] ?? '';
  if (!allowed || request.headers['access-control-request-method'] !== 'GET'
      || headers.split(',').some((header) => !['', 'authorization'].includes(header.trim().toLowerCase()))) {
    sendJson(response, 403, { error: { code: 'preflight_not_allowed' } });
    return true;
  }

  response.writeHead(204, {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET',
    'Access-Control-Allow-Headers': 'Authorization',
    'Cache-Control': 'no-store',
  });
  response.end();
  return true;
}

export function createBackendServer({ getAccountSummary, browserOrigins, logRequest } = {}) {
  const allowedOrigins = new Set(parseBrowserOrigins(browserOrigins));
  return createServer((request, response) => {
    const path = request.url.split('?', 1)[0];
    if (path === accountSummaryPath && getAccountSummary) {
      if (logRequest) {
        const started = performance.now();
        response.once('finish', () => {
          logRequest({
            event: 'account_summary_request',
            status: response.statusCode,
            durationMs: Math.round(performance.now() - started),
          });
        });
      }
      if (applyAccountSummaryCors(request, response, allowedOrigins)) return;
      void sendAccountSummary(request, response, getAccountSummary);
      return;
    }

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

  const firebase = await configureFirebaseAccountSummary({
    env: process.env,
    async createService(clients) {
      const [{ createAccountSummaryService }, valuation] = await Promise.all([
        import('./src/account-summary-service.mjs'),
        import('./dist/account-summary-valuation.mjs'),
      ]);
      return createAccountSummaryService({ ...clients, valuation });
    },
  });
  const server = createBackendServer({
    getAccountSummary: firebase?.getAccountSummary,
    browserOrigins: process.env.BROWSER_ORIGINS,
    logRequest: (event) => console.info(JSON.stringify(event)),
  });
  server.listen(port, () => console.info(`Wealth Crescent backend listening on port ${port}`));
  let stopping = false;
  function stop() {
    if (stopping) return;
    stopping = true;
    server.close(async (error) => {
      try {
        await firebase?.close();
        if (error) throw error;
      } catch {
        console.error('Backend shutdown failed');
        process.exitCode = 1;
      }
    });
  }
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
