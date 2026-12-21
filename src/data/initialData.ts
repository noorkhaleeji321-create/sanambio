import { ProductOffer, Order, CustomerReview, Coupon, StoreSettings, PainPoint } from '../types/store';

export const PRODUCT_MAIN_IMAGE = '/assets/aistudio/product-0093_694e2984.webp';

export const MOROCCAN_CITIES = [
  'الدار البيضاء (Casablanca)',
  'الرباط (Rabat)',
  'مراكش (Marrakech)',
  'طنجة (Tanger)',
  'فاس (Fès)',
  'أكادير (Agadir)',
  'مكناس (Meknès)',
  'وجدة (Oujda)',
  'القنيطرة (Kénitra)',
  'تطوان (Tétouan)',
  'تمارة (Témara)',
  'سلا (Salé)',
  'المحمدية (Mohammédia)',
  'العيون (Laâyoune)',
  'الداخلة (Dakhla)',
  'بني ملال (Béni Mellal)',
  'الجديدة (El Jadida)',
  'خريبكة (Khouribga)',
  'الناظور (Nador)',
  'تازة (Taza)',
  'سطات (Settat)',
  'برشيد (Berrechid)',
  'الخميسات (Khémisset)',
  'العرائش (Larache)',
  'القصر الكبير (Ksar El Kébir)',
  'كلميم (Guelmim)',
  'الصويرة (Essaouira)',
  'ورزازات (Ouarzazate)',
  'تارودانت (Taroudant)',
  'بركان (Berkane)',
  'سيدي قاسم (Sidi Kacem)',
  'خنيفرة (Khénifra)',
  'تاونات (Taounate)',
  'سيدي سليمان (Sidi Slimane)',
  'ميدلت (Midelt)',
  'أزيلال (Azilal)',
  'تيزنيت (Tiznit)',
  'مدينة أخرى بالمغرب'
];

export const INITIAL_OFFERS: ProductOffer[] = [
  {
    id: 'offer-1',
    title: 'علبة واحدة (100ml)',
    subtitle: 'تجربة الراحة السريعة',
    quantity: 1,
    price: 70,
    originalPrice: 99,
    discountPercentage: 29,
    popular: false,
    bestValue: false,
    tag: 'عرض التجربة',
    freeShipping: true,
    freeGift: 'توصيل لجميع المدن + الدفع عند الاستلام',
    description: 'عبوة 100ml مركزة من كريم المعجزة (Rheumatoid Arthritis Miracle Cream) لتهدئة آلام المفاصل والعضلات اليومية.'
  },
  {
    id: 'offer-2',
    title: 'علبتان (200ml)',
    subtitle: 'كورس العناية المكثف',
    quantity: 2,
    price: 100,
    originalPrice: 198,
    discountPercentage: 49,
    popular: false,
    bestValue: false,
    tag: 'تخفيض 49%',
    freeShipping: true,
    freeGift: 'توصيل مجاني لجميع المدن',
    description: 'كورس موصى به لتخفيف آلام الركبتين والظهر والرقبة واستعادة مرونة الحركة.'
  },
  {
    id: 'offer-3',
    title: '3 علب (300ml)',
    subtitle: 'الباقة الأكثر طلباً والأوفر',
    quantity: 3,
    price: 130,
    originalPrice: 297,
    discountPercentage: 56,
    popular: true,
    bestValue: true,
    tag: 'الأكثر طلباً والأوفر',
    freeShipping: true,
    freeGift: 'توصيل سريع مجاني VIP + الدفع بعد المعاينة',
    description: 'العرض الأقوى والأوفر: كورس متكامل مثالي للاستخدام العائلي أو حالات الآلام المزمنة.'
  }
];

