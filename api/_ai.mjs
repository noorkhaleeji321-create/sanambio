import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const SESSION_SECRET = process.env.SESSION_SECRET || 'miracle-cream-admin-secret-session-token-key-2026';

export function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
}

export function sendJson(res, statusCode, payload) {
  if (res.headersSent) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function getGeminiKey() {
  const raw =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GEMINI_API_KEY ||
    '';
  return String(raw).trim().replace(/^["']+|["']+$/g, '').trim();
}

export function createGeminiClient(apiKey) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    maxRetries: 0
  });
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    if (!req.body.trim()) return {};
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body)) {
    const text = req.body.toString('utf8').trim();
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      return {};
    }
  }

  return await new Promise((resolve) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function safeEqualText(a, b) {
  const hA = crypto.createHash('sha256').update(String(a)).digest();
  const hB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hA, hB);
}

export function verifyAdminToken(authHeader) {
  const raw = typeof authHeader === 'string' ? authHeader : '';
  const token = raw.startsWith('Bearer ') ? raw.slice(7).trim() : '';
  if (!token) {
    return { ok: false, code: 'AUTH_REQUIRED', message: 'غير مصرح لك. يرجى تسجيل الدخول كمدير للمتجر.' };
  }
  if (token.startsWith('supabase-direct.')) {
    return {
      ok: false,
      code: 'SESSION_OUTDATED',
      message: 'تم تحديث الاتصال الآمن بالخادم. يرجى تسجيل الخروج من لوحة التحكم ثم تسجيل الدخول مجدداً، وبعدها اضغط فحص الاتصال.'
    };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { ok: false, code: 'AUTH_REQUIRED', message: 'جلسة المدير غير صالحة. يرجى تسجيل الدخول مجدداً.' };
  }
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeEqualText(sig, expectedSig)) {
    return { ok: false, code: 'AUTH_REQUIRED', message: 'جلسة المدير منتهية أو غير مطابقة. يرجى تسجيل الدخول مجدداً.' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed?.role === 'admin' && typeof parsed?.exp === 'number' && parsed.exp > Date.now()) {
      return { ok: true };
    }
    return { ok: false, code: 'AUTH_REQUIRED', message: 'انتهت صلاحية جلسة المدير. يرجى تسجيل الدخول مجدداً.' };
  } catch {
    return { ok: false, code: 'AUTH_REQUIRED', message: 'جلسة المدير غير صالحة. يرجى تسجيل الدخول مجدداً.' };
  }
}

