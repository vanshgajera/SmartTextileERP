function normalizeIndianPhone(rawPhone = '') {
  const digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

function isWhatsAppConfigured() {
  return Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN);
}

// Upload PDF to Meta WhatsApp Cloud API and send as document message
async function sendWhatsAppPdfDocument({ phone, pdfBase64, filename, caption = '' }) {
  if (!isWhatsAppConfigured()) {
    return {
      sent: false,
      configured: false,
      mode: 'client_fallback',
      message: 'WhatsApp Cloud API is not configured yet.',
    };
  }

  const to = normalizeIndianPhone(phone);
  if (!to) {
    const err = new Error('Customer phone number is required.');
    err.statusCode = 400;
    throw err;
  }

  const version = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;

  const pdfBuffer = Buffer.from(pdfBase64, 'base64');
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', 'application/pdf');
  form.append('file', new Blob([pdfBuffer], { type: 'application/pdf' }), filename);

  const uploadRes = await fetch(`https://graph.facebook.com/${version}/${phoneId}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const uploadData = await uploadRes.json();

  if (!uploadRes.ok || !uploadData.id) {
    const err = new Error(uploadData?.error?.message || 'PDF upload failed.');
    err.statusCode = 502;
    throw err;
  }

  const msgRes = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'document',
      document: {
        id: uploadData.id,
        filename,
        caption: caption.slice(0, 1024),
      },
    }),
  });
  const msgData = await msgRes.json();

  if (!msgRes.ok) {
    const err = new Error(msgData?.error?.message || 'Failed to send WhatsApp message.');
    err.statusCode = 502;
    throw err;
  }

  return {
    sent: true,
    configured: true,
    mode: 'cloud_api',
    to,
    messageId: msgData?.messages?.[0]?.id || '',
  };
}

module.exports = { isWhatsAppConfigured, sendWhatsAppPdfDocument, normalizeIndianPhone };
