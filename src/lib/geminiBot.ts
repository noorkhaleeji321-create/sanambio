import { StoreSettings, ProductOffer } from '../types/store';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  actionOfferId?: string;
  suggestedAction?: 'order_now' | 'view_offers' | 'view_video' | 'whatsapp';
  source?: 'gemini' | 'error';
  errorCode?: string;
  isStreaming?: boolean;
}

function getPrimaryOfferId(offers: ProductOffer[]): string {
  const safe = Array.isArray(offers) ? offers : [];
  const primary = safe.find((o) => o.bestValue) || safe.find((o) => o.popular) || safe[0];
  return primary?.id || 'offer-3';
}

function buildPayload(userText: string, history: ChatMessage[], settings: StoreSettings, offers: ProductOffer[]) {
  return {
    userText,
    history: history
      .filter((m) => m.source !== 'error' && !m.isStreaming && m.text.trim().length > 0)
      .slice(-20)
      .map((m) => ({ sender: m.sender, text: m.text })),
    settings: {
      storeName: settings.storeName,
      currency: settings.currency,
      deliveryEstimate: settings.deliveryEstimate,
      guaranteeDays: settings.guaranteeDays,
      remainingStock: settings.remainingStock,
      whatsappNumber: settings.whatsappNumber,
      aiBot: settings.aiBot
    },
    offers: offers.map((o) => ({
      id: o.id,
      title: o.title,
      price: o.price,
      originalPrice: o.originalPrice,
      quantity: o.quantity,
      discountPercentage: o.discountPercentage,
      popular: o.popular,
      bestValue: o.bestValue,
      freeGift: o.freeGift
    }))
  };
}

export async function testGeminiServerConnection(
  adminToken: string | null
): Promise<{ success: boolean; code?: string; message: string }> {
  if (!adminToken) {
    return { success: false, message: 'يرجى تسجيل الدخول كمدير أولاً لاختبار اتصال الذكاء الاصطناعي.' };
  }
  try {
    const resp = await fetch('/api/ai/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      }
    });
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        success: false,
        code: `NON_JSON_${resp.status}`,
        message: `الخادم لم يرجع استجابة JSON صالحة (HTTP ${resp.status} على /api/ai/test). تأكد من إعادة نشر المشروع على Vercel.`
      };
    }
    const data = await resp.json();
    return {
      success: Boolean(data?.success),
      code: data?.code,
      message: data?.message || 'تعذر التحقق من اتصال الذكاء الاصطناعي.'
    };
  } catch (err: any) {
    return {
      success: false,
      code: 'NETWORK_ERROR',
      message: `تعذر الوصول إلى نقطة الفحص على الخادم: ${err?.message || 'خطأ في الشبكة'}`
    };
  }
}

export async function streamChatMessageFromGemini(
  userText: string,
  history: ChatMessage[],
  settings: StoreSettings,
  offers: ProductOffer[],
  onDelta: (accumulatedText: string) => void
): Promise<ChatMessage> {
  const actionOfferId = getPrimaryOfferId(offers);
  const payload = JSON.stringify(buildPayload(userText, history, settings, offers));
  const nowTime = () => new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' });
  const diag: string[] = [];

  // 1. Try real ChatGPT-like SSE streaming endpoint first
  try {
    const resp = await fetch('/api/ai/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: payload
    });

    const contentType = resp.headers.get('content-type') || '';

    if (!resp.ok) {
      if (contentType.includes('application/json')) {
        const errData = await resp.json().catch(() => ({}));
        return {
          id: 'bot-err-' + Date.now(),
          sender: 'bot',
          text:
            errData?.error ||
            'الذكاء الاصطناعي المباشر غير متاح حالياً. تأكد من إضافة GEMINI_API_KEY في إعدادات Vercel ثم إعادة النشر.',
          timestamp: nowTime(),
          actionOfferId,
          suggestedAction: 'whatsapp',
          source: 'error',
          errorCode: errData?.code || `HTTP_${resp.status}`
        };
      }
      diag.push(`stream:${resp.status}`);
      // If streaming route is missing on an older deployment, fall through to /api/ai/chat
    } else if (contentType.includes('text/event-stream') && resp.body) {
      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulated = '';
      let streamError: { code?: string; message: string } | null = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';

        for (const frame of frames) {
          const line = frame
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;
          try {
            const evt = JSON.parse(line.slice(6));
            if (evt.type === 'delta' && evt.text) {
              accumulated += evt.text;
              onDelta(accumulated);
            } else if (evt.type === 'error') {
              streamError = { code: evt.code, message: evt.message || 'حدث خطأ أثناء توليد الرد.' };
            }
          } catch {}
        }
      }

      if (accumulated.trim()) {
        return {
          id: 'bot-' + Date.now(),
          sender: 'bot',
          text: accumulated.trim(),
          timestamp: nowTime(),
          actionOfferId,
          suggestedAction: 'order_now',
          source: 'gemini'
        };
      }

      if (streamError) {
        return {
          id: 'bot-err-' + Date.now(),
          sender: 'bot',
          text: streamError.message,
          timestamp: nowTime(),
          actionOfferId,
          suggestedAction: 'whatsapp',
          source: 'error',
          errorCode: streamError.code
        };
      }
      diag.push('stream:empty');
    } else {
      diag.push(`stream:${resp.status || 'bad-ct'}`);
    }
  } catch {
    diag.push('stream:net');
    // Try standard JSON endpoint as backup
  }

  // 2. Fallback to standard non-streaming real Gemini endpoint (/api/ai/chat) — NO fake canned responses!
  try {
    const resp = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload
    });
    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await resp.json();
      if (resp.ok && data?.text) {
        return {
          id: 'bot-' + Date.now(),
          sender: 'bot',
          text: String(data.text),
          timestamp: nowTime(),
          actionOfferId,
          suggestedAction: 'order_now',
          source: 'gemini'
        };
      }
      return {
        id: 'bot-err-' + Date.now(),
        sender: 'bot',
        text:
          data?.error ||
          'الذكاء الاصطناعي المباشر غير مفعّل بعد على الخادم. أضف GEMINI_API_KEY في Vercel ثم اضغط Redeploy.',
        timestamp: nowTime(),
        actionOfferId,
        suggestedAction: 'whatsapp',
        source: 'error',
        errorCode: data?.code || `HTTP_${resp.status}`
      };
    }
    diag.push(`chat:${resp.status}`);
  } catch {
    diag.push('chat:net');
  }

  const diagSuffix = diag.length > 0 ? ` (${diag.join(', ')})` : '';
  return {
    id: 'bot-err-' + Date.now(),
    sender: 'bot',
    text: `تعذر الاتصال بخادم الذكاء الاصطناعي حالياً${diagSuffix}. تأكد من إعادة نشر المشروع على Vercel أو تواصل معنا مباشرة عبر الواتساب.`,
    timestamp: nowTime(),
    actionOfferId,
    suggestedAction: 'whatsapp',
    source: 'error',
    errorCode: diag[diag.length - 1] || 'NETWORK_ERROR'
  };
}
