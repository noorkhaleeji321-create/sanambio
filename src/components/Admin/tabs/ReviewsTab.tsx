import React, { useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { CustomerReview } from '../../../types/store';
import { DeleteConfirmState } from '../modals/DeleteConfirmModal';
import {
  Plus,
  Trash2,
  Database,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Edit3,
  Star,
  ThumbsUp,
  X
} from 'lucide-react';

interface ReviewsTabProps {
  onOpenAddReview: () => void;
  onRequestDelete: (deleteState: DeleteConfirmState) => void;
}

export const ReviewsTab: React.FC<ReviewsTabProps> = ({ onOpenAddReview, onRequestDelete }) => {
  const { reviews, updateReview, updateReviewStatus, deleteReview, syncWithSupabase } = useStore();
  const [filterStatus, setFilterStatus] = useState<'all' | 'approved' | 'pending'>('all');
  const [editingReview, setEditingReview] = useState<CustomerReview | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const approvedCount = reviews.filter((r) => r.status === 'approved').length;
  const pendingCount = reviews.filter((r) => r.status === 'pending').length;

  const filteredReviews = reviews.filter((r) => {
    if (filterStatus === 'all') return true;
    return r.status === filterStatus;
  });

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReview) return;
    await updateReview(editingReview.id, {
      name: editingReview.name,
      city: editingReview.city,
      rating: editingReview.rating,
      comment: editingReview.comment,
      tag: editingReview.tag
    });
    setEditingReview(null);
    setSaveMsg('تم تحديث التقييم وحفظه في قاعدة البيانات بنجاح!');
    setTimeout(() => setSaveMsg(null), 3000);
  };

  const handleSync = async () => {
    setIsSaving(true);
    try {
      await syncWithSupabase();
      setSaveMsg('تمت مزامنة وتحديث قائمة التقييمات بنجاح! 🚀');
      setTimeout(() => setSaveMsg(null), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <span className="font-black text-sm text-slate-900 block">إدارة ومراجعة آراء الزبناء</span>
          <span className="text-[11px] text-slate-500">
            يظهر للزوار التقييمات المنشورة فقط ({approvedCount} منشور · {pendingCount} بانتظار المراجعة)
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenAddReview}
          className="bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-bold py-2 px-3.5 rounded-xl flex items-center gap-1.5 cursor-pointer transition-all self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>إضافة تقييم</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `الكل (${reviews.length})` },
          { id: 'approved', label: `منشور (${approvedCount})` },
          { id: 'pending', label: `بانتظار المراجعة (${pendingCount})` }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterStatus(tab.id as any)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filterStatus === tab.id
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredReviews.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
          لا توجد تقييمات في هذا القسم حالياً.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredReviews.map((rev) => (
            <div
              key={rev.id}
              className={`bg-white p-4 rounded-2xl border shadow-xs text-xs space-y-2 ${
                rev.status === 'pending' ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-slate-900">{rev.name}</span>
                    <span className="text-[11px] text-slate-500">({rev.city})</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                        rev.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {rev.status === 'approved' ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>منشور</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3 h-3" />
                          <span>قيد المراجعة</span>
                        </>
                      )}
                    </span>
                    {rev.tag && (
                      <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-semibold">
                        {rev.tag}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3 h-3 ${n <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                        />
                      ))}
                    </div>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <ThumbsUp className="w-3 h-3 text-slate-400" />
                      {rev.helpfulCount} مفيد
                    </span>
                    <span>·</span>
                    <span>{rev.date}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateReviewStatus(rev.id, rev.status === 'approved' ? 'pending' : 'approved')}
                    className={`px-2.5 py-1 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                      rev.status === 'approved'
                        ? 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    {rev.status === 'approved' ? (
                      <>
                        <EyeOff className="w-3 h-3" />
                        <span>إخفاء</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" />
                        <span>موافقة ونشر</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingReview({ ...rev })}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    title="تعديل التقييم"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onRequestDelete({
                        isOpen: true,
                        title: 'تأكيد حذف تقييم الزبون',
                        description: 'هل أنت متأكد فعلاً من رغبتك في مسح هذا التقييم نهائياً من قاعدة البيانات؟',
                        itemLabel: `تقييم الزبون: ${rev.name} (${rev.city})`,
                        onConfirm: async () => {
                          await deleteReview(rev.id);
                        }
                      });
                    }}
                    className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-lg transition-colors cursor-pointer"
                    title="حذف التقييم"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-700 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                "{rev.comment}"
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Edit Review Modal */}
      {editingReview && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden text-xs">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <span className="font-black text-sm">✏️ تعديل التقييم</span>
              <button
                type="button"
                onClick={() => setEditingReview(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">اسم الزبون</label>
                  <input
                    type="text"
                    required
                    value={editingReview.name}
                    onChange={(e) => setEditingReview({ ...editingReview, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">المدينة</label>
                  <input
                    type="text"
                    required
                    value={editingReview.city}
                    onChange={(e) => setEditingReview({ ...editingReview, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">التقييم (نجوم)</label>
                  <select
                    value={editingReview.rating}
                    onChange={(e) => setEditingReview({ ...editingReview, rating: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} نجوم</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الوسم (Tag)</label>
                  <input
                    type="text"
                    value={editingReview.tag || ''}
                    onChange={(e) => setEditingReview({ ...editingReview, tag: e.target.value })}
                    placeholder="شراء مؤكد"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">نص التقييم</label>
                <textarea
                  rows={3}
                  required
                  value={editingReview.comment}
                  onChange={(e) => setEditingReview({ ...editingReview, comment: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingReview(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sync Button */}
      <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSync}
          disabled={isSaving}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
        >
          <Database className="w-4 h-4" />
          <span>{isSaving ? 'جارٍ التحديث...' : 'تحديث ومزامنة التقييمات من قاعدة البيانات'}</span>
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
