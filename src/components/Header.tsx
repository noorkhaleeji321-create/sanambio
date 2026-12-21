import React from 'react';
import { Phone, MessageCircle, Truck, Lock } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatWhatsAppUrl, formatPhoneCallUrl } from '../lib/contactUtils';
import { getCachedImageUrl } from '../lib/videoUtils';
import { trackContactEvent } from '../lib/pixelEvents';

const DEFAULT_LOGO = '/assets/aistudio/product-0093_694e2984.webp';

interface HeaderProps {
  onOpenTracking?: () => void;
  onOpenAdmin?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenTracking, onOpenAdmin }) => {
  const { settings, isMediaHydrated } = useStore();

  const handleWhatsAppContact = () => {
    trackContactEvent('whatsapp', 'أيقونة الواتساب - رأس الصفحة', settings.pixel);
  };

  const handlePhoneContact = () => {
    trackContactEvent('phone', 'أيقونة الاتصال - رأس الصفحة', settings.pixel);
  };

  const logoSrc = isMediaHydrated
    ? getCachedImageUrl(
        settings.media?.logoUrl || settings.logoUrl || settings.media?.heroProductImage,
        DEFAULT_LOGO
      )
    : '';
  const networkIconSrc = isMediaHydrated ? (settings.media?.networkStatusIconUrl || settings.networkStatusIconUrl) : '';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-amber-200/80 shadow-xs">
      {/* Announcement Bar */}
      {settings.enableAnnouncement && (
        <div className="bg-gradient-to-r from-amber-950 via-amber-900 to-amber-950 text-amber-100 text-[11px] py-1.5 shadow-inner border-b border-amber-800/40 w-full overflow-hidden">
          <div className="continuous-marquee-wrapper">
            <div className="continuous-marquee-track" dir="rtl">
              <span className="inline-flex items-center gap-1.5 px-3">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0"></span>
                <span>{settings.announcementText}</span>
              </span>
              <span className="text-amber-400/90 px-2 shrink-0">✦</span>
              <span className="inline-flex items-center gap-1.5 px-3">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0"></span>
                <span>{settings.announcementText}</span>
              </span>
              <span className="text-amber-400/90 px-2 shrink-0">✦</span>
            </div>

            <div className="continuous-marquee-track" dir="rtl" aria-hidden="true">
              <span className="inline-flex items-center gap-1.5 px-3">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0"></span>
                <span>{settings.announcementText}</span>
              </span>
              <span className="text-amber-400/90 px-2 shrink-0">✦</span>
              <span className="inline-flex items-center gap-1.5 px-3">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0"></span>
                <span>{settings.announcementText}</span>
              </span>
              <span className="text-amber-400/90 px-2 shrink-0">✦</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Top Bar */}
      <div className="max-w-7xl mx-auto w-full px-3.5 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-2">
        {/* Brand */}
        <a href="#" className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden border border-amber-300/80 shadow-xs bg-amber-50 shrink-0 flex items-center justify-center p-0.5 group">
            {logoSrc && (
              <img
                src={logoSrc}
                alt={settings.storeName || 'كريم المعجزة'}
                width={40}
                height={40}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_LOGO;
                }}
                className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform duration-300"
                loading="eager"
                decoding="sync"
              />
            )}
            {networkIconSrc ? (
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full overflow-hidden border border-white shadow-xs bg-white flex items-center justify-center"
                title="متصل الآن"
              >
                <img
                  src={getCachedImageUrl(networkIconSrc, DEFAULT_LOGO)}
                  alt="متصل الآن"
                  width={14}
                  height={14}
                  loading="eager"
                  decoding="sync"
                  className="w-full h-full object-cover"
                />
              </span>
            ) : (
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full shadow-xs flex items-center justify-center"
                title="متجر معتمد"
              >
                <span className="w-1 h-1 bg-white rounded-full animate-ping opacity-75"></span>
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="text-sm sm:text-base font-black text-slate-900 leading-none truncate">
                {settings.storeName || 'كريم المعجزة'}
                <span className="text-amber-600">®</span>
              </span>
              <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded-full shrink-0">
                أصلي
              </span>
            </div>
            <span className="text-[10px] text-amber-800 font-bold block truncate mt-0.5">
              {settings.brandTagline || 'كريم التدليك الموضعي للمفاصل والعضلات'}
            </span>
          </div>
        </a>

        {/* Quick Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenTracking && (
            <button
              type="button"
              onClick={onOpenTracking}
              className="flex items-center gap-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 active:scale-95 text-xs font-bold py-1.5 px-2.5 rounded-xl transition-all cursor-pointer shadow-2xs"
              title="تتبع حالة طلبيتك"
              aria-label="تتبع حالة طلبيتك"
            >
              <Truck className="w-3.5 h-3.5 text-amber-700" />
              <span className="hidden sm:inline">تتبع الطلب</span>
            </button>
          )}



          <a
            href={formatWhatsAppUrl(
              settings.whatsappNumber,
              'السلام عليكم، بغيت نستفسر على كريم المعجزة (Rheumatoid Arthritis Miracle Cream)'
            )}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWhatsAppContact}
            className="w-8 h-8 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow-sm active:scale-90 transition-transform cursor-pointer"
            title="محادثة واتساب سريعة ومباشرة"
            aria-label="محادثة واتساب سريعة ومباشرة"
          >
            <MessageCircle className="w-4 h-4" />
          </a>

          <a
            href={formatPhoneCallUrl(settings.phone)}
            onClick={handlePhoneContact}
            className="w-8 h-8 rounded-full bg-amber-600 hover:bg-amber-700 text-white flex items-center justify-center shadow-sm active:scale-90 transition-transform cursor-pointer"
            title="اتصال هاتفي مباشر"
            aria-label="اتصال هاتفي مباشر"
          >
            <Phone className="w-4 h-4" />
          </a>

          <a
            href="#order-form"
            className="bg-gradient-to-r from-amber-600 to-amber-500 active:scale-95 text-white text-xs font-black py-1.5 px-3 rounded-xl shadow-xs"
          >
            طلب سريع
          </a>
        </div>
      </div>
    </header>
  );
};