export const FAQS = [
  {
    q: 'هل كريم المعجزة (Rheumatoid Arthritis Miracle Cream) طبيعي وآمن؟',
    a: 'نعم بكل تأكيد. كريم المعجزة من Afrique Soap مصمم بتركيبة عشبية مركزة مخصصة للتدليك الموضعي للمفاصل والعضلات (100ml)، للاستعمال الخارجي فقط، خالٍ من الكورتيزون والبارابين ولا يترك أثراً دهنياً مزعجاً.'
  },
  {
    q: 'كيف يعمل كريم المعجزة وما هي مدة ظهور النتائج؟',
    a: 'يمنح إحساساً لطيفاً بالدفء والراحة الموضعية خلال 15 إلى 30 دقيقة من التدليك الدائري بفضل سرعة امتصاصه. ومع الانتظام في الاستعمال مرتين يومياً لمدة 2 إلى 3 أسابيع تلاحظ تحسناً واضحاً في مرونة الركبتين والظهر والرقبة.'
  },
  {
    q: 'ما هي طريقة الاستعمال الصحيحة للحصول على أفضل نتيجة؟',
    a: '1. تنظيف وتجفيف منطقة الألم جيداً قبل التطبيق.\n2. وضع كمية صغيرة من كريم المعجزة والتدليك بحركات دائرية هادئة لمدة 5 دقائق حتى الامتصاص الكامل.\n3. غسل اليدين جيداً بعد كل استعمال وتكرار العملية مرتين يومياً (صباحاً ومساءً).'
  },
  {
    q: 'ما هي المناطق التي يمكن تطبيق الكريم عليها؟',
    a: 'مناسب للتدليك الموضعي للركبتين، أسفل الظهر والعمود الفقري، عرق النسا (بوزلوم/السياتيك)، الرقبة والأكتاف، اليدين، المرفقين، ومفاصل القدمين.'
  },
  {
    q: 'كيف تتم عملية التوصيل والدفع؟',
    a: 'التوصيل مجاني وسريع لجميع مدن وقرى المملكة المغربية. الدفع يكون نقداً عند الاستلام (COD) فقط بعد أن يصلك الموزع إلى باب منزلك وتتأكد من سلامة الطرد والمنتج بنفسك.'
  },
  {
    q: 'ماذا لو لم أحصل على النتيجة المرجوة؟',
    a: 'نحن نثق تماماً في جودة وفعالية كريم المعجزة الأصلي، ونقدم ضمان استبدال أو استرجاع في حال وجود أي مشكلة أو تلف عند الاستلام.'
  }
];