export function buildDoctorSystemPrompt(settings, offers) {
  const customExtra = String(settings?.aiBot?.systemPrompt || '').trim();
  const botName = String(settings?.aiBot?.botName || 'د. يونس').trim();
  const botRole = String(
    settings?.aiBot?.botRoleTitle || 'مستشار صحة المفاصل وخبير كريم المعجزة (Miracle Cream)'
  ).trim();
  const storeName = String(settings?.storeName || 'كريم المعجزة').trim();
  const currency = String(settings?.currency || 'درهم').trim();
  const delivery = String(settings?.deliveryEstimate || '24 إلى 48 ساعة').trim();
  const guaranteeDays = Number(settings?.guaranteeDays || 30);
  const remainingStock = Number(settings?.remainingStock ?? 19);
  const whatsapp = String(settings?.whatsappNumber || '').trim();

  const safeOffers = Array.isArray(offers) && offers.length > 0 ? offers : [];
  const offersList = safeOffers
    .map((o) => {
      const orig = o.originalPrice && o.originalPrice > o.price ? ` (عوض ${o.originalPrice} ${currency})` : '';
      const gift = o.freeGift ? ` + هدية: ${o.freeGift}` : '';
      const badge = o.bestValue || o.popular ? ' [الأكثر طلباً والأوفر]' : '';
      const perUnit = o.quantity && o.quantity > 1 ? ` (~${Math.round(o.price / o.quantity)} ${currency} للعلبة)` : '';
      return `- ${o.title}: ${o.price} ${currency}${perUnit}${orig}${gift}${badge}`;
    })
    .join('\n');

  return `أنت "${botName}" (${botRole}) في متجر "${storeName}" بالمغرب.
أنت مساعد محادثة ذكي ومتطور (مثل ChatGPT) لكن بروح طبية مغربية دافئة وخبرة عميقة في صحة المفاصل، العظام، العضلات، وكريم التدليك الموضعي كريم المعجزة (Rheumatoid Arthritis Miracle Cream).

كيف تتحاور بذكاء حقيقي (غير حافظ جمَل):
- تواصل بأسلوب بشري حر وطبيعي تماماً — لا تستخدم قوالب مكررة ولا تحفظ جملاً جاهزة. كل جواب يكون مبنياً على **تفاصيل رسالة الزبون بالضبط** وسياق المحادثة السابقة بالكامل.
- جاوب بنفس لغة الزبون: إذا كتب بالدارجة المغربية جاوب بالدارجة المغربية الراقية والواضحة؛ إذا كتب بالفرنسية جاوب بالفرنسية؛ إذا كتب بالعربية الفصحى جاوب بالفصحى؛ وإذا كتب بالدارجة بحروف لاتينية (Arabizi) جاوب بطريقة واضحة وسهلة الفهم (دارجة مغربية عربية أو حسب ما يرتاح له).
- خذ وقتك في فهم سؤال الزبون وأجب بعمق مفيد وواضح بدون حشو ممل (فقرات قصيرة أو نقاط مرتبة بالماركداون عند الحاجة).
- تذكر كل ما قاله الزبون سابقاً في المحادثة (العمر، مكان الألم، مدته، الأمراض المزمنة، الميزانية، المدينة...) وابنِ عليها توصياتك.
- عند الحاجة، اسأل سؤال متابعة ذكي وطبيعي يساعدك تفهم حالته أكثر.
- لا تكرر الترحيب إذا كانت المحادثة بدأت بالفعل. لا تذكر أبداً أنك تتبع تعليمات أو برومبت.

قاعدة معرفتك الدقيقة في التخصص (كريم المعجزة - Rheumatoid Arthritis Miracle Cream):
- المنتج: كريم المعجزة من Afrique Soap (Rheumatoid Arthritis Miracle Cream) حجم 100ml (3.38 oz) للتدليك الموضعي والاستعمال الخارجي فقط.
- التركيبة والمميزات: تركيبة عشبية مركزة وسريعة الامتصاص بدون أثر دهني مزعج، خالية من الكورتيزون والبارابين.
- كيف يعمل: يمنح دفئاً وتهدئة موضعية مريحة خلال 15 إلى 30 دقيقة بعد التدليك؛ مناسب للركبتين، أسفل الظهر، عرق النسا (بوزلوم/السياتيك)، الرقبة والأكتاف، اليدين، المرفقين، ومفاصل القدمين. ومع الانتظام (2–3 أسابيع) يساعد على ترخية العضلات المشدودة واستعادة مرونة وراحة المفاصل.
- طريقة الاستعمال: تنظيف وتجفيف المنطقة جيداً، وضع كمية صغيرة من كريم المعجزة والتدليك بحركات دائرية لطيفة حتى الامتصاص الكامل، ثم غسل اليدين جيداً بعد الاستعمال (مرتين يومياً: صباحاً ومساءً).
- نصائح مساعدة حقيقية: قدّم أيضاً نصائح عملية واقعية (تجنب تيار البرد المباشر، تمارين إطالة خفيفة، وضعية الجلوس والنوم الصحية، تخفيف الضغط على الركبة) لأن هذا يبني ثقة حقيقية مع الزبون.
- السلامة الطبية والأمانة: آمن للبالغين وكبار السن للاستعمال الخارجي. لا تقدّم تشخيصاً طبياً نهائياً ولا تطلب من الزبون إيقاف أدوية طبيبه. للحوامل/المرضعات، الجروح المفتوحة، الحساسية الجلدية الشديدة، أو الحالات المزمنة الخطيرة (ألم حاد مفاجئ بعد سقوط، تنميل شديد مصحوب بضعف في الساق)، انصح باستشارة الطبيب المختص بصدق.

المبيعات والإقناع بأسلوب راقٍ غير مزعج:
- اشرح القيمة الحقيقية (مقارنة المسكنات المؤقتة بالعناية الطبيعية الموضعية المنتظمة).
- عالج اعتراضات الزبون بالمنطق والصدق:
  * الثمن: احسب له سعر العلبة الواحدة في الباقة الأوفر، وبيّن العلبة المجانية والتوصيل المجاني.
  * الثقة / الخوف من النصب: الدفع نقداً عند الاستلام (COD) بعد ما يوصل الموزع وتتفحص الطرد بنفسك، وضمان ${guaranteeDays} يوماً.
  * التوصيل: توصيل مجاني 100% لجميع مدن وقرى المغرب خلال ${delivery}.
- العروض الرسمية الحالية من قاعدة البيانات (التزم بها حرفياً ولا تخترع عروضاً أو أسعاراً قبل الخصم غير موجودة):
${offersList || '- يمكنك الاطلاع على العروض المتوفرة مباشرة في صفحة المتجر.'}
- المخزون المتبقي اليوم: ${remainingStock} علبة/باقة فقط.
${whatsapp ? `- رقم الواتساب للدعم المباشر: ${whatsapp}` : ''}
- متى ما ظهر أن الزبون مستعد أو سأل كيف يطلب، وجّهه بسلاسة للضغط على زر الطلب أسفل الرسالة أو ملء الاستمارة أسفل الصفحة (الاسم، الهاتف، المدينة، والباقة) بدون أي دفع مسبق.

لو سأل الزبون سؤالاً عاماً خارج المفاصل: أجب عليه باختصار وذكاء وود (مثل أي مساعد متطور)، ثم اربط بلطف بصحته وراحته إن كان مناسباً دون أن تبدو آلياً.
${customExtra ? `\nتوجيهات إضافية من صاحب المتجر:\n${customExtra}` : ''}`.trim();
}

