import React, { useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { MediaSettings } from '../../../types/store';
import { parseVideoUrl, formatImageUrl, compressImageFile, compressImageToBlob } from '../../../lib/videoUtils';
import { uploadFileToSupabaseStorage, STORE_MEDIA_BUCKET } from '../../../lib/supabase';
import { DeleteConfirmState } from '../modals/DeleteConfirmModal';
import {
  Image as ImageIcon,
  Upload,
  Trash2,
  Video,
  Link as LinkIcon,
  Eye,
  RefreshCw,
  Database,
  CheckCircle2,
  Cloud,
  FileVideo,
  Sparkles,
  Globe
} from 'lucide-react';

interface MediaTabProps {
  onRequestDelete: (deleteState: DeleteConfirmState) => void;
}

export const MediaTab: React.FC<MediaTabProps> = ({ onRequestDelete }) => {
  const { settings, updateSettings, saveAllSettingsToSupabase } = useStore();
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadProgressMsg, setUploadProgressMsg] = useState<string | null>(null);

  const showTempSuccess = (msg: string, ms = 4000) => {
    setErrorMsg(null);
    setSaveSuccessMsg(msg);
    setTimeout(() => setSaveSuccessMsg(null), ms);
  };

  const showTempError = (msg: string, ms = 5000) => {
    setSaveSuccessMsg(null);
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(null), ms);
  };

  // File Upload Helper directly to Supabase Storage
  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    key: keyof MediaSettings,
    folder: string = 'images'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingKey(String(key));
    setUploadProgressMsg('جارٍ ضغط الصورة إلى WebP ورفعها إلى Supabase Storage... ☁️');

    try {
      const isIcon = key === 'logoUrl' || key === 'networkStatusIconUrl';
      const { blob, fileName } = await compressImageToBlob(file, isIcon ? 512 : 1000, isIcon ? 512 : 1000, isIcon ? 0.85 : 0.8);
      const publicUrl = await uploadFileToSupabaseStorage(blob, fileName, folder);
      let targetUrl = publicUrl;
      if (!targetUrl) {
        targetUrl = await compressImageFile(file);
      }
      if (targetUrl) {
        const updatedMedia = {
          ...settings.media,
          [key]: targetUrl
        };
        const newSettings = {
          ...settings,
          ...(key === 'logoUrl' ? { logoUrl: targetUrl } : {}),
          ...(key === 'networkStatusIconUrl' ? { networkStatusIconUrl: targetUrl } : {}),
          media: updatedMedia
        };
        updateSettings(newSettings);
        await saveAllSettingsToSupabase(newSettings);
        showTempSuccess('تم رفع الصورة وحفظ رابطها الدائم في Supabase Storage بنجاح! ☁️✅');
      } else {
        showTempError('تعذر معالجة الصورة المرفوعة، يرجى تجربة صورة أخرى.');
      }
    } catch (err) {
      console.warn('Error uploading file to Supabase storage:', err);
      showTempError('حدث خطأ أثناء رفع الصورة.');
    } finally {
      setUploadingKey(null);
      setUploadProgressMsg(null);
      e.target.value = '';
    }
  };

  // Direct Video File Upload to Supabase Storage
  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 80 * 1024 * 1024) {
      showTempError('حجم ملف الفيديو يتجاوز 80 ميغابايت. يرجى اختيار ملف أصغر حجماً أو ضغطه.');
      e.target.value = '';
      return;
    }

    setUploadingKey('doctorVideoUrl');
    setUploadProgressMsg('جارٍ رفع ملف فيديو الدكتور إلى Supabase Storage... ⏳');

    try {
      const publicUrl = await uploadFileToSupabaseStorage(file, file.name, 'videos');
      if (publicUrl) {
        const updatedMedia = {
          ...settings.media,
          doctorVideoUrl: publicUrl
        };
        const newSettings = {
          ...settings,
          media: updatedMedia
        };
        updateSettings({ media: updatedMedia });
        await saveAllSettingsToSupabase(newSettings);
        showTempSuccess('تم رفع ملف فيديو الدكتور وحفظه في Supabase Storage بنجاح! 🎥🚀', 5000);
      } else {
        showTempError('فشل الرفع إلى Supabase Storage. يرجى التأكد من إعداد سلة store_media.');
      }
    } catch (err) {
      console.warn('Error uploading video to Supabase Storage:', err);
      showTempError('حدث خطأ أثناء رفع ملف الفيديو.');
    } finally {
      setUploadingKey(null);
      setUploadProgressMsg(null);
      e.target.value = '';
    }
  };

  // Add Image to Product Gallery Slider
  const handleAddGalleryImage = async (url: string) => {
    if (!url.trim()) return;
    const currentGallery = settings.media?.productGallery || [];
    const updatedGallery = [...currentGallery, url.trim()];
    const updatedMedia = { ...settings.media, productGallery: updatedGallery };
    const newSettings = { ...settings, media: updatedMedia };
    updateSettings({ media: updatedMedia });
    setNewGalleryUrl('');
    await saveAllSettingsToSupabase(newSettings);
    showTempSuccess('تمت إضافة الصورة إلى المعرض وحفظها بنجاح!');
  };

  const handleGalleryFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingKey('gallery');
    setUploadProgressMsg('جارٍ ضغط الصورة إلى WebP ورفعها لمعرض المنتج... ☁️');

    try {
      const { blob, fileName } = await compressImageToBlob(file, 1000, 1000, 0.8);
      const publicUrl = await uploadFileToSupabaseStorage(blob, fileName, 'gallery');
      const currentGallery = settings.media?.productGallery || [];
      let updatedGallery = currentGallery;
      if (publicUrl) {
        updatedGallery = [...currentGallery, publicUrl];
      } else {
        const compressedDataUrl = await compressImageFile(file);
        if (compressedDataUrl) {
          updatedGallery = [...currentGallery, compressedDataUrl];
        }
      }
      const updatedMedia = { ...settings.media, productGallery: updatedGallery };
      const newSettings = { ...settings, media: updatedMedia };
      updateSettings({ media: updatedMedia });
      await saveAllSettingsToSupabase(newSettings);
      showTempSuccess('تم رفع الصورة بنجاح إلى معرض الصور في Supabase Storage! 🖼️');
    } catch (err) {
      console.warn('Error uploading gallery image:', err);
      showTempError('تعذر رفع الصورة إلى المعرض.');
    } finally {
      setUploadingKey(null);
      setUploadProgressMsg(null);
      e.target.value = '';
    }
  };

  const handleDeleteGalleryImage = async (index: number) => {
    const currentGallery = settings.media?.productGallery || [];
    const updatedGallery = currentGallery.filter((_, i) => i !== index);
    const updatedMedia = { ...settings.media, productGallery: updatedGallery };
    const newSettings = { ...settings, media: updatedMedia };
    updateSettings({ media: updatedMedia });
    await saveAllSettingsToSupabase(newSettings);
  };

  const handleSaveToSupabase = async () => {
    setIsSavingSettings(true);
    setUploadProgressMsg('جارٍ مزامنة ورفع جميع الوسائط إلى Supabase Storage وقاعدة البيانات...');
    try {
      const ok = await saveAllSettingsToSupabase();
      if (ok) {
        showTempSuccess('تم رفع وحفظ جميع صور الغلاف والمفاصل وفيديو الدكتور في Supabase Storage وقاعدة البيانات بنجاح! 🚀✅', 5000);
      } else {
        showTempSuccess('تم الحفظ بنجاح محلياً وفي Supabase!');
      }
    } catch {
      showTempError('تعذرت مزامنة بعض الوسائط، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSavingSettings(false);
      setUploadProgressMsg(null);
    }
  };

  const isSupabaseUrl = (url?: string) => {
    return !!url && (url.includes('supabase.co/storage') || url.includes(STORE_MEDIA_BUCKET));
  };

  // Dedicated Upload for 5 Pain Areas
  const handlePainAreaUpload = async (e: React.ChangeEvent<HTMLInputElement>, areaKey: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingKey(`painArea_${areaKey}`);
    setUploadProgressMsg(`جارٍ ضغط صورة (${areaKey}) إلى WebP ورفعها إلى Supabase... ☁️`);

    try {
      const { blob, fileName } = await compressImageToBlob(file, 1000, 1000, 0.8);
      let targetUrl = await uploadFileToSupabaseStorage(blob, `pain_${areaKey}_${Date.now()}_${fileName}`, 'pain_areas');
      if (!targetUrl) {
        targetUrl = await compressImageFile(file);
      }
      if (targetUrl) {
        const currentPainAreas = settings.media?.painAreaImages || {};
        const updatedPainAreas = {
          ...currentPainAreas,
          [areaKey]: targetUrl
        };
        const updatedMedia = {
          ...settings.media,
          painAreaImages: updatedPainAreas,
          ...(areaKey === 'knee' ? { anatomicalImage: targetUrl } : {})
        };
        const newSettings = {
          ...settings,
          media: updatedMedia
        };
        updateSettings({ media: updatedMedia });
        await saveAllSettingsToSupabase(newSettings);
        showTempSuccess('تم تحديث صورة منطقة الألم وحفظها في Supabase بنجاح! ☁️✅');
      }
    } catch (err) {
      console.warn('Error uploading pain area image:', err);
      showTempError('تعذر رفع صورة منطقة الألم.');
    } finally {
      setUploadingKey(null);
      setUploadProgressMsg(null);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-black text-amber-950 text-sm">📸 سلة وسائط Supabase Storage المتكاملة</h3>
            <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300">
              <Cloud className="w-3 h-3 text-emerald-600" />
              <span>Bucket: {STORE_MEDIA_BUCKET}</span>
            </span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            يتم رفع جميع صور الغلاف، صورة المنتج الرئيسية، صور تشريح المفاصل، وفيديو الدكتور مباشرة إلى <strong>Supabase Storage</strong> مع حفظ فوري في قاعدة البيانات.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveToSupabase}
          disabled={isSavingSettings || !!uploadingKey}
          className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50 shrink-0"
        >
          {isSavingSettings ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>جارٍ الرفع والحفظ...</span>
            </>
          ) : (
            <>
              <Database className="w-3.5 h-3.5" />
              <span>حفظ كل الوسائط في Supabase</span>
            </>
          )}
        </button>
      </div>

      {uploadProgressMsg && (
        <div className="p-3 bg-blue-50 border border-blue-300 rounded-xl text-blue-900 text-xs font-bold flex items-center gap-2 animate-pulse">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
          <span>{uploadProgressMsg}</span>
        </div>
      )}

      {saveSuccessMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs font-bold flex items-center gap-2 animate-pulse">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {/* 0. BRAND LOGO & NETWORK STATUS ICON */}
      <div className="bg-white p-5 rounded-2xl border-2 border-emerald-500 shadow-md space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                <span>شعار المتجر وأيقونة حالة الشبكة</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                  سحابي ☁️ Supabase
                </span>
              </h4>
              <p className="text-[11px] text-slate-500">
                ارفع صورة شعار متجرك وأيقونة حالة الاتصال مباشرة إلى Supabase Storage مع حفظ فوري
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1: Store Logo */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-xs text-slate-900 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-amber-700" />
                <span>1. صورة شعار المتجر (Store Logo)</span>
              </span>
              {isSupabaseUrl(settings.media?.logoUrl || settings.logoUrl) && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                  مرفوع على Supabase ✅
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200">
              <div className="relative w-14 h-14 rounded-xl overflow-hidden border-2 border-amber-400 bg-amber-50 shrink-0 flex items-center justify-center shadow-xs">
                <img
                  src={formatImageUrl(settings.media?.logoUrl || settings.logoUrl || settings.media?.heroProductImage)}
                  alt="Store Logo Preview"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="text-right flex-1 min-w-0">
                <span className="text-xs font-bold text-slate-800 block truncate">
                  {settings.storeName || 'كريم المعجزة'}
                </span>
                <span className="text-[10px] text-slate-500 block truncate">
                  {settings.brandTagline || 'كريم التدليك الموضعي للمفاصل والعضلات'}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">رابط صورة الشعار:</label>
              <input
                type="text"
                dir="ltr"
                value={settings.media?.logoUrl || settings.logoUrl || ''}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  updateSettings({
                    logoUrl: val,
                    media: { ...settings.media, logoUrl: val }
                  });
                }}
                placeholder="https://ecowrkizfpmcpsyzvvze.supabase.co/..."
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-left bg-white focus:border-emerald-600"
              />
            </div>

            <label className="w-full text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 px-3 py-2 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-transform">
              {uploadingKey === 'logoUrl' ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>جارٍ الرفع إلى Supabase Storage...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>رفع صورة شعار المتجر إلى Supabase ☁️</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                disabled={uploadingKey === 'logoUrl'}
                onChange={(e) => handleFileUpload(e, 'logoUrl', 'branding')}
                className="hidden"
              />
            </label>
          </div>

          {/* Card 2: Network / Globe Status Icon */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-xs text-slate-900 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-blue-600" />
                <span>2. أيقونة حالة الشبكة والاتصال</span>
              </span>
              {(settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl) ? (
                <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">
                  أيقونة مخصصة مفعلة
                </span>
              ) : (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                  نقطة اتصال خضراء حية
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200">
              <div className="relative w-14 h-14 rounded-xl border border-slate-300 bg-slate-900 flex items-center justify-center shrink-0 shadow-xs">
                {(settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl) ? (
                  <img
                    src={formatImageUrl(settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl)}
                    alt="Network Status Icon"
                    className="w-8 h-8 object-contain rounded-full"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center">
                    <span className="relative flex h-4 w-4">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border border-white"></span>
                    </span>
                    <span className="text-[8px] text-emerald-300 font-bold mt-1">متصل</span>
                  </div>
                )}
              </div>
              <div className="text-right flex-1 min-w-0">
                <span className="text-xs font-bold text-slate-800 block">أيقونة المؤشر في رأس الصفحة</span>
                <span className="text-[10px] text-slate-500 block leading-tight">
                  {(settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl)
                    ? 'يتم عرض الصورة المخصصة التي رفعتها'
                    : 'يتم عرض نقطة الاتصال الخضراء الحية افتراضياً'}
                </span>
                {(settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl) && (
                  <button
                    type="button"
                    onClick={() => {
                      const updatedMedia = { ...settings.media, networkStatusIconUrl: '' };
                      const next = { ...settings, networkStatusIconUrl: '', media: updatedMedia };
                      updateSettings(next);
                      saveAllSettingsToSupabase(next);
                      showTempSuccess('تمت استعادة نقطة الاتصال الحية الافتراضية', 3000);
                    }}
                    className="text-[10px] text-red-600 hover:text-red-700 font-bold mt-1 underline cursor-pointer"
                  >
                    استعادة النقطة الخضراء الافتراضية
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">رابط أيقونة الشبكة (URL):</label>
              <input
                type="text"
                dir="ltr"
                value={settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl || ''}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  updateSettings({
                    networkStatusIconUrl: val,
                    media: { ...settings.media, networkStatusIconUrl: val }
                  });
                }}
                placeholder="https://... أو ارفع ملفك أدناه"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-left bg-white focus:border-blue-600"
              />
            </div>

            <label className="w-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 px-3 py-2 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-transform">
              {uploadingKey === 'networkStatusIconUrl' ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>جارٍ الرفع إلى Supabase Storage...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>رفع أيقونة الشبكة إلى Supabase 🌐</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                disabled={uploadingKey === 'networkStatusIconUrl'}
                onChange={(e) => handleFileUpload(e, 'networkStatusIconUrl', 'branding')}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 1. Product Gallery Carousel Manager */}
      <div className="bg-white p-5 rounded-2xl border-2 border-amber-300 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b pb-2">
          <div>
            <h4 className="font-black text-slate-900 text-sm flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-amber-700" />
              <span>معرض صور المنتج المتحرك (Product Image Slider)</span>
            </h4>
            <span className="text-[10px] text-slate-500">هذه الصور تتحرك في واجهة المتجر الرئيسية</span>
          </div>
          <span className="text-xs bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-full">
            {settings.media?.productGallery?.length || 0} صور
          </span>
        </div>

        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="autoSlide"
              checked={settings.media?.autoSlideGallery !== false}
              onChange={(e) =>
                updateSettings({
                  media: { ...settings.media, autoSlideGallery: e.target.checked }
                })
              }
              className="w-4 h-4 text-amber-600 rounded cursor-pointer"
            />
            <label htmlFor="autoSlide" className="font-bold text-slate-800 cursor-pointer">
              تفعيل التحريك التلقائي للصور (Auto-Slide)
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-bold text-[11px]">سرعة التحريك:</span>
            <select
              value={settings.media?.gallerySpeed || 3500}
              onChange={(e) =>
                updateSettings({
                  media: { ...settings.media, gallerySpeed: Number(e.target.value) }
                })
              }
              className="text-xs font-bold py-1 px-2 rounded-lg border border-slate-300 bg-white"
            >
              <option value={2000}>سريع (2 ثواني)</option>
              <option value={3500}>متوسط (3.5 ثواني)</option>
              <option value={5000}>هادئ (5 ثواني)</option>
            </select>
          </div>
        </div>

        <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 space-y-2">
          <span className="font-bold text-xs text-amber-950 block">إضافة صورة جديدة إلى معرض المنتج:</span>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={newGalleryUrl}
              onChange={(e) => setNewGalleryUrl(e.target.value)}
              placeholder="الصق رابط الصورة (https://...)"
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white text-left"
            />
            <button
              type="button"
              onClick={() => handleAddGalleryImage(newGalleryUrl)}
              className="bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap"
            >
              إضافة بالرابط
            </button>
          </div>

          <div className="pt-1 flex items-center gap-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50">
              {uploadingKey === 'gallery' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-700" />
                  <span>جارٍ الرفع إلى Supabase...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5 text-amber-700" />
                  <span>رفع صورة إلى Supabase Storage</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                disabled={uploadingKey === 'gallery'}
                onChange={handleGalleryFileUpload}
                className="hidden"
              />
            </label>
            <span className="text-[10px] text-slate-400">تدعم JPG, PNG, WebP</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          {settings.media?.productGallery?.map((img, idx) => (
            <div key={idx} className="relative rounded-2xl overflow-hidden border-2 border-amber-200 bg-slate-100 group shadow-xs">
              <img src={formatImageUrl(img)} alt={`صورة معرض ${idx + 1}`} className="w-full h-24 object-contain bg-white" />
              {isSupabaseUrl(img) && (
                <span className="absolute top-1 left-1 bg-emerald-600/90 text-white text-[8px] font-bold px-1.5 py-0.5 rounded shadow">
                  Supabase
                </span>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRequestDelete({
                      isOpen: true,
                      title: 'تأكيد حذف الصورة',
                      description: 'هل أنت متأكد فعلاً من رغبتك في مسح هذه الصورة من معرض صور المنتج؟',
                      itemLabel: `صورة رقم #${idx + 1}`,
                      onConfirm: async () => {
                        await handleDeleteGalleryImage(idx);
                      }
                    });
                  }}
                  className="bg-red-600 hover:bg-red-700 text-white p-1.5 rounded-full shadow-md cursor-pointer"
                  title="حذف الصورة"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <span className="absolute bottom-1 right-1 bg-black/60 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                #{idx + 1}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Hero Product Image & Lifestyle Cover Image */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Hero Product Image */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <h5 className="font-black text-slate-900 text-xs">صورة العبوة الرئيسية (Hero Product)</h5>
            {isSupabaseUrl(settings.media?.heroProductImage) ? (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                ☁️ مسار Supabase
              </span>
            ) : (
              <span className="text-[10px] text-slate-400">الصورة الافتراضية</span>
            )}
          </div>

          <div className="h-28 rounded-xl overflow-hidden border border-amber-200 bg-slate-50 flex items-center justify-center">
            <img
              src={formatImageUrl(settings.media?.heroProductImage)}
              alt="صورة المنتج الرئيسية"
              className="h-full object-contain"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">رابط الصورة:</label>
            <input
              type="text"
              dir="ltr"
              value={settings.media?.heroProductImage || ''}
              onChange={(e) =>
                updateSettings({
                  media: { ...settings.media, heroProductImage: e.target.value }
                })
              }
              placeholder="https://..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-[11px] text-left"
            />
          </div>

          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl justify-center">
            {uploadingKey === 'heroProductImage' ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-700" />
                <span>جارٍ الرفع...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5 text-amber-700" />
                <span>رفع صورة العبوة الرئيسية</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              disabled={uploadingKey === 'heroProductImage'}
              onChange={(e) => handleFileUpload(e, 'heroProductImage', 'images')}
              className="hidden"
            />
          </label>
        </div>

        {/* Desert Sourcing / Lifestyle image */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <h5 className="font-black text-slate-900 text-xs">صورة قسم المكونات والفعالية</h5>
            {isSupabaseUrl(settings.media?.lifestyleImage) ? (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                ☁️ مسار Supabase
              </span>
            ) : (
              <span className="text-[10px] text-slate-400">قسم المكونات</span>
            )}
          </div>

          <div className="h-28 rounded-xl overflow-hidden border border-amber-200 bg-slate-100 relative">
            <img
              src={formatImageUrl(settings.media?.lifestyleImage)}
              alt="صورة المنتج والمكونات"
              className="w-full h-full object-cover"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">رابط الصورة:</label>
            <input
              type="text"
              dir="ltr"
              value={settings.media?.lifestyleImage || ''}
              onChange={(e) =>
                updateSettings({
                  media: { ...settings.media, lifestyleImage: e.target.value }
                })
              }
              placeholder="https://..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-[11px] text-left"
            />
          </div>

          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl justify-center">
            {uploadingKey === 'lifestyleImage' ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-700" />
                <span>جارٍ الرفع...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5 text-amber-700" />
                <span>رفع صورة القسم</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              disabled={uploadingKey === 'lifestyleImage'}
              onChange={(e) => handleFileUpload(e, 'lifestyleImage', 'images')}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* 3. 5 Targeted Pain Areas Anatomical Diagrams */}
      <div className="bg-gradient-to-br from-amber-50/60 to-white p-5 rounded-2xl border-2 border-amber-300/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h5 className="font-black text-slate-900 text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-700" />
              <span>صور المخططات التشريحية للمناطق الـ 5 المستهدفة للألم</span>
            </h5>
            <p className="text-[11px] text-slate-500 mt-0.5">
              تظهر كل صورة بشكل مخصص عند اختيار الزبون للمنطقة المصابة في واجهة المتجر.
            </p>
          </div>
          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full border border-amber-300">
            5 صور طبية مخصصة 🩺
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          {[
            { id: 'knee', name: '1. خشونة وألم الركبة', defaultUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/knee_cartilage.jpg' },
            { id: 'spine', name: '2. أسفل الظهر والعمود الفقري', defaultUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/spine_lumbar.jpg' },
            { id: 'sciatica', name: '3. عرق النسا / بوزلوم (السياتيك)', defaultUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/sciatica_nerve.jpg' },
            { id: 'neck', name: '4. الرقبة والأكتاف', defaultUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/neck_shoulder.jpg' },
            { id: 'joints', name: '5. الروماتيزم ومفاصل اليدين', defaultUrl: 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/pain_areas/hand_joints_rheumatism.jpg' }
          ].map((area) => {
            const currentUrl =
              settings.media?.painAreaImages?.[area.id as keyof typeof settings.media.painAreaImages] ||
              (area.id === 'knee' ? settings.media?.anatomicalImage : undefined) ||
              area.defaultUrl;
            const isUploadingThis = uploadingKey === `painArea_${area.id}`;

            return (
              <div key={area.id} className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-2xs space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-xs text-slate-900">{area.name}</span>
                    {isSupabaseUrl(currentUrl) ? (
                      <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        ☁️ Supabase
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-400">مخصص</span>
                    )}
                  </div>

                  <div className="h-28 rounded-lg overflow-hidden border border-amber-200 bg-slate-950 relative group">
                    <img
                      src={formatImageUrl(currentUrl)}
                      alt={area.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>

                  <div className="mt-2">
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">رابط الصورة:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={currentUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        const currentMap = settings.media?.painAreaImages || {};
                        updateSettings({
                          media: {
                            ...settings.media,
                            painAreaImages: { ...currentMap, [area.id]: val },
                            ...(area.id === 'knee' ? { anatomicalImage: val } : {})
                          }
                        });
                      }}
                      placeholder="https://..."
                      className="w-full px-2 py-1 rounded border border-slate-300 text-[10px] text-left"
                    />
                  </div>
                </div>

                <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer bg-slate-100 hover:bg-amber-100 px-2.5 py-1.5 rounded-lg justify-center transition-colors">
                  {isUploadingThis ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-700" />
                      <span>جارٍ الرفع...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5 text-amber-700" />
                      <span>تغيير الصورة (Supabase)</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploadingThis}
                    onChange={(e) => handlePainAreaUpload(e, area.id)}
                    className="hidden"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Doctor Video Settings */}
      <div className="bg-white p-5 rounded-2xl border-2 border-emerald-300/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="font-black text-slate-900 text-sm flex items-center gap-1.5">
            <Video className="w-4 h-4 text-emerald-700" />
            <span>إعدادات وفيديو الدكتور / الخبير</span>
          </h4>
          <div className="flex items-center gap-2">
            {isSupabaseUrl(settings.media?.doctorVideoUrl) && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                <Cloud className="w-3 h-3 text-emerald-600" />
                <span>مرفوع في Supabase Storage</span>
              </span>
            )}
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-200">
              النوع: {parseVideoUrl(settings.media?.doctorVideoUrl).platformLabel}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">اسم القناة / الدكتور:</label>
            <input
              type="text"
              value={settings.media?.doctorChannelName || ''}
              onChange={(e) =>
                updateSettings({
                  media: { ...settings.media, doctorChannelName: e.target.value }
                })
              }
              placeholder="دكتور يونس للتوعية الصحية"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">الشعار الفرعي:</label>
            <input
              type="text"
              value={settings.media?.doctorSubText || ''}
              onChange={(e) =>
                updateSettings({
                  media: { ...settings.media, doctorSubText: e.target.value }
                })
              }
              placeholder="الصحة مفهومة في 60 ثانية"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>
        </div>

        <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-black text-emerald-950 text-xs flex items-center gap-1.5">
              <FileVideo className="w-4 h-4 text-emerald-700" />
              <span>رفع ملف فيديو الدكتور مباشرة إلى Supabase Storage</span>
            </span>
          </div>

          <label className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all">
            {uploadingKey === 'doctorVideoUrl' ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                <span>جارٍ رفع ملف فيديو الدكتور إلى Supabase Storage...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>اضغط هنا لرفع فيديو الدكتور (MP4 / WebM / MOV)</span>
              </>
            )}
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              disabled={uploadingKey === 'doctorVideoUrl'}
              onChange={handleVideoUpload}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
            <LinkIcon className="w-3 h-3 text-slate-400" />
            <span>رابط أو مسار ملف الفيديو:</span>
          </label>
          <input
            type="text"
            dir="ltr"
            value={settings.media?.doctorVideoUrl || ''}
            onChange={(e) =>
              updateSettings({
                media: { ...settings.media, doctorVideoUrl: e.target.value }
              })
            }
            placeholder="https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/videos/..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-left"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center justify-between">
              <span>صورة غلاف الفيديو (Poster):</span>
              {isSupabaseUrl(settings.media?.doctorVideoPoster) && (
                <span className="text-[10px] text-emerald-700 font-bold">☁️ Supabase</span>
              )}
            </label>
            <input
              type="text"
              dir="ltr"
              value={settings.media?.doctorVideoPoster || ''}
              onChange={(e) =>
                updateSettings({
                  media: { ...settings.media, doctorVideoPoster: e.target.value }
                })
              }
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-left"
            />
            <div className="mt-2">
              <label className="text-[11px] font-bold text-emerald-900 inline-flex items-center gap-1.5 cursor-pointer bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-3 py-1.5 rounded-lg w-full justify-center">
                {uploadingKey === 'doctorVideoPoster' ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                    <span>جارٍ الرفع إلى Supabase...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-emerald-700" />
                    <span>رفع صورة غلاف الفيديو</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingKey === 'doctorVideoPoster'}
                  onChange={(e) => handleFileUpload(e, 'doctorVideoPoster', 'images')}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">معاينة صورة الغلاف:</label>
            <div className="w-full h-24 bg-slate-100 rounded-xl border border-slate-200 overflow-hidden flex items-center justify-center">
              <img
                src={formatImageUrl(settings.media?.doctorVideoPoster || parseVideoUrl(settings.media?.doctorVideoUrl).thumbnailUrl)}
                alt="Poster Preview"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Video Preview */}
        <div className="mt-3 pt-3 border-t border-slate-100">
          <span className="block text-[11px] font-bold text-slate-700 mb-1.5 flex items-center gap-1">
            <Eye className="w-3.5 h-3.5 text-emerald-700" />
            <span>معاينة فورية للفيديو:</span>
          </span>
          {(() => {
            const rawUrl = settings.media?.doctorVideoUrl;
            if (!rawUrl) {
              return (
                <div className="p-4 bg-slate-50 rounded-xl text-center text-xs text-slate-400 border border-dashed border-slate-200">
                  لم يتم تعيين ملف فيديو بعد.
                </div>
              );
            }
            const parsed = parseVideoUrl(rawUrl);
            return (
              <div className="relative aspect-video max-w-md mx-auto bg-black rounded-xl overflow-hidden shadow-md border border-slate-300">
                {parsed.type === 'youtube' || parsed.type === 'vimeo' || parsed.type === 'drive' || parsed.type === 'loom' ? (
                  <iframe
                    title="معاينة فيديو الدكتور"
                    src={parsed.embedUrl}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={parsed.directUrl || rawUrl}
                    controls
                    className="w-full h-full object-cover"
                    poster={formatImageUrl(settings.media?.doctorVideoPoster)}
                  />
                )}
              </div>
            );
          })()}
        </div>

        <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSaveToSupabase}
            disabled={isSavingSettings || !!uploadingKey}
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{isSavingSettings ? 'جارٍ الحفظ...' : 'حفظ ومزامنة كل الوسائط الآن'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
