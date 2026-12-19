import React, { useMemo, useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import type { QuotaAnalyticsDay } from '../../../lib/api';
import { Users, MousePointerClick, ShoppingBag, Smartphone, Monitor, Info } from 'lucide-react';

type RangeKey = 'today' | '7d' | '30d' | 'all';

interface RealStoreAnalyticsSectionProps {
  analytics?: {
    days: QuotaAnalyticsDay[];
    storageBytes: number;
    realOrdersTotal: number;
    realReviewsTotal: number;
    pendingBuffered: number;
  };
  isLoading: boolean;
}

const PAIN_AREA_LABELS: Record<string, string> = {
  knee: 'الركبة والغضروف',
  spine: 'أسفل الظهر والفقرات',
  sciatica: 'عرق النسا (بوزلوم)',
  neck: 'الرقبة والأكتاف',
  joints: 'مفاصل اليدين والروماتيزم'
};

const ACTION_ROWS: Array<{ key: string; label: string; highlight?: boolean }> = [
  { key: 'page_view', label: 'دخول المتجر (مشاهدة الصفحة)' },
  { key: 'select_pain_area', label: 'النقر على مناطق الألم' },
  { key: 'select_offer', label: 'اختيار باقة أو عرض' },
  { key: 'start_checkout', label: 'بدء تعبئة استمارة الطلب' },
  { key: 'whatsapp_click', label: 'النقر على زر الواتساب', highlight: true },
  { key: 'open_ai_bot', label: 'فتح الطبيب الذكي', highlight: true },
  { key: 'apply_coupon', label: 'محاولة تطبيق كوبون خصم' },
  { key: 'open_tracking', label: 'فتح تتبع الطلبية' },
  { key: 'submit_order', label: 'إتمام طلب فعلي (مسجل بالخادم)', highlight: true },
  { key: 'submit_review', label: 'إرسال تقييم جديد (مسجل بالخادم)' }
];

function fmtBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtNum(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export const RealStoreAnalyticsSection: React.FC<RealStoreAnalyticsSectionProps> = ({ analytics, isLoading }) => {
  const { offers } = useStore();
  const [range, setRange] = useState<RangeKey>('7d');

  const offerTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    offers.forEach((o) => map.set(o.id, o.title));
    return map;
  }, [offers]);

  const scopedDays = useMemo(() => {
    const allDays = analytics?.days || [];
    if (range === 'all') return allDays;
    const today = getTodayKey();
    if (range === 'today') return allDays.filter((d) => d.day === today);
    const cutoffDate = new Date();
    cutoffDate.setUTCDate(cutoffDate.getUTCDate() - (range === '7d' ? 6 : 29));
    const cutoffKey = cutoffDate.toISOString().slice(0, 10);
    return allDays.filter((d) => d.day >= cutoffKey);
  }, [analytics?.days, range]);

  const totals = useMemo(() => {
    let uv = 0;
    let pv = 0;
    let mob = 0;
    let desk = 0;
    const ev: Record<string, number> = {};
    const offersCount: Record<string, number> = {};
    const painsCount: Record<string, number> = {};

    for (const d of scopedDays) {
      uv += Number(d.uv || 0);
      pv += Number(d.pv || 0);
      mob += Number(d.mob || 0);
      desk += Number(d.desk || 0);
      for (const [k, v] of Object.entries(d.ev || {})) {
        ev[k] = (ev[k] || 0) + Number(v || 0);
      }
      for (const [k, v] of Object.entries(d.offers || {})) {
        offersCount[k] = (offersCount[k] || 0) + Number(v || 0);
      }
      for (const [k, v] of Object.entries(d.pains || {})) {
        painsCount[k] = (painsCount[k] || 0) + Number(v || 0);
      }
    }

    const totalDeviceViews = mob + desk;
    const mobilePct = totalDeviceViews > 0 ? Math.round((mob / totalDeviceViews) * 100) : 0;
    const desktopPct = totalDeviceViews > 0 ? 100 - mobilePct : 0;
    const realOrders = Number(ev.submit_order || 0);
    const conversionPct = uv > 0 ? ((realOrders / uv) * 100).toFixed(1) : pv > 0 ? ((realOrders / pv) * 100).toFixed(1) : '0.0';
    const maxActionCount = Math.max(1, ...ACTION_ROWS.map((r) => Number(ev[r.key] || 0)));

    const topOffers = Object.entries(offersCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topPains = Object.entries(painsCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      uv,
      pv,
      mob,
      desk,
      mobilePct,
      desktopPct,
      ev,
      realOrders,
      conversionPct,
      maxActionCount,
      topOffers,
      topPains
    };
  }, [scopedDays]);

  // Last 14 calendar days for compact real daily chart
  const chartDays = useMemo(() => {
    const map = new Map<string, QuotaAnalyticsDay>();
    (analytics?.days || []).forEach((d) => map.set(d.day, d));
    const list: Array<{ day: string; label: string; uv: number; actions: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date();
      dt.setUTCDate(dt.getUTCDate() - i);
      const key = dt.toISOString().slice(0, 10);
      const found = map.get(key);
      const actions = found
        ? Object.entries(found.ev || {})
            .filter(([k]) => k !== 'page_view')
            .reduce((s, [, v]) => s + Number(v || 0), 0)
        : 0;
      list.push({
        day: key,
        label: key.slice(5), // MM-DD
        uv: Number(found?.uv || 0),
        actions
      });
    }
    return list;
  }, [analytics?.days]);

  const maxChartVal = Math.max(1, ...chartDays.map((d) => Math.max(d.uv, d.actions)));
  const hasAnyTrackedData = (analytics?.days?.length || 0) > 0 && (totals.pv > 0 || totals.uv > 0 || Object.keys(totals.ev).length > 0);
  const storageBytes = analytics?.storageBytes || 0;

  return (
    <section className="space-y-4">
      {/* Section Header + Timeframe */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900">الزيارات والتفاعلات الحقيقية في المتجر</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            أرقام فعلية مجمّعة يومياً (بدون أي بيانات وهمية أو ملفات تعريف ارتباط شخصية) · تحمي الحصة المجانية في Supabase
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-[11px] font-bold self-start sm:self-auto shrink-0">
          {(
            [
              { id: 'today', label: 'اليوم' },
              { id: '7d', label: '7 أيام' },
              { id: '30d', label: '30 يوماً' },
              { id: 'all', label: 'الكل' }
            ] as Array<{ id: RangeKey; label: string }>
          ).map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => setRange(tf.id)}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                range === tf.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {/* Real KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold">الزوار الحقيقيون</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1.5 tabular-nums">
            {isLoading && !analytics ? '—' : fmtNum(totals.uv)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            إجمالي المشاهدات: {fmtNum(totals.pv)}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold">نسبة التحويل للطلب</span>
            <ShoppingBag className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-black text-emerald-700 mt-1.5 tabular-nums">
            {isLoading && !analytics ? '—' : `${totals.conversionPct}%`}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            طلبيات الفترة: {fmtNum(totals.realOrders)} · الإجمالي التاريخي: {fmtNum(analytics?.realOrdersTotal || 0)}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold">واتساب والطبيب الذكي</span>
            <MousePointerClick className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1.5 tabular-nums">
            {isLoading && !analytics ? '—' : fmtNum(Number(totals.ev.whatsapp_click || 0) + Number(totals.ev.open_ai_bot || 0))}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            واتساب: {fmtNum(totals.ev.whatsapp_click || 0)} · الطبيب الذكي: {fmtNum(totals.ev.open_ai_bot || 0)}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold">توزيع الأجهزة والتخزين</span>
            {totals.mob >= totals.desk ? (
              <Smartphone className="w-4 h-4 text-slate-400" />
            ) : (
              <Monitor className="w-4 h-4 text-slate-400" />
            )}
          </div>
          <div className="text-xl font-black text-slate-900 mt-1.5 tabular-nums">
            {totals.mob + totals.desk > 0 ? `${totals.mobilePct}% هاتف` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {totals.mob + totals.desk > 0 ? `حاسوب: ${totals.desktopPct}% · ` : ''}حجم التتبع: {fmtBytes(storageBytes)}
          </div>
        </div>
      </div>

      {/* Empty State Notice when real tracking just started */}
      {!isLoading && analytics && !hasAnyTrackedData && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <p>
            التتبع الحقيقي مفعّل الآن ويبدأ من <strong className="font-bold text-slate-900">0</strong> (لا يتم عرض أي أرقام وهمية).
            بمجرد دخول الزوار الحقيقيين إلى المتجر أو النقر على الباقات أو الواتساب أو إرسال طلب، ستظهر هنا الأرقام الحقيقية
            مباشرة. يتم تجميع البيانات في صف واحد يومي فقط لحفظ حصة Supabase المجانية (أقل من 10 KB حتى لـ 90 يوماً).
          </p>
        </div>
      )}

      {/* Actions Funnel + 14-day Daily Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Actions Breakdown */}
        <div className="lg:col-span-6 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between mb-3.5">
            <h4 className="text-sm font-black text-slate-900">ماذا فعل الزوار داخل المتجر؟</h4>
            <span className="text-[11px] text-slate-500">أرقام مسجلة فعلياً</span>
          </div>

          <div className="space-y-2.5">
            {ACTION_ROWS.map((row) => {
              const count = Number(totals.ev[row.key] || 0);
              const pct = count > 0 ? Math.max(2, (count / totals.maxActionCount) * 100) : 0;
              return (
                <div key={row.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={row.highlight ? 'font-bold text-slate-900' : 'text-slate-700'}>{row.label}</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">{fmtNum(count)}</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        row.highlight ? 'bg-emerald-600' : 'bg-slate-800'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 14-day Real Daily Activity Chart */}
        <div className="lg:col-span-6 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-slate-900">النشاط اليومي الحقيقي (آخر 14 يوماً)</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                مقارنة الزوار الفريدين اليوميين (الأخضر) مع التفاعلات داخل الصفحة (الداكن)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-bold text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" /> زوار
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-800 inline-block" /> تفاعلات
              </span>
            </div>
          </div>

          <div className="flex items-end justify-between gap-1.5 h-44 pt-4 border-b border-slate-100" dir="ltr">
            {chartDays.map((d) => {
              const uvH = d.uv > 0 ? Math.max(4, Math.round((d.uv / maxChartVal) * 100)) : 2;
              const actH = d.actions > 0 ? Math.max(4, Math.round((d.actions / maxChartVal) * 100)) : 2;
              return (
                <div
                  key={d.day}
                  className="flex-1 flex flex-col items-center justify-end h-full gap-1 group"
                  title={`${d.day}: ${d.uv} زائر، ${d.actions} تفاعل`}
                >
                  <div className="w-full flex items-end justify-center gap-0.5 flex-1">
                    <div
                      className={`w-1/2 rounded-t-xs transition-all duration-300 ${
                        d.uv > 0 ? 'bg-emerald-600' : 'bg-slate-100'
                      }`}
                      style={{ height: `${uvH}%` }}
                    />
                    <div
                      className={`w-1/2 rounded-t-xs transition-all duration-300 ${
                        d.actions > 0 ? 'bg-slate-800' : 'bg-slate-100'
                      }`}
                      style={{ height: `${actH}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-slate-500 tabular-nums leading-none pb-1">
                    {d.label.slice(3)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>التخزين المستخدم للتتبع: {fmtBytes(storageBytes)} (الحد الأقصى 90 يوماً تلقائياً)</span>
            <span className="tabular-nums">التقييمات التاريخية: {fmtNum(analytics?.realReviewsTotal || 0)}</span>
          </div>
        </div>
      </div>

      {/* Top Clicked Offers & Pain Areas (shown when real data exists) */}
      {(totals.topOffers.length > 0 || totals.topPains.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <h4 className="text-xs font-black text-slate-900 mb-3">أكثر الباقات نقراً من الزوار</h4>
            {totals.topOffers.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">لا توجد نقرات مسجلة بعد في هذه الفترة.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {totals.topOffers.map(([id, count]) => (
                  <div key={id} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 truncate">{offerTitleMap.get(id) || id}</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">{fmtNum(count)} نقرة</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <h4 className="text-xs font-black text-slate-900 mb-3">أكثر مناطق الألم اهتماماً</h4>
            {totals.topPains.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">لا توجد نقرات مسجلة بعد في هذه الفترة.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {totals.topPains.map(([id, count]) => (
                  <div key={id} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 truncate">{PAIN_AREA_LABELS[id] || id}</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">{fmtNum(count)} نقرة</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