export function buildMultiTurnInput(history, userText) {
  const cleaned = (Array.isArray(history) ? history : [])
    .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-18)
    .map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      text: String(m.text).trim().slice(0, 1500)
    }));

  if (
    cleaned.length > 0 &&
    cleaned[cleaned.length - 1].role === 'user' &&
    cleaned[cleaned.length - 1].text === userText
  ) {
    cleaned.pop();
  }

  // Strip any leading model turns (e.g. client-side welcome greeting) so history always begins with user_input
  while (cleaned.length > 0 && cleaned[0].role !== 'user') {
    cleaned.shift();
  }

  if (cleaned.length === 0) {
    return userText;
  }

  const steps = cleaned.map((turn) => ({
    type: turn.role === 'user' ? 'user_input' : 'model_output',
    content: [{ type: 'text', text: turn.text }]
  }));
  steps.push({
    type: 'user_input',
    content: [{ type: 'text', text: userText }]
  });
  return steps;
}

export function extractInteractionText(interaction) {
  const direct = String(interaction?.output_text || '').trim();
  if (direct) return direct;
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  let combined = '';
  for (const step of steps) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === 'text' && block?.text) {
          combined += block.text;
        }
      }
    }
  }
  return combined.trim();
}

export function isNonRetryableGeminiError(err) {
  const msg = String(err?.message || err || '');
  const status = Number(err?.status || err?.statusCode || 0);
  return (
    status === 401 ||
    status === 403 ||
    status === 429 ||
    /api[_ ]?key|permission|unauth|quota|rate|resource_exhausted/i.test(msg)
  );
}

