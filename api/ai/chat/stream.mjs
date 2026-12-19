import {
  buildDoctorSystemPrompt,
  buildMultiTurnInput,
  createGeminiClient,
  getGeminiKey,
  mapGeminiError,
  readJsonBody,
  runDoctorStream,
  sendJson,
  setCors
} from '../../_ai.mjs';

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' });
    return;
  }

  let body = {};
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'تنسيق الطلب غير صالح', code: 'INVALID_BODY' });
    return;
  }

  const userText = String(body?.userText || '').trim();
  const history = Array.isArray(body?.history) ? body.history.slice(-20) : [];
  const settings = body?.settings || {};
  const offers = Array.isArray(body?.offers) ? body.offers : [];

  if (!userText) {
    sendJson(res, 400, { error: 'يرجى كتابة رسالتك أولاً', code: 'EMPTY_INPUT' });
    return;
  }

  const apiKey = getGeminiKey();
  if (!apiKey) {
    sendJson(res, 503, {
      error: 'الذكاء الاصطناعي المباشر غير مفعّل بعد على الخادم. أضف GEMINI_API_KEY في Vercel → Settings → Environment Variables (لـ Production) ثم اضغط Redeploy.',
      code: 'MISSING_KEY'
    });
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  const writeEvent = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const ai = createGeminiClient(apiKey);
    const systemInstruction = buildDoctorSystemPrompt(settings, offers);
    const input = buildMultiTurnInput(history, userText);

    const result = await runDoctorStream(ai, systemInstruction, input, writeEvent);
    if (!result.ok) {
      if (result.error?.message === 'EMPTY_REPLY') {
        writeEvent({ type: 'error', code: 'EMPTY_REPLY', message: 'لم يصل رد من الذكاء الاصطناعي، يرجى إعادة المحاولة.' });
      } else {
        throw result.error;
      }
    } else {
      writeEvent({ type: 'done', source: 'gemini' });
    }
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.warn('Vercel /api/ai/chat/stream error:', mapped.code, mapped.message);
    writeEvent({ type: 'error', code: mapped.code, message: mapped.message });
  } finally {
    res.end();
  }
}
