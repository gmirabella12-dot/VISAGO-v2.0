// Visago – foto-rendering (Vercel).
// Predefinito: Cloudflare Workers AI, FLUX.2 Klein 9B (quota gratuita giornaliera) con CF_ACCOUNT_ID + CF_API_TOKEN.
// In alternativa: Google Gemini immagini (a pagamento) con RENDER_PROVIDER=gemini e GEMINI_API_KEY.
const BASE = 'Edit this photo of a real person who has consented. Keep the SAME person: identity, face shape, facial features, skin tone, eyes, nose, lips, expression, age, body, pose, background, framing and lighting must stay identical. The result must look like a real, natural, high-quality photograph (no illustration, no render look, no beauty filter). Change ONLY the following: ';

function pickProvider() {
  if (process.env.RENDER_PROVIDER === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN) return 'cloudflare';
  return '';
}

module.exports = async function handler(req, res) {
  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && req.headers.origin && req.headers.origin !== allowed) return res.status(403).json({ error: 'Origin not allowed' });
  const provider = pickProvider();
  if (req.method === 'GET') return provider ? res.status(200).json({ ok: true, provider, maxInput: 1024 }) : res.status(503).json({ ok: false });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!provider) return res.status(503).json({ error: 'Rendering not configured' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const image = String(body.image || '');
  const change = String(body.change || '').slice(0, 1500);
  const dim = (v, d) => { const n = Math.round((parseInt(v, 10) || d) / 16) * 16; return String(Math.max(256, Math.min(1440, n))); };
  if (!image || image.length > 4000000 || !change) return res.status(400).json({ error: 'Bad request' });

  try {
    if (provider === 'cloudflare') {
      const model = process.env.CF_IMAGE_MODEL || '@cf/black-forest-labs/flux-2-klein-9b';
      const fd = new FormData();
      fd.append('prompt', 'Professional photograph of the exact same person shown in image 0, same face, same identity, same skin, same age, same expression, same pose, same background and same lighting as image 0. ' + BASE + change);
      fd.append('width', dim(body.w, 768));
      fd.append('height', dim(body.h, 1024));
      fd.append('input_image_0', new Blob([Buffer.from(image, 'base64')], { type: 'image/jpeg' }), 'photo.jpg');
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(process.env.CF_ACCOUNT_ID)}/ai/run/${model}`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + process.env.CF_API_TOKEN }, body: fd
      });
      const j = await r.json().catch(() => ({}));
      const out = (j.result && j.result.image) || j.image;
      if (!r.ok || !out) {
        const msg = (j.errors && j.errors[0] && j.errors[0].message) || 'Cloudflare error';
        return res.status(r.status === 429 ? 429 : 502).json({ error: msg });
      }
      return res.status(200).json({ image: out, mime: out.startsWith('/9j/') ? 'image/jpeg' : 'image/png' });
    }
    // Google Gemini (a pagamento)
    const model = process.env.IMAGE_MODEL || 'gemini-2.5-flash-image';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/jpeg', data: image } }, { text: BASE + change }] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
      })
    });
    const j = await r.json();
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: (j.error && j.error.message) || 'Image API error' });
    const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
    const img = parts.map(p => p.inlineData || p.inline_data).find(Boolean);
    if (!img || !img.data) return res.status(502).json({ error: 'No image returned' });
    return res.status(200).json({ image: img.data, mime: img.mimeType || img.mime_type || 'image/png' });
  } catch (e) {
    return res.status(502).json({ error: 'Upstream error' });
  }
};
