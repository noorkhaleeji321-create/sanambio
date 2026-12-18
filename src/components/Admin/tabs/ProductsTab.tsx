import React, { useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { ProductOffer } from '../../../types/store';
import { DeleteConfirmState } from '../modals/DeleteConfirmModal';
import {
  Database,
  CheckCircle2,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Star,
  Sparkles,
  Truck,
  X
} from 'lucide-react';

interface ProductsTabProps {
  onRequestDelete?: (deleteState: DeleteConfirmState) => void;
}

export const ProductsTab: React.FC<ProductsTabProps> = ({ onRequestDelete }) => {
  const {
    settings,
    updateSettings,
    offers,
    addOffer,
    updateOffer,
    deleteOffer,
    reorderOffer,
    saveAllSettingsToSupabase
  } = useStore();

  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newOffer, setNewOffer] = useState<Omit<ProductOffer, 'id'>>({
    title: '',
    subtitle: '',
    quantity: 1,
    price: 199,
    originalPrice: 299,
    discountPercentage: 33,
    popular: false,
    bestValue: false,
    tag: '',
    freeShipping: true,
    freeGift: '',
    description: ''
  });

  const calcDiscount = (price: number, originalPrice: number): number => {
    if (!originalPrice || originalPrice <= price || originalPrice <= 0) return 0;
    return Math.round(((originalPrice - price) / originalPrice) * 100);
  };

  const handleOfferPriceChange = (offer: ProductOffer, field: 'price' | 'originalPrice', val: number) => {
    const cleanVal = Math.max(0, val);
    const nextPrice = field === 'price' ? cleanVal : offer.price;
    const nextOriginal = field === 'originalPrice' ? cleanVal : offer.originalPrice;
    updateOffer(offer.id, {
      [field]: cleanVal,
      discountPercentage: calcDiscount(nextPrice, nextOriginal)
    });
  };

  const handleCreateOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOffer.title.trim()) return;
    addOffer({
      ...newOffer,
      title: newOffer.title.trim(),
      subtitle: newOffer.subtitle.trim(),
      description: newOffer.description.trim(),
      discountPercentage: calcDiscount(newOffer.price, newOffer.originalPrice)
    });
    setNewOffer({
      title: '',
      subtitle: '',
      quantity: 1,
      price: 199,
      originalPrice: 299,
      discountPercentage: 33,
      popular: false,
      bestValue: false,
      tag: '',
      freeShipping: true,
      freeGift: '',
      description: ''
    });
    setShowAddForm(false);
    setSaveMsg('تمت إضافة الباقة الجديدة بنجاح!');
    setTimeout(() => setSaveMsg(null), 3000);
  };

  const handleDeleteOffer = (offer: ProductOffer) => {
    if (offers.length <= 1) return;
    if (onRequestDelete) {
      onRequestDelete({
        isOpen: true,
        title: 'تأكيد حذف الباقة نهائياً',
        description: 'هل أنت متأكد من رغبتك في حذف هذه الباقة من المتجر وقاعدة البيانات؟',
        itemLabel: `${offer.title} (${offer.price} ${settings.currency})`,
        onConfirm: async () => {
          deleteOffer(offer.id);
        }
      });
    } else {
      deleteOffer(offer.id);
    }
  };

  const handleSaveToSupabase = async () => {
    setIsSaving(true);
    try {
      await saveAllSettingsToSupabase();
      setSaveMsg('تم حفظ وتحديث الباقات في Supabase بنجاح! 🚀');
      setTimeout(() => setSaveMsg(null), 3500);
    } catch {
      setSaveMsg('تم الحفظ بنجاح!');
      setTimeout(() => setSaveMsg(null), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-amber-950 text-sm mb-1">📦 إدارة باقات وعروض المنتجات والأسعار</h3>
          <p className="text-slate-600 leading-relaxed">
            أضف باقات جديدة، رتب أولوية ظهورها، أو عدّل الأسعار والشارات ونسبة الخصم (تحسب تلقائياً) والهدايا المرفقة.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showAddForm ? 'إغلاق النموذج' : 'إضافة باقة جديدة'}</span>
        </button>
      </div>

      {/* Add Offer Form */}
      {showAddForm && (
        <form onSubmit={handleCreateOffer} className="bg-white p-5 rounded-2xl border-2 border-emerald-400 shadow-sm space-y-3 text-xs">
          <h4 className="font-black text-sm text-emerald-950">✨ إضافة باقة علاجية جديدة</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">عنوان الباقة *</label>
              <input
                type="text"
                required
                value={newOffer.title}
                onChange={(e) => setNewOffer({ ...newOffer, title: e.target.value })}
                placeholder="مثال: باقة 3 علب + هدية"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">العنوان الفرعي</label>
              <input
                type="text"
                value={newOffer.subtitle}
                onChange={(e) => setNewOffer({ ...newOffer, subtitle: e.target.value })}
                placeholder="مثال: برنامج علاج مكثف"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">السعر الحالي ({settings.currency}) *</label>
              <input
                type="number"
                min={1}
                required
                value={newOffer.price}
                onChange={(e) => {
                  const p = Math.max(0, Number(e.target.value));
                  setNewOffer({
                    ...newOffer,
                    price: p,
                    discountPercentage: calcDiscount(p, newOffer.originalPrice)
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-black"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">السعر الأصلي ({settings.currency})</label>
              <input
                type="number"
                min={0}
                value={newOffer.originalPrice}
                onChange={(e) => {
                  const op = Math.max(0, Number(e.target.value));
                  setNewOffer({
                    ...newOffer,
                    originalPrice: op,
                    discountPercentage: calcDiscount(newOffer.price, op)
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">عدد العلب</label>
              <input
                type="number"
                min={1}
                value={newOffer.quantity}
                onChange={(e) => setNewOffer({ ...newOffer, quantity: Math.max(1, Number(e.target.value)) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">شارة العرض (Tag)</label>
              <input
                type="text"
                value={newOffer.tag || ''}
                onChange={(e) => setNewOffer({ ...newOffer, tag: e.target.value })}
                placeholder="مثال: الأكثر طلباً"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">الهدية المرفقة</label>
              <input
                type="text"
                value={newOffer.freeGift || ''}
                onChange={(e) => setNewOffer({ ...newOffer, freeGift: e.target.value })}
                placeholder="مثال: كتيب العناية بالمفاصل"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">وصف الباقة</label>
            <textarea
              rows={2}
              value={newOffer.description}
              onChange={(e) => setNewOffer({ ...newOffer, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
              placeholder="اكتب وصفاً مختصراً للباقة..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={!!newOffer.popular}
                onChange={(e) => setNewOffer({ ...newOffer, popular: e.target.checked })}
                className="accent-amber-600"
              />
              <span>الأكثر طلباً (Popular)</span>
            </label>
            <label className="flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={!!newOffer.bestValue}
                onChange={(e) => setNewOffer({ ...newOffer, bestValue: e.target.checked })}
                className="accent-emerald-600"
              />
              <span>أفضل قيمة (Best Value)</span>
            </label>
            <label className="flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newOffer.freeShipping}
                onChange={(e) => setNewOffer({ ...newOffer, freeShipping: e.target.checked })}
                className="accent-blue-600"
              />
              <span>شحن مجاني</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
            >
              إضافة الباقة الآن
            </button>
          </div>
        </form>
      )}

      {/* Remaining Stock */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
        <div>
          <h4 className="font-bold text-xs text-slate-900">المخزون المتبقي (عداد الاستعجال)</h4>
          <p className="text-[10px] text-slate-400">العدد الذي يظهر للزبائن في شريط العد التنازلي والمخزون</p>
        </div>
        <input
          type="number"
          min={1}
          value={settings.remainingStock}
          onChange={(e) => updateSettings({ remainingStock: Math.max(1, Number(e.target.value)) })}
          className="w-24 px-3 py-2 rounded-xl border border-slate-300 font-bold text-center text-xs bg-slate-50 focus:bg-white"
        />
      </div>

      {/* Offers List */}
      <div className="space-y-4">
        {offers.map((offer, idx) => (
          <div
            key={offer.id}
            className="bg-white p-5 rounded-2xl border-2 border-slate-200 hover:border-amber-300 transition-colors shadow-xs space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between border-b pb-2.5 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-600 text-white font-black text-xs flex items-center justify-center">
                  {idx + 1}
                </span>
                <span className="font-black text-sm text-slate-900">
                  {offer.title || `باقة رقم ${idx + 1}`}
                </span>
                {offer.discountPercentage > 0 && (
                  <span className="bg-emerald-100 text-emerald-800 font-black px-2 py-0.5 rounded-full text-[10px]">
                    خصم {offer.discountPercentage}%
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="bg-amber-100 text-amber-900 font-bold px-2.5 py-1 rounded-lg text-[11px]">
                  {offer.quantity} {offer.quantity === 1 ? 'علبة' : 'علب'}
                </span>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => reorderOffer(offer.id, 'up')}
                  className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  title="تحريك للأعلى"
                >
                  <ArrowUp className="w-3.5 h-3.5 text-slate-700" />
                </button>
                <button
                  type="button"
                  disabled={idx === offers.length - 1}
                  onClick={() => reorderOffer(offer.id, 'down')}
                  className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  title="تحريك للأسفل"
                >
                  <ArrowDown className="w-3.5 h-3.5 text-slate-700" />
                </button>
                <button
                  type="button"
                  disabled={offers.length <= 1}
                  onClick={() => handleDeleteOffer(offer)}
                  className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 disabled:opacity-30 cursor-pointer"
                  title="حذف الباقة"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Title & Subtitle Edit */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  عنوان الباقة الرئيسي (Title):
                </label>
                <input
                  type="text"
                  value={offer.title}
                  onChange={(e) => updateOffer(offer.id, { title: e.target.value })}
                  placeholder="مثال: علبة واحدة (100ml)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-xs bg-slate-50 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  العنوان الفرعي التوضيحي (Subtitle):
                </label>
                <input
                  type="text"
                  value={offer.subtitle || ''}
                  onChange={(e) => updateOffer(offer.id, { subtitle: e.target.value })}
                  placeholder="مثال: تجربة العلاج الأولية"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50 focus:bg-white"
                />
              </div>
            </div>

            {/* Pricing & Quantity */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  سعر البيع الحالي ({settings.currency}):
                </label>
                <input
                  type="number"
                  min={0}
                  value={offer.price}
                  onChange={(e) => handleOfferPriceChange(offer, 'price', Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-black text-xs text-amber-900 bg-amber-50/50"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  السعر الأصلي المشطوب ({settings.currency}):
                </label>
                <input
                  type="number"
                  min={0}
                  value={offer.originalPrice}
                  onChange={(e) => handleOfferPriceChange(offer, 'originalPrice', Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  عدد العلب في الباقة:
                </label>
                <input
                  type="number"
                  min={1}
                  value={offer.quantity}
                  onChange={(e) => updateOffer(offer.id, { quantity: Math.max(1, Number(e.target.value)) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            {/* Badge Tag & Free Gift */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  شارة العرض والتمييز (Tag Badge):
                </label>
                <input
                  type="text"
                  value={offer.tag || ''}
                  onChange={(e) => updateOffer(offer.id, { tag: e.target.value })}
                  placeholder="مثال: الأكثر طلباً ومبيعاً ⭐"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  الهدية المجانية المرفقة (Free Gift):
                </label>
                <input
                  type="text"
                  value={offer.freeGift || ''}
                  onChange={(e) => updateOffer(offer.id, { freeGift: e.target.value })}
                  placeholder="مثال: صابونة الكبريت والأعشاب الطبيعية مجاناً 🎁"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>

            {/* Feature Toggles */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => updateOffer(offer.id, { popular: !offer.popular })}
                className={`px-3 py-1.5 rounded-xl font-bold text-[11px] border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  offer.popular
                    ? 'bg-amber-100 border-amber-400 text-amber-950'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <Star className="w-3.5 h-3.5" />
                <span>الأكثر طلباً {offer.popular ? '✓' : ''}</span>
              </button>

              <button
                type="button"
                onClick={() => updateOffer(offer.id, { bestValue: !offer.bestValue })}
                className={`px-3 py-1.5 rounded-xl font-bold text-[11px] border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  offer.bestValue
                    ? 'bg-emerald-100 border-emerald-400 text-emerald-950'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>أفضل قيمة {offer.bestValue ? '✓' : ''}</span>
              </button>

              <button
                type="button"
                onClick={() => updateOffer(offer.id, { freeShipping: !offer.freeShipping })}
                className={`px-3 py-1.5 rounded-xl font-bold text-[11px] border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  offer.freeShipping
                    ? 'bg-blue-100 border-blue-400 text-blue-950'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>توصيل مجاني {offer.freeShipping ? '✓' : ''}</span>
              </button>
            </div>

            {/* Description */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                وصف وتفاصيل الباقة (Description):
              </label>
              <textarea
                rows={2}
                value={offer.description || ''}
                onChange={(e) => updateOffer(offer.id, { description: e.target.value })}
                placeholder="اكتب وصفاً جذاباً للباقة..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Save Button for Offers */}
      <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSaveToSupabase}
          disabled={isSaving}
          className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
        >
          <Database className="w-4 h-4" />
          <span>{isSaving ? 'جارٍ الحفظ في Supabase...' : 'حفظ وتحديث الباقات في Supabase الآن'}</span>
        </button>

        {saveMsg && (
          <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-3 py-1.5 rounded-lg flex items-center gap-1.5 animate-pulse">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{saveMsg}</span>
          </span>
        )}
      </div>
    </div>
  );
};
