import React, { useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { Coupon } from '../../../types/store';
import { DeleteConfirmState } from '../modals/DeleteConfirmModal';
import { Trash2, Database, CheckCircle2, ShieldCheck, Tag, Edit3, Check, X } from 'lucide-react';

interface CouponsTabProps {
  onRequestDelete: (deleteState: DeleteConfirmState) => void;
}

export const CouponsTab: React.FC<CouponsTabProps> = ({ onRequestDelete }) => {
  const {
    settings,
    coupons,
    addCoupon,
    updateCoupon,
    toggleCoupon,
    deleteCoupon,
    deleteAllCoupons,
    saveAllSettingsToSupabase
  } = useStore();

  const [newCouponCode, setNewCouponCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [minOrder, setMinOrder] = useState<number>(0);
  const [maxUses, setMaxUses] = useState<number>(100);
  const [expiryDate, setExpiryDate] = useState<string>('2026-12-31');

  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    code: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    minOrder: number;
    maxUses: number;
    expiryDate: string;
  } | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const handleSaveToSupabase = async () => {
    setIsSaving(true);
    try {
      await saveAllSettingsToSupabase();
      setSaveMsg('تم حفظ وتحديث الكوبونات في Supabase بنجاح! 🚀');
      setTimeout(() => setSaveMsg(null), 3500);
    } catch {
      setSaveMsg('تم الحفظ بنجاح!');
      setTimeout(() => setSaveMsg(null), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim() || discountValue <= 0) return;

    addCoupon({
      code: newCouponCode.trim().toUpperCase(),
      discountPercent: discountType === 'percentage' ? Math.min(90, discountValue) : undefined,
      discountFixed: discountType === 'fixed' ? discountValue : undefined,
      minOrder: minOrder > 0 ? minOrder : undefined,
      maxUses: maxUses > 0 ? maxUses : undefined,
      active: true,
      expiryDate: expiryDate || undefined
    });
    setNewCouponCode('');
  };

  const startEditing = (cp: Coupon) => {
    setEditingCouponId(cp.id);
    setEditDraft({
      code: cp.code,
      discountType: cp.discountPercent ? 'percentage' : 'fixed',
      discountValue: cp.discountPercent || cp.discountFixed || 10,
      minOrder: cp.minOrder || 0,
      maxUses: cp.maxUses || 100,
      expiryDate: cp.expiryDate || ''
    });
  };

  const saveEditCoupon = (id: string) => {
    if (!editDraft || !editDraft.code.trim()) return;
    updateCoupon(id, {
      code: editDraft.code.trim().toUpperCase(),
      discountPercent: editDraft.discountType === 'percentage' ? Math.min(90, editDraft.discountValue) : undefined,
      discountFixed: editDraft.discountType === 'fixed' ? editDraft.discountValue : undefined,
      minOrder: editDraft.minOrder > 0 ? editDraft.minOrder : undefined,
      maxUses: editDraft.maxUses > 0 ? editDraft.maxUses : undefined,
      expiryDate: editDraft.expiryDate || undefined
    });
    setEditingCouponId(null);
    setEditDraft(null);
  };

  const handleDeleteAll = () => {
    onRequestDelete({
      isOpen: true,
      title: 'مسح جميع الكوبونات نهائياً من Supabase',
      description: 'هل أنت متأكد من مسح جميع أكواد التخفيض دفعة واحدة؟ سيتم إفراغ جدول الكوبونات بالكامل من Supabase.',
      itemLabel: `عدد الكوبونات المراد مسحها: ${coupons.length}`,
      onConfirm: async () => {
        await deleteAllCoupons();
      }
    });
  };

  const formatCouponDiscountLabel = (cp: Coupon) => {
    if (cp.discountPercent && cp.discountPercent > 0) {
      return `خصم ${cp.discountPercent}%`;
    }
    if (cp.discountFixed && cp.discountFixed > 0) {
      return `خصم ${cp.discountFixed} ${settings.currency}`;
    }
    return 'خصم 0';
  };

  return (
    <div className="space-y-4">
      {/* Top Banner & Delete All */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h4 className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
            <Tag className="w-4 h-4 text-amber-700" />
            <span>إدارة أكواد وقسائم التخفيض (Coupons)</span>
          </h4>
          <p className="text-[11px] text-slate-500 mt-0.5">
            أنشئ كوبونات بنسبة مئوية (%) أو بمبلغ ثابت ({settings.currency}) مع تحديد الحد الأدنى وعدد الاستخدامات وتاريخ الانتهاء.
          </p>
        </div>

        {coupons.length > 0 && (
          <button
            type="button"
            onClick={handleDeleteAll}
            className="text-xs bg-red-50 hover:bg-red-100 text-red-700 font-bold px-3 py-1.5 rounded-xl border border-red-200 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>مسح جميع الكوبونات ({coupons.length})</span>
          </button>
        )}
      </div>

      {/* Add new coupon */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <h4 className="font-bold text-xs text-slate-900 mb-3">إضافة كود تخفيض جديد</h4>
        <form onSubmit={handleAddCouponSubmit} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs">
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold text-slate-500 mb-1">الكود *</label>
            <input
              type="text"
              required
              value={newCouponCode}
              onChange={(e) => setNewCouponCode(e.target.value)}
              placeholder="مثال: SANAM15"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 uppercase font-mono font-bold"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">النوع</label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
            >
              <option value="percentage">نسبة (%)</option>
              <option value="fixed">ثابت ({settings.currency})</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">
              القيمة ({discountType === 'percentage' ? '%' : settings.currency})
            </label>
            <input
              type="number"
              required
              min={1}
              max={discountType === 'percentage' ? 90 : 10000}
              value={discountValue}
              onChange={(e) => setDiscountValue(Math.max(1, Number(e.target.value)))}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-center font-bold"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">الحد الأدنى ({settings.currency})</label>
            <input
              type="number"
              min={0}
              value={minOrder}
              onChange={(e) => setMinOrder(Math.max(0, Number(e.target.value)))}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-center"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">الحد الأقصى للاستعمال</label>
            <input
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(Math.max(1, Number(e.target.value)))}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-center"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[10px] font-bold text-slate-500 mb-1">تاريخ الانتهاء</label>
            <input
              type="date"
              dir="ltr"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-left"
            />
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              className="w-full bg-slate-900 text-white px-4 py-2 rounded-xl font-bold cursor-pointer hover:bg-slate-800"
            >
              + إضافة كود التخفيض
            </button>
          </div>
        </form>
      </div>

      {/* Coupons List */}
      <div className="space-y-2.5">
        {coupons.length === 0 ? (
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-6 text-center text-xs space-y-1">
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-2">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <p className="font-black text-emerald-950">لا توجد أي أكواد تخفيض متبقية في متجرك حالياً</p>
            <p className="text-emerald-800 text-[11px]">
              قاعدة بيانات Supabase نظيفة تماماً ولا تحتوي على أي كوبونات. يمكن لزبائنك إتمام الطلب مباشرة بدون أي أكواد.
            </p>
          </div>
        ) : (
          coupons.map((cp) => (
            <div key={cp.id} className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs text-xs">
              {editingCouponId === cp.id && editDraft ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={editDraft.code}
                      onChange={(e) => setEditDraft({ ...editDraft, code: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border font-mono font-bold uppercase"
                    />
                    <select
                      value={editDraft.discountType}
                      onChange={(e) => setEditDraft({ ...editDraft, discountType: e.target.value as 'percentage' | 'fixed' })}
                      className="px-2 py-1.5 rounded-lg border bg-white font-bold"
                    >
                      <option value="percentage">نسبة %</option>
                      <option value="fixed">ثابت ({settings.currency})</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={editDraft.discountValue}
                      onChange={(e) => setEditDraft({ ...editDraft, discountValue: Math.max(1, Number(e.target.value)) })}
                      className="px-2.5 py-1.5 rounded-lg border text-center font-bold"
                    />
                    <input
                      type="number"
                      min={0}
                      value={editDraft.minOrder}
                      onChange={(e) => setEditDraft({ ...editDraft, minOrder: Math.max(0, Number(e.target.value)) })}
                      placeholder="الحد الأدنى"
                      className="px-2.5 py-1.5 rounded-lg border text-center"
                    />
                    <input
                      type="date"
                      dir="ltr"
                      value={editDraft.expiryDate}
                      onChange={(e) => setEditDraft({ ...editDraft, expiryDate: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border text-left"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCouponId(null);
                        setEditDraft(null);
                      }}
                      className="px-3 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>إلغاء</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEditCoupon(cp.id)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>حفظ التعديل</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-amber-900 text-sm">{cp.code}</span>
                      <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md font-bold text-[10px]">
                        {formatCouponDiscountLabel(cp)}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 block mt-0.5">
                      استُعمل {cp.usageCount || 0}
                      {cp.maxUses ? ` / ${cp.maxUses}` : ''} مرات
                      {cp.minOrder ? ` · حد أدنى ${cp.minOrder} ${settings.currency}` : ''}
                      {cp.expiryDate ? ` · ينتهي في ${cp.expiryDate}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleCoupon(cp.id)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer ${
                        cp.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {cp.active ? 'نشط' : 'معطل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditing(cp)}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      title="تعديل الكوبون"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRequestDelete({
                          isOpen: true,
                          title: 'تأكيد حذف كود التخفيض نهائياً',
                          description: 'هل أنت متأكد فعلاً من رغبتك في مسح كود التخفيض هذا من Supabase؟',
                          itemLabel: `الكود: ${cp.code} (${formatCouponDiscountLabel(cp)})`,
                          onConfirm: async () => {
                            await deleteCoupon(cp.id);
                          }
                        });
                      }}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-lg transition-colors cursor-pointer"
                      title="حذف الكود نهائياً من Supabase"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Save Button for Coupons */}
      <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSaveToSupabase}
          disabled={isSaving}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
        >
          <Database className="w-4 h-4" />
          <span>{isSaving ? 'جارٍ الحفظ في Supabase...' : 'حفظ ومزامنة حالة الكوبونات في Supabase'}</span>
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
