import { StoreSettings, ProductOffer } from '../types/store';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  actionOfferId?: string;
  suggestedAction?: 'order_now' | 'view_offers' | 'view_video' | 'whatsapp';
  source?: 'gemini' | 'smart_guide';
}

function resolveOffers(offers: ProductOffer[]) {
  const safe = Array.isArray(offers) && offers.length > 0 ? offers : [];
  const primaryOffer =
    safe.find((o) => o.bestValue) ||
    safe.find((o) => o.popular) ||
    safe[safe.length - 1] || {
      id: 'offer-3',
      title: '5 علب + علبة مجاناً (6 علب)',
      price: 199,
      originalPrice: 299,
      quantity: 6,
      discountPercentage: 33,
      popular: true,
      bestValue: true,
      freeShipping: true
    };
  const mediumOffer = safe.find((o) => !o.bestValue && o.id !== safe[0]?.id) || safe[1] || primaryOffer;
  const starterOffer = safe[0] || primaryOffer;
  return { safe, primaryOffer, mediumOffer, starterOffer };
}

function formatOffersList(offers: ProductOffer[], currency: string): string {
  return offers
    .map((o) => {
      const orig = o.originalPrice && o.originalPrice > o.price ? ` (عوض ${o.originalPrice} ${currency})` : '';
      const gift = o.freeGift ? ` — ${o.freeGift}` : '';
      const tag = o.bestValue || o.popular ? ' [الأوفر والأكثر طلباً]' : '';
      return `• ${o.title}: ${o.price} ${currency}${orig}${gift}${tag}`;
    })
    .join('\n');
}

