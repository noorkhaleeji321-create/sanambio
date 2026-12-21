import React, { useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import {
  Search,
  Globe,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  FileCode,
  Sparkles,
  Database,
  Zap,
  Link2
} from 'lucide-react';

function extractVerificationToken(raw: string): string {
  const match = raw.match(/content\s*=\s*["']([^"']+)["']/i);
  return match ? match[1].trim() : raw;
}

export const SeoTab: React.FC = () => {
  const { settings, offers, reviews, updateSettings, saveAllSettingsToSupabase } = useStore();
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  const currentSeo = settings.seo || {
    metaTitle: 'كريم المعجزة Rheumatoid Arthritis Miracle Cream الأصلي بالمغرب | لراحة المفاصل والعضلات',
    metaDescription: 'كريم المعجزة الأصلي (Afrique Soap) للتدليك الموضعي للمفاصل والعضلات وراحة الركبتين والظهر والرقبة. توصيل سريع لجميع مدن المغرب والدفع عند الاستلام.',
    keywords: 'كريم المعجزة, Rheumatoid Arthritis Miracle Cream, Afrique Soap, كريم التدليك الموضعي, راحة المفاصل والعضلات, ألم الركبتين, ألم الظهر والرقبة, المغرب',
    googleSiteVerification: '',
    canonicalUrl: '',
    enableStructuredData: true
  };

  const approvedReviews = reviews.filter((r) => r.status === 'approved');
  const reviewCount = approvedReviews.length;
  const avgRating =
    reviewCount > 0
      ? (approvedReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1)
      : '5.0';

  const offerPrices = offers.map((o) => Number(o.price)).filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = offerPrices.length > 0 ? Math.min(...offerPrices) : 199;
  const maxPrice = offerPrices.length > 0 ? Math.max(...offerPrices) : 399;
  const currency = settings.currency || 'درهم';

  const previewHost = (() => {
    const raw = (currentSeo.canonicalUrl || '').trim();
    if (raw) {
      try {
        return new URL(raw).host;
      } catch {
        return raw.replace(/^https?:\/\//i, '').split('/')[0];
      }
    }
    return 'www.sanambio.online';
  })();

  const handleUpdateSeo = (partial: Partial<typeof currentSeo>) => {
    updateSettings({
      seo: {
        ...currentSeo,
        ...partial
      }
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveAllSettingsToSupabase();
      setSaveSuccessMsg('تم حفظ وتحديث إعدادات السيو وأرشفة جوجل بنجاح! ✅');
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch {
      setSaveSuccessMsg('تم حفظ الإعدادات محلياً.');
      setTimeout(() => setSaveSuccessMsg(null), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(key);
    setTimeout(() => setCopiedLink(null), 2500);
  };

  const titleLength = (currentSeo.metaTitle || '').length;
  const descLength = (currentSeo.metaDescription || '').length;

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white p-4 sm:p-5 rounded-2xl shadow-sm border border-blue-900/50">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold border border-blue-500/30">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white">إعدادات السيو وأرشفة المتجر في جوجل (Google SEO)</h3>
                <span className="bg-blue-500/20 text-blue-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-400/30">
                  Schema + Sitemap ⚡
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                تهيئة المتجر للظهور في أوائل نتائج بحث جوجل مع مقتطفات النجوم والأسعار والأسئلة الشائعة.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Database className="w-4 h-4" />
            <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ إعدادات السيو الآن'}</span>
          </button>
        </div>
      </div>

      {saveSuccessMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* 1. Live Google Search Preview (SERP Mockup) */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b pb-2">
          <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-blue-600" />
            <span>معاينة ظهور المتجر في نتائج بحث جوجل (Google SERP Preview):</span>
          </span>
          <span className="text-[10px] text-slate-500 font-medium">محاكاة حية لبيانات متجرك الحالية</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-sm space-y-1.5 font-sans" dir="rtl">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="w-4 h-4 rounded-full bg-amber-600 text-white text-[9px] flex items-center justify-center font-bold">
              {(settings.storeName || 'S').slice(0, 1).toUpperCase()}
            </span>
            <span className="text-[11px] text-slate-700" dir="ltr">{previewHost}</span>
            <span className="text-slate-400">›</span>
            <span className="text-[11px] text-slate-500">{settings.storeName || 'كريم المعجزة'}</span>
          </div>

          <h4 className="text-sm sm:text-base font-semibold text-[#1a0dab] hover:underline cursor-pointer leading-tight">
            {currentSeo.metaTitle || `${settings.storeName} - كريم المعجزة الأصلي`}
          </h4>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-700 font-medium">
            <span className="text-amber-500 font-bold">★★★★★</span>
            <span className="font-bold text-slate-900">{avgRating}</span>
            <span className="text-slate-500">({reviewCount} تقييم معتمد)</span>
            <span>·</span>
            <span className="text-emerald-700 font-bold">
              {minPrice === maxPrice ? `${minPrice} ${currency}` : `${minPrice} ${currency} - ${maxPrice} ${currency}`}
            </span>
            <span>·</span>
            <span className="text-slate-500">متوفر في المخزون (In Stock)</span>
          </div>

          <p className="text-xs text-[#4d5156] leading-relaxed line-clamp-2">
            {currentSeo.metaDescription || settings.heroSubheadline}
          </p>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-3 text-[11px] text-[#1a0dab]">
            {(settings.faqs || []).slice(0, 3).map((faq, idx) => (
              <span key={idx} className="hover:underline cursor-pointer truncate max-w-[220px]">
                ← {faq.q}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 2. SEO Form Inputs */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <h4 className="font-black text-xs text-slate-900 flex items-center gap-1.5 border-b pb-2">
          <Sparkles className="w-4 h-4 text-amber-600" />
          <span>تخصيص العناوين والكلمات الدلالية لـ Google</span>
        </h4>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-bold text-slate-800">
              عنوان المتجر في محرك البحث (Title Tag):
            </label>
            <span className={`text-[10px] font-bold ${titleLength >= 35 && titleLength <= 65 ? 'text-emerald-600' : 'text-amber-600'}`}>
              {titleLength} حرف (المثالي بين 35 و 65 حرفاً)
            </span>
          </div>
          <input
            type="text"
            value={currentSeo.metaTitle || ''}
            onChange={(e) => handleUpdateSeo({ metaTitle: e.target.value })}
            placeholder="مثال: كريم المعجزة Rheumatoid Arthritis Miracle Cream الأصلي بالمغرب | لراحة المفاصل والعضلات"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:border-blue-500 focus:bg-white bg-slate-50"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-bold text-slate-800">
              وصف المتجر في محرك البحث (Meta Description):
            </label>
            <span className={`text-[10px] font-bold ${descLength >= 120 && descLength <= 165 ? 'text-emerald-600' : 'text-amber-600'}`}>
              {descLength} حرف (المثالي بين 120 و 160 حرفاً)
            </span>
          </div>
          <textarea
            rows={3}
            value={currentSeo.metaDescription || ''}
            onChange={(e) => handleUpdateSeo({ metaDescription: e.target.value })}
            placeholder="اكتب وصفاً جذاباً يشجع الزبون على الضغط على موقعك في جوجل..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:border-blue-500 focus:bg-white bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            الكلمات المفتاحية المستهدفة في المغرب (Keywords):
          </label>
          <input
            type="text"
            value={currentSeo.keywords || ''}
            onChange={(e) => handleUpdateSeo({ keywords: e.target.value })}
            placeholder="افصل بين الكلمات بفواصل (,)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:border-blue-500 focus:bg-white bg-slate-50"
          />
          <p className="text-[10px] text-slate-500 mt-1">
            💡 كلمات مفتاحية عالية البحث: كريم المعجزة، Rheumatoid Arthritis Miracle Cream، Afrique Soap، كريم التدليك الموضعي، راحة الركبتين، ألم الظهر والرقبة، المغرب
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              رمز التحقق من Google Search Console:
            </label>
            <input
              type="text"
              dir="ltr"
              value={currentSeo.googleSiteVerification || ''}
              onChange={(e) => handleUpdateSeo({ googleSiteVerification: extractVerificationToken(e.target.value) })}
              placeholder="مثال: 8UW6k9fJy7ZHt6CN8m0Ug3S8TBp0rb9vugJX8pX5lNo"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs text-left bg-slate-50 focus:bg-white focus:border-blue-500"
            />
            <p className="text-[10px] text-slate-500 mt-1">
              يمكنك لصق الرمز مباشرة أو لصق وسم HTML Tag الكامل وسيُستخرج الرمز تلقائياً.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 text-blue-600" />
              <span>الرابط الأساسي الرسمي (Canonical URL - اختياري):</span>
            </label>
            <input
              type="url"
              dir="ltr"
              value={currentSeo.canonicalUrl || ''}
              onChange={(e) => handleUpdateSeo({ canonicalUrl: e.target.value })}
              placeholder="https://www.sanambio.online/"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs text-left bg-slate-50 focus:bg-white focus:border-blue-500"
            />
            <p className="text-[10px] text-slate-500 mt-1">
              اتركه فارغاً لاستخدام رابط الدومين الحالي تلقائياً في خريطة الموقع ووسم Canonical.
            </p>
          </div>
        </div>

        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
          <div>
            <span className="text-xs font-bold text-slate-900 block">تفعيل البيانات المنظمة Schema.org (JSON-LD)</span>
            <span className="text-[10px] text-slate-500">يُظهر تقييمات النجوم والأسعار والأسئلة الشائعة في نتائج جوجل الغنية.</span>
          </div>
          <input
            type="checkbox"
            checked={currentSeo.enableStructuredData !== false}
            onChange={(e) => handleUpdateSeo({ enableStructuredData: e.target.checked })}
            className="w-4 h-4 accent-blue-600 cursor-pointer"
          />
        </label>
      </div>

      {/* 3. Fast Indexing Step-by-Step Guide for Google */}
      <div className="bg-amber-50/70 border border-amber-200 p-4 sm:p-5 rounded-2xl shadow-xs space-y-3">
        <h4 className="font-black text-xs text-amber-950 flex items-center gap-1.5">
          <Zap className="w-4 h-4 text-amber-600" />
          <span>خطوات أرشفة متجرك وظهوره في نتائج بحث جوجل:</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-white p-3.5 rounded-xl border border-amber-200/80 space-y-1">
            <span className="font-black text-amber-900 block">1. فتح Google Search Console</span>
            <p className="text-[11px] text-slate-600">
              ادخل لحسابك واضغط على "إضافة موقع" (URL Prefix) وأدخل رابط متجرك الرسمي.
            </p>
            <a
              href="https://search.google.com/search-console"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline pt-1"
            >
              <span>فتح Google Search Console</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-amber-200/80 space-y-1">
            <span className="font-black text-amber-900 block">2. إثبات الملكية برمز HTML Tag</span>
            <p className="text-[11px] text-slate-600">
              انسخ رمز التحقق وضعه في خانة رمز التحقق أعلاه ثم اضغط حفظ إعدادات السيو.
            </p>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-amber-200/80 space-y-1">
            <span className="font-black text-amber-900 block">3. إرسال ملف Sitemap</span>
            <p className="text-[11px] text-slate-600">
              في القائمة الجانبية اضغط على "Sitemaps" وأدخل <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-[10px]">sitemap.xml</code> ثم اضغط إرسال.
            </p>
          </div>
        </div>
      </div>

      {/* 4. Technical SEO Files: Sitemap & Robots.txt */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <h4 className="font-black text-xs text-slate-900 flex items-center gap-1.5 border-b pb-2">
          <FileCode className="w-4 h-4 text-blue-600" />
          <span>ملفات الأرشفة الديناميكية لزواحف جوجل (Sitemap & Robots.txt)</span>
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="font-bold text-slate-900 block">ملف خريطة الموقع (Sitemap XML):</span>
              <span className="text-[10px] text-slate-500 font-mono block truncate">/sitemap.xml (محدّث تلقائياً بالدومين والصور الحية)</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 px-2 py-1.5 rounded-lg text-[11px] font-bold"
              >
                معاينة
              </a>
              <button
                type="button"
                onClick={() => copyToClipboard('https://www.sanambio.online/sitemap.xml', 'sitemap')}
                className="flex items-center gap-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
              >
                {copiedLink === 'sitemap' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink === 'sitemap' ? 'تم النسخ' : 'نسخ'}</span>
              </button>
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="font-bold text-slate-900 block">ملف توجيه الزواحف (Robots.txt):</span>
              <span className="text-[10px] text-slate-500 font-mono block truncate">/robots.txt (يمنع أرشفة لوحة الأدمن والـ API)</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href="/robots.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 px-2 py-1.5 rounded-lg text-[11px] font-bold"
              >
                معاينة
              </a>
              <button
                type="button"
                onClick={() => copyToClipboard('https://www.sanambio.online/robots.txt', 'robots')}
                className="flex items-center gap-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
              >
                {copiedLink === 'robots' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink === 'robots' ? 'تم النسخ' : 'نسخ'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Google SEO Checklist */}
      <div className="bg-emerald-50/60 border border-emerald-200 p-4 rounded-2xl text-xs space-y-2.5">
        <span className="font-black text-emerald-950 block text-xs">
          ✅ قائمة فحص جودة السيو (SEO Audit Checklist):
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-[11px] text-emerald-900 font-semibold">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>بيانات Schema.org المنظمة للمنتج والأسئلة مفعلة</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>تقييمات النجوم والأسعار محدثة تلقائياً من القاعدة</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>كروت المشاركة في فيسبوك وواتساب مفعلة</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>تحديد النطاق الجغرافي ولغة الموقع (ar-MA)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>خريطة الموقع Sitemap.xml و Robots.txt ديناميكية</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>حجب مسارات الإدارة والبيانات الحساسة عن الأرشفة</span>
          </div>
        </div>
      </div>
    </div>
  );
};
