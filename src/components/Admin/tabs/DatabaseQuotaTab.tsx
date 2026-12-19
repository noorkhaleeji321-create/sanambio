import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { apiAdminQuotaStats, type QuotaStatsResponse } from '../../../lib/api';
import {
  Database,
  HardDrive,
  RefreshCw,
  ArrowDownToLine,
  ArrowUpFromLine,
  Activity,
  Info,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal
} from 'lucide-react';
import { RealStoreAnalyticsSection } from './RealStoreAnalyticsSection';

type ProjectionMode = 'cached' | 'uncached';

const FREE_LIMITS = {
  dbSizeBytes: 500 * 1024 * 1024, // 500 MB
  storageBytes: 1024 * 1024 * 1024, // 1 GB
  egressBytesPerMonth: 5 * 1024 * 1024 * 1024, // 5 GB / month
  mauPerMonth: 50_000,
  realtimePeakConnections: 200
};

// Realistic reference sizes based on actual store measurements when backend proxy isn't reachable
const FALLBACK_STORAGE_BYTES = 50.34 * 1024 * 1024;
const AVG_ACTIVE_IMAGES_BYTES_PER_VISIT = 4.7 * 1024 * 1024;
const ACTIVE_IMAGE_CACHE_REFRESH_BYTES = 4.7 * 1024 * 1024; // fetched ~once/year per Edge region
const PUBLIC_CACHE_REFRESHES_PER_MONTH = 12 * 24 * 30; // ~12 refreshes/hour in active region

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function estimateJsonBytes(val: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(val)).length;
  } catch {
    return 0;
  }
}

function getStatusMeta(pct: number): { label: string; colorText: string; barColor: string; borderClass: string } {
  if (pct >= 85) {
    return {
      label: 'مرتفع · يحتاج مراجعة',
      colorText: 'text-red-700',
      barColor: 'bg-red-600',
      borderClass: 'border-red-200'
    };
  }
  if (pct >= 60) {
    return {
      label: 'انتباه · اقترب من الحد',
      colorText: 'text-amber-700',
      barColor: 'bg-amber-600',
      borderClass: 'border-amber-200'
    };
  }
  return {
    label: 'آمن ضمن الخطة المجانية',
    colorText: 'text-emerald-700',
    barColor: 'bg-emerald-600',
    borderClass: 'border-slate-200'
  };
}

