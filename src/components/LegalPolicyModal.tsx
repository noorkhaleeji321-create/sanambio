import React from 'react';
import { X, ShieldCheck, FileText, RotateCcw, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { PolicyTab } from '../App';

interface LegalPolicyModalProps {
  activeTab: PolicyTab | null;
  onChangeTab: (tab: PolicyTab) => void;
  onClose: () => void;
}

export const LegalPolicyModal: React.FC<LegalPolicyModalProps> = ({
  activeTab,
  onChangeTab,
  onClose
}) => {
  const { settings } = useStore();

  if (!activeTab) return null;

  const tabs: { id: PolicyTab; label: string; icon: React.ReactNode }[] = [
    { id: 'returns', label: 'الاستبدال والاسترجاع', icon: <RotateCcw className="w-3.5 h-3.5" /> },
    { id: 'shipping', label: 'الشحن والتوصيل', icon: <Truck className="w-3.5 h-3.5" /> },
    { id: 'privacy', label: 'سياسة الخصوصية', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'terms', label: 'شروط الاستخدام', icon: <FileText className="w-3.5 h-3.5" /> }
  ];

  const guaranteeDays = settings.guaranteeDays || 30;
  const deliveryEstimate = settings.deliveryEstimate || '24 إلى 48 ساعة';
  const currency = settings.currency || 'درهم';
  const shippingCost = settings.payment?.shippingCost || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border-2 border-amber-300 overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-amber-700 via-amber-600 to-amber-800 text-white p-4.5 flex items-center justify-between">
          <div>
            <h3 className="font-black text-sm sm:text-base">
              السياسات والضمانات الرسمية - {settings.storeName}
            </h3>
            <p className="text-[10px] text-amber-100">
              التزام كامل بالشفافية وحماية حقوق الزبائن بالمملكة المغربية
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 p-3 bg-amber-50/70 border-b border-amber-200">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === t.id
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-amber-400'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto text-right space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {activeTab === 'returns' && (
            <div className="space-y-3">
              <h4 className="font-black text-slate-900 text-base">
                ضمان الرضا وسياسة الاستبدال والاسترجاع ({guaranteeDays} يوماً)
              </h4>
              <p>
                في <strong>{settings.storeName}</strong> نلتزم بجودة وأصالة كريم المعجزة (Rheumatoid Arthritis Miracle Cream) من Afrique Soap. يحق لك معاينة الطرد
                عند الاستلام قبل أداء المبلغ للموزع.
              </p>
              <ul className="list-disc pr-5 space-y-1.5 text-xs sm:text-sm">
                <li>
                  في حال وصلك منتج به عيب أو تلف أثناء النقل، يتم استبداله فوراً ومجاناً دون أي مصاريف إضافية.
                </li>
                <li>
                  نمنحك ضمان متابعة ورضا لمدة <strong>{guaranteeDays} يوماً</strong> من تاريخ الاستلام.
                </li>
                <li>
                  لطلب الاسترجاع أو الاستبدال، يكفي التواصل مع خدمة العملاء عبر الرقم{' '}
                  <span dir="ltr" className="font-mono font-bold">
                    {settings.phone}
                  </span>{' '}
                  مع تزويدنا برقم الطلب.
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'shipping' && (
            <div className="space-y-3">
              <h4 className="font-black text-slate-900 text-base">سياسة الشحن والتوصيل والدفع عند الاستلام</h4>
              <p>
                نوفر خدمة توصيل سريعة وموثوقة إلى باب منزلك أو مقر عملك في جميع المدن والقرى المغربية خلال{' '}
                <strong>{deliveryEstimate}</strong>.
              </p>
              <ul className="list-disc pr-5 space-y-1.5 text-xs sm:text-sm">
                <li>
                  تكلفة التوصيل الحالية:{' '}
                  <strong>{shippingCost === 0 ? `مجاني 100% (0 ${currency})` : `${shippingCost} ${currency}`}</strong>.
                </li>
                <li>يتصل بك موزع التوصيل هاتفياً لتأكيد الساعة المناسبة للتسليم.</li>
                <li>الدفع نقداً عند الاستلام (COD) بعد معاينة الطرد والتأكد من مطابقته للطلب.</li>
              </ul>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-3">
              <h4 className="font-black text-slate-900 text-base">سياسة الخصوصية وحماية المعطيات الشخصية</h4>
              <p>
                نحترم خصوصيتك الكاملة. يتم استخدام بياناتك (الاسم، رقم الهاتف، المدينة، والعنوان) حصرياً لمعالجة طلبك،
                تأكيده هاتفياً، وتوصيله إليك بأمان.
              </p>
              <ul className="list-disc pr-5 space-y-1.5 text-xs sm:text-sm">
                <li>لا نبيع أو نشارك بياناتك الشخصية مع أي أطراف خارجية غير مفوضة بالشحن.</li>
                <li>تُخزّن بيانات الطلبات في قواعد بيانات مؤمنة ومحمية ولا يمكن الاطلاع عليها من العامة.</li>
                <li>يمكنك تتبع طلبك فقط باستخدام رقم الطلب المقترن برقم هاتفك المسجل.</li>
              </ul>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-3">
              <h4 className="font-black text-slate-900 text-base">شروط الاستخدام والإرشادات الصحية</h4>
              <p>
                {settings.storeName} (Rheumatoid Arthritis Miracle Cream) كريم موضعي للتدليك الخارجي للمفاصل والعضلات
                لراحة الركبتين والظهر والرقبة.
              </p>
              <ul className="list-disc pr-5 space-y-1.5 text-xs sm:text-sm">
                <li>المنتج مخصص للاستخدام الخارجي فقط ولا يُؤكل ولا يوضع على الجروح المفتوحة.</li>
                <li>لا يغني المنتج عن المتابعة الطبية المتخصصة في الحالات الحرجة أو ما بعد العمليات الجراحية.</li>
                <li>يُرجى التأكد من إدخال رقم هاتف مغربي صحيح لضمان تأكيد الشحن دون تأخير.</li>
              </ul>
            </div>
          )}
        </div>

        <div className="p-3 bg-slate-50 border-t border-slate-200 text-center">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs cursor-pointer"
          >
            فهمت، إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