export const INITIAL_SETTINGS: StoreSettings = {
  storeName: 'كريم المعجزة',
  brandTagline: 'كريم التدليك الموضعي للمفاصل والعضلات',
  logoUrl: PRODUCT_MAIN_IMAGE,
  networkStatusIconUrl: '',
  phone: '+212775044615',
  whatsappNumber: '+212775044615',
  whatsappSupportUrl: 'https://wa.me/212775044615',
  heroHeadline: 'كريم المعجزة لراحة الركبتين والظهر والرقبة — استعد مرونة حركتك بدون ألم',
  heroSubheadline: 'كريم التدليك الموضعي للمفاصل والعضلات Rheumatoid Arthritis Miracle Cream (100ml) بتركيبة عشبية مركزة وسريعة الامتصاص لتخفيف آلام المفاصل، خشونة الركبة، الظهر، وعرق النسا (بوزلوم).',
  heroSocialProofText: '+14,800 زبون راضٍ بالمغرب',
  announcementText: '🔥 عرض خاص اليوم فقط: كريم المعجزة الأصلي (100ml) بأثمنة حصرية + توصيل بالمجان والدفع بعد استلام وفحص المنتج في جميع مدن المغرب',
  enableAnnouncement: true,
  enableStockTicker: true,
  enableCountdown: true,
  heroCountdownHours: 3,
  initialStock: 150,
  remainingStock: 19,
  currency: 'DH',
  freeShippingThreshold: 0,
  guaranteeDays: 30,
  deliveryEstimate: '24 إلى 48 ساعة كحد أقصى',
  enableFloatingBackground: true,
  floatingBackgroundTheme: 'all',
  faqs: FAQS,
  media: {
    logoUrl: PRODUCT_MAIN_IMAGE,
    networkStatusIconUrl: '',
    heroProductImage: PRODUCT_MAIN_IMAGE,
    productGallery: [PRODUCT_MAIN_IMAGE],
    autoSlideGallery: true,
    gallerySpeed: 5000,
    lifestyleImage: PRODUCT_MAIN_IMAGE,
    anatomicalImage: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/images/1791459145261_7a11670f-60ae-483f-a2c0-2b396398d2cb.jpg',
    painAreaImages: {
      knee: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/knee_cartilage.jpg',
      spine: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/spine_lumbar.jpg',
      sciatica: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/sciatica_nerve.jpg',
      neck: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/neck_shoulder.jpg',
      joints: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/hand_joints_rheumatism.jpg'
    },
    doctorVideoUrl: 'https://youtu.be/9N2g35dvmCs',
    doctorVideoPoster: 'https://img.youtube.com/vi/9N2g35dvmCs/maxresdefault.jpg',
    doctorChannelName: 'Dr. Younes Health',
    doctorSubText: 'الصحة مفهومة في 60 ثانية'
  },
  payment: {
    enableCod: true,
    codLabel: 'الدفع عند الاستلام (COD) - بعد معاينة الطرد',
    enableBankTransfer: false,
    bankTransferLabel: 'تحويل بنكي مباشر (Virement Bancaire)',
    bankDetails: 'Attijariwafa Bank - RIB: 007 780 0001234567890123 45 (Miracle Cream)',
    shippingCost: 0,
    freeShippingLabel: 'توصيل مجاني لجميع مدن المغرب (0 DH)',
    checkoutButtonText: 'تأكيد الطلب الآن (الدفع عند الاستلام)',
    orderSuccessTitle: 'تم تسجيل طلبك بنجاح!',
    orderSuccessMessage: 'سيتصل بك فريق خدمة العملاء خلال ساعات لتأكيد موعد الشحن والتسليم.'
  },
  aiBot: {
    enabled: true,
    botName: 'د. يونس',
    botRoleTitle: 'مستشار صحة المفاصل وخبير كريم المعجزة (Miracle Cream)',
    tone: 'persuasive_doctor',
    welcomeMessage: 'السلام عليكم ورحمة الله وبركاته! مرحباً بك مع د. يونس، مستشارك في كريم المعجزة (Rheumatoid Arthritis Miracle Cream).\n\nقولي بصراحة، فين كتحس بالألم دابا (الركبتين، أسفل الظهر، بوزلوم، الرقبة، ولا اليدين) وشحال هادي وهو معاك؟ نجاوبك مباشرة ونرشدك للعرض الأنسب لحالتك.',
    suggestedQuestions: [
      'عندي ألم وخشونة في الركبة وطقطقة',
      'كنعاني من عرق النسا (بوزلوم) وأسفل الظهر',
      'شنو هي العروض والأثمنة المتوفرة اليوم؟',
      'واش كريم المعجزة آمن وكيفاش طريقة الاستعمال؟',
      'كيفاش ندوز الطلب والدفع عند الاستلام؟'
    ]
  },
  pixel: {
    facebookPixelId: '',
    enableFacebookPixel: true,
    tiktokPixelId: '',
    enableTiktokPixel: true,
    googleAnalyticsId: '',
    enableGoogleAnalytics: false,
    trackPageView: true,
    trackViewContent: true,
    trackAddToCart: true,
    trackInitiateCheckout: true,
    trackPurchase: true,
    trackLead: true,
    trackContact: true,
    testEventMode: false
  },
  seo: {
    metaTitle: 'كريم المعجزة | Rheumatoid Arthritis Miracle Cream للمفاصل والعضلات',
    metaDescription: 'كريم المعجزة كريم التدليك الموضعي للمفاصل والعضلات Rheumatoid Arthritis Miracle Cream لراحة الركبتين والظهر والرقبة وتخفيف الروماتيزم وعرق النسا. توصيل مجاني بالمغرب والدفع عند الاستلام.',
    keywords: 'كريم المعجزة, Rheumatoid Arthritis Miracle Cream, Afrique Soap Miracle Cream, كريم التدليك الموضعي للمفاصل والعضلات, راحة الركبتين والظهر والرقبة, علاج آلام المفاصل, علاج خشونة الركبة',
    googleSiteVerification: '8UW6k9fJy7ZHt6CN8m0Ug3S8TBp0rb9vugJX8pX5lNo',
    canonicalUrl: '',
    enableStructuredData: true
  }
};

