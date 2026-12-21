import React, { useState, useMemo } from 'react';
import { Star, ThumbsUp, CheckCircle, MessageSquarePlus, Filter, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const CustomerReviews: React.FC = () => {
  const { reviews, addReview, voteHelpful, hasVotedHelpful, settings } = useStore();
  const [filterRating, setFilterRating] = useState<number | null>(null);
  const [showModal, setShowModal] = useState(false);

  // Form State for new review
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const approvedReviews = useMemo(() => reviews.filter((r) => r.status === 'approved'), [reviews]);

  const stats = useMemo(() => {
    const total = approvedReviews.length;
    if (total === 0) {
      return {
        avgRating: '5.0',
        totalCount: 0,
        positivePct: '100',
        pct5: 100,
        pct4: 0,
        pct3: 0
      };
    }
    const sum = approvedReviews.reduce((acc, r) => acc + (r.rating || 5), 0);
    const avgRating = (sum / total).toFixed(1);
    const count5 = approvedReviews.filter((r) => r.rating === 5).length;
    const count4 = approvedReviews.filter((r) => r.rating === 4).length;
    const count3 = approvedReviews.filter((r) => r.rating <= 3).length;
    const positiveCount = approvedReviews.filter((r) => r.rating >= 4).length;

    return {
      avgRating,
      totalCount: total,
      positivePct: ((positiveCount / total) * 100).toFixed(1),
      pct5: Math.round((count5 / total) * 100),
      pct4: Math.round((count4 / total) * 100),
      pct3: Math.round((count3 / total) * 100)
    };
  }, [approvedReviews]);

  const filtered = filterRating
    ? approvedReviews.filter((r) => r.rating === filterRating)
    : approvedReviews;

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !comment.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await addReview({
        name: name.trim(),
        city: city.trim() || 'المغرب',
        rating,
        comment: comment.trim(),
        verified: false,
        tag: 'تقييم زبون'
      });

      setSubmittedSuccess(true);
      setTimeout(() => {
        setShowModal(false);
        setSubmittedSuccess(false);
        setName('');
        setCity('');
        setComment('');
        setRating(5);
      }, 2200);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="reviews" className="py-16 bg-white border-t border-slate-100 relative -mt-[12px]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12 -mt-[60px]">
          <span className="text-xs font-bold text-amber-800 bg-amber-100 px-3 py-1 rounded-full uppercase tracking-wider">
            شهادات وتجارب حقيقية
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 mt-3 mb-3">
            ماذا يقول عملاؤنا في المغرب عن {settings.storeName || 'كريم المعجزة'}؟
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            تجارب حية من أمهات وآباء ورياضيين استعادوا راحتهم ونشاطهم اليومي بفضل الله ثم بفضل كريم المعجزة (Miracle Cream)
          </p>
        </div>

        {/* Rating Summary Card */}
        <div className="bg-[#FAF8F3] rounded-3xl p-6 sm:p-8 border-2 border-amber-300 border-r-[6px] border-r-amber-600 shadow-sm mb-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Overall Score */}
            <div className="md:col-span-4 text-center md:border-l md:border-amber-200/80 md:pl-6">
              <span className="text-5xl font-black text-amber-700 block">{stats.avgRating}</span>
              <div className="flex justify-center gap-1 text-amber-500 my-2">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-5 h-5 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <span className="text-xs font-bold text-slate-600 block">
                بناءً على {stats.totalCount} تقييم معتمد
              </span>
              <span className="text-[11px] text-emerald-700 font-bold block mt-1">
                ✓ {stats.positivePct}% نسبة رضا وتوصية بالمنتج
              </span>
            </div>

            {/* Dynamic Rating Breakdown Bars */}
            <div className="md:col-span-5 space-y-1.5 text-xs text-slate-600 font-medium">
              <div className="flex items-center gap-2">
                <span className="w-14 text-left font-bold">5 نجوم</span>
                <div className="flex-1 bg-slate-200 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-amber-500 h-full transition-all" style={{ width: `${stats.pct5}%` }} />
                </div>
                <span className="w-10 text-right font-bold">{stats.pct5}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-14 text-left font-bold">4 نجوم</span>
                <div className="flex-1 bg-slate-200 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-amber-500 h-full transition-all" style={{ width: `${stats.pct4}%` }} />
                </div>
                <span className="w-10 text-right font-bold">{stats.pct4}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-14 text-left font-bold">3 نجوم فأقل</span>
                <div className="flex-1 bg-slate-200 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-amber-500 h-full transition-all" style={{ width: `${stats.pct3}%` }} />
                </div>
                <span className="w-10 text-right font-bold">{stats.pct3}%</span>
              </div>
            </div>

            {/* Add Review Button */}
            <div className="md:col-span-3 text-center flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm py-3 px-4 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageSquarePlus className="w-4 h-4" />
                <span>شاركنا تجربتك وتقييمك</span>
              </button>
              <span className="text-[10px] text-slate-600">نرحب بجميع تجارب زبنائنا الكرام</span>
            </div>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center justify-between flex-wrap gap-3 mb-6 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Filter className="w-4 h-4 text-amber-700" />
            <span>تصفية التقييمات:</span>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFilterRating(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterRating === null ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              جميع التقييمات ({approvedReviews.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterRating(5)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterRating === 5 ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ⭐ 5 نجوم
            </button>
          </div>
        </div>

        {/* Reviews Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((review) => {
            const voted = hasVotedHelpful(review.id);
            return (
              <div
                key={review.id}
                className="bg-[#FCFBF8] p-6 rounded-3xl border-2 border-amber-300/80 border-r-4 border-r-amber-500 shadow-xs hover:border-amber-400 transition-all text-right flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-amber-200 text-amber-900 font-black flex items-center justify-center text-sm shadow-xs">
                        {review.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">{review.name}</h3>
                        <span className="text-[11px] text-slate-600">
                          {review.city} · {review.date}
                        </span>
                      </div>
                    </div>

                    {review.verified && (
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-emerald-600" />
                        <span>{review.tag || 'شراء مؤكد'}</span>
                      </span>
                    )}
                  </div>

                  {/* Stars */}
                  <div className="flex gap-0.5 text-amber-400 mb-3">
                    {[...Array(review.rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>

                  {/* Comment */}
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">"{review.comment}"</p>
                </div>

                {/* Helpful Vote Button */}
                <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between text-xs text-slate-600">
                  <span>هل كان هذا الرأي مفيداً؟</span>
                  <button
                    type="button"
                    disabled={voted}
                    onClick={() => voteHelpful(review.id)}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-bold transition-all ${
                      voted
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 cursor-default'
                        : 'bg-white hover:bg-amber-50 text-slate-700 hover:text-amber-800 border-slate-200 cursor-pointer'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{voted ? `تم التصويت (${review.helpfulCount})` : `مفيد (${review.helpfulCount})`}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Review Submission Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative text-right">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              aria-label="إغلاق نافذة التقييم"
              className="absolute top-4 left-4 text-slate-500 hover:text-slate-700 p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-black text-slate-900 mb-1">
              شاركنا رأيك في {settings.storeName || 'كريم المعجزة'} (Miracle Cream)
            </h3>
            <p className="text-xs text-slate-600 mb-6">
              رأيك يهمنا ويساعد الآخرين على اتخاذ القرار الصحي المناسب
            </p>

            {submittedSuccess ? (
              <div className="p-6 text-center bg-emerald-50 rounded-2xl text-emerald-800 font-bold text-sm leading-relaxed">
                ✓ شكراً لك! تم استلام تقييمك بنجاح وسيظهر بعد المراجعة من طرف فريقنا.
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الاسم الكامل *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: يوسف العلمي"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">المدينة *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="مثال: الرباط"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">تقييمك للمنتج (بالنجوم)</label>
                  <div className="flex gap-2 justify-start py-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button type="button" key={s} onClick={() => setRating(s)} aria-label={`تقييم ${s} نجوم`} className="p-1 cursor-pointer">
                        <Star className={`w-6 h-6 ${s <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">تفاصيل تجربتك مع المنتج *</label>
                  <textarea
                    required
                    rows={4}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="اكتب كيف ساعدك كريم المعجزة في تخفيف الألم والراحة..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-md transition-all text-sm cursor-pointer"
                >
                  {isSubmitting ? 'جارٍ الإرسال...' : 'إرسال التقييم للمراجعة'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
