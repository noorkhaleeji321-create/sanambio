import React, { useMemo, useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import type { OrderStatus } from '../../../types/store';
import { Clock, Check, Truck, CheckCircle2, XCircle, MapPin, Package } from 'lucide-react';

interface OverviewTabProps {
  onNavigateToOrders: () => void;
}

export const getOrderStatusBadge = (status: OrderStatus) => {
  switch (status) {
    case 'new':
      return (
        <span className="bg-amber-100 text-amber-800 text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit">
          <Clock className="w-3 h-3" /> جديد
        </span>
      );
    case 'confirmed':
      return (
        <span className="bg-blue-100 text-blue-800 text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit">
          <Check className="w-3 h-3" /> مؤكد
        </span>
      );
    case 'shipping':
      return (
        <span className="bg-indigo-100 text-indigo-800 text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit">
          <Truck className="w-3 h-3" /> قيد الشحن
        </span>
      );
    case 'delivered':
      return (
        <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit">
          <CheckCircle2 className="w-3 h-3" /> تم التوصيل
        </span>
      );
    case 'cancelled':
      return (
        <span className="bg-red-100 text-red-800 text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit">
          <XCircle className="w-3 h-3" /> ملغي
        </span>
      );
    default:
      return null;
  }
};

type Timeframe = 'all' | 'today' | '7d' | '30d';

export const OverviewTab: React.FC<OverviewTabProps> = ({ onNavigateToOrders }) => {
  const { settings, orders } = useStore();
  const [timeframe, setTimeframe] = useState<Timeframe>('all');
  const currency = settings.currency || 'درهم';

  const scopedOrders = useMemo(() => {
    if (timeframe === 'all') return orders;
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return orders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      if (timeframe === 'today') return t >= startOfToday.getTime();
      if (timeframe === '7d') return now - t <= 7 * 24 * 60 * 60 * 1000;
      if (timeframe === '30d') return now - t <= 30 * 24 * 60 * 60 * 1000;
      return true;
    });
  }, [orders, timeframe]);

  const activeOrders = scopedOrders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = activeOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const deliveredOrders = scopedOrders.filter((o) => o.status === 'delivered');
  const deliveredRevenue = deliveredOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const confirmedPlusCount = scopedOrders.filter((o) =>
    ['confirmed', 'shipping', 'delivered'].includes(o.status)
  ).length;
  const cancelledCount = scopedOrders.filter((o) => o.status === 'cancelled').length;
  const newCount = scopedOrders.filter((o) => o.status === 'new').length;
  const totalCount = scopedOrders.length;

  const avgOrderValue = activeOrders.length > 0 ? Math.round(totalRevenue / activeOrders.length) : 0;
  const confirmationRate = totalCount > 0 ? Math.round((confirmedPlusCount / totalCount) * 100) : 0;
  const deliveryRate = totalCount > 0 ? Math.round((deliveredOrders.length / totalCount) * 100) : 0;
  const cancellationRate = totalCount > 0 ? Math.round((cancelledCount / totalCount) * 100) : 0;

  const topCities = useMemo(() => {
    const counts = new Map<string, number>();
    scopedOrders.forEach((o) => {
      const c = o.city.split('(')[0].trim() || o.city;
      counts.set(c, (counts.get(c) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [scopedOrders]);

  const topOffers = useMemo(() => {
    const map = new Map<string, { title: string; count: number; rev: number }>();
    activeOrders.forEach((o) => {
      const cur = map.get(o.offerTitle) || { title: o.offerTitle, count: 0, rev: 0 };
      cur.count += 1;
      cur.rev += o.totalAmount;
      map.set(o.offerTitle, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  }, [activeOrders]);

  return (
    <div className="space-y-5">
      {/* Timeframe Filter */}
      <div className="flex items-center justify-between flex-wrap gap-2 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        <span className="text-xs font-black text-slate-800">فترة التحليل والإحصائيات:</span>
        <div className="flex items-center gap-1.5 text-xs font-bold">
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'today', label: 'اليوم' },
              { id: '7d', label: 'آخر 7 أيام' },
              { id: '30d', label: 'آخر 30 يوماً' }
            ] as { id: Timeframe; label: string }[]
          ).map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => setTimeframe(tf.id)}
              className={`px-3 py-1.5 rounded-xl cursor-pointer transition-colors ${
                timeframe === tf.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 block">إجمالي المبيعات</span>
          <div className="text-xl font-black text-slate-900 mt-1">
            {totalRevenue} <span className="text-xs font-bold text-amber-800">{currency}</span>
          </div>
          <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">
            ✓ {deliveredRevenue} {currency} محصلة فعلياً
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 block">إجمالي الطلبيات</span>
          <div className="text-xl font-black text-slate-900 mt-1">
            {totalCount} <span className="text-xs font-bold text-slate-400">طلب</span>
          </div>
          <span className="text-[10px] text-amber-700 font-bold block mt-0.5">{newCount} طلبات جديدة في الانتظار</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 block">متوسط قيمة الطلب (AOV)</span>
          <div className="text-xl font-black text-slate-900 mt-1">
            {avgOrderValue} <span className="text-xs font-bold text-amber-800">{currency}</span>
          </div>
          <span className="text-[10px] text-slate-500 font-bold block mt-0.5">
            المخزون المتبقي: {settings.remainingStock} علبة
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 block">نسب التأكيد والتسليم</span>
          <div className="text-xl font-black text-emerald-700 mt-1">
            {deliveryRate}% <span className="text-[11px] font-bold text-slate-400">توصيل</span>
          </div>
          <span className="text-[10px] text-slate-600 font-bold block mt-0.5">
            تأكيد: {confirmationRate}% · إلغاء: {cancellationRate}%
          </span>
        </div>
      </div>

      {/* Top Cities & Top Offers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <h3 className="text-xs font-black text-slate-900 mb-3 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-amber-700" />
            <span>أكثر المدن طلباً</span>
          </h3>
          {topCities.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 text-center">لا توجد بيانات مدن في هذه الفترة</p>
          ) : (
            <div className="space-y-2 text-xs">
              {topCities.map(([cityName, count]) => (
                <div key={cityName} className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl">
                  <span className="font-bold text-slate-800">{cityName}</span>
                  <span className="font-black text-amber-900 bg-amber-100 px-2 py-0.5 rounded-lg">{count} طلب</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <h3 className="text-xs font-black text-slate-900 mb-3 flex items-center gap-1.5">
            <Package className="w-4 h-4 text-emerald-700" />
            <span>الباقات الأكثر مبيعاً</span>
          </h3>
          {topOffers.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 text-center">لا توجد مبيعات باقات في هذه الفترة</p>
          ) : (
            <div className="space-y-2 text-xs">
              {topOffers.map((item) => (
                <div key={item.title} className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl">
                  <span className="font-bold text-slate-800 truncate ml-2">{item.title}</span>
                  <span className="font-black text-emerald-800 shrink-0">
                    {item.count}× ({item.rev} {currency})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders List */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-black text-slate-900">آخر الطلبيات</h3>
          <button
            onClick={onNavigateToOrders}
            className="text-xs font-bold text-amber-700 hover:text-amber-800 cursor-pointer"
          >
            عرض الكل ←
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {scopedOrders.slice(0, 5).map((o) => (
            <div key={o.id} className="py-2.5 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-slate-900 block">
                  {o.customerName} ({o.city.split(' ')[0]})
                </span>
                <span className="text-[10px] text-slate-400">
                  {o.orderNumber} · {o.offerTitle}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-black text-slate-900">
                  {o.totalAmount} {currency}
                </span>
                {getOrderStatusBadge(o.status)}
              </div>
            </div>
          ))}
          {scopedOrders.length === 0 && (
            <div className="py-4 text-center text-slate-400 text-xs font-medium">لا توجد طلبيات في هذه الفترة</div>
          )}
        </div>
      </div>
    </div>
  );
};
