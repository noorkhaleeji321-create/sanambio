import React, { useMemo, useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { formatWhatsAppUrl } from '../../../lib/contactUtils';
import { Search, Users, MessageCircle, Phone, MapPin, Download, ShoppingBag, Coins } from 'lucide-react';

export const CustomersTab: React.FC = () => {
  const { customers, orders, settings } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('all');

  const currency = settings.currency || 'درهم';

  // Merge DB customers with derived order stats so customers list stays up to date
  const mergedCustomers = useMemo(() => {
    const map = new Map<string, {
      id: string;
      fullName: string;
      phone: string;
      city: string;
      address: string;
      totalOrders: number;
      totalSpent: number;
      lastDate: string;
    }>();

    customers.forEach((c) => {
      const key = c.phone.replace(/\s+/g, '') || c.id;
      map.set(key, {
        id: c.id,
        fullName: c.fullName,
        phone: c.phone,
        city: c.city,
        address: c.address,
        totalOrders: c.totalOrders,
        totalSpent: c.totalSpent,
        lastDate: c.updatedAt || c.createdAt
      });
    });

    orders.forEach((o) => {
      const key = o.phone.replace(/\s+/g, '') || o.id;
      if (!map.has(key)) {
        map.set(key, {
          id: o.id,
          fullName: o.customerName,
          phone: o.phone,
          city: o.city,
          address: o.address,
          totalOrders: 1,
          totalSpent: o.status !== 'cancelled' ? o.totalAmount : 0,
          lastDate: o.updatedAt || o.createdAt
        });
      }
    });

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.lastDate).getTime() - new Date(a.lastDate).getTime()
    );
  }, [customers, orders]);

  const cities = useMemo(
    () => Array.from(new Set(mergedCustomers.map((c) => c.city).filter(Boolean))),
    [mergedCustomers]
  );

  const filtered = mergedCustomers.filter((c) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q ||
      c.fullName.toLowerCase().includes(q) ||
      c.phone.includes(searchQuery) ||
      c.city.toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q);
    const matchCity = cityFilter === 'all' || c.city === cityFilter;
    return matchSearch && matchCity;
  });

  const exportCustomersCsv = () => {
    const headers = ['الاسم الكامل', 'رقم الهاتف', 'المدينة', 'العنوان', 'عدد الطلبات', `إجمالي الإنفاق (${currency})`, 'آخر نشاط'];
    const rows = filtered.map((c) => [
      `"${c.fullName.replace(/"/g, '""')}"`,
      `"${c.phone}"`,
      `"${c.city.replace(/"/g, '""')}"`,
      `"${c.address.replace(/"/g, '""')}"`,
      c.totalOrders,
      c.totalSpent,
      new Date(c.lastDate).toLocaleDateString('fr-FR')
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MiracleCream_Customers_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-sm text-slate-900">قاعدة بيانات الزبناء ({mergedCustomers.length})</h3>
            <p className="text-[11px] text-slate-500">سجل تلقائي لكل زبون مع إجمالي طلباته ومشترياته</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم، الهاتف، المدينة..."
              className="w-full pl-3 pr-8 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 right-2.5" />
          </div>

          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
          >
            <option value="all">كل المدن ({cities.length})</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={exportCustomersCsv}
            className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold py-2 px-3 rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير CSV</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white p-8 text-center rounded-2xl border border-slate-200 text-slate-500 text-xs font-bold">
          لا توجد بيانات زبناء مطابقة للبحث حالياً.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs text-xs space-y-2.5 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2 border-b pb-2">
                <div>
                  <h4 className="font-black text-slate-900 text-sm">{c.fullName}</h4>
                  <a
                    href={`tel:${c.phone}`}
                    className="inline-flex items-center gap-1 text-amber-800 font-mono font-bold mt-0.5"
                    dir="ltr"
                  >
                    <Phone className="w-3 h-3" />
                    <span>{c.phone}</span>
                  </a>
                </div>
                <div className="text-left space-y-0.5">
                  <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-900 font-bold px-2 py-0.5 rounded-lg border border-amber-200 text-[11px]">
                    <ShoppingBag className="w-3 h-3" />
                    <span>{c.totalOrders} طلبات</span>
                  </span>
                  <div className="flex items-center justify-end gap-1 font-black text-emerald-700 text-xs">
                    <Coins className="w-3.5 h-3.5" />
                    <span>
                      {c.totalSpent} {currency}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="text-slate-600 flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-800">{c.city}</strong> — {c.address}
                  </span>
                </div>

                <a
                  href={formatWhatsAppUrl(
                    c.phone,
                    `السلام عليكم ${c.fullName}، معكم متجر ${settings.storeName} 🌿 نطمئن عليكم ونتمنى لكم دوام الصحة.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1 shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>واتساب</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
