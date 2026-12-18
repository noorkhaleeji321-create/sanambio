import {
  GEMINI_MODEL,
  buildDoctorSystemPrompt,
  buildMultiTurnInput,
  createGeminiClient,
  getGeminiKey,
  mapGeminiError,
  readJsonBody,
  sendJson,
  setCors
} from '../_ai.mjs';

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

  try {
    const body = await readJsonBody(req);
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

    const ai = createGeminiClient(apiKey);
    const systemInstruction = buildDoctorSystemPrompt(settings, offers);
    const input = buildMultiTurnInput(history, userText);

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input,
      store: false,
      generation_config: {
        thinking_level: 'low'
      }
    });

    const replyText = String(interaction?.output_text || '').trim();
    if (!replyText) {
      sendJson(res, 502, { error: 'لم يرجع الخادم نصاً صالحاً، يرجى إعادة المحاولة.', code: 'EMPTY_REPLY' });
      return;
    }

    sendJson(res, 200, { text: replyText, source: 'gemini' });
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.warn('Vercel /api/ai/chat error:', mapped.code, mapped.message);
    sendJson(res, mapped.httpStatus, { error: mapped.message, code: mapped.code });
  }
}
