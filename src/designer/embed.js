function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildMakePayButtonMarkup({ checkoutUrl, label = 'Pay with MakePay', style = 'primary' }) {
  if (!checkoutUrl) {
    throw new Error('Checkout URL is required.');
  }

  const background = style === 'dark' ? '#111827' : '#175cff';
  const color = '#ffffff';

  return `<a href="${escapeHtml(checkoutUrl)}" data-makepay-checkout="true" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:6px;background:${background};color:${color};font-family:Inter,Arial,sans-serif;font-size:15px;font-weight:700;text-decoration:none;">${escapeHtml(label)}</a>`;
}

if (typeof module !== 'undefined') {
  module.exports = {
    buildMakePayButtonMarkup,
    escapeHtml,
  };
}