export const INITIAL_ORDERS: Order[] = [
  {
    id: 'ord-1001',
    orderNumber: 'MRC-1089',
    customerName: 'الحاج عبد الله الفاسي',
    phone: '0661248910',
    city: 'فاس (Fès)',
    address: 'حي النرجس، شارع القدس إقامة 14 شقة 3',
    offerId: 'offer-2',
    offerTitle: 'علبتان (200ml)',
    quantity: 2,
    totalAmount: 100,
    status: 'delivered',
    notes: 'يرجى الاتصال في الصباح الباكر',
    createdAt: '2026-10-04T10:15:00',
    trackingCode: 'MA-FE-9821',
    paymentMethod: 'COD'
  },
  {
    id: 'ord-1002',
    orderNumber: 'MRC-1090',
    customerName: 'فاطمة الزهراء الإدريسي',
    phone: '0672114590',
    city: 'الدار البيضاء (Casablanca)',
    address: 'المعاريف، زنقة نورماندي عمارة 8',
    offerId: 'offer-2',
    offerTitle: 'علبتان (200ml)',
    quantity: 2,
    totalAmount: 100,
    status: 'shipping',
    notes: 'التسليم بعد الساعة الرابعة زوالاً',
    createdAt: '2026-10-05T14:30:00',
    trackingCode: 'MA-CS-4412',
    paymentMethod: 'COD'
  },
  {
    id: 'ord-1003',
    orderNumber: 'MRC-1091',
    customerName: 'محمد بنعلي',
    phone: '0663459012',
    city: 'طنجة (Tanger)',
    address: 'شارع المقاومة، بالقرب من محطة القطار',
    offerId: 'offer-3',
    offerTitle: '3 علب (300ml)',
    quantity: 3,
    totalAmount: 130,
    status: 'confirmed',
    notes: 'تأكيد عبر الواتساب تم بنجاح',
    createdAt: '2026-10-05T18:45:00',
    trackingCode: 'MA-TG-7731',
    paymentMethod: 'COD'
  },
  {
    id: 'ord-1004',
    orderNumber: 'MRC-1092',
    customerName: 'خديجة المرابط',
    phone: '0654890123',
    city: 'مراكش (Marrakech)',
    address: 'حي المسيرة 1، زنقة المنار رقم 45',
    offerId: 'offer-1',
    offerTitle: 'علبة واحدة (100ml)',
    quantity: 1,
    totalAmount: 70,
    status: 'new',
    notes: '',
    createdAt: '2026-10-06T08:20:00',
    paymentMethod: 'COD'
  },
  {
    id: 'ord-1005',
    orderNumber: 'MRC-1093',
    customerName: 'العربي التازي',
    phone: '0668903412',
    city: 'أكادير (Agadir)',
    address: 'حي الهدى، قرب صيدلية الرحمة',
    offerId: 'offer-2',
    offerTitle: 'علبتان (200ml)',
    quantity: 2,
    totalAmount: 100,
    status: 'new',
    notes: 'زبون دائم',
    createdAt: '2026-10-06T09:40:00',
    paymentMethod: 'COD'
  }
];

