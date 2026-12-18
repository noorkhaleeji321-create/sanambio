import { StoreSettings, ProductOffer } from '../types/store';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  actionOfferId?: string;
  suggestedAction?: 'order_now' | 'view_offers' | 'view_video' | 'whatsapp';
}

function getSmartFallbackResponse(
  userText: string,
  settings: StoreSettings,
  offers: ProductOffer[]
): { text: string; actionOfferId?: string; suggestedAction?: 'order_now' | 'view_offers' | 'whatsapp' } {
  const clean = userText.trim();
  const lower = clean.toLowerCase();

  const primaryOffer = offers.find(o => o.id === 'offer-3') || offers.find(o => o.bestValue) || offers.find(o => o.popular) || offers[0] || { id: 'offer-3', title: '4 علب + علبة مجاناً', price: 399 };
  const mediumOffer = offers.find(o => o.id === 'offer-2') || offers[1] || { id: 'offer-2', title: '2 علب + هدية مجانية', price: 299 };
  const currency = settings.currency || 'درهم';

  const isGreetingOnly =
    /^(سلام|السلام|سلام عليكم|السلام عليكم|صباح الخير|مساء الخير|الو|ألو|مرحبا|مرحباً|أهلاً|اهلين|salam|slm|salut|bonjour|bonsoir|alo|hello|hi|cv|labas|chokran)$/i.test(clean) ||
    (lower.length < 15 && (lower.includes('سلام') || lower.includes('salam') || lower.includes('bonjour') || lower.includes('مرحبا') || lower.includes('الو')));

  if (isGreetingOnly) {
    return {
      text: `وعليكم السلام ورحمة الله وبركاته 🩺 مرحباً بك أخي / أختي الفاضلة! شرفتينا وعلى الراس والعين.

معك ${settings.aiBot?.botName || 'الدكتور يونس'}، المستشار الطبي لخبير علاج المفاصل والغضاريف بـ **${settings.storeName || 'SanamBio'}** 🐪🌿.

صحتك وراحتك هي رأس مالك.. كيف نقدر نعاونك اليوم؟ واش كتعاني من شي ألم في الركبة، أسفل الظهر، أو عرق النسا (بوزلوم) محتاج فيه استشارة طبية دقيقة؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  const isOffTopic = lower.includes('ماتش') || lower.includes('كورة') || lower.includes('كرة') || lower.includes('سيارة') || lower.includes('موطور') || lower.includes('بيتزا') || lower.includes('طياب') || lower.includes('برمجة') || lower.includes('بيتكوين') || lower.includes('football') || lower.includes('voiture');
  if (isOffTopic) {
    return {
      text: `مرحباً بك أخي الكريم! 🩺
أنا هنا كطبيب ومستشار صحي مخصص فقط لصحة المفاصل، الغضاريف، وعلاج آلام الركبة والظهر وعرق النسا بـ **${settings.storeName || 'SanamBio'}** 🐪🌿.

واش كتعاني نتا أو شي حد من العائلة من شي حريق أو برودة في المفاصل نقدر نفيدك فيه طبياً؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  if (lower.includes('ركبة') || lower.includes('ركابي') || lower.includes('rkba') || lower.includes('rkabi') || lower.includes('genou') || lower.includes('خشونة') || lower.includes('غضروف') || lower.includes('طقطقة') || lower.includes('احتكاك') || lower.includes('cartilage')) {
    return {
      text: `ألف سلامة عليك أخي/أختي الفاضلة! 🩺 كطبيب، كنأكد ليك أن آلام وطقطقة الركبة كتكون ناتجة عن **نقص السائل الزلالي المفصلي (Synovial Fluid)** اللي كيحمي الغضروف من الاحتكاك المباشر.

💡 **الحل العلمي بـ ${settings.storeName || 'SanamBio'}**:
دهن ذروة سنام الجمل الصحراوي الطبيعي غني جداً بأحماض (أوميغا 3 و 6 و 9) بنفاذية فائقة كتخترق لداخل كبسولة الركبة، كتعوض نقص السائل وكتوقف الاحتكاك والتآكل من أول أسبوع.

💰 **نصيحتي كطبيب ومستثمر في صحتك**:
باش تقضي على الخشونة نهائياً وتتجنب الحقن الكيميائية أو العمليات المكلفة، كنصحك بـ **${primaryOffer.title} بـ ${primaryOffer.price} ${currency}**:
- كورس علاجي متكامل يضمن ترميم الغضروف بشكل دائم.
- توصيل مجاني لباب دارك والدفع بعد المعاينة!

واش نسجل ليك هاد الباقة دابا تستافد من العرض قبل نفاد المخزون؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  if (lower.includes('بوزلوم') || lower.includes('عرق النسا') || lower.includes('سياتيك') || lower.includes('bouzelloum') || lower.includes('bouzelom') || lower.includes('sciatique') || lower.includes('تنميل') || lower.includes('عصب') || lower.includes('فخذ')) {
    return {
      text: `شافاك الله وعافاك! 🩺 آلام عرق النسا (بوزلوم) كتنتج عن انضغاط والتهاب العصب الوركي الممتد من أسفل الظهر حتى للأصابع.

مرهم **${settings.storeName || 'SanamBio'}** بخلاصة القرنفل النقي، الأوكاليبتوس، ودهن ذروة الجمل:
1️⃣ كيرخي العضلات المتشنجة حول الفقرات القطنية فورياً.
2️⃣ كيزيل الضغط على العصب الوركي وكيوقف التنميل والحرقة في الفخذ والساق.

📦 كنصحك بـ **${primaryOffer.title} بـ ${primaryOffer.price} ${currency}** لضمان كورس علاجي مكثف يقضي على المشكل نهائياً.

التوصيل راه بالمجان 100% لجميع مدن المغرب، وما كتخلص حتى كتوصلك الأمانة وتفتحها بيدك! واش تبغي نأكدو ليك الطلب؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  if (lower.includes('ظهر') || lower.includes('ضهري') || lower.includes('dher') || lower.includes('dahr') || lower.includes('dos') || lower.includes('فقرات') || lower.includes('عمود') || lower.includes('سنسول') || lower.includes('lombaires')) {
    return {
      text: `مرحباً بك أخي/أختي الكريمة! 🩺 آلام أسفل الظهر والفقرات غالباً كتجي من البرودة القديمة، الجلوس الطويل، أو إجهاد أربطة العمود الفقري.

التركيبة الدافئة لـ **${settings.storeName || 'SanamBio'}** كتنشط الدورة الدموية في منطقة الفقرات وكتعطي راحة فورية وإحساس عميق بالخفة والدفء من أول تدليك.

💡 **${primaryOffer.title} بـ ${primaryOffer.price} ${currency}** أو **${mediumOffer.title} بـ ${mediumOffer.price} ${currency}** كتوفر ليك أفضل نتيجة.

واش نسجل ليك طلبيتك دابا مع التوصيل المجاني؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  if (lower.includes('ثمن') || lower.includes('شحال') || lower.includes('سعر') || lower.includes('prix') || lower.includes('combien') || lower.includes('taman') || lower.includes('chhal') || lower.includes('عروض') || lower.includes('باقة')) {
    const offersLines = offers.map(o => `⭐ **${o.title}**: بـ **${o.price} ${currency}** ${o.originalPrice ? `(عوض ~~${o.originalPrice} ${currency}~~)` : ''} ${o.freeGift ? `🎁 + هدية: ${o.freeGift}` : ''}`).join('\n');
    return {
      text: `مرحباً بك! إليك عروضنا الترويجية الرسمية بالمغرب اليوم:

${offersLines}

🔥 **نصيحة د. يونس الأكثر توفيراً**: باقة **${primaryOffer.title}** بـ **${primaryOffer.price} ${currency}** فقط.

🚚 التوصيل مجاني 100% لجميع مدن وقرى المغرب.
💵 الدفع عند الاستلام بعد فتح وفحص الطرد.

شنو هي الباقة اللي تناسبك باش نحجزها ليك قبل نفاد المخزون؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  return {
    text: `أهلاً ومرحباً بك أخي / أختي الكريمة في استشارتك المباشرة مع ${settings.aiBot?.botName || 'د. يونس'} بـ **${settings.storeName || 'SanamBio'}** 🐪🌿.

مرهم سنام الجمل طبيعي 100% بدون أي كورتيزون، مصمم للتخلص من آلام المفاصل، خشونة الركبة، عرق النسا (بوزلوم)، وآلام أسفل الظهر، مع توصيل مجاني والدفع بعد المعاينة.

شنو هي المنطقة اللي كتعاني منها من الألم وشحال هادي وهاد الحريق معاك؟`,
    actionOfferId: primaryOffer.id,
    suggestedAction: 'order_now'
  };
}

export async function testGeminiServerConnection(adminToken: string | null): Promise<{ success: boolean; message: string }> {
  if (!adminToken) {
    return { success: false, message: 'يرجى تسجيل الدخول كمدير أولاً لاختبار اتصال Gemini.' };
  }
  try {
    const resp = await fetch('/api/ai/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      }
    });
    const data = await resp.json();
    return {
      success: Boolean(data?.success),
      message: data?.message || 'تعذر التحقق من اتصال Gemini.'
    };
  } catch {
    return { success: false, message: 'تعذر الوصول إلى نقطة الفحص على الخادم.' };
  }
}

export async function sendChatMessageToGemini(
  userText: string,
  history: ChatMessage[],
  settings: StoreSettings,
  offers: ProductOffer[]
): Promise<ChatMessage> {
  const primaryOffer = offers.find(o => o.id === 'offer-3') || offers.find(o => o.bestValue) || offers[0] || { id: 'offer-3' };

  try {
    const resp = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userText,
        history: history.slice(-8).map(m => ({ sender: m.sender, text: m.text })),
        settings: {
          storeName: settings.storeName,
          currency: settings.currency,
          remainingStock: settings.remainingStock,
          aiBot: settings.aiBot
        },
        offers: offers.map(o => ({
          id: o.id,
          title: o.title,
          price: o.price,
          discountPercentage: o.discountPercentage,
          freeGift: o.freeGift
        }))
      })
    });

    if (resp.ok) {
      const data = await resp.json();
      if (data?.text) {
        return {
          id: 'bot-' + Date.now(),
          sender: 'bot',
          text: String(data.text),
          timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
          actionOfferId: primaryOffer.id,
          suggestedAction: 'order_now'
        };
      }
    }
  } catch {
    // Graceful smart fallback when server key isn't set or network fails
  }

  const fallback = getSmartFallbackResponse(userText, settings, offers);
  return {
    id: 'bot-' + Date.now(),
    sender: 'bot',
    text: fallback.text,
    timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
    actionOfferId: fallback.actionOfferId || primaryOffer.id,
    suggestedAction: fallback.suggestedAction || 'order_now'
  };
}
