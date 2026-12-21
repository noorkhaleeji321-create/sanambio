import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Truck,
  Clock,
  Sparkles,
  CheckCircle2,
  Award,
  Flame,
  PackageCheck,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getCachedImageUrl } from '../lib/videoUtils';

export const HeroSection: React.FC = () => {
  const { settings, offers, setSelectedOfferId } = useStore();

  const countdownHours = Math.max(1, settings.heroCountdownHours || 4);
  const [timeLeft, setTimeLeft] = useState({ hours: countdownHours, minutes: 28, seconds: 12 });
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);

  useEffect(() => {
    setTimeLeft((prev) => ({ ...prev, hours: countdownHours }));
  }, [countdownHours]);

  // Deduplicated live gallery array: heroProductImage FIRST, then gallery images (never falls back to deleted/old images)
  const rawOrderedUrls = [
    ...(settings.media?.heroProductImage ? [settings.media.heroProductImage] : []),
    ...(Array.isArray(settings.media?.productGallery) ? settings.media.productGallery : [])
  ];

  const allUrls = Array.from(
    new Set(
      rawOrderedUrls
        .map((url) => getCachedImageUrl(url, ''))
        .filter((url): url is string => Boolean(url && url.trim()))
    )
  );

  // Exclude only URLs that actually failed to load; keep original list if all fail
  const filtered = allUrls.filter((u) => !failedUrls.includes(u));
  const activeGallery = filtered.length > 0 ? filtered : allUrls;

  // Keep slide index within bounds when live gallery updates
  useEffect(() => {
    if (activeGallery.length > 0 && currentImageIndex >= activeGallery.length) {
      setCurrentImageIndex(0);
    }
  }, [activeGallery.length, currentImageIndex]);

  // Auto-slide gallery timer
  useEffect(() => {
    if (!settings.media?.autoSlideGallery || activeGallery.length <= 1) return;

    const slideInterval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % activeGallery.length);
    }, settings.media?.gallerySpeed || 3500);

    return () => clearInterval(slideInterval);
  }, [activeGallery.length, settings.media?.autoSlideGallery, settings.media?.gallerySpeed]);

  const handleImageError = (url: string) => {
    setFailedUrls((prev) => (prev.includes(url) ? prev : [...prev, url]));
  };

  // Flash sale countdown timer
  useEffect(() => {
    if (settings.enableCountdown === false) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: 59, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: countdownHours, minutes: 30, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [settings.enableCountdown, countdownHours]);

  const nextImage = () => {
    if (activeGallery.length <= 1) return;
    setCurrentImageIndex((prev) => (prev + 1) % activeGallery.length);
  };

  const prevImage = () => {
    if (activeGallery.length <= 1) return;
    setCurrentImageIndex((prev) => (prev - 1 + activeGallery.length) % activeGallery.length);
  };

  const bestOffer = offers.find((o) => o.popular) || offers[0];
  const socialProof = settings.heroSocialProofText || '+14,800 زبون راضٍ بالمغرب';
  const guaranteeDays = settings.guaranteeDays || 30;
  const safeIndex = activeGallery.length > 0 ? currentImageIndex % activeGallery.length : 0;

  return (
    <section className="relative px-3.5 sm:px-6 lg:px-8 pt-4 pb-10 bg-gradient-to-b from-[#FAF7F0] via-white to-[#FDFBF7]">
      <div className="max-w-7xl mx-auto w-full">
        {/* Desktop 2-Column Grid / Mobile Stack */}
        <div className="lg:grid lg:grid-cols-12 lg:gap-10 lg:items-center">
          {/* Content Column */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            {/* Trust Badges Strip */}
            <div className="flex items-center lg:justify-start justify-center gap-1.5 mb-3 text-[10px] sm:text-xs font-bold text-amber-950 flex-wrap">
              <span className="bg-amber-100/90 px-2.5 py-0.5 rounded-full border border-amber-300 flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-amber-700" />
                <span>طبيعي 100% مغربي</span>
              </span>
              <span className="bg-emerald-100/90 text-emerald-900 px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                <span>ضمان {guaranteeDays} يوماً</span>
              </span>
              <span className="bg-blue-100/90 text-blue-900 px-2.5 py-0.5 rounded-full border border-blue-300 flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-blue-700" />
                <span>توصيل مجاني بالمغرب</span>
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-slate-900 lg:text-right text-center leading-tight mb-2.5">
              {settings.heroHeadline}
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 lg:text-right text-center leading-relaxed mb-4 px-1">
              {settings.heroSubheadline}
            </p>

            {/* Mobile-only image showcase */}
            <div className="lg:hidden">
              <div className="relative mb-5 mx-auto max-w-sm">
                <div className="absolute top-2.5 right-2.5 z-20 bg-amber-500 text-white font-black text-[11px] px-2.5 py-1 rounded-xl shadow-md flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{settings.storeName || 'كريم المعجزة'}® 100ML الأصلي</span>
                </div>

                <div className="absolute -bottom-2.5 left-2 z-20 bg-slate-900/95 text-white px-2.5 py-1 rounded-xl shadow-lg text-[10px] font-bold border border-white/20 flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                  <span>{socialProof}</span>
                </div>

                <div className="relative block w-full aspect-square rounded-3xl overflow-hidden shadow-xl border-[3px] border-amber-300 bg-gradient-to-b from-amber-50 to-amber-100 group">
                  <div className="absolute inset-1.5 rounded-2xl overflow-hidden bg-amber-50">
                    {activeGallery.length > 0 ? (
                      activeGallery.map((img, idx) => (
                        <img
                          key={img}
                          src={img}
                          alt={`صورة منتج ${settings.storeName || 'كريم المعجزة'} رقم ${idx + 1}`}
                          width={600}
                          height={600}
                          referrerPolicy="no-referrer"
                          fetchPriority={idx === 0 ? 'high' : 'low'}
                          loading={idx === 0 ? 'eager' : 'lazy'}
                          decoding="async"
                          onError={() => handleImageError(img)}
                          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
                            idx === safeIndex ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                          }`}
                        />
                      ))
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-amber-100 via-amber-50 to-amber-200 animate-pulse flex items-center justify-center">
                        <Sparkles className="w-8 h-8 text-amber-500" />
                      </div>
                    )}
                  </div>

                  {activeGallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={prevImage}
                        aria-label="الصورة السابقة"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 active:scale-90 text-white flex items-center justify-center transition-all cursor-pointer z-20"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={nextImage}
                        aria-label="الصورة التالية"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 active:scale-90 text-white flex items-center justify-center transition-all cursor-pointer z-20"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>

                      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/55 px-2.5 py-1 rounded-full backdrop-blur-xs">
                        {activeGallery.map((_, idx) => (
                          <button
                            type="button"
                            key={idx}
                            onClick={() => setCurrentImageIndex(idx)}
                            aria-label={`عرض الصورة رقم ${idx + 1}`}
                            className={`h-2 rounded-full transition-all cursor-pointer ${
                              idx === safeIndex ? 'w-5 bg-amber-400' : 'w-2 bg-white/75'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {activeGallery.length > 1 && (
                  <div className="flex justify-center gap-2 mt-3 overflow-x-auto pb-1 min-h-[56px]">
                    {activeGallery.map((img, idx) => (
                      <button
                        type="button"
                        key={img}
                        onClick={() => setCurrentImageIndex(idx)}
                        aria-label={`اختيار صورة المنتج رقم ${idx + 1}`}
                        className={`w-12 h-12 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                          idx === safeIndex ? 'border-amber-500 scale-105 shadow-md' : 'border-slate-200 opacity-70'
                        }`}
                      >
                        <img
                          src={img}
                          alt={`معاينة صورة المنتج رقم ${idx + 1}`}
                          width={48}
                          height={48}
                          loading="lazy"
                          decoding="async"
                          onError={() => handleImageError(img)}
                          className="w-full h-full object-cover bg-amber-50"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3 Key Ingredients */}
            <div className="grid grid-cols-3 gap-2 mb-4 text-center">
              <div className="bg-white p-2.5 rounded-xl border-2 border-amber-200/90 border-r-3 border-r-amber-600 shadow-xs">
                <span className="block text-[11px] sm:text-xs font-black text-amber-900">تركيبة عشبية مركزة</span>
                <span className="text-[9px] sm:text-[10px] text-slate-600">للتدليك الموضعي</span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border-2 border-amber-200/90 border-r-3 border-r-amber-600 shadow-xs">
                <span className="block text-[11px] sm:text-xs font-black text-amber-900">امتصاص سريع</span>
                <span className="text-[9px] sm:text-[10px] text-slate-600">بدون أثر دهني</span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border-2 border-amber-200/90 border-r-3 border-r-amber-600 shadow-xs">
                <span className="block text-[11px] sm:text-xs font-black text-amber-900">آمن للاستعمال</span>
                <span className="text-[9px] sm:text-[10px] text-slate-600">بدون كورتيزون</span>
              </div>
            </div>

            {/* Pain Points Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 text-xs font-bold text-slate-800">
              <div className="flex items-center gap-2 bg-amber-50/80 p-2.5 rounded-xl border-2 border-amber-200/90 border-r-3 border-r-emerald-600 shadow-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>علاج فوري لخشونة الركبة</span>
              </div>
              <div className="flex items-center gap-2 bg-amber-50/80 p-2.5 rounded-xl border-2 border-amber-200/90 border-r-3 border-r-emerald-600 shadow-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>تسكين آلام أسفل الظهر</span>
              </div>
              <div className="flex items-center gap-2 bg-amber-50/80 p-2.5 rounded-xl border-2 border-amber-200/90 border-r-3 border-r-emerald-600 shadow-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>علاج عرق النسا (بوزلوم)</span>
              </div>
            </div>

            {/* Special Promo Card */}
            {bestOffer && (
              <div className="bg-gradient-to-br from-amber-50 via-white to-amber-100/60 p-4 sm:p-5 rounded-2xl border-2 border-amber-400 border-r-[6px] border-r-amber-600 shadow-md">
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-amber-200">
                  <div>
                    <span className="text-[10px] sm:text-xs font-bold text-slate-600 block">عرض خاص ومحدود:</span>
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-2xl sm:text-3xl font-black text-amber-900">
                        {bestOffer.price} {settings.currency}
                      </span>
                      {bestOffer.originalPrice > bestOffer.price && (
                        <span className="text-xs sm:text-sm text-slate-600 line-through">
                          {bestOffer.originalPrice} {settings.currency}
                        </span>
                      )}
                      {bestOffer.discountPercentage > 0 && (
                        <span className="bg-red-700 text-white text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-md">
                          توفير {bestOffer.discountPercentage}%
                        </span>
                      )}
                    </div>
                  </div>

                  {settings.enableStockTicker && (
                    <div className="bg-red-50 text-red-800 border border-red-200 px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold flex items-center gap-1 shrink-0">
                      <Flame className="w-3.5 h-3.5 text-red-700" />
                      <span>متبقي {settings.remainingStock} فقط</span>
                    </div>
                  )}
                </div>

                {settings.enableCountdown !== false && (
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-3">
                    <span className="flex items-center gap-1.5 text-amber-900">
                      <Clock className="w-4 h-4 text-amber-700" />
                      <span>ينتهي العرض بعد:</span>
                    </span>
                    <div className="font-mono text-xs sm:text-sm font-bold text-amber-900 bg-amber-200/80 px-2.5 py-1 rounded-md" dir="ltr">
                      {String(timeLeft.hours).padStart(2, '0')}h : {String(timeLeft.minutes).padStart(2, '0')}m :{' '}
                      {String(timeLeft.seconds).padStart(2, '0')}s
                    </div>
                  </div>
                )}

                <a
                  href="#order-form"
                  onClick={() => setSelectedOfferId(bestOffer.id)}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-700 to-emerald-600 hover:from-emerald-800 active:scale-95 text-white font-black text-sm sm:text-base py-3.5 px-4 rounded-xl shadow-lg transition-transform text-center mb-2"
                >
                  <PackageCheck className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>اضغط هنا للطلب - الدفع عند الاستلام</span>
                </a>

                <div className="text-center text-[10px] sm:text-xs text-slate-600 font-semibold">
                  🔒 توصيل مجاني ({settings.deliveryEstimate || '24-48 ساعة'}) · الدفع بعد المعاينة
                </div>
              </div>
            )}
          </div>

          {/* Desktop Image Showcase */}
          <div className="hidden lg:block lg:col-span-5">
            <div className="relative mx-auto max-w-md sticky top-24">
              <div className="absolute -top-3 right-3 z-20 bg-amber-500 text-white font-black text-xs px-3 py-1.5 rounded-xl shadow-md flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>{settings.storeName || 'كريم المعجزة'}® 100ML الأصلي</span>
              </div>

              <div className="absolute -bottom-3 left-3 z-20 bg-slate-900/95 text-white px-3 py-1.5 rounded-xl shadow-lg text-xs font-bold border border-white/20 flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></div>
                <span>{socialProof}</span>
              </div>

              <div className="relative block w-full aspect-square rounded-3xl overflow-hidden shadow-2xl border-4 border-amber-300 bg-gradient-to-b from-amber-50 to-amber-100 group">
                <div className="absolute inset-2 rounded-2xl overflow-hidden bg-amber-50">
                  {activeGallery.length > 0 ? (
                    activeGallery.map((img, idx) => (
                      <img
                        key={img}
                        src={img}
                        alt={`صورة منتج ${settings.storeName || 'كريم المعجزة'} رقم ${idx + 1}`}
                        width={600}
                        height={600}
                        referrerPolicy="no-referrer"
                        fetchPriority={idx === 0 ? 'high' : 'low'}
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        onError={() => handleImageError(img)}
                        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
                          idx === safeIndex ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                        }`}
                      />
                    ))
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-amber-100 via-amber-50 to-amber-200 animate-pulse flex items-center justify-center">
                      <Sparkles className="w-10 h-10 text-amber-500" />
                    </div>
                  )}
                </div>

                {activeGallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={prevImage}
                      aria-label="الصورة السابقة"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 active:scale-90 text-white flex items-center justify-center transition-all cursor-pointer z-20"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>

                    <button
                      type="button"
                      onClick={nextImage}
                      aria-label="الصورة التالية"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 active:scale-90 text-white flex items-center justify-center transition-all cursor-pointer z-20"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>

                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/55 px-3 py-1.5 rounded-full backdrop-blur-xs">
                      {activeGallery.map((_, idx) => (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => setCurrentImageIndex(idx)}
                          aria-label={`عرض الصورة رقم ${idx + 1}`}
                          className={`h-2.5 rounded-full transition-all cursor-pointer ${
                            idx === safeIndex ? 'w-6 bg-amber-400' : 'w-2.5 bg-white/75'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>

              {activeGallery.length > 1 && (
                <div className="flex justify-center gap-2.5 mt-4 overflow-x-auto pb-1 min-h-[72px]">
                  {activeGallery.map((img, idx) => (
                    <button
                      type="button"
                      key={img}
                      onClick={() => setCurrentImageIndex(idx)}
                      aria-label={`اختيار صورة المنتج رقم ${idx + 1}`}
                      className={`w-16 h-16 rounded-2xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                        idx === safeIndex
                          ? 'border-amber-500 scale-105 shadow-md ring-2 ring-amber-400/40'
                          : 'border-slate-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={img}
                        alt={`معاينة صورة المنتج رقم ${idx + 1}`}
                        width={64}
                        height={64}
                        loading="lazy"
                        decoding="async"
                        onError={() => handleImageError(img)}
                        className="w-full h-full object-cover bg-amber-50"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
