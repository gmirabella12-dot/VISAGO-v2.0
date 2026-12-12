// Visago – analisi AI (Vercel).
// Usa Claude se è impostata ANTHROPIC_API_KEY, altrimenti Google Gemini (piano gratuito) con GEMINI_API_KEY.
// Le chiavi restano qui sul server: non vanno mai messe in index.html.
module.exports = async function handler(req, res) {
  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && req.headers.origin && req.headers.origin !== allowed) return res.status(403).json({ error: 'Origin not allowed' });
  const claudeKey = process.env.ANTHROPIC_API_KEY, geminiKey = process.env.GEMINI_API_KEY;
  const provider = claudeKey ? 'claude' : geminiKey ? 'gemini' : '';
  if (req.method === 'GET') return provider ? res.status(200).json({ ok: true, provider }) : res.status(503).json({ ok: false });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!provider) return res.status(503).json({ error: 'Missing API key' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const { messages, tier } = body;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) return res.status(400).json({ error: 'Bad request' });
  const images = messages.flatMap(m => Array.isArray(m.content) ? m.content : []).filter(c => c && c.type === 'image');
  if (images.length > 5) return res.status(400).json({ error: 'Too many images' });

  try {
    if (provider === 'claude') {
      const model = tier === 'complex' ? (process.env.MODEL_COMPLEX || process.env.MODEL || 'claude-sonnet-5-5') : (process.env.MODEL || 'claude-sonnet-5-5');
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': claudeKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: 8000, messages })
      });
      const j = await r.json();
      if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: (j.error && j.error.message) || 'API error' });
      const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
      return res.status(200).json({ text, truncated: j.stop_reason === 'max_tokens' });
    }
    // Google Gemini
    const model = process.env.TEXT_MODEL || 'gemini-2.5-flash';
    const contents = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: (Array.isArray(m.content) ? m.content : [{ type: 'text', text: String(m.content) }]).map(c =>
        c.type === 'image' ? { inlineData: { mimeType: (c.source && c.source.media_type) || 'image/jpeg', data: c.source && c.source.data } } : { text: String(c.text || '') })
    }));
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': geminiKey, 'content-type': 'application/json' },
      body: JSON.stringify({ contents, generationConfig: { maxOutputTokens: 16384, temperature: 0.7 } })
    });
    const j = await r.json();
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: (j.error && j.error.message) || 'API error' });
    const cand = (j.candidates || [])[0] || {};
    const text = ((cand.content || {}).parts || []).map(p => p.text || '').join('');
    return res.status(200).json({ text, truncated: cand.finishReason === 'MAX_TOKENS' });
  } catch (e) {
    return res.status(502).json({ error: 'Upstream error' });
  }
};
