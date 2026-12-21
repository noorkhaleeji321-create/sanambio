import React from 'react';
import { Award, ShieldCheck, Truck, MessageCircle, FileText } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatWhatsAppUrl, formatPhoneCallUrl } from '../lib/contactUtils';
import { getCachedImageUrl } from '../lib/videoUtils';
import type { PolicyTab } from '../App';

const DEFAULT_LOGO = '/assets/aistudio/product-0093_694e2984.webp';

interface FooterProps {
  onOpenTracking?: () => void;
  onOpenAdmin?: () => void;
  onOpenPolicy?: (tab: PolicyTab) => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenTracking, onOpenAdmin, onOpenPolicy }) => {
  const { settings, isMediaHydrated } = useStore();
  const logoSrc = isMediaHydrated
    ? getCachedImageUrl(
        settings.media?.logoUrl || settings.logoUrl || settings.media?.heroProductImage,
        DEFAULT_LOGO
      )
    : '';

  return (
    <footer className="bg-slate-900 text-slate-300 text-xs py-12 border-t border-slate-800 pb-24 md:pb-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8 text-right">
          {/* Brand Col */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-amber-400/40 shadow-xs bg-amber-50 shrink-0">
                {logoSrc && (
                  <img
                    src={logoSrc}
                    alt={settings.storeName || 'كريم المعجزة'}
                    width={32}
                    height={32}
                    decoding="sync"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = DEFAULT_LOGO;
                    }}
                    className="w-full h-full object-cover"
                    loading="eager"
                  />
                )}
              </div>
              <span className="text-lg font-black text-white">
                {settings.storeName || 'كريم المعجزة'}
                <span className="text-amber-500">®</span>
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              {settings.brandTagline || 'كريم التدليك الموضعي للمفاصل والعضلات (Rheumatoid Arthritis Miracle Cream) لراحة الركبتين والظهر والرقبة.'}
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-bold text-white text-sm mb-3">روابط سريعة</h3>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="#benefits" className="hover:text-amber-400 transition-colors">
                  مكونات المنتج وفوائده
                </a>
              </li>
              <li>
                <a href="#pain-points" className="hover:text-amber-400 transition-colors">
                  علاج آلام المفاصل والظهر
                </a>
              </li>
              <li>
                <a href="#how-to-use" className="hover:text-amber-400 transition-colors">
                  طريقة الاستعمال
                </a>
              </li>
              <li>
                <a href="#offers" className="hover:text-amber-400 transition-colors">
                  باقات العروض والأسعار
                </a>
              </li>
              {onOpenTracking && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenTracking}
                    className="hover:text-amber-400 text-amber-300 font-bold transition-colors cursor-pointer text-right flex items-center gap-1"
                  >
                    <span>🚚 تتبع حالة طلبيتك</span>
                  </button>
                </li>
              )}
              <li>
                <a href="#faq" className="hover:text-amber-400 transition-colors">
                  الأسئلة الشائعة
                </a>
              </li>
            </ul>
          </div>

          {/* Guarantee, Shipping & Legal Policies */}
          <div>
            <h3 className="font-bold text-white text-sm mb-3">الضمان والسياسات القانونية</h3>
            <ul className="space-y-2 text-xs">
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>طبيعي 100% · ضمان {settings.guaranteeDays || 30} يوماً</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>توصيل مجاني ({settings.deliveryEstimate || '24-48 ساعة'})</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>الدفع بعد المعاينة</span>
              </li>
              {onOpenPolicy && (
                <li className="pt-2 border-t border-slate-800 flex flex-wrap gap-x-3 gap-y-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onOpenPolicy('shipping')}
                    className="hover:text-amber-400 text-slate-300 flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3 h-3" />
                    <span>الشحن والتوصيل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPolicy('returns')}
                    className="hover:text-amber-400 text-slate-300 cursor-pointer"
                  >
                    سياسة الاستبدال والاسترجاع
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPolicy('privacy')}
                    className="hover:text-amber-400 text-slate-300 cursor-pointer"
                  >
                    سياسة الخصوصية
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPolicy('terms')}
                    className="hover:text-amber-400 text-slate-300 cursor-pointer"
                  >
                    شروط الاستخدام
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Contact Support */}
          <div>
            <h3 className="font-bold text-white text-sm mb-3">خدمة الزبناء والتواصل</h3>
            <p className="text-xs text-slate-300 mb-3">
              فريقنا جاهز لمساعدتك واستقبال طلبياتك طيلة أيام الأسبوع
            </p>
            <div className="space-y-2">
              <a
                href={formatWhatsAppUrl(
                  settings.whatsappNumber,
                  'السلام عليكم، بغيت نستفسر على كريم المعجزة (Rheumatoid Arthritis Miracle Cream)'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2 rounded-xl text-xs transition-colors shadow-xs cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>خدمة الواتساب المباشرة: {settings.whatsappNumber}</span>
              </a>

              {settings.phone && (
                <a
                  href={formatPhoneCallUrl(settings.phone)}
                  className="block text-slate-300 hover:text-amber-400 text-xs font-mono transition-colors"
                >
                  📞 هاتف الطلب: {settings.phone}
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="pt-6 border-t border-slate-800 text-center text-[11px] text-slate-300 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            جميع الحقوق محفوظة{' '}
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-block px-1 text-slate-300 hover:text-amber-400 cursor-pointer font-bold transition-colors select-none"
              title="لوحة الإدارة"
              aria-label="لوحة الإدارة"
            >
              ©
            </button>{' '}
            {new Date().getFullYear()} {settings.storeName || 'كريم المعجزة'}® Maroc.
          </span>
          <span>صُنِعَ بعناية لخدمة صحة وراحة الأسرة المغربية.</span>
        </div>
      </div>
    </footer>
  );
};
