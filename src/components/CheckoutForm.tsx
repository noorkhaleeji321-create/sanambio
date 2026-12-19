import React, { useState, useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { MOROCCAN_CITIES } from '../data/initialData';
import {
  ShoppingBag,
  CheckCircle2,
  ShieldCheck,
  Truck,
  Tag,
  Phone,
  MapPin,
  User,
  FileText,
  MessageCircle,
  CreditCard,
  Banknote,
  Loader2,
  X
} from 'lucide-react';
import type { Order, PaymentMethod } from '../types/store';
import { formatWhatsAppUrl } from '../lib/contactUtils';
import { trackPurchaseEvent, trackInitiateCheckoutEvent, trackContactEvent } from '../lib/pixelEvents';
import { trackStoreEvent } from '../lib/analytics';
import { validateMoroccanPhone, checkDuplicatePhoneOrder, recordSubmittedPhone } from '../lib/spamProtection';

interface CheckoutFormProps {
  onOrderSuccess?: (order: Order) => void;
  onOpenTracking?: (orderNumber?: string) => void;
  onOpenPolicy?: (tab: 'privacy' | 'terms' | 'returns' | 'shipping') => void;
}

export const CheckoutForm: React.FC<CheckoutFormProps> = ({
  onOrderSuccess,
  onOpenTracking,
  onOpenPolicy
}) => {
  const { offers, selectedOfferId, setSelectedOfferId, addOrder, applyCouponAsync, settings } = useStore();

  const paymentSettings = settings.payment || {
    enableCod: true,
    codLabel: 'الدفع عند الاستلام (COD)',
    enableBankTransfer: false,
    bankTransferLabel: 'تحويل بنكي مباشر (RIB)',
    bankDetails: '',
    shippingCost: 0,
    freeShippingLabel: 'توصيل مجاني لجميع المدن المغربية',
    checkoutButtonText: 'تأكيد الطلب الآن (الدفع عند الاستلام)',
    orderSuccessTitle: 'تم تسجيل طلبك بنجاح!',
    orderSuccessMessage: 'سيتصل بك فريقنا خلال ساعات لتأكيد موعد التسليم.'
  };

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState(MOROCCAN_CITIES[0]);
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    paymentSettings.enableCod ? 'COD' : paymentSettings.enableBankTransfer ? 'BANK_TRANSFER' : 'COD'
  );
  const [couponCode, setCouponCode] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    valid: boolean;
    discountAmount: number;
    message: string;
    code?: string;
  } | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitCooldown, setSubmitCooldown] = useState(0);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [hasTriggeredInitiateCheckout, setHasTriggeredInitiateCheckout] = useState(false);

  // Sync paymentMethod automatically if admin toggles COD / Bank Transfer
  useEffect(() => {
    if (paymentMethod === 'COD' && !paymentSettings.enableCod && paymentSettings.enableBankTransfer) {
      setPaymentMethod('BANK_TRANSFER');
    } else if (paymentMethod === 'BANK_TRANSFER' && !paymentSettings.enableBankTransfer && paymentSettings.enableCod) {
      setPaymentMethod('COD');
    }
  }, [paymentSettings.enableCod, paymentSettings.enableBankTransfer, paymentMethod]);

  useEffect(() => {
    if (submitCooldown <= 0) return;
    const timer = setInterval(() => {
      setSubmitCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [submitCooldown]);

  const currentOffer = offers.find((o) => o.id === selectedOfferId) || offers[0];
  const currency = settings.currency || 'درهم';
  const basePrice = currentOffer?.price || 0;
  const discount = appliedCoupon?.valid ? appliedCoupon.discountAmount : 0;
  const shipping = paymentSettings.shippingCost || 0;
  const finalPrice = Math.max(0, basePrice - discount + shipping);
  const hasAnyPaymentEnabled = paymentSettings.enableCod || paymentSettings.enableBankTransfer;

  const handleInputFocus = () => {
    if (!hasTriggeredInitiateCheckout && currentOffer) {
      setHasTriggeredInitiateCheckout(true);
      trackStoreEvent('start_checkout', undefined, { oncePerVisit: true });
      trackInitiateCheckoutEvent(
        {
          name: currentOffer.title,
          price: currentOffer.price,
          quantity: currentOffer.quantity
        },
        settings.pixel
      );
    }
  };

  const handleApplyCoupon = async () => {
    const clean = couponCode.trim();
    if (!clean || isApplyingCoupon) return;
    trackStoreEvent('apply_coupon');
    setIsApplyingCoupon(true);
    try {
      const res = await applyCouponAsync(clean, basePrice);
      setAppliedCoupon(res);
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleClearCoupon = () => {
    setCouponCode('');
    setAppliedCoupon(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isSubmitting || submitCooldown > 0) return;
    if (!hasAnyPaymentEnabled) {
      setErrorMsg('وسائل الدفع غير مفعلة مؤقتاً، يرجى الطلب عبر الواتساب.');
      return;
    }

    const cleanName = fullName.trim();
    if (!cleanName || cleanName.length < 3) {
      setErrorMsg('يرجى إدخال اسمك الكامل بشكل صحيح (3 أحرف على الأقل)');
      return;
    }
    if (/^\d+$/.test(cleanName)) {
      setErrorMsg('الاسم يجب أن يتكون من حروف وليس أرقاماً عشوائية');
      return;
    }

    const phoneCheck = validateMoroccanPhone(phone);
    if (!phoneCheck.isValid) {
      setErrorMsg(phoneCheck.error || 'يرجى إدخال رقم هاتف مغربي صحيح يبدأ بـ 06 أو 07 أو 05 (10 أرقام)');
      return;
    }

    const dupCheck = checkDuplicatePhoneOrder(phoneCheck.formatted, 3);
    if (dupCheck.isDuplicate) {
      setErrorMsg(
        `🛡️ تنبيه: تم تسجيل طلب مسبقاً بنفس رقم الهاتف (${phoneCheck.formatted}) قبل لحظات! طلبك ${
          dupCheck.orderNumber ? `رقم (${dupCheck.orderNumber})` : ''
        } قيد المعالجة وسيتصل بك فريقنا لتأكيده.`
      );
      return;
    }

    const cleanAddress = address.trim();
    if (!cleanAddress || cleanAddress.length < 3) {
      setErrorMsg('يرجى كتابة العنوان أو الحي لضمان دقة وسرعة التوصيل');
      return;
    }

    setIsSubmitting(true);
    setSubmitCooldown(5);

    try {
      const order = await addOrder({
        customerName: cleanName,
        phone: phoneCheck.formatted,
        city,
        address: cleanAddress,
        offerId: currentOffer.id,
        offerTitle: currentOffer.title,
        quantity: currentOffer.quantity,
        totalAmount: finalPrice,
        shippingCost: shipping,
        notes: notes.trim() || undefined,
        couponCode: appliedCoupon?.valid ? (appliedCoupon.code || couponCode.trim().toUpperCase()) : undefined,
        discountAmount: discount > 0 ? discount : undefined,
        paymentMethod
      });

      recordSubmittedPhone(phoneCheck.formatted, order.orderNumber);
      setCreatedOrder(order);
      if (onOrderSuccess) onOrderSuccess(order);

      setTimeout(() => {
        const formElement = document.getElementById('order-form');
        if (formElement) {
          formElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 50);

      trackPurchaseEvent(
        {
          orderNumber: order.orderNumber,
          offerTitle: order.offerTitle,
          totalAmount: order.totalAmount,
          quantity: order.quantity,
          customerName: order.customerName,
          phone: order.phone,
          city: order.city
        },
        settings.pixel
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ أثناء معالجة الطلب، يرجى المحاولة مرة أخرى أو الطلب عبر الواتساب.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappDirectUrl = formatWhatsAppUrl(
    settings.whatsappNumber,
    `السلام عليكم ورحمة الله، أود طلب ${settings.storeName}:
- الباقة: ${currentOffer?.title}
- طريقة الدفع: ${paymentMethod === 'COD' ? 'الدفع عند الاستلام' : 'تحويل بنكي'}
- السعر الإجمالي: ${finalPrice} ${currency} (${shipping === 0 ? 'توصيل مجاني' : `شحن: ${shipping} ${currency}`})
- الاسم: ${fullName || 'زبون'}
- المدينة: ${city}
- العنوان: ${address || 'سأزودكم به'}`
  );

  return (
    <section id="order-form" className="py-12 sm:py-14 px-3.5 sm:px-6 lg:px-8 bg-[#F8F6F0] relative">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-3xl shadow-xl border-2 border-amber-300 overflow-hidden">
          <div className="bg-gradient-to-r from-amber-700 via-amber-600 to-amber-800 text-white p-5 text-center">
            <span className="inline-block bg-amber-900/60 text-amber-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full mb-1.5 border border-amber-400/30">
              ⚡ استمارة الطلب السريع
            </span>
            <h2 className="text-xl sm:text-2xl font-black mb-1">املأ معلوماتك لتأكيد طلبك الآن</h2>
            <p className="text-[11px] text-amber-100 font-medium">
              {shipping === 0 ? paymentSettings.freeShippingLabel : `مصاريف التوصيل: ${shipping} ${currency}`}
            </p>
          </div>

          {createdOrder ? (
            <div className="p-6 text-center bg-emerald-50/60">
              <div className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto mb-3 shadow-md animate-bounce">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-3 py-0.5 rounded-full">
                {paymentSettings.orderSuccessTitle}
              </span>
              <h3 className="text-xl font-black text-slate-900 mt-2 mb-1">
                شكراً لثقتك بنا يا {createdOrder.customerName}
              </h3>
              <p className="text-xs text-slate-600 mb-4">
                رقم طلبك: <strong className="text-amber-800 font-mono text-sm">{createdOrder.orderNumber}</strong>.{' '}
                {paymentSettings.orderSuccessMessage}
              </p>

              {createdOrder.paymentMethod === 'BANK_TRANSFER' && paymentSettings.bankDetails && (
                <div className="bg-blue-50 border border-blue-200 p-3.5 rounded-xl text-right mb-4 text-xs">
                  <span className="font-bold text-blue-900 block mb-1">معلومات الحساب البنكي للتحويل (RIB):</span>
                  <div className="font-mono bg-white p-2 rounded border border-blue-100 text-slate-800 text-xs font-bold select-all">
                    {paymentSettings.bankDetails}
                  </div>
                  <span className="text-[10px] text-blue-700 block mt-1">
                    يرجى إرسال وصل التحويل عبر الواتساب لتأكيد شحن طلبيتك فوراً.
                  </span>
                </div>
              )}

              <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs text-right mb-5 text-xs space-y-1.5">
                <div className="flex justify-between border-b pb-1.5">
                  <span className="text-slate-500">الباقة المطلوبة:</span>
                  <span className="font-bold text-slate-900">{createdOrder.offerTitle}</span>
                </div>
                <div className="flex justify-between border-b pb-1.5">
                  <span className="text-slate-500">طريقة الأداء:</span>
                  <span className="font-bold text-slate-900">
                    {createdOrder.paymentMethod === 'COD' ? 'الدفع عند الاستلام' : 'تحويل بنكي'}
                  </span>
                </div>
                {createdOrder.discountAmount ? (
                  <div className="flex justify-between border-b pb-1.5 text-red-700 font-bold">
                    <span>الخصم المطبق ({createdOrder.couponCode}):</span>
                    <span>-{createdOrder.discountAmount} {currency}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-b pb-1.5">
                  <span className="text-slate-500">المبلغ الإجمالي المطلوب:</span>
                  <span className="font-black text-emerald-700 text-sm">
                    {createdOrder.totalAmount} {currency}
                  </span>
                </div>
                <div className="flex justify-between border-b pb-1.5">
                  <span className="text-slate-500">المدينة والعنوان:</span>
                  <span className="font-bold text-slate-900">
                    {createdOrder.city} - {createdOrder.address}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">رقم الهاتف:</span>
                  <span className="font-mono font-bold text-slate-900" dir="ltr">
                    {createdOrder.phone}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <a
                  href={formatWhatsAppUrl(
                    settings.whatsappNumber,
                    `السلام عليكم، قمت بتأكيد الطلب رقم ${createdOrder.orderNumber} بمبلغ ${createdOrder.totalAmount} ${currency}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl shadow-md text-xs cursor-pointer transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>تأكيد الطلب عبر الواتساب فوراً</span>
                </a>

                {onOpenTracking && (
                  <button
                    type="button"
                    onClick={() => onOpenTracking(createdOrder.orderNumber)}
                    className="w-full flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 px-4 rounded-xl shadow-xs text-xs cursor-pointer transition-colors"
                  >
                    <Truck className="w-4 h-4" />
                    <span>تتبع مسار طلبيتك ({createdOrder.orderNumber})</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setCreatedOrder(null);
                    setFullName('');
                    setPhone('');
                    setAddress('');
                    setNotes('');
                    setCouponCode('');
                    setAppliedCoupon(null);
                  }}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 px-4 rounded-xl text-xs cursor-pointer transition-colors"
                >
                  تقديم طلب جديد
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
              {errorMsg && (
                <div className="bg-red-50 border border-red-300 text-red-800 p-2.5 rounded-xl text-xs font-bold text-right flex items-center gap-2">
                  <span>⚠️</span>
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-black text-slate-900 mb-2 text-right">
                  1. اختر باقة العرض المناسبة لك:
                </label>
                <div className="space-y-2">
                  {offers.map((offer) => {
                    const isSelected = offer.id === selectedOfferId;
                    return (
                      <div
                        key={offer.id}
                        onClick={() => {
                          setSelectedOfferId(offer.id);
                          setAppliedCoupon(null);
                        }}
                        className={`p-3 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between text-right ${
                          isSelected
                            ? 'border-amber-500 bg-amber-50/80 shadow-md ring-2 ring-amber-400/30 border-r-[6px] border-r-amber-700'
                            : 'border-amber-300/80 bg-white hover:border-amber-500 border-r-[5px] border-r-amber-500 shadow-xs'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                              isSelected ? 'border-amber-600 bg-amber-600' : 'border-amber-400 bg-white'
                            }`}
                          >
                            {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-black text-xs sm:text-sm text-slate-900">{offer.title}</span>
                              {offer.tag && (
                                <span className="text-[9px] bg-amber-600 text-white font-bold px-1.5 py-0.2 rounded-full">
                                  {offer.tag}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-600 block">{offer.subtitle}</span>
                          </div>
                        </div>

                        <div className="text-left" dir="ltr">
                          <span className="font-black text-sm sm:text-base text-amber-900 block">
                            {offer.price} {currency}
                          </span>
                          <span className="text-[10px] text-slate-600 line-through">
                            {offer.originalPrice} {currency}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(paymentSettings.enableCod || paymentSettings.enableBankTransfer) && (
                <div className="pt-2 border-t border-slate-200 text-right">
                  <label className="block text-xs font-black text-slate-900 mb-2">
                    2. طريقة الدفع المفضلة:
                  </label>
                  <div className={`grid gap-2 ${paymentSettings.enableCod && paymentSettings.enableBankTransfer ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {paymentSettings.enableCod && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('COD')}
                        className={`p-2.5 rounded-xl border-2 text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                          paymentMethod === 'COD'
                            ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-xs border-r-[5px] border-r-amber-700'
                            : 'border-amber-300/80 bg-white text-slate-700 hover:border-amber-400 border-r-4 border-r-amber-500 shadow-xs'
                        }`}
                      >
                        <Banknote className="w-4 h-4 text-emerald-600" />
                        <span>{paymentSettings.codLabel || 'الدفع عند الاستلام'}</span>
                      </button>
                    )}

                    {paymentSettings.enableBankTransfer && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('BANK_TRANSFER')}
                        className={`p-2.5 rounded-xl border-2 text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                          paymentMethod === 'BANK_TRANSFER'
                            ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-xs border-r-[5px] border-r-amber-700'
                            : 'border-amber-300/80 bg-white text-slate-700 hover:border-amber-400 border-r-4 border-r-amber-500 shadow-xs'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-blue-600" />
                        <span>{paymentSettings.bankTransferLabel || 'تحويل بنكي (RIB)'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-3 pt-2 border-t border-slate-200 text-right">
                <label className="block text-xs font-black text-slate-900">معلومات التوصيل والتسليم:</label>

                <div>
                  <label htmlFor="checkout-fullname" className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-amber-700" />
                    <span>الاسم الكامل *</span>
                  </label>
                  <div className="rotating-border-card">
                    <div className="rotating-border-inner">
                      <input
                        id="checkout-fullname"
                        type="text"
                        required
                        value={fullName}
                        onFocus={handleInputFocus}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="مثال: عبد الله الفاسي"
                        className="w-full px-4 py-3 rounded-[14px] text-xs sm:text-sm font-semibold text-slate-900 bg-white focus:outline-none border-0"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-phone" className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-amber-700" />
                    <span>رقم الهاتف (للاتصال والتأكيد) *</span>
                  </label>
                  <div className="rotating-border-card">
                    <div className="rotating-border-inner">
                      <input
                        id="checkout-phone"
                        type="tel"
                        required
                        dir="ltr"
                        value={phone}
                        onFocus={handleInputFocus}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="06 XX XX XX XX / 07 XX XX XX XX"
                        className="w-full px-4 py-3 rounded-[14px] text-xs sm:text-sm font-semibold text-slate-900 bg-white text-right focus:outline-none border-0"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="checkout-city" className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-700" />
                      <span>المدينة *</span>
                    </label>
                    <div className="rotating-border-card">
                      <div className="rotating-border-inner">
                        <select
                          id="checkout-city"
                          value={city}
                          onFocus={handleInputFocus}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full px-4 py-3 rounded-[14px] text-xs sm:text-sm font-semibold text-slate-900 bg-white focus:outline-none border-0 cursor-pointer"
                        >
                          {MOROCCAN_CITIES.map((c, i) => (
                            <option key={i} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="checkout-address" className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-700" />
                      <span>العنوان أو الحي *</span>
                    </label>
                    <div className="rotating-border-card">
                      <div className="rotating-border-inner">
                        <input
                          id="checkout-address"
                          type="text"
                          required
                          value={address}
                          onFocus={handleInputFocus}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="مثال: حي السلام زنقة 14"
                          className="w-full px-4 py-3 rounded-[14px] text-xs sm:text-sm font-semibold text-slate-900 bg-white focus:outline-none border-0"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-notes" className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>ملاحظات إضافية للموزع (اختياري)</span>
                  </label>
                  <div className="rotating-border-card">
                    <div className="rotating-border-inner">
                      <input
                        id="checkout-notes"
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="مثال: يرجى الاتصال بعد العصر أو ترك الطرد عند الحارس"
                        className="w-full px-3.5 py-2.5 rounded-[14px] text-xs text-slate-800 bg-white focus:outline-none border-0"
                      />
                    </div>
                  </div>
                </div>

                {/* Discount Coupon Input */}
                <div className="pt-1">
                  <label htmlFor="checkout-coupon" className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-amber-600" />
                    <span>هل لديك كود خصم (كوبون)؟</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="checkout-coupon"
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="أدخل رمز الخصم (مثال: WELCOME10)"
                      dir="ltr"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold text-slate-800 bg-slate-50 focus:bg-white focus:border-amber-600 focus:outline-hidden uppercase"
                    />
                    {appliedCoupon?.valid ? (
                      <button
                        type="button"
                        onClick={handleClearCoupon}
                        className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        disabled={isApplyingCoupon || !couponCode.trim()}
                        className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {isApplyingCoupon && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>تطبيق</span>
                      </button>
                    )}
                  </div>
                  {appliedCoupon && (
                    <p
                      className={`text-[11px] font-bold mt-1.5 ${
                        appliedCoupon.valid ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {appliedCoupon.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-amber-50/90 p-4 rounded-2xl border-2 border-amber-300 border-r-[5px] border-r-amber-600 text-right space-y-1.5 text-xs shadow-xs">
                <div className="flex justify-between text-slate-700">
                  <span>سعر الباقة ({currentOffer?.title}):</span>
                  <span className="font-bold">
                    {basePrice} {currency}
                  </span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>مصاريف الشحن:</span>
                  <span className="font-bold text-emerald-700">
                    {shipping === 0 ? `مجاني (0 ${currency})` : `${shipping} ${currency}`}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-red-700 font-bold">
                    <span>خصم الكوبون:</span>
                    <span>
                      -{discount} {currency}
                    </span>
                  </div>
                )}
                {currentOffer?.freeGift && (
                  <div className="flex justify-between text-emerald-800 font-bold bg-emerald-100/60 p-1.5 rounded-lg text-[11px]">
                    <span>هدية متضمنة:</span>
                    <span>{currentOffer.freeGift}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm sm:text-base font-black text-slate-900 pt-1.5 border-t border-amber-200">
                  <span>المبلغ المطلوب:</span>
                  <span className="text-amber-900">
                    {finalPrice} {currency}
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting || submitCooldown > 0 || !hasAnyPaymentEnabled}
                  className={`w-full text-sm sm:text-base font-black py-3.5 px-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 ${
                    isSubmitting || submitCooldown > 0 || !hasAnyPaymentEnabled
                      ? 'bg-slate-400 text-slate-100 cursor-not-allowed opacity-90'
                      : 'bg-gradient-to-r from-emerald-700 to-emerald-600 hover:from-emerald-800 active:scale-98 text-white cursor-pointer'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {!hasAnyPaymentEnabled
                      ? 'الدفع عبر المتجر معطل مؤقتاً'
                      : isSubmitting
                      ? 'جاري التسجيل وحفظ البيانات...'
                      : submitCooldown > 0
                      ? `يرجى الانتظار (${submitCooldown}ث)... 🔒`
                      : paymentSettings.checkoutButtonText}
                  </span>
                </button>

                <p className="text-[10.5px] text-slate-600 text-center flex items-center justify-center gap-1 font-medium pt-0.5 flex-wrap">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>بتأكيدك للطلب فأنت توافق على</span>
                  {onOpenPolicy ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenPolicy('terms')}
                        className="underline text-amber-700 hover:text-amber-900 font-bold cursor-pointer"
                      >
                        شروط الاستخدام
                      </button>
                      <span>و</span>
                      <button
                        type="button"
                        onClick={() => onOpenPolicy('returns')}
                        className="underline text-amber-700 hover:text-amber-900 font-bold cursor-pointer"
                      >
                        سياسة الاسترجاع ({settings.guaranteeDays} يوماً)
                      </button>
                    </>
                  ) : (
                    <span>شروط الاستخدام وسياسة الاسترجاع ({settings.guaranteeDays} يوماً)</span>
                  )}
                </p>

                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackContactEvent('whatsapp', 'استمارة الطلب (زر الواتساب البديل)', settings.pixel)
                  }
                  className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>الطلب الفوري عبر محادثة الواتساب</span>
                </a>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
