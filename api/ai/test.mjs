import {
  GEMINI_MODEL,
  createGeminiClient,
  extractInteractionText,
  getGeminiKey,
  mapGeminiError,
  sendJson,
  setCors,
  verifyAdminToken
} from '../_ai.mjs';

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { success: false, code: 'METHOD_NOT_ALLOWED', message: 'الطريقة غير مدعومة، استخدم POST.' });
    return;
  }

  try {
    const auth = verifyAdminToken(req.headers?.authorization);
    if (!auth.ok) {
      sendJson(res, 401, { success: false, code: auth.code, message: auth.message });
      return;
    }

    const apiKey = getGeminiKey();
    if (!apiKey) {
      sendJson(res, 200, {
        success: false,
        code: 'MISSING_KEY',
        message: 'مفتاح GEMINI_API_KEY غير مضاف بعد في متغيرات البيئة على Vercel (تأكد من تفعيله لـ Production ثم Redeploy).'
      });
      return;
    }

    const ai = createGeminiClient(apiKey);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let interaction;
    try {
      interaction = await ai.interactions.create(
        {
          model: GEMINI_MODEL,
          input: 'أجب بكلمة واحدة فقط: متصل',
          store: false,
          generation_config: { thinking_level: 'minimal' }
        },
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timer);
    }

    const hasOutput = Boolean(extractInteractionText(interaction));
    sendJson(res, 200, {
      success: true,
      code: 'OK',
      message: hasOutput
        ? `اتصال خادم الذكاء الاصطناعي نشط ويعمل الآن (${GEMINI_MODEL})! ✅`
        : 'تم الاتصال بنجاح بخادم الذكاء الاصطناعي.'
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    sendJson(res, 200, {
      success: false,
      code: mapped.code,
      message: `تعذر الاتصال بخادم الذكاء الاصطناعي: ${mapped.message}`
    });
  }
}