export const INITIAL_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-1',
    name: 'الحاج بوشعيب المنصوري',
    city: 'الدار البيضاء',
    rating: 5,
    comment: 'صراحة كريم المعجزة غير ليا حياتي. كنت كنعاني من ألم حاد في الركبة ومكنقدرش نصلي واقف. بعد أسبوع فقط من الاستعمال حسيت براحة كبيرة والآن الحمد لله كنتمشى مرتاح. منتوج أصلي وكنشكركم على سرعة التوصيل والمعاملة الطيبة.',
    date: 'منذ 3 أيام',
    verified: true,
    helpfulCount: 42,
    tag: 'شراء مؤكد',
    status: 'approved'
  },
  {
    id: 'rev-2',
    name: 'أمينة بنجلون',
    city: 'الرباط',
    rating: 5,
    comment: 'شريت باقة 3 علب للوالدة ديالي لي كتعاني من بوزلوم (السياتيك) وألم أسفل الظهر. النتيجة بانت من الأيام الأولى، الامتصاص السريع والراحة كتبان فالحين. شكراً كريم المعجزة.',
    date: 'منذ 5 أيام',
    verified: true,
    helpfulCount: 31,
    tag: 'شراء مؤكد',
    status: 'approved'
  },
  {
    id: 'rev-3',
    name: 'عبد الرحيم الشاوي',
    city: 'مراكش',
    rating: 5,
    comment: 'أنا رياضي وعندي دائماً تشنجات في عضلات الرقبة والكتف. كريم Miracle Cream خفيف وماكايخليش أثر دهني، كيتشرب بسرعة والراحة ديالو فورية. كنصح به أي واحد كيعاني من تيبس المفاصل.',
    date: 'منذ أسبوع',
    verified: true,
    helpfulCount: 19,
    tag: 'شراء مؤكد',
    status: 'approved'
  },
  {
    id: 'rev-4',
    name: 'السيدة زبيدة الوردي',
    city: 'طنجة',
    rating: 5,
    comment: 'وصلني للمنزل في أقل من 24 ساعة، فتحت العلبة وتأكدت من الجودة عاد خلصت للموزع. منتج مضمون ومريح بزاف للمفاصل. شكراً جزيلاً لكم على المصداقية.',
    date: 'منذ أسبوعين',
    verified: true,
    helpfulCount: 26,
    tag: 'شراء مؤكد',
    status: 'approved'
  }
];

export const INITIAL_COUPONS: Coupon[] = [];

