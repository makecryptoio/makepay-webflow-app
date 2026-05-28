const backendUrlInput = document.querySelector('[data-backend-url]');
const form = document.querySelector('[data-payment-form]');
const result = document.querySelector('[data-result]');
const copyButton = document.querySelector('[data-copy]');
const embedOutput = document.querySelector('[data-embed-output]');

let lastEmbed = '';

function setStatus(message, tone = 'neutral') {
  result.textContent = message;
  result.dataset.tone = tone;
}

function backendUrl() {
  return (backendUrlInput.value || window.MAKEPAY_BACKEND_URL || '').replace(/\/+$/, '');
}

async function copyEmbed() {
  if (!lastEmbed) {
    return;
  }
  await navigator.clipboard.writeText(lastEmbed);
  setStatus('Embed copied.', 'success');
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  setStatus('Creating payment link...');

  const data = new FormData(form);
  const input = Object.fromEntries(data.entries());

  try {
    const response = await fetch(`${backendUrl()}/api/payment-links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: input.title,
        description: input.description,
        amount: input.amount,
        currency: input.currency,
        returnUrl: input.returnUrl,
        failureUrl: input.failureUrl,
        metadata: {
          source: 'webflow_designer_extension',
        },
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      throw new Error(body.error || 'Unable to create MakePay payment link.');
    }

    lastEmbed = buildMakePayButtonMarkup({
      checkoutUrl: body.checkoutUrl || body.publicUrl,
      label: input.buttonLabel || 'Pay with MakePay',
      style: input.buttonStyle || 'primary',
    });
    embedOutput.value = lastEmbed;
    copyButton.disabled = false;
    setStatus('Payment link created.', 'success');
  } catch (error) {
    setStatus(error.message, 'error');
  }
});

copyButton.addEventListener('click', copyEmbed);

