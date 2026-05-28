const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const test = require('node:test');

const { buildMakePayButtonMarkup } = require('../src/designer/embed');
const { createPaymentLink, verifyWebhookSignature } = require('../src/server/makepay');

test('createPaymentLink calls MakePay partner endpoint', async () => {
  const result = await createPaymentLink({
    title: 'Webflow order',
    amount: '29.00',
    currency: 'USD',
    metadata: { fixture: true },
  }, {
    env: {
      MAKEPAY_KEY_ID: 'mk_test',
      MAKEPAY_KEY_SECRET: 'mksec_test',
      MAKEPAY_BASE_URL: 'https://www.makecrypto.io',
    },
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://www.makecrypto.io/api/partner/v1/makepay/payment-links');
      assert.equal(options.headers['X-MakeCrypto-Key-Id'], 'mk_test');
      assert.equal(options.headers['X-MakeCrypto-Key-Secret'], 'mksec_test');
      const body = JSON.parse(options.body);
      assert.equal(body.payload.metadata.platform, 'webflow');
      assert.equal(body.payload.metadata.fixture, true);

      return {
        ok: true,
        text: async () => JSON.stringify({
          paymentLink: {
            uid: 'pay_123',
            checkoutUrl: 'https://makepay.io/payment/pay_123',
          },
        }),
      };
    },
  });

  assert.equal(result.uid, 'pay_123');
  assert.equal(result.checkoutUrl, 'https://makepay.io/payment/pay_123');
});

test('verifyWebhookSignature accepts current MakePay signature', () => {
  const rawBody = '{"type":"payment.paid"}';
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac('sha256', 'whsec_test').update(`${timestamp}.${rawBody}`).digest('hex');

  assert.equal(
    verifyWebhookSignature(rawBody, `t=${timestamp},v1=${signature}`, 'whsec_test'),
    true,
  );
});

test('button markup escapes input', () => {
  const html = buildMakePayButtonMarkup({
    checkoutUrl: 'https://makepay.io/payment/pay_123?x=<tag>',
    label: 'Pay <now>',
  });

  assert.match(html, /data-makepay-checkout/);
  assert.match(html, /&lt;tag&gt;/);
  assert.match(html, /Pay &lt;now&gt;/);
});

