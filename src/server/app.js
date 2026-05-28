const { createServer } = require('node:http');
const { readFileSync, statSync } = require('node:fs');
const { extname, join, normalize } = require('node:path');
const { createPaymentLink, verifyWebhookSignature } = require('./makepay');

const root = join(__dirname, '..', 'designer');
const port = Number(process.env.PORT || 8787);

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-MakePay-Signature',
  };
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json',
    ...corsHeaders(),
  });
  response.end(JSON.stringify(body));
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function serveStatic(request, response) {
  const url = new URL(request.url, 'http://localhost');
  const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
  const filePath = normalize(join(root, pathname));

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  try {
    const stat = statSync(filePath);
    if (!stat.isFile()) {
      throw new Error('Not found');
    }
    const type = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
    }[extname(filePath)] || 'application/octet-stream';

    response.writeHead(200, { 'Content-Type': type });
    response.end(readFileSync(filePath));
  } catch {
    response.writeHead(404);
    response.end('Not found');
  }
}

async function handleRequest(request, response) {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, corsHeaders());
    response.end();
    return;
  }

  const url = new URL(request.url, 'http://localhost');

  if (request.method === 'GET' && url.pathname === '/healthz') {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/payment-links') {
    try {
      const input = JSON.parse(await readBody(request));
      const paymentLink = await createPaymentLink(input);
      sendJson(response, 200, paymentLink);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/webhooks/makepay') {
    const rawBody = await readBody(request);
    const valid = verifyWebhookSignature(
      rawBody,
      request.headers['x-makepay-signature'],
      process.env.MAKEPAY_WEBHOOK_SECRET || '',
    );

    if (!valid) {
      sendJson(response, 401, { error: 'Invalid MakePay signature.' });
      return;
    }

    sendJson(response, 200, { ok: true, event: JSON.parse(rawBody) });
    return;
  }

  if (request.method === 'GET') {
    serveStatic(request, response);
    return;
  }

  sendJson(response, 404, { error: 'Not found' });
}

if (require.main === module) {
  createServer((request, response) => {
    handleRequest(request, response).catch((error) => {
      sendJson(response, 500, { error: error.message });
    });
  }).listen(port, () => {
    console.log(`MakePay Webflow app listening on http://localhost:${port}`);
  });
}

module.exports = {
  handleRequest,
};