export const DatabaseQuotaTab: React.FC = () => {
  const { adminToken, settings, offers, reviews, orders, customers, coupons } = useStore();

  const [stats, setStats] = useState<QuotaStatsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Interactive Estimator Inputs
  const [mode, setMode] = useState<ProjectionMode>('cached');
  const [monthlyVisitors, setMonthlyVisitors] = useState(10_000);
  const [monthlyOrders, setMonthlyOrders] = useState(300);
  const [monthlyInteractions, setMonthlyInteractions] = useState(120); // reviews + coupon validations
  const [adminSyncsPerDay, setAdminSyncsPerDay] = useState(5);

  const loadQuotaStats = useCallback(
    async (forceRefresh = false) => {
      if (!adminToken) return;
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await apiAdminQuotaStats(adminToken, forceRefresh);
        if (res) {
          setStats(res);
          if (res.cooldownRemainingSec && res.cooldownRemainingSec > 0) {
            setErrorMsg(`تم عرض آخر قياس محفوظ لحماية الحصة. يمكنك إعادة الفحص بعد ${res.cooldownRemainingSec} ثانية.`);
          }
        } else {
          setErrorMsg('تعذر جلب القياس المباشر من الخادم، يتم حالياً عرض حسابات تقديرية من البيانات المحمّلة محلياً.');
        }
      } catch {
        setErrorMsg('تعذر الاتصال بالخادم، يتم عرض تقديرات مبنية على البيانات المحمّلة محلياً.');
      } finally {
        setIsLoading(false);
      }
    },
    [adminToken]
  );

  useEffect(() => {
    void loadQuotaStats(false);
  }, [loadQuotaStats]);

  // Fallback local table estimates derived strictly from already-loaded StoreContext (0 extra Supabase reads)
  const localTables = useMemo(() => {
    return [
      { table: 'store_settings', label: 'إعدادات المتجر والميديا', rows: 1, bytes: estimateJsonBytes(settings) },
      { table: 'offers', label: 'الباقات والعروض', rows: offers.length, bytes: estimateJsonBytes(offers) },
      { table: 'reviews', label: 'التقييمات', rows: reviews.length, bytes: estimateJsonBytes(reviews) },
      { table: 'orders', label: 'الطلبيات', rows: orders.length, bytes: estimateJsonBytes(orders) },
      { table: 'customers', label: 'الزبائن', rows: customers.length, bytes: estimateJsonBytes(customers) },
      { table: 'coupons', label: 'كوبونات الخصم', rows: coupons.length, bytes: estimateJsonBytes(coupons) }
    ];
  }, [settings, offers, reviews, orders, customers, coupons]);

  const effectiveTables = stats?.tables ?? localTables;
  const isMeasured = stats?.source === 'measured';
  const totalPayloadBytes = stats?.totalPayloadBytes ?? localTables.reduce((s, t) => s + t.bytes, 0);
  // Postgres overhead (indexes, system catalogs, WAL buffer) typically adds ~15 MB baseline on small DBs
  const estimatedDbDiskBytes = Math.max(totalPayloadBytes * 2.5, 16 * 1024 * 1024);
  const publicStoreBytes =
    stats?.publicStoreBytes ??
    Math.max(
      localTables
        .filter((t) => ['store_settings', 'offers', 'reviews'].includes(t.table))
        .reduce((s, t) => s + t.bytes, 0),
      1024
    );

  const storageBytes = stats?.storage?.totalBytes ?? FALLBACK_STORAGE_BYTES;
  const storageFiles = stats?.storage?.totalFiles ?? null;
  const storageFolders = stats?.storage?.folders ?? [];
  const largeFiles = stats?.storage?.largeFiles ?? [];
  const duplicateSizeGroups = stats?.storage?.duplicateSizeGroups ?? 0;

  const limits = stats?.limits ?? FREE_LIMITS;

  // Projections comparing current Edge CDN + Memory Cache vs old uncached direct Supabase architecture
  const projections = useMemo(() => {
    const adminMonthlySyncs = adminSyncsPerDay * 30;
    const perOrderReadPayload = 1200; // lookup/check bytes
    const perAdminSyncPayload = totalPayloadBytes;

    // 1) Current Architecture (with /api/img Edge CDN + /api/store/public memory/CDN cache + no public WebSocket)
    const cachedPublicDbReads = PUBLIC_CACHE_REFRESHES_PER_MONTH * 3; // 3 tables per cache refresh
    const cachedPublicDbEgress = PUBLIC_CACHE_REFRESHES_PER_MONTH * publicStoreBytes;
    const cachedImageEgress = ACTIVE_IMAGE_CACHE_REFRESH_BYTES * 3; // up to 3 global Edge regions/month
    const cachedOrderReads = monthlyOrders * 2;
    const cachedInteractionReads = monthlyInteractions * 2;
    const cachedAdminReads = adminMonthlySyncs * 4;
    const cachedDbReads = cachedPublicDbReads + cachedOrderReads + cachedInteractionReads + cachedAdminReads;
    const cachedDbWrites = monthlyOrders * 2 + monthlyInteractions + adminMonthlySyncs * 0.4;
    const cachedEgressBytes =
      cachedPublicDbEgress +
      cachedImageEgress +
      monthlyOrders * perOrderReadPayload +
      adminMonthlySyncs * perAdminSyncPayload;

    // 2) Old Uncached Architecture (6 direct DB queries/visit + uncached Supabase Storage images + public Realtime WS)
    const uncachedPublicDbReads = monthlyVisitors * 6;
    const uncachedPublicDbEgress = monthlyVisitors * (publicStoreBytes * 2);
    const uncachedImageEgress = monthlyVisitors * AVG_ACTIVE_IMAGES_BYTES_PER_VISIT;
    const uncachedOrderReads = monthlyOrders * 3;
    const uncachedInteractionReads = monthlyInteractions * 2;
    const uncachedAdminReads = adminMonthlySyncs * 6;
    const uncachedDbReads = uncachedPublicDbReads + uncachedOrderReads + uncachedInteractionReads + uncachedAdminReads;
    const uncachedDbWrites = monthlyOrders * 2 + monthlyInteractions + adminMonthlySyncs * 0.6;
    const uncachedEgressBytes =
      uncachedPublicDbEgress +
      uncachedImageEgress +
      monthlyOrders * perOrderReadPayload +
      adminMonthlySyncs * perAdminSyncPayload;

    const active =
      mode === 'cached'
        ? {
            reads: cachedDbReads,
            writes: cachedDbWrites,
            egressBytes: cachedEgressBytes,
            publicDbEgress: cachedPublicDbEgress,
            imageEgress: cachedImageEgress,
            adminEgress: adminMonthlySyncs * perAdminSyncPayload
          }
        : {
            reads: uncachedDbReads,
            writes: uncachedDbWrites,
            egressBytes: uncachedEgressBytes,
            publicDbEgress: uncachedPublicDbEgress,
            imageEgress: uncachedImageEgress,
            adminEgress: adminMonthlySyncs * perAdminSyncPayload
          };

    const egressSavingsPct =
      uncachedEgressBytes > 0 ? Math.max(0, Math.round((1 - cachedEgressBytes / uncachedEgressBytes) * 100)) : 0;
    const readsSavingsPct =
      uncachedDbReads > 0 ? Math.max(0, Math.round((1 - cachedDbReads / uncachedDbReads) * 100)) : 0;

    // Safe monthly visitors inside 5 GB Supabase Free Egress
    const perVisitorUncachedEgress = publicStoreBytes * 2 + AVG_ACTIVE_IMAGES_BYTES_PER_VISIT;
    const maxVisitorsUncached = Math.floor(
      Math.max(0, limits.egressBytesPerMonth - adminMonthlySyncs * perAdminSyncPayload) /
        Math.max(perVisitorUncachedEgress, 1)
    );
    // In cached mode, fixed background + orders barely grow per visitor; practical cap stays well over 50k/month
    const perVisitorCachedIncremental = 60; // tiny fraction of cache misses & occasional order checks
    const maxVisitorsCached = Math.min(
      500_000,
      Math.floor(
        Math.max(0, limits.egressBytesPerMonth - cachedPublicDbEgress - cachedImageEgress - adminMonthlySyncs * perAdminSyncPayload) /
          Math.max(perVisitorCachedIncremental, 1)
      )
    );

    return {
      cached: { reads: cachedDbReads, writes: cachedDbWrites, egressBytes: cachedEgressBytes },
      uncached: { reads: uncachedDbReads, writes: uncachedDbWrites, egressBytes: uncachedEgressBytes },
      active,
      egressSavingsPct,
      readsSavingsPct,
      maxVisitorsUncached,
      maxVisitorsCached
    };
  }, [mode, monthlyVisitors, monthlyOrders, monthlyInteractions, adminSyncsPerDay, publicStoreBytes, totalPayloadBytes, limits.egressBytesPerMonth]);

  const dbPct = Math.min(100, (estimatedDbDiskBytes / limits.dbSizeBytes) * 100);
  const storagePct = Math.min(100, (storageBytes / limits.storageBytes) * 100);
  const egressPct = Math.min(100, (projections.active.egressBytes / limits.egressBytesPerMonth) * 100);

  const dbStatus = getStatusMeta(dbPct);
  const storageStatus = getStatusMeta(storagePct);
  const egressStatus = getStatusMeta(egressPct);

  const maxBarEgress = Math.max(projections.cached.egressBytes, projections.uncached.egressBytes, 1);
  const maxBarReads = Math.max(projections.cached.reads, projections.uncached.reads, 1);

  const runtime = stats?.runtime;
  const publicHitTotal = (runtime?.publicStoreHits || 0) + (runtime?.publicStoreMisses || 0);
  const publicHitRate = publicHitTotal > 0 ? Math.round(((runtime?.publicStoreHits || 0) / publicHitTotal) * 100) : null;
  const sitemapHitTotal = (runtime?.sitemapHits || 0) + (runtime?.sitemapMisses || 0);
  const sitemapHitRate = sitemapHitTotal > 0 ? Math.round(((runtime?.sitemapHits || 0) / sitemapHitTotal) * 100) : null;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900">مراقبة استهلاك وحصص Supabase</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
            <span>{isMeasured ? 'أحجام الجداول والتخزين مقاسة مباشرة' : 'تقديرات محلية مبدئية'}</span>
            <span aria-hidden="true">·</span>
            <span>القراءات والكتابة الشهرية محسوبة تقديرياً</span>
            {stats?.measuredAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  آخر فحص: {new Date(stats.measuredAt).toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadQuotaStats(true)}
          disabled={isLoading || !adminToken}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{isLoading ? 'جارٍ الفحص...' : 'تحديث القياس'}</span>
        </button>
      </div>

      {/* Real Visitors & In-Store Actions Section (Zero Fake Data) */}
      <RealStoreAnalyticsSection analytics={stats?.analytics} isLoading={isLoading} />

      {/* Honest Data Notice for Quota Estimator Below */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
        <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <p>
          قسم الزيارات بالأعلى يعرض <strong className="font-bold text-slate-900">أرقاماً حقيقية مسجلة من المتجر</strong>، كما
          تعرض البطاقات بالأسفل <strong className="font-bold text-slate-900">أحجام الجداول والتخزين الحقيقية</strong>. أما
          تقديرات <strong className="font-bold text-slate-900">حركة البيانات Egress الشهرية</strong> في المحاكي فهي
          استشرافية لأن Supabase لا يوفر عداد الفوترة الرسمي بدون رمز إدارة المشروع.
        </p>
      </div>

      {errorMsg && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2.5 flex items-center gap-2 text-xs text-amber-800 font-semibold">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Primary Quota KPI Grid (Single Elevation) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* DB Disk Size */}
        <div className={`bg-white p-4 rounded-2xl border ${dbStatus.borderClass}`}>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold">حجم قاعدة البيانات</span>
            <Database className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1.5 tabular-nums">
            {formatBytes(estimatedDbDiskBytes)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            بيانات الجداول: {formatBytes(totalPayloadBytes)} · الحد المجاني: 500 MB
          </div>
          <div className="mt-3 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${dbStatus.barColor}`}
              style={{ width: `${Math.max(dbPct, 1.5)}%` }}
            />
          </div>
          <div className={`mt-1.5 text-[11px] font-bold flex items-center justify-between ${dbStatus.colorText}`}>
            <span>{dbStatus.label}</span>
            <span className="tabular-nums">{dbPct.toFixed(1)}%</span>
          </div>
        </div>

        {/* Storage Size */}
        <div className={`bg-white p-4 rounded-2xl border ${storageStatus.borderClass}`}>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold">مساحة التخزين (الصور)</span>
            <HardDrive className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1.5 tabular-nums">
            {formatBytes(storageBytes)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {storageFiles !== null ? `${formatNumber(storageFiles)} ملف · ` : 'تقديري · '}الحد المجاني: 1 GB
          </div>
          <div className="mt-3 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${storageStatus.barColor}`}
              style={{ width: `${Math.max(storagePct, 1.5)}%` }}
            />
          </div>
          <div className={`mt-1.5 text-[11px] font-bold flex items-center justify-between ${storageStatus.colorText}`}>
            <span>{storageStatus.label}</span>
            <span className="tabular-nums">{storagePct.toFixed(1)}%</span>
          </div>
        </div>

        {/* Estimated Monthly Egress */}
        <div className={`bg-white p-4 rounded-2xl border ${egressStatus.borderClass}`}>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold">حركة البيانات (تقديري/شهر)</span>
            <ArrowDownToLine className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1.5 tabular-nums">
            {formatBytes(projections.active.egressBytes)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {mode === 'cached' ? 'مع Edge CDN' : 'بدون كاش'} · الحد المجاني: 5 GB
          </div>
          <div className="mt-3 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${egressStatus.barColor}`}
              style={{ width: `${Math.max(egressPct, 1)}%` }}
            />
          </div>
          <div className={`mt-1.5 text-[11px] font-bold flex items-center justify-between ${egressStatus.colorText}`}>
            <span>{egressStatus.label}</span>
            <span className="tabular-nums">{egressPct.toFixed(1)}%</span>
          </div>
        </div>

        {/* Estimated Monthly Reads & Writes */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold">القراءات والكتابة (تقديري/شهر)</span>
            <ArrowUpFromLine className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1.5 tabular-nums">
            {formatNumber(projections.active.reads)}
            <span className="text-xs font-bold text-slate-500 mr-1">قراءة</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            الكتابة التقديرية: {formatNumber(projections.active.writes)} عملية / شهر
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-600 flex items-center justify-between">
            <span>الحد على الخطة المجانية</span>
            <span className="font-bold text-slate-800">غير محدود عددياً*</span>
          </div>
          <span className="text-[10px] text-slate-500 block mt-1">*الاستهلاك الفعلي يتأثر بـ Egress</span>
        </div>
      </div>

      {/* Interactive Estimator + Cached vs Uncached Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Controls */}
        <div className="lg:col-span-5 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-slate-600" />
                <h3 className="text-sm font-black text-slate-900">محاكي الاستهلاك الشهري</h3>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setMode('cached')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'cached' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  مع الكاش
                </button>
                <button
                  type="button"
                  onClick={() => setMode('uncached')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'uncached' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  بدون كاش
                </button>
              </div>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="sim-visitors" className="font-bold text-slate-700">
                    الزوار المتوقعون شهرياً
                  </label>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">{formatNumber(monthlyVisitors)}</span>
                </div>
                <input
                  id="sim-visitors"
                  type="range"
                  min={500}
                  max={100_000}
                  step={500}
                  value={monthlyVisitors}
                  onChange={(e) => setMonthlyVisitors(Number(e.target.value))}
                  className="w-full accent-slate-900 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="sim-orders" className="font-bold text-slate-700">
                    الطلبيات المتوقعة شهرياً
                  </label>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">{formatNumber(monthlyOrders)}</span>
                </div>
                <input
                  id="sim-orders"
                  type="range"
                  min={0}
                  max={5_000}
                  step={50}
                  value={monthlyOrders}
                  onChange={(e) => setMonthlyOrders(Number(e.target.value))}
                  className="w-full accent-slate-900 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="sim-interactions" className="font-bold text-slate-700">
                    تقييمات وفحص كوبونات شهرياً
                  </label>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatNumber(monthlyInteractions)}
                  </span>
                </div>
                <input
                  id="sim-interactions"
                  type="range"
                  min={0}
                  max={2_000}
                  step={20}
                  value={monthlyInteractions}
                  onChange={(e) => setMonthlyInteractions(Number(e.target.value))}
                  className="w-full accent-slate-900 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="sim-admin" className="font-bold text-slate-700">
                    مرات تحديث لوحة الإدارة يومياً
                  </label>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">{formatNumber(adminSyncsPerDay)}</span>
                </div>
                <input
                  id="sim-admin"
                  type="range"
                  min={1}
                  max={50}
                  step={1}
                  value={adminSyncsPerDay}
                  onChange={(e) => setAdminSyncsPerDay(Number(e.target.value))}
                  className="w-full accent-slate-900 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-600 flex items-center justify-between">
            <span>السعة التقريبية داخل حصة 5 GB:</span>
            <span className="font-black text-emerald-700 tabular-nums">
              {mode === 'cached'
                ? `+${formatNumber(Math.min(projections.maxVisitorsCached, 50_000))} زائر/شهر`
                : `~${formatNumber(projections.maxVisitorsUncached)} زائر/شهر`}
            </span>
          </div>
        </div>

        {/* Comparison Visual Chart */}
        <div className="lg:col-span-7 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900">مقارنة التوفير: مع الكاش مقابل بدون كاش</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                أثر ربط الصور عبر Edge CDN وتفعيل الكاش المؤقت لبيانات المتجر العامة.
              </p>
            </div>
            <div className="text-left shrink-0">
              <span className="text-xs text-slate-500 block">توفير Egress التقديري</span>
              <span className="text-lg font-black text-emerald-700 tabular-nums">{projections.egressSavingsPct}%</span>
            </div>
          </div>

          <div className="space-y-5">
            {/* Egress Comparison Bars */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>حركة البيانات الشهرية (Egress)</span>
                <span className="text-[11px] font-normal text-slate-500">الحد المجاني: 5 GB</span>
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-bold text-emerald-800">مع الكاش وEdge CDN (الحالي)</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {formatBytes(projections.cached.egressBytes)}
                    </span>
                  </div>
                  <div className="h-3 w-full bg-slate-100 rounded-md overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-md transition-all duration-300"
                      style={{ width: `${Math.max((projections.cached.egressBytes / maxBarEgress) * 100, 1.5)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-bold text-slate-600">بدون كاش (الاتصال المباشر القديم)</span>
                    <span className="font-mono font-bold text-slate-700 tabular-nums">
                      {formatBytes(projections.uncached.egressBytes)}
                    </span>
                  </div>
                  <div className="h-3 w-full bg-slate-100 rounded-md overflow-hidden">
                    <div
                      className="h-full bg-slate-400 rounded-md transition-all duration-300"
                      style={{ width: `${Math.max((projections.uncached.egressBytes / maxBarEgress) * 100, 1.5)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* DB Reads Comparison Bars */}
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>عدد القراءات من قاعدة البيانات (Reads)</span>
                <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                  توفير {projections.readsSavingsPct}%
                </span>
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-bold text-emerald-800">مع الكاش (الحالي)</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {formatNumber(projections.cached.reads)} قراءة
                    </span>
                  </div>
                  <div className="h-3 w-full bg-slate-100 rounded-md overflow-hidden">
                    <div
                      className="h-full bg-slate-900 rounded-md transition-all duration-300"
                      style={{ width: `${Math.max((projections.cached.reads / maxBarReads) * 100, 1.5)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-bold text-slate-600">بدون كاش (السابق)</span>
                    <span className="font-mono font-bold text-slate-700 tabular-nums">
                      {formatNumber(projections.uncached.reads)} قراءة
                    </span>
                  </div>
                  <div className="h-3 w-full bg-slate-100 rounded-md overflow-hidden">
                    <div
                      className="h-full bg-slate-300 rounded-md transition-all duration-300"
                      style={{ width: `${Math.max((projections.uncached.reads / maxBarReads) * 100, 1.5)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Realtime للزوار معطل · الكاش مفعّل على Edge</span>
            </span>
            <span className="tabular-nums">
              أكثر من {formatNumber(Math.min(projections.maxVisitorsCached, 50_000))} زائر/شهر آمن في الوضع الحالي
            </span>
          </div>
        </div>
      </div>

      {/* Tables Breakdown & Storage Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Database Tables */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900">توزيع جداول قاعدة البيانات</h3>
            <span className="text-[11px] text-slate-500 tabular-nums">
              الإجمالي: {formatBytes(totalPayloadBytes)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-100">
                <tr>
                  <th className="py-2.5 px-4">الجدول</th>
                  <th className="py-2.5 px-3 text-left">الصفوف</th>
                  <th className="py-2.5 px-3 text-left">الحجم</th>
                  <th className="py-2.5 px-4 text-left">النسبة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {effectiveTables.map((t) => {
                  const share = totalPayloadBytes > 0 ? (t.bytes / totalPayloadBytes) * 100 : 0;
                  return (
                    <tr key={t.table} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-slate-900">{t.label}</div>
                        <div className="text-[10px] font-mono text-slate-500">{t.table}</div>
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono text-slate-700 tabular-nums">
                        {formatNumber(t.rows)}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono font-bold text-slate-900 tabular-nums">
                        {formatBytes(t.bytes)}
                      </td>
                      <td className="py-2.5 px-4 text-left font-mono text-slate-600 tabular-nums">
                        {share.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Storage Folders */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900">توزيع مجلدات التخزين (store_media)</h3>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {formatBytes(storageBytes)}
              {duplicateSizeGroups > 0 ? ` · ${duplicateSizeGroups} أحجام متكررة محتملة` : ''}
            </span>
          </div>

          {storageFolders.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 flex-1 flex flex-col items-center justify-center gap-2">
              <p>لم يتم جلب تفاصيل المجلدات من الخادم بعد.</p>
              <p className="text-[11px] text-slate-400">
                اضغط على «تحديث القياس» لفحص مجلدات Supabase Storage مباشرة.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2.5 px-4">المجلد</th>
                    <th className="py-2.5 px-3 text-left">الملفات</th>
                    <th className="py-2.5 px-3 text-left">الحجم</th>
                    <th className="py-2.5 px-4 text-left">النسبة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {storageFolders.map((f) => {
                    const share = storageBytes > 0 ? (f.bytes / storageBytes) * 100 : 0;
                    return (
                      <tr key={f.folder} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{f.folder}/</td>
                        <td className="py-2.5 px-3 text-left font-mono text-slate-700 tabular-nums">
                          {formatNumber(f.fileCount)}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-slate-900 tabular-nums">
                          {formatBytes(f.bytes)}
                        </td>
                        <td className="py-2.5 px-4 text-left font-mono text-slate-600 tabular-nums">
                          {share.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Largest Files Guidance (Read-only) */}
      {largeFiles.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h3 className="text-sm font-black text-slate-900">أكبر الملفات في التخزين (300 KB أو أكثر)</h3>
            <span className="text-[11px] text-slate-500">
              قائمة إرشادية فقط · لا يتم حذف أي ملف تلقائياً
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-100">
                <tr>
                  <th className="py-2 px-4">المسار</th>
                  <th className="py-2 px-3">النوع</th>
                  <th className="py-2 px-4 text-left">الحجم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {largeFiles.slice(0, 8).map((file) => (
                  <tr key={`${file.folder}/${file.name}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2 px-4 font-mono text-[11px] text-slate-800 max-w-[340px] truncate" dir="ltr">
                      {file.folder}/{file.name}
                    </td>
                    <td className="py-2 px-3 text-slate-500 font-mono text-[11px]">{file.contentType}</td>
                    <td className="py-2 px-4 text-left font-mono font-bold text-slate-900 tabular-nums">
                      {formatBytes(file.bytes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Runtime Instance Cache Counters */}
      {runtime && (
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-black text-slate-900">عدادات الكاش للخادم الحالي</h3>
            </div>
            <span className="text-[11px] text-slate-500 tabular-nums">
              منذ تشغيل النسخة: {new Date(runtime.startedAt).toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">نسبة إصابة كاش المتجر</span>
              <span className="text-base font-black text-slate-900 mt-0.5 block tabular-nums">
                {publicHitRate !== null ? `${publicHitRate}%` : '—'}
              </span>
              <span className="text-[10px] text-slate-500 tabular-nums">
                Hit {formatNumber(runtime.publicStoreHits)} / Miss {formatNumber(runtime.publicStoreMisses)}
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">كاش خريطة الموقع</span>
              <span className="text-base font-black text-slate-900 mt-0.5 block tabular-nums">
                {sitemapHitRate !== null ? `${sitemapHitRate}%` : '—'}
              </span>
              <span className="text-[10px] text-slate-500 tabular-nums">
                Hit {formatNumber(runtime.sitemapHits)} / Miss {formatNumber(runtime.sitemapMisses)}
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">طلبات وسيط الصور (/api/img)</span>
              <span className="text-base font-black text-slate-900 mt-0.5 block tabular-nums">
                {formatNumber(runtime.imgProxyHits)}
              </span>
              <span className="text-[10px] text-slate-500 tabular-nums">
                أخطاء: {formatNumber(runtime.imgProxyErrors)}
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">عمليات الخادم المسجلة</span>
              <span className="text-base font-black text-slate-900 mt-0.5 block tabular-nums">
                {formatNumber(runtime.dbReads)}
                <span className="text-[11px] font-bold text-slate-500 mr-1">قراءة</span>
              </span>
              <span className="text-[10px] text-slate-500 tabular-nums">
                كتابة: {formatNumber(runtime.dbWrites)} · فتح الإدارة: {formatNumber(runtime.adminBootstrapCalls)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