export const PAIN_AREAS: PainPoint[] = [
  {
    id: 'knee',
    name: 'خشونة وألم الركبة',
    title: 'تخفيف احتكاك الغضاريف والتهاب المفصل',
    description: 'يساعد كريم المعجزة على تهدئة المنطقة المحيطة بالركبة واستعادة مرونة الحركة وتخفيف الشعور بالتيبس أثناء المشي أو الصلاة.',
    symptoms: ['صعوبة في ثني الركبة', 'صوت طقطقة عند المشي أو صعود الدرج', 'انتفاخ وألم شديد أثناء الصلاة'],
    howItHelps: 'تغلغل سريع لتركيبة كريم المعجزة العشبية المركزة لتهدئة المفصل ومنح إحساس فوري بالدفء والراحة.',
    reliefTime: 'إحساس بالراحة خلال 15 دقيقة وتحسن ملحوظ في الحركة خلال 5 أيام.',
    iconName: 'Activity',
    imageUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/knee_cartilage.jpg',
    diagramTitle: 'تشريح مفصل الركبة: تهدئة الاحتكاك ودعم مرونة المفصل مع كريم المعجزة'
  },
  {
    id: 'spine',
    name: 'أسفل الظهر والعمود الفقري',
    title: 'علاج التشنجات العضلية والضغط الفقري',
    description: 'يرخي الأوتار والعضلات المشدودة حول الفقرات القطنية ويخفف الإحساس بالإرهاق والتوتر في أسفل الظهر.',
    symptoms: ['ألم ممتد عند الوقوف أو الجلوس طويلاً', 'تيبس الصباح وصعوبة الاستقامة', 'تشنج العضلات الظهرية'],
    howItHelps: 'تدليك موضعي سريع الامتصاص ينشط الدورة الدموية الدقيقة في عضلات الظهر ويخفف التوتر.',
    reliefTime: 'تراجع حدة التشنج بعد أول تدليك بكريم المعجزة.',
    iconName: 'ShieldAlert',
    imageUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/spine_lumbar.jpg',
    diagramTitle: 'تشريح الفقرات القطنية L1-L5: إزالة تشنج عضلات الظهر وتخفيف الضغط على الأقراص الفقرية'
  },
  {
    id: 'sciatica',
    name: 'عرق النسا / بوزلوم (السياتيك)',
    title: 'تسكين وخز العصب الوركي وتنميل الساق',
    description: 'يساعد في تهدئة الإحساس بالألم والشد المحيط بالعصب الوركي الممتد من أسفل الظهر إلى القدم.',
    symptoms: ['ألم حارق يمتد على طول الفخذ والساق', 'تنميل وخدر في القدم وأصابعها', 'صعوبة في النوم والراحة'],
    howItHelps: 'تركيبة عشبية مركزة تمنح دفئاً وتهدئة موضعية عميقة للمساعدة على استرخاء الأنسجة المشدودة.',
    reliefTime: 'تهدئة سريعة للنوبات الحادة وتحسن مستمر مع التدليك اليومي.',
    iconName: 'Zap',
    imageUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/sciatica_nerve.jpg',
    diagramTitle: 'تشريح مسار العصب الوركي (بوزلوم): تسكين التهاب العصب المضغوط ووقف تنميل الساق الممتد'
  },
  {
    id: 'neck',
    name: 'الرقبة والأكتاف',
    title: 'إزالة تيبس الرقبة والصداع التوتري',
    description: 'يخفف التقلصات الناتجة عن الجلوس الطويل أمام الشاشات أو القيادة والبرد.',
    symptoms: ['صعوبة الالتفات يميناً ويساراً', 'ثقل مستمر فوق الكتفين', 'صداع ناتج عن شد عضلات العنق'],
    howItHelps: 'يرخي الألياف العضلية المشدودة ويمنح إحساساً فورياً بالخفة والاسترخاء بدون أثر دهني.',
    reliefTime: 'مرونة ملحوظة في حركة الرقبة بعد التدليك المباشر.',
    iconName: 'HeartPulse',
    imageUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/neck_shoulder.jpg',
    diagramTitle: 'تشريح الفقرات العنقية C1-C7 والأكتاف: فك تشنج العضلات واستعادة مرونة الرقبة'
  },
  {
    id: 'joints',
    name: 'الروماتيزم ومفاصل اليدين والقدمين',
    title: 'تخفيف تيبس وآلام المفاصل الصغيرة',
    description: 'مثالي لراحة مفاصل اليدين والأصابع والمرفقين والقدمين وتقليل الشعور بالتصلب الناتج عن البرد والمجهود.',
    symptoms: ['ألم في أصابع اليدين وتيبس المعصم', 'حساسية شديدة للبرد والرطوبة', 'صعوبة الإمساك بالأشياء'],
    howItHelps: 'امتصاص سريع يدفئ المفصل ويمنح مرونة وراحة تدوم طوال اليوم.',
    reliefTime: 'استعادة سهولة حركة الأصابع والمرفقين بشكل مريح.',
    iconName: 'Sparkles',
    imageUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/hand_joints_rheumatism.jpg',
    diagramTitle: 'تشريح مفاصل اليدين والأصابع: تهدئة تصلب وإرهاق المفاصل الصغيرة واستعادة المرونة'
  }
];