function getSmartFallbackResponse(
  userText: string,
  history: ChatMessage[],
  settings: StoreSettings,
  offers: ProductOffer[]
): { text: string; actionOfferId?: string; suggestedAction?: 'order_now' | 'view_offers' | 'whatsapp' } {
  const clean = userText.trim();
  const lower = clean.toLowerCase();
  const botName = settings.aiBot?.botName || 'د. يونس';
  const storeName = settings.storeName || 'SanamBio';
  const currency = settings.currency || 'درهم';
  const delivery = settings.deliveryEstimate || '24 إلى 48 ساعة';
  const guaranteeDays = settings.guaranteeDays || 30;
  const { safe, primaryOffer, mediumOffer, starterOffer } = resolveOffers(offers);
  const perJarBest =
    primaryOffer.quantity && primaryOffer.quantity > 0
      ? Math.round(primaryOffer.price / primaryOffer.quantity)
      : primaryOffer.price;

  const alreadyMentionedPain = history.some((m) => {
    const t = m.text.toLowerCase();
    return (
      m.sender === 'user' &&
      /(ركب|بوزلوم|نس[اأ]|سياتيك|ظهر|ضهر|رقب|كتف|روماتيزم|يدين|رجل)/.test(t)
    );
  });

  // 1. Greetings
  if (
    /^(سلام|السلام|سلام عليكم|السلام عليكم|صباح الخير|مساء الخير|الو|ألو|مرحبا|مرحباً|أهلاً|اهلين|salam|slm|salut|bonjour|bonsoir|alo|hello|hi|cv|labas)$/i.test(
      clean
    )
  ) {
    return {
      text: `وعليكم السلام ورحمة الله وبركاته! مرحباً بك مع ${botName}، مستشارك في دهن سنام الجمل ${storeName}.

قولي بصراحة: فين كتحس بالألم دابا (الركبة، أسفل الظهر، بوزلوم، الرقبة، ولا اليدين) وشحال هادي وهو معاك؟ نجاوبك مباشرة ونقولك واش الكورس اللي يناسبك.`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 2. Thanks / Goodbye
  if (/(شكرا|شكراً|بارك الله|يعطيك الصحة|chokran|merci|lah yhfdk|allah yrhm)/i.test(lower)) {
    return {
      text: `بكل فرح، الله يشافيك ويعافيك! إذا بغيتي تدوز الطلب ديالك دابا أو تسولني على شي عرض آخر، أنا هنا معاك.

تذكر أن العرض الحالي فيه توصيل مجاني والدفع فقط عند الاستلام بعد ما تفحص الطرد بيدك.`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 3. Ready to order / How to order
  if (
    /(بغيت نطلب|نطلب|أطلب|ندوز طلب|كوموند|commander|order|bghit ntlb|bghit nchri|نشري|شري|ارسل لي|صيفط|سجل|خذيت|نعم|واخا|موافق|oui|d'accord)/i.test(
      lower
    )
  ) {
    return {
      text: `على الراس والعين! التسجيل ساهل وما كياخدش أكثر من 20 ثانية:

1. اضغط على زر الطلب أسفل هاد الرسالة (باقة ${primaryOffer.title} بـ ${primaryOffer.price} ${currency} الأوفر ليك، وتقدر تبدلها فأي باقة بغيتي).
2. عمّر غير الاسم، رقم الهاتف، والمدينة.
3. ما كتخلص حتى درهم دابا — حتى يوصلك الموزع وتفحص الطرد بنفسك!

بغيتي نختارلك باقة ${primaryOffer.title} ولا باقة أصغر؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 4. Objection: Price too high / Discount
  if (/(غالي|تخفيض|برومو|نقص|ثمن كبير|ghali|cher|promo|remise|discount|solde)/i.test(lower)) {
    return {
      text: `كنفهمك مزيان! داكشي علاش درنا باقات فيها علب مجانية باش يطيح عليك الثمن رخيص بزاف:

• في باقة ${primaryOffer.title} (${primaryOffer.price} ${currency}) كيطيح عليك كل دهن تقريباً بـ ${perJarBest} ${currency} فقط!
• زائد توصيل مجاني لجميع المدن (${delivery}) + الدفع عند الاستلام.

وبدون ما تشري علبة وحدة غالية، كتضمن كورس كامل وكتوفر بزاف.`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 5. Prices & Offers
  if (/(ثمن|شحال|سعر|عروض|عرض|باقة|prix|combien|taman|chhal|pack|offer)/i.test(lower)) {
    const lines = safe.length > 0 ? formatOffersList(safe, currency) : `• ${primaryOffer.title}: ${primaryOffer.price} ${currency}`;
    return {
      text: `هادي هي العروض الرسمية المتوفرة اليوم فالمغرب:

${lines}

الباقة اللي كيختاروها أغلب الزبناء هي **${primaryOffer.title} بـ ${primaryOffer.price} ${currency}** لأن فيها أكبر توفير وكتغطي كورس كامل.

التوصيل مجاني لجميع المدن والدفع عند الاستلام بعد المعاينة. شمن باقة بغيتي نسجلو لك؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 6. Delivery / Payment / COD / Trust
  if (
    /(توصيل|شحن|مدينة|فاس|كازا|رباط|مراكش|طنجة|أكادير|اكادير|وجدة|مكناس|دفع|الاستلام|ضمان|موثوق|نصب|حقيقي|واش بصح|livraison|cod|ville|garantie|confiance)/i.test(
      lower
    )
  ) {
    return {
      text: `اطمئن تماماً، عندك 3 ضمانات كاملة:

• التوصيل مجاني 100% لجميع مدن وقرى المغرب خلال ${delivery}.
• الدفع نقداً عند الاستلام فقط — كتفتح الطرد وتتأكد من العلبة والجودة عاد كتخلص للموزع.
• ضمان استبدال أو استرجاع لمدة ${guaranteeDays} يوماً.

أنت فين مدينة كاينة/كاين؟ نقدر نأكد لك المدة التقريبية للتوصيل.`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 7. Ingredients / Natural / Safety / Side effects / Pregnancy / Diabetes
  if (
    /(مكونات|طبيعي|كورتيزون|كيماوي|آثار|اضرار|أضرار|جانبية|حامل|مرضع|سكر|سكري|ضغط|حساسية|أصلي|مضمون|ingred|naturel|effet|diabet|enceinte|original)/i.test(
      lower
    )
  ) {
    return {
      text: `دهن ${storeName} طبيعي 100% للاستعمال الخارجي فقط، وخالٍ تماماً من الكورتيزون والبارابين:

• شحم ذروة سنام الجمل الصحراوي (غني بأوميغا 3 و6 و9).
• زيوت دافئة طبيعية (الأوكالبتوس، إكليل الجبل، القرنفل، وفيتامين E).

آمن للبالغين وكبار السن، وبالنسبة للحوامل/المرضعات أو اللي عندهم جروح مفتوحة أو أمراض مزمنة شديدة كننصحو يسولوا طبيبهم قبل الاستعمال كإجراء احتياطي.
فين كتحس بالألم بالضبط؟`,
      actionOfferId: mediumOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 8. Usage / How to apply / Results duration
  if (/(طريقة|استعمال|كيفاش|كندير|وقت|متى|نتيجة|أيام|اسبوع|أسبوع|utilisation|comment|resultat)/i.test(lower)) {
    return {
      text: `طريقة الاستعمال بسيطة جداً:

1. غسل المكان بماء دافئ وجفّفو باش تفتح المسام.
2. دير كمية مناسبة ودلّك بحركات دائرية لمدة 5 دقائق حتى يتشربو الجلد مزيان.
3. غطّي المنطقة بلباس دافئ. كرّرها جوج مرات فالنهار (صباحاً وقبل النوم).

أغلب الزبناء كيحسو بالدفء وتخفيف الألم خلال 15–30 دقيقة، والتحسّن الواضح في المرونة كيبان خلال 2 إلى 3 أسابيع من الانتظام.
داكشي علاش باقة **${mediumOffer.title}** أو **${primaryOffer.title}** كتكون كافية باش ما تقطعش الكورس.`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 9. Knee / Cartilage
  if (/(ركب|ركابي|rkba|rkabi|genou|خشونة|غضروف|طقطقة|احتكاك|cartilage|صلاة|سجود|درج)/i.test(lower)) {
    return {
      text: `سلامتك! ألم وطقطقة الركبة كيوقعو غالباً من نقص ترطيب المفصل والاحتكاك اللي كيخلي الغضروف يتعب خصوصاً مع الوقوف، الدروج، أو الصلاة.

دهن سنام الجمل ${storeName} غني بأوميغا 3 و6 و9، كيتشرب بسرعة بلا دهون مزعجة، كيدفّي المفصل وكيرخّي الأنسجة المحيطة باش تخف الخشونة تدريجياً.

بما أن الركبة كتبغي انتظام (2–3 أسابيع)، كنصحك بـ **${primaryOffer.title} بـ ${primaryOffer.price} ${currency}** (أكثر توفيراً + علبة مجانية).
شحال هادي وألم الركبة معاك، وواش كيزيد عليك مع البرد ولا مع الدروج؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 10. Sciatica / Bouzelloum
  if (/(بوزلوم|عرق النسا|سياتيك|bouzelloum|bouzelom|sciatique|تنميل|عصب|فخذ|ورك)/i.test(lower)) {
    return {
      text: `شافاك الله وعافاك! بوزلوم (عرق النسا) كيعطي داك الحريق أو التنميل الممتد من أسفل الظهر حتى الفخذ أو الساق، خصوصاً مع المجهود أو الجلوس الطويل.

التدليك اليومي بدهن ${storeName} (سنام الجمل + الأوكالبتوس والقرنفل) كيدفّي المنطقة، كيرخّي العضلات المشدودة حول العصب الوركي، وكيعطي إحساس سريع بالراحة بإذن الله.

باش تغطي أسفل الظهر وطول الساق بلا ما تسالي العلبة بسرعة، أنسب عرض هو **${primaryOffer.title} بـ ${primaryOffer.price} ${currency}** أو **${mediumOffer.title} بـ ${mediumOffer.price} ${currency}**.
واش التنميل واصل عندك حتى للقدم، وشحال هادي بداك؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 11. Back / Spine / Neck / Shoulders / Hands / Rheumatism
  if (
    /(ظهر|ضهر|dher|dahr|dos|فقرات|عمود|سنسول|رقب|كتف|أكتاف|عنق|يد|يدين|أصابع|روماتيزم|برد|مفاصل|قدم|كعب|رجل)/i.test(
      lower
    )
  ) {
    return {
      text: `سلامتك! هاد النوع ديال التشنج والبرودة فالمفاصل والعضلات كيحتاج تدفئة عميقة وتدليك منتظم باش ترتاح الأوتار وتنشّط الدورة الدموية.

دهن ${storeName} طبيعي 100% ومناسب للظهر، الرقبة، الكتفين، واليدين — كيتشرب بسرعة وكيعطي دفء مريح من أول استعمال بدون كورتيزون.

للبداية الخفيفة كاينة **${starterOffer.title} بـ ${starterOffer.price} ${currency}**، وللعائلة أو الألم القديم **${primaryOffer.title} بـ ${primaryOffer.price} ${currency}** هي الأوفر بزاف.
شحال هادي وهاد الألم معاك، وواش سبق لك جربتي شي مرهم قبل؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 12. Follow-up if pain was already mentioned earlier in chat
  if (alreadyMentionedPain) {
    return {
      text: `مفهوم، شكراً لأنك شاركتني هاد التفاصيل. بناءً على حالتك، الأهم هو الانتظام في التدليك الدافئ مرتين يومياً باش يلقى المفصل الوقت الكافي باش يرتاح.

حالياً **${primaryOffer.title} بـ ${primaryOffer.price} ${currency}** هي العرض الأكثر طلباً لأنه فيه توصيل مجاني والدفع عند الاستلام بعد المعاينة.
بغيتي نوضحلك شي حاجة أخرى على طريقة الاستعمال ولا نسجلك الطلب؟`,
      actionOfferId: primaryOffer.id,
      suggestedAction: 'order_now'
    };
  }

  // 13. Default conversational answer (still warm, concise, and niche-focused)
  return {
    text: `مرحباً بك مع ${botName} في ${storeName}!
أنا مختص فدهن سنام الجمل الأصلي لآلام المفاصل، خشونة الركبة، أسفل الظهر، بوزلوم، الرقبة، والروماتيزم.

قولي فين كتحس بالألم دابا أو واش باغي تعرف العروض (ابتداءً من ${starterOffer.price} ${currency} مع توصيل مجاني والدفع عند الاستلام)؟`,
    actionOfferId: primaryOffer.id,
    suggestedAction: 'order_now'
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
        message: 'الخادم لم يرجع استجابة JSON صالحة. تأكد من إعادة نشر المشروع على Vercel.'
      };
    }
    const data = await resp.json();
    return {
      success: Boolean(data?.success),
      code: data?.code,
      message: data?.message || 'تعذر التحقق من اتصال الذكاء الاصطناعي.'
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
  const { primaryOffer } = resolveOffers(offers);

  try {
    const resp = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userText,
        history: history.slice(-12).map((m) => ({ sender: m.sender, text: m.text })),
        settings: {
          storeName: settings.storeName,
          currency: settings.currency,
          deliveryEstimate: settings.deliveryEstimate,
          guaranteeDays: settings.guaranteeDays,
          remainingStock: settings.remainingStock,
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
      })
    });

    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      const data = await resp.json();
      if (data?.text) {
        return {
          id: 'bot-' + Date.now(),
          sender: 'bot',
          text: String(data.text),
          timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
          actionOfferId: primaryOffer.id,
          suggestedAction: 'order_now',
          source: 'gemini'
        };
      }
    }
  } catch {
    // Fall through cleanly to contextual Moroccan Darija guide when server key isn't configured or offline
  }

  const fallback = getSmartFallbackResponse(userText, history, settings, offers);
  return {
    id: 'bot-' + Date.now(),
    sender: 'bot',
    text: fallback.text,
    timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
    actionOfferId: fallback.actionOfferId || primaryOffer.id,
    suggestedAction: fallback.suggestedAction || 'order_now',
    source: 'smart_guide'
  };
}
