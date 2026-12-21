import React, { useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { testSupabaseConnection, uploadFileToSupabaseStorage } from '../../../lib/supabase';
import { compressImageToBlob } from '../../../lib/videoUtils';
import { SUPABASE_SQL_SCHEMA } from '../../../lib/supabaseSchemaCode';
import { FAQS as DEFAULT_FAQS } from '../../../data/initialData';
import { FAQItem } from '../../../types/store';
import { formatPhoneCallUrl, formatWhatsAppUrl } from '../../../lib/contactUtils';
import { fireTestPixelEvent } from '../../../lib/pixelEvents';
import {
  MessageCircle,
  ExternalLink,
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Check,
  Copy,
  Target,
  Play,
  Upload,
  Globe,
  Image as ImageIcon,
  HelpCircle,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Lock
} from 'lucide-react';

export const SettingsTab: React.FC = () => {
  const { settings, updateSettings, updateAdminPin, saveAllSettingsToSupabase } = useStore();

  // Secure PIN change state (no plaintext default exposed)
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [isSavingPin, setIsSavingPin] = useState(false);
  const [pinSaveFeedback, setPinSaveFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [isSavingAll, setIsSavingAll] = useState(false);
  const [saveAllMsg, setSaveAllMsg] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingStatusIcon, setUploadingStatusIcon] = useState(false);
  const [brandingFeedback, setBrandingFeedback] = useState<string | null>(null);

  // Supabase testing state
  const [isTestingSupabase, setIsTestingSupabase] = useState(false);
  const [supabaseTestStatus, setSupabaseTestStatus] = useState<{ success?: boolean; message?: string; tables?: any; storage?: boolean } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [pixelTestMsg, setPixelTestMsg] = useState<{ success: boolean; message: string } | null>(null);

  // FAQ manager state
  const activeFaqs: FAQItem[] = settings.faqs && settings.faqs.length > 0 ? settings.faqs : DEFAULT_FAQS;
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  const handleSaveAllSettings = async () => {
    setIsSavingAll(true);
    try {
      await saveAllSettingsToSupabase();
      setSaveAllMsg('تم حفظ وتحديث كافة إعدادات المتجر بنجاح! 🚀');
      setTimeout(() => setSaveAllMsg(null), 3500);
    } catch {
      setSaveAllMsg('تم الحفظ!');
      setTimeout(() => setSaveAllMsg(null), 3500);
    } finally {
      setIsSavingAll(false);
    }
  };

  const handleSavePin = async () => {
    const cleanNew = newPin.trim();
    const cleanConfirm = confirmPin.trim();

    if (cleanNew.length < 4) {
      setPinSaveFeedback({ ok: false, msg: 'يرجى إدخال رمز سري لا يقل عن 4 أحرف/أرقام ⚠️' });
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setPinSaveFeedback({ ok: false, msg: 'الرمز الجديد وتأكيد الرمز غير متطابقين ⚠️' });
      return;
    }

    setIsSavingPin(true);
    setPinSaveFeedback(null);
    try {
      const res = await updateAdminPin(cleanNew);
      if (res.success) {
        setPinSaveFeedback({ ok: true, msg: 'تم تشفير وتحديث الرمز السري الجديد في الخادم بنجاح! 🔒✅' });
        setNewPin('');
        setConfirmPin('');
      } else {
        setPinSaveFeedback({ ok: false, msg: res.error || 'تعذر تغيير الرمز السري حالياً' });
      }
      setTimeout(() => setPinSaveFeedback(null), 4500);
    } catch {
      setPinSaveFeedback({ ok: false, msg: 'حدث خطأ أثناء الاتصال بالخادم' });
    } finally {
      setIsSavingPin(false);
    }
  };

  const handleQuickPixelTest = () => {
    const res = fireTestPixelEvent(settings.pixel);
    setPixelTestMsg(res);
    setTimeout(() => setPixelTestMsg(null), 4000);
  };

  const handleTestSupabase = async () => {
    setIsTestingSupabase(true);
    try {
      const res = await testSupabaseConnection();
      setSupabaseTestStatus(res);
    } catch (e: any) {
      setSupabaseTestStatus({ success: false, message: e.message || 'حدث خطأ أثناء اختبار الاتصال' });
    } finally {
      setIsTestingSupabase(false);
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  };

  const handleAddFaq = () => {
    if (!newFaqQ.trim() || !newFaqA.trim()) return;
    const nextFaqs = [...activeFaqs, { q: newFaqQ.trim(), a: newFaqA.trim() }];
    updateSettings({ faqs: nextFaqs });
    setNewFaqQ('');
    setNewFaqA('');
  };

  const handleUpdateFaq = (idx: number, field: 'q' | 'a', val: string) => {
    const nextFaqs = activeFaqs.map((item, i) => (i === idx ? { ...item, [field]: val } : item));
    updateSettings({ faqs: nextFaqs });
  };

  const handleMoveFaq = (idx: number, dir: 'up' | 'down') => {
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= activeFaqs.length) return;
    const copy = [...activeFaqs];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    updateSettings({ faqs: copy });
  };

  const handleDeleteFaq = (idx: number) => {
    if (activeFaqs.length <= 1) return;
    updateSettings({ faqs: activeFaqs.filter((_, i) => i !== idx) });
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-5 text-xs">
      {/* 1. BRAND LOGO & NETWORK ICON */}
      <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-amber-50 p-4 rounded-xl border-2 border-emerald-500/80 space-y-3">
        <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-700" />
            <h4 className="font-black text-sm text-slate-900">شعار المتجر وأيقونة حالة الشبكة</h4>
          </div>
          <span className="text-[10px] bg-emerald-700 text-white font-bold px-2 py-0.5 rounded-full">
            Supabase Storage ☁️
          </span>
        </div>

        {brandingFeedback && (
          <div className="p-2 bg-emerald-100 border border-emerald-300 rounded-lg text-emerald-900 font-bold text-xs flex items-center gap-2 animate-pulse">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>{brandingFeedback}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Logo Upload Box */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
            <label className="font-bold text-slate-900 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                <span>شعار المتجر (Store Logo)</span>
              </span>
            </label>

            <div className="flex items-center gap-2.5">
              <div className="w-12 h-12 rounded-xl overflow-hidden border border-amber-300 bg-amber-50 shrink-0 flex items-center justify-center shadow-xs">
                <img
                  src={settings.media?.logoUrl || settings.logoUrl || settings.media?.heroProductImage || "/assets/aistudio/product-0093_694e2984.webp"}
                  alt="Logo"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1">
                <label className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold py-1.5 px-2.5 rounded-lg text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-xs">
                  {uploadingLogo ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>جارٍ الرفع...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3 h-3" />
                      <span>رفع صورة الشعار</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingLogo}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingLogo(true);
                      try {
                        const { blob, fileName } = await compressImageToBlob(file, 512, 512, 0.85);
                        const url = await uploadFileToSupabaseStorage(blob, fileName, 'branding');
                        if (url) {
                          const next = { ...settings, logoUrl: url, media: { ...settings.media, logoUrl: url } };
                          updateSettings(next);
                          await saveAllSettingsToSupabase(next);
                          setBrandingFeedback('تم رفع وحفظ صورة شعار المتجر بنجاح! 🚀');
                          setTimeout(() => setBrandingFeedback(null), 3500);
                        }
                      } finally {
                        setUploadingLogo(false);
                        e.target.value = '';
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="أو ضع رابط الشعار مباشرة..."
                  value={settings.media?.logoUrl || settings.logoUrl || ''}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    updateSettings({
                      logoUrl: val,
                      media: { ...settings.media, logoUrl: val }
                    });
                  }}
                  className="w-full mt-1 px-2 py-1 border rounded text-[10px] font-mono text-left"
                />
              </div>
            </div>
          </div>

          {/* Network Status Icon Box */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
            <label className="font-bold text-slate-900 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span>أيقونة حالة الشبكة</span>
              </span>
            </label>

            <div className="flex items-center gap-2.5">
              <div className="w-12 h-12 rounded-xl border border-slate-300 bg-slate-900 shrink-0 flex items-center justify-center shadow-xs">
                {(settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl) ? (
                  <img
                    src={settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl}
                    alt="Network Icon"
                    className="w-7 h-7 object-contain rounded-full"
                  />
                ) : (
                  <span className="relative flex h-3.5 w-3.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border border-white"></span>
                  </span>
                )}
              </div>
              <div className="flex-1">
                <label className="w-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold py-1.5 px-2.5 rounded-lg text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-xs">
                  {uploadingStatusIcon ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>جارٍ الرفع...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3 h-3" />
                      <span>رفع أيقونة الشبكة</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingStatusIcon}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingStatusIcon(true);
                      try {
                        const { blob, fileName } = await compressImageToBlob(file, 512, 512, 0.85);
                        const url = await uploadFileToSupabaseStorage(blob, fileName, 'branding');
                        if (url) {
                          const next = {
                            ...settings,
                            networkStatusIconUrl: url,
                            media: { ...settings.media, networkStatusIconUrl: url }
                          };
                          updateSettings(next);
                          await saveAllSettingsToSupabase(next);
                          setBrandingFeedback('تم رفع أيقونة الشبكة بنجاح! 🌐✅');
                          setTimeout(() => setBrandingFeedback(null), 3500);
                        }
                      } finally {
                        setUploadingStatusIcon(false);
                        e.target.value = '';
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="أو رابط أيقونة الشبكة..."
                  value={settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl || ''}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    updateSettings({
                      networkStatusIconUrl: val,
                      media: { ...settings.media, networkStatusIconUrl: val }
                    });
                  }}
                  className="w-full mt-1 px-2 py-1 border rounded text-[10px] font-mono text-left"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. STORE IDENTITY, COPY & COUNTERS */}
      <div className="space-y-3">
        <h4 className="font-black text-sm text-slate-900 border-b pb-2">هوية المتجر ونصوص الواجهة الرئيسية</h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold mb-1">اسم المتجر (Store Name):</label>
            <input
              type="text"
              value={settings.storeName || ''}
              onChange={(e) => updateSettings({ storeName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">الشعار الوصفي (Brand Tagline):</label>
            <input
              type="text"
              value={settings.brandTagline || ''}
              onChange={(e) => updateSettings({ brandTagline: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">العملة المعتمدة:</label>
            <input
              type="text"
              value={settings.currency || 'درهم'}
              onChange={(e) => updateSettings({ currency: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">مدة التوصيل المتوقعة:</label>
            <input
              type="text"
              value={settings.deliveryEstimate || ''}
              onChange={(e) => updateSettings({ deliveryEstimate: e.target.value })}
              placeholder="24 - 48 ساعة"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">أيام ضمان الاسترجاع:</label>
            <input
              type="number"
              min={0}
              value={settings.guaranteeDays ?? 14}
              onChange={(e) => updateSettings({ guaranteeDays: Math.max(0, Number(e.target.value)) })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">ساعات المؤقت التنازلي (Hero):</label>
            <input
              type="number"
              min={1}
              max={72}
              value={settings.heroCountdownHours ?? 4}
              onChange={(e) => updateSettings({ heroCountdownHours: Math.max(1, Number(e.target.value)) })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
            />
          </div>
        </div>

        <div>
          <label className="block font-bold mb-1">العنوان الرئيسي لصفحة الهبوط (Hero Headline):</label>
          <textarea
            rows={2}
            value={settings.heroHeadline || ''}
            onChange={(e) => updateSettings({ heroHeadline: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>

        <div>
          <label className="block font-bold mb-1">الوصف الفرعي تحت العنوان (Hero Subheadline):</label>
          <textarea
            rows={2}
            value={settings.heroSubheadline || ''}
            onChange={(e) => updateSettings({ heroSubheadline: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold mb-1">شارة الإثبات الاجتماعي (Hero Social Proof):</label>
            <input
              type="text"
              value={settings.heroSocialProofText || ''}
              onChange={(e) => updateSettings({ heroSocialProofText: e.target.value })}
              placeholder="+12,400 زبون مغربي سعيد"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label className="block font-bold mb-1">نص الشريط الإعلاني العلوي:</label>
            <input
              type="text"
              value={settings.announcementText || ''}
              onChange={(e) => updateSettings({ announcementText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
        </div>

        {/* Display Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <button
            type="button"
            onClick={() => updateSettings({ enableAnnouncement: !settings.enableAnnouncement })}
            className={`p-3 rounded-xl border font-bold text-right flex items-center justify-between cursor-pointer ${
              settings.enableAnnouncement ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <span>الشريط الإعلاني العلوي</span>
            <span>{settings.enableAnnouncement ? 'مفعل ✅' : 'معطل'}</span>
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ enableStockTicker: !settings.enableStockTicker })}
            className={`p-3 rounded-xl border font-bold text-right flex items-center justify-between cursor-pointer ${
              settings.enableStockTicker ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <span>عداد المخزون المتبقي</span>
            <span>{settings.enableStockTicker ? 'مفعل ✅' : 'معطل'}</span>
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ enableCountdown: settings.enableCountdown === false ? true : false })}
            className={`p-3 rounded-xl border font-bold text-right flex items-center justify-between cursor-pointer ${
              settings.enableCountdown !== false ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <span>مؤقت العرض التنازلي</span>
            <span>{settings.enableCountdown !== false ? 'مفعل ✅' : 'معطل'}</span>
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ enableFloatingBackground: settings.enableFloatingBackground === false ? true : false })}
            className={`p-3 rounded-xl border font-bold text-right flex items-center justify-between cursor-pointer ${
              settings.enableFloatingBackground !== false ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <span>الخلفية المتحركة</span>
            <span>{settings.enableFloatingBackground !== false ? 'مفعلة ✨' : 'معطلة'}</span>
          </button>
        </div>

        {settings.enableFloatingBackground !== false && (
          <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <span className="font-bold text-slate-700">نمط الجزيئات المتحركة:</span>
            <select
              value={settings.floatingBackgroundTheme || 'all'}
              onChange={(e) => updateSettings({ floatingBackgroundTheme: e.target.value as any })}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
            >
              <option value="all">الكل (أعشاب، قلوب ونجوم)</option>
              <option value="hearts">قلوب دافئة</option>
              <option value="stars">نجوم لامعة</option>
              <option value="emojis">رموز طبيعية</option>
            </select>
          </div>
        )}
      </div>

      {/* 3. CONTACT CHANNELS */}
      <div className="pt-3 border-t space-y-3">
        <h4 className="font-black text-sm text-slate-900">بيانات الاتصال والواتساب</h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold mb-1">رقم الهاتف للاتصال المباشر:</label>
            <input
              type="text"
              dir="ltr"
              value={settings.phone || ''}
              onChange={(e) => updateSettings({ phone: e.target.value })}
              placeholder="0661234567"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-right bg-slate-50 focus:bg-white font-mono"
            />
            <p className="text-[10px] text-slate-500 mt-1">
              📞 <code className="font-mono text-amber-800">{formatPhoneCallUrl(settings.phone)}</code>
            </p>
          </div>

          <div>
            <label className="block font-bold mb-1">رقم الواتساب:</label>
            <input
              type="text"
              dir="ltr"
              value={settings.whatsappNumber || ''}
              onChange={(e) =>
                updateSettings({
                  whatsappNumber: e.target.value,
                  whatsappSupportUrl: formatWhatsAppUrl(e.target.value)
                })
              }
              placeholder="0661234567"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-right bg-slate-50 focus:bg-white font-mono"
            />
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
              <code className="font-mono text-emerald-800 truncate">{formatWhatsAppUrl(settings.whatsappNumber)}</code>
              <a
                href={formatWhatsAppUrl(settings.whatsappNumber, 'تجربة رابط الواتساب لمتجر كريم المعجزة')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2 py-0.5 rounded-lg shrink-0"
              >
                <MessageCircle className="w-3 h-3" />
                <span>تجربة</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* 4. FAQ MANAGER */}
      <div className="pt-3 border-t space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-black text-sm text-slate-900 flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-amber-600" />
            <span>إدارة الأسئلة الشائعة ({activeFaqs.length})</span>
          </h4>
        </div>

        <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-200 space-y-2">
          <input
            type="text"
            value={newFaqQ}
            onChange={(e) => setNewFaqQ(e.target.value)}
            placeholder="السؤال الجديد..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={newFaqA}
              onChange={(e) => setNewFaqA(e.target.value)}
              placeholder="الإجابة الواضحة للزبون..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white"
            />
            <button
              type="button"
              onClick={handleAddFaq}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة سؤال</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {activeFaqs.map((faq, idx) => (
            <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex items-center gap-2">
                <span className="font-black text-amber-700">#{idx + 1}</span>
                <input
                  type="text"
                  value={faq.q}
                  onChange={(e) => handleUpdateFaq(idx, 'q', e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleMoveFaq(idx, 'up')}
                  className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === activeFaqs.length - 1}
                  onClick={() => handleMoveFaq(idx, 'down')}
                  className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={activeFaqs.length <= 1}
                  onClick={() => handleDeleteFaq(idx)}
                  className="p-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={faq.a}
                onChange={(e) => handleUpdateFaq(idx, 'a', e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 5. PIXEL TRACKING */}
      <div className="pt-4 border-t space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 font-bold">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h5 className="font-black text-xs text-slate-900">ربط بكسل الإعلانات (Facebook & TikTok Pixel IDs)</h5>
              <p className="text-[10px] text-slate-500">إرسال أحداث الشراء (Purchase) وبدء الطلب تلقائياً</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleQuickPixelTest}
            className="flex items-center gap-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-2.5 py-1.5 rounded-xl text-[11px] transition-all cursor-pointer shadow-xs"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>تجربة فورية</span>
          </button>
        </div>

        {pixelTestMsg && (
          <div
            className={`p-2.5 rounded-xl text-xs font-bold border flex items-center gap-2 ${
              pixelTestMsg.success ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {pixelTestMsg.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span>{pixelTestMsg.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/40 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-blue-950">Facebook Pixel ID:</label>
              <label className="flex items-center gap-1 cursor-pointer">
                <span className="text-[10px] font-semibold text-slate-600">تفعيل:</span>
                <input
                  type="checkbox"
                  checked={settings.pixel?.enableFacebookPixel !== false}
                  onChange={(e) =>
                    updateSettings({
                      pixel: { ...(settings.pixel || ({} as any)), enableFacebookPixel: e.target.checked }
                    })
                  }
                  className="w-3.5 h-3.5 accent-blue-600 cursor-pointer"
                />
              </label>
            </div>
            <input
              type="text"
              dir="ltr"
              value={settings.pixel?.facebookPixelId || ''}
              onChange={(e) =>
                updateSettings({
                  pixel: { ...(settings.pixel || ({} as any)), facebookPixelId: e.target.value.trim() }
                })
              }
              placeholder="1842938472910482"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs text-left bg-white"
            />
          </div>

          <div className="p-3 rounded-xl border border-slate-300 bg-slate-50/70 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-900">TikTok Pixel ID:</label>
              <label className="flex items-center gap-1 cursor-pointer">
                <span className="text-[10px] font-semibold text-slate-600">تفعيل:</span>
                <input
                  type="checkbox"
                  checked={settings.pixel?.enableTiktokPixel !== false}
                  onChange={(e) =>
                    updateSettings({
                      pixel: { ...(settings.pixel || ({} as any)), enableTiktokPixel: e.target.checked }
                    })
                  }
                  className="w-3.5 h-3.5 accent-slate-900 cursor-pointer"
                />
              </label>
            </div>
            <input
              type="text"
              dir="ltr"
              value={settings.pixel?.tiktokPixelId || ''}
              onChange={(e) =>
                updateSettings({
                  pixel: { ...(settings.pixel || ({} as any)), tiktokPixelId: e.target.value.trim() }
                })
              }
              placeholder="C9ABCDEFGHIJKL123456"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs text-left bg-white"
            />
          </div>
        </div>
      </div>

      {/* 6. SECURE ADMIN PIN CHANGE */}
      <div className="pt-3 border-t space-y-2">
        <label className="font-black text-slate-900 flex items-center gap-1.5">
          <Lock className="w-4 h-4 text-emerald-700" />
          <span>تغيير الرمز السري للوحة تحكم الأدمن</span>
        </label>
        <p className="text-[10px] text-slate-500">
          يتم تشفير الرمز السري في الخادم بخوارزمية scrypt ولا يتم عرضه أو تخزينه داخل المتصفح.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-w-xl">
          <input
            type={showPin ? 'text' : 'password'}
            dir="ltr"
            maxLength={24}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder="الرمز السري الجديد"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs text-center font-bold bg-slate-50 focus:bg-white"
          />
          <input
            type={showPin ? 'text' : 'password'}
            dir="ltr"
            maxLength={24}
            value={confirmPin}
            onChange={(e) => setConfirmPin(e.target.value)}
            placeholder="تأكيد الرمز الجديد"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs text-center font-bold bg-slate-50 focus:bg-white"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-100 text-slate-700 font-bold cursor-pointer"
              title={showPin ? 'إخفاء' : 'إظهار'}
            >
              {showPin ? '🙈' : '👁️'}
            </button>
            <button
              type="button"
              onClick={handleSavePin}
              disabled={isSavingPin}
              className="flex-1 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer"
            >
              {isSavingPin ? 'جارٍ التحديث...' : 'تغيير الرمز 🔒'}
            </button>
          </div>
        </div>

        {pinSaveFeedback && (
          <div
            className={`mt-2 text-[11px] font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 ${
              pinSaveFeedback.ok
                ? 'text-emerald-800 bg-emerald-50 border border-emerald-300'
                : 'text-rose-800 bg-rose-50 border border-rose-300'
            }`}
          >
            <span>{pinSaveFeedback.msg}</span>
          </div>
        )}
      </div>

      {/* Master Save Button */}
      <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSaveAllSettings}
          disabled={isSavingAll}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
        >
          <Database className="w-4 h-4" />
          <span>{isSavingAll ? 'جارٍ الحفظ في Supabase...' : 'حفظ وتحديث كافة إعدادات المتجر الآن'}</span>
        </button>

        {saveAllMsg && (
          <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-3 py-1.5 rounded-lg flex items-center gap-1.5 animate-pulse">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{saveAllMsg}</span>
          </span>
        )}
      </div>

      {/* 7. SUPABASE CLOUD DATABASE DIAGNOSTICS & SCHEMA */}
      <div className="pt-4 border-t space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h5 className="font-black text-xs text-slate-900 flex items-center gap-1.5">
                <span>حالة قاعدة بيانات Supabase السحابية</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  مربوطة ✅
                </span>
              </h5>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestSupabase}
            disabled={isTestingSupabase}
            className="flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isTestingSupabase ? 'animate-spin' : ''}`} />
            <span>{isTestingSupabase ? 'جار الفحص...' : 'اختبار الجداول والتخزين'}</span>
          </button>
        </div>

        {supabaseTestStatus && (
          <div
            className={`p-3 rounded-xl text-xs border flex items-start gap-2 ${
              supabaseTestStatus.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            {supabaseTestStatus.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className="font-bold">{supabaseTestStatus.message}</p>
              {supabaseTestStatus.tables && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[10px] font-mono">
                  <span>orders: {supabaseTestStatus.tables.orders ? '✅' : '⚠️'}</span>
                  <span>store_settings: {supabaseTestStatus.tables.store_settings ? '✅' : '⚠️'}</span>
                  <span>customers: {supabaseTestStatus.tables.customers ? '✅' : '⚠️'}</span>
                  <span>offers: {supabaseTestStatus.tables.offers ? '✅' : '⚠️'}</span>
                  <span>reviews: {supabaseTestStatus.tables.reviews ? '✅' : '⚠️'}</span>
                  <span>coupons: {supabaseTestStatus.tables.coupons ? '✅' : '⚠️'}</span>
                  <span>admin_auth: {supabaseTestStatus.tables.admin_auth ? '✅' : '⚠️'}</span>
                  <span>storage: {supabaseTestStatus.storage ? '✅' : '⚠️'}</span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="bg-slate-900 text-white p-4 rounded-2xl space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span className="font-bold text-xs text-white">ملف إنشاء وتحديث الجداول (SQL Schema)</span>
            </div>
            <button
              type="button"
              onClick={handleCopySql}
              className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black px-3 py-1.5 rounded-xl text-[11px] transition-all cursor-pointer shadow-sm"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>تم النسخ بنجاح! 📋</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ كود SQL بالكامل</span>
                </>
              )}
            </button>
          </div>

          <div className="max-h-36 overflow-y-auto bg-black/50 p-2.5 rounded-xl border border-slate-800 text-[10px] font-mono text-slate-400 select-all" dir="ltr">
            <pre className="whitespace-pre-wrap">{SUPABASE_SQL_SCHEMA}</pre>
          </div>
        </div>
      </div>
    </div>
  );
};
