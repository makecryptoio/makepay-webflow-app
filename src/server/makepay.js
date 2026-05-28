const { createHmac, timingSafeEqual } = require('node:crypto');

const DEFAULT_BASE_URL = 'https://www.makecrypto.io';

function required(value, name) {
  if (!value || String(value).trim() === '') {
    throw new Error(`${name} is required.`);
  }
  return String(value).trim();
}

function baseUrl(env = process.env) {
  return String(env.MAKEPAY_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

function makePayHeaders(env = process.env) {
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-MakeCrypto-Key-Id': required(env.MAKEPAY_KEY_ID, 'MAKEPAY_KEY_ID'),
    'X-MakeCrypto-Key-Secret': required(env.MAKEPAY_KEY_SECRET, 'MAKEPAY_KEY_SECRET'),
  };
}

function cleanObject(value) {
  if (Array.isArray(value)) {
    return value.map(cleanObject).filter((item) => item !== undefined);
  }
  if (value && typeof value === 'object') {
    const output = {};
    for (const [key, child] of Object.entries(value)) {
      const cleaned = cleanObject(child);
      if (cleaned !== undefined && cleaned !== '') {
        output[key] = cleaned;
      }
    }
    return output;
  }
  if (value === undefined || value === null) {
    return undefined;
  }
  return value;
}

async function createPaymentLink(input, options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || fetch;
  const payload = cleanObject({
    title: input.title,
    description: input.description,
    amount: input.amount,
    currency: input.currency,
    orderId: input.orderId || input.externalId,
    customerEmail: input.customerEmail,
    returnUrl: input.returnUrl,
    successUrl: input.successUrl || input.returnUrl,
    failureUrl: input.failureUrl,
    metadata: {
      platform: 'webflow',
      siteId: input.siteId,
      ...input.metadata,
    },
  });

  const response = await fetchImpl(`${baseUrl(env)}/api/partner/v1/makepay/payment-links`, {
    method: 'POST',
    headers: makePayHeaders(env),
    body: JSON.stringify({
      status: input.status || 'active',
      sendPaymentRequestEmail: input.sendPaymentRequestEmail !== false,
      payload,
    }),
  });

  const text = await response.text();
  const json = text ? JSON.parse(text) : {};

  if (!response.ok) {
    const message = json && (json.message || json.error) ? json.message || json.error : 'MakePay request failed.';
    throw new Error(message);
  }

  const link = json.paymentLink && typeof json.paymentLink === 'object' ? json.paymentLink : json;
  return {
    uid: link.uid || link.id || '',
    checkoutUrl: link.checkoutUrl || link.publicUrl || '',
    publicUrl: link.publicUrl || link.checkoutUrl || '',
    status: link.status || '',
    raw: json,
  };
}

function verifyWebhookSignature(rawBody, signatureHeader, secret, toleranceSeconds = 300) {
  if (!rawBody || !signatureHeader || !secret) {
    return false;
  }

  const parts = Object.fromEntries(
    String(signatureHeader).split(',').map((part) => {
      const [key, value] = part.trim().split('=');
      return [key, value];
    }),
  );

  if (!parts.t || !parts.v1 || !/^[a-f0-9]+$/i.test(parts.v1)) {
    return false;
  }

  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return false;
  }

  if (toleranceSeconds > 0 && Math.abs(Math.floor(Date.now() / 1000) - timestamp) > toleranceSeconds) {
    return false;
  }

  const expected = createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  const actualBuffer = Buffer.from(parts.v1, 'hex');

  return expectedBuffer.length === actualBuffer.length && timingSafeEqual(expectedBuffer, actualBuffer);
}

module.exports = {
  DEFAULT_BASE_URL,
  createPaymentLink,
  verifyWebhookSignature,
};