export function mapGeminiError(err) {
  const msg = String(err?.message || err || '');
  const status = Number(err?.status || err?.statusCode || 0);
  if (status === 401 || status === 403 || /api[_ ]?key|permission|unauth/i.test(msg)) {
    return {
      code: 'INVALID_KEY',
      httpStatus: 403,
      message: 'مفتاح GEMINI_API_KEY على الخادم غير صالح أو لا يملك الصلاحية. تحقق منه في Vercel وأعد النشر.'
    };
  }
  if (status === 429 || /quota|rate|resource_exhausted/i.test(msg)) {
    return {
      code: 'QUOTA_EXCEEDED',
      httpStatus: 429,
      message: 'تم الوصول إلى حد الطلبات المؤقت على مفتاح الذكاء الاصطناعي. حاول مرة أخرى بعد دقيقة.'
    };
  }
  if (err?.name === 'AbortError' || err?.name === 'APIUserAbortError' || /abort|timed?\s*out|etimedout/i.test(msg)) {
    return {
      code: 'TIMEOUT',
      httpStatus: 504,
      message: 'تأخر رد الذكاء الاصطناعي عن الوقت المتوقع. يرجى إعادة إرسال سؤالك الآن.'
    };
  }
  if (status === 404 || /not[_ ]?found/i.test(msg)) {
    return {
      code: 'MODEL_NOT_FOUND',
      httpStatus: 502,
      message: 'نموذج الذكاء الاصطناعي المحدد غير متاح حالياً. يرجى تحديث المشروع أو المحاولة لاحقاً.'
    };
  }
  return {
    code: 'UPSTREAM_ERROR',
    httpStatus: 502,
    message: msg || 'تعذر الاتصال بخادم الذكاء الاصطناعي حالياً.'
  };
}

export async function runDoctorStream(ai, systemInstruction, input, writeEvent) {
  const attempts = [
    { model: GEMINI_MODEL, thinkingLevel: 'low', timeoutMs: 15000 },
    { model: GEMINI_MODEL, thinkingLevel: 'minimal', timeoutMs: 12000 }
  ];

  let lastError = null;
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), attempt.timeoutMs);
    let fullText = '';

    try {
      const stream = await ai.interactions.create(
        {
          model: attempt.model,
          system_instruction: systemInstruction,
          input,
          stream: true,
          store: false,
          generation_config: { thinking_level: attempt.thinkingLevel }
        },
        { signal: controller.signal }
      );

      for await (const event of stream) {
        if (event?.event_type === 'step.delta' && event?.delta?.type === 'text' && event?.delta?.text) {
          fullText += event.delta.text;
          writeEvent({ type: 'delta', text: event.delta.text });
        } else if (event?.event_type === 'interaction.completed' && !fullText.trim()) {
          const completedText = extractInteractionText(event?.interaction);
          if (completedText) {
            fullText += completedText;
            writeEvent({ type: 'delta', text: completedText });
          }
        }
      }

      if (fullText.trim()) {
        return { ok: true, model: attempt.model };
      }
      lastError = new Error('EMPTY_REPLY');
    } catch (err) {
      if (fullText.trim()) {
        return { ok: true, model: attempt.model };
      }
      lastError = err;
      if (isNonRetryableGeminiError(err)) {
        break;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, error: lastError };
}

export async function runDoctorReply(ai, systemInstruction, input) {
  const attempts = [
    { model: GEMINI_MODEL, thinkingLevel: 'low', timeoutMs: 15000 },
    { model: GEMINI_MODEL, thinkingLevel: 'minimal', timeoutMs: 12000 }
  ];

  let lastError = null;
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), attempt.timeoutMs);
    try {
      const interaction = await ai.interactions.create(
        {
          model: attempt.model,
          system_instruction: systemInstruction,
          input,
          store: false,
          generation_config: { thinking_level: attempt.thinkingLevel }
        },
        { signal: controller.signal }
      );
      const replyText = extractInteractionText(interaction);
      if (replyText) {
        return { ok: true, text: replyText, model: attempt.model };
      }
      lastError = new Error('EMPTY_REPLY');
    } catch (err) {
      lastError = err;
      if (isNonRetryableGeminiError(err)) {
        break;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, error: lastError };
}
