import React, { useMemo, useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import type { Order, OrderStatus, PaymentMethod } from '../../../types/store';
import { MOROCCAN_CITIES } from '../../../data/initialData';
import { getOrderStatusBadge } from './OverviewTab';
import { formatWhatsAppUrl } from '../../../lib/contactUtils';
import type { DeleteConfirmState } from '../modals/DeleteConfirmModal';
import { Search, Download, MessageCircle, Printer, Trash2, Edit3, Plus, X, Tag, Truck } from 'lucide-react';

interface OrdersTabProps {
  onSelectInvoice: (order: Order) => void;
  onRequestDelete: (deleteState: DeleteConfirmState) => void;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'جديد',
  confirmed: 'مؤكد',
  shipping: 'قيد الشحن',
  delivered: 'تم التوصيل',
  cancelled: 'ملغي'
};

export const OrdersTab: React.FC<OrdersTabProps> = ({ onSelectInvoice, onRequestDelete }) => {
  const { orders, offers, settings, updateOrderStatus, updateOrder, createManualOrder, deleteOrder } = useStore();
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');

  // Edit Order Modal State
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  // Add Manual Order Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [manualSaving, setManualSaving] = useState(false);
  const [manualError, setManualError] = useState('');
  const [manualForm, setManualForm] = useState({
    customerName: '',
    phone: '',
    city: MOROCCAN_CITIES[0],
    address: '',
    offerId: offers[0]?.id || 'offer-1',
    status: 'confirmed' as OrderStatus,
    paymentMethod: 'COD' as PaymentMethod,
    totalAmount: offers[0]?.price || 199,
    notes: ''
  });

  const currency = settings.currency || 'درهم';

  const counts = useMemo(
    () => ({
      new: orders.filter((o) => o.status === 'new').length,
      confirmed: orders.filter((o) => o.status === 'confirmed').length,
      shipping: orders.filter((o) => o.status === 'shipping').length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
      cancelled: orders.filter((o) => o.status === 'cancelled').length
    }),
    [orders]
  );

  const uniqueCities = useMemo(() => Array.from(new Set(orders.map((o) => o.city).filter(Boolean))), [orders]);

  const filteredOrders = orders.filter((o) => {
    const q = orderSearch.toLowerCase();
    const matchesSearch =
      !q ||
      o.customerName.toLowerCase().includes(q) ||
      o.phone.includes(orderSearch) ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.city.toLowerCase().includes(q) ||
      (o.trackingCode || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || o.status === statusFilter;
    const matchesCity = cityFilter === 'all' || o.city === cityFilter;
    return matchesSearch && matchesStatus && matchesCity;
  });

  const exportOrdersCSV = () => {
    const headers = [
      'رقم الطلب',
      'كود التتبع',
      'الاسم الكامل',
      'رقم الهاتف',
      'المدينة',
      'العنوان',
      'الباقة',
      'الكوبون',
      `المبلغ (${currency})`,
      'طريقة الدفع',
      'الحالة',
      'تاريخ الطلب'
    ];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      o.trackingCode || '',
      `"${o.customerName.replace(/"/g, '""')}"`,
      `"${o.phone}"`,
      `"${o.city.replace(/"/g, '""')}"`,
      `"${o.address.replace(/"/g, '""')}"`,
      `"${o.offerTitle.replace(/"/g, '""')}"`,
      o.couponCode || '',
      o.totalAmount,
      o.paymentMethod === 'COD' ? 'الدفع عند الاستلام' : 'تحويل بنكي',
      STATUS_LABELS[o.status] || o.status,
      new Date(o.createdAt).toLocaleDateString('fr-FR')
    ]);

    const csvString = '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MiracleCream_Orders_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveEditOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setEditSaving(true);
    try {
      await updateOrder(editingOrder.id, {
        customerName: editingOrder.customerName,
        phone: editingOrder.phone,
        city: editingOrder.city,
        address: editingOrder.address,
        notes: editingOrder.notes,
        trackingCode: editingOrder.trackingCode,
        totalAmount: editingOrder.totalAmount,
        status: editingOrder.status,
        paymentMethod: editingOrder.paymentMethod
      });
      setEditingOrder(null);
    } finally {
      setEditSaving(false);
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError('');
    setManualSaving(true);
    try {
      const offer = offers.find((o) => o.id === manualForm.offerId) || offers[0];
      const res = await createManualOrder({
        customerName: manualForm.customerName,
        phone: manualForm.phone,
        city: manualForm.city,
        address: manualForm.address,
        offerId: offer?.id || 'offer-1',
        offerTitle: offer?.title || 'طلب يدوي',
        quantity: offer?.quantity || 1,
        totalAmount: Number(manualForm.totalAmount || offer?.price || 199),
        status: manualForm.status,
        paymentMethod: manualForm.paymentMethod,
        notes: manualForm.notes
      });
      if (res.error) {
        setManualError(res.error);
      } else {
        setShowAddModal(false);
        setManualForm({
          customerName: '',
          phone: '',
          city: MOROCCAN_CITIES[0],
          address: '',
          offerId: offers[0]?.id || 'offer-1',
          status: 'confirmed',
          paymentMethod: 'COD',
          totalAmount: offers[0]?.price || 199,
          notes: ''
        });
      }
    } finally {
      setManualSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search, Filters & Actions Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 sm:max-w-xs">
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="بحث برقم الطلب، الاسم، الهاتف، كود التتبع..."
              className="w-full pl-3 pr-8 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 right-2.5" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
            >
              <option value="all">كل المدن ({uniqueCities.length})</option>
              {uniqueCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold py-2 px-3 rounded-xl flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة طلب يدوي</span>
            </button>

            <button
              type="button"
              onClick={exportOrdersCSV}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold py-2 px-3 rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير Excel</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-bold scrollbar-none pt-1">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
              statusFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            الكل ({orders.length})
          </button>
          <button
            onClick={() => setStatusFilter('new')}
            className={`px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
              statusFilter === 'new' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            جديد ({counts.new})
          </button>
          <button
            onClick={() => setStatusFilter('confirmed')}
            className={`px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
              statusFilter === 'confirmed' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            مؤكد ({counts.confirmed})
          </button>
          <button
            onClick={() => setStatusFilter('shipping')}
            className={`px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
              statusFilter === 'shipping' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            قيد الشحن ({counts.shipping})
          </button>
          <button
            onClick={() => setStatusFilter('delivered')}
            className={`px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
              statusFilter === 'delivered' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            تم التوصيل ({counts.delivered})
          </button>
          <button
            onClick={() => setStatusFilter('cancelled')}
            className={`px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
              statusFilter === 'cancelled' ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            ملغي ({counts.cancelled})
          </button>
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {filteredOrders.length === 0 ? (
          <div className="bg-white p-8 text-center text-slate-500 font-bold rounded-2xl border border-slate-200 space-y-1">
            <p className="text-sm font-black text-slate-800">لا توجد أي طلبيات مطابقة للبحث</p>
            <p className="text-xs text-slate-400">جرب تغيير الفلتر أو إضافة طلب يدوي جديد.</p>
          </div>
        ) : (
          filteredOrders.map((order) => (
            <div key={order.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs text-xs space-y-2.5">
              <div className="flex items-center justify-between border-b pb-2 flex-wrap gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-black text-amber-900 text-sm">{order.orderNumber}</span>
                  {getOrderStatusBadge(order.status)}
                  {order.trackingCode && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
                      <Truck className="w-3 h-3 text-indigo-600" />
                      {order.trackingCode}
                    </span>
                  )}
                  {order.couponCode && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md border border-rose-200 font-bold">
                      <Tag className="w-3 h-3" />
                      {order.couponCode} (-{order.discountAmount || 0} {currency})
                    </span>
                  )}
                </div>
                <span className="font-black text-sm text-slate-900">
                  {order.totalAmount} {currency}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 block">الزبون:</span>
                  <span className="font-bold text-slate-900 text-xs">{order.customerName}</span>
                  <a href={`tel:${order.phone}`} className="text-amber-700 font-mono font-bold block" dir="ltr">
                    {order.phone}
                  </a>
                </div>
                <div>
                  <span className="text-slate-400 block">المدينة والعنوان:</span>
                  <span className="font-bold text-slate-800 block">{order.city}</span>
                  <span className="text-slate-500">{order.address}</span>
                </div>
              </div>

              <div className="bg-slate-50 p-2 rounded-xl flex items-center justify-between text-[11px]">
                <div>
                  <span className="font-bold text-slate-800">{order.offerTitle}</span>
                  {order.notes && <span className="text-amber-800 block">📝 {order.notes}</span>}
                </div>
                <span className="font-bold text-slate-500">
                  {order.paymentMethod === 'COD' ? 'دفع عند الاستلام' : 'تحويل بنكي'}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
                <select
                  value={order.status}
                  onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                  className="text-xs font-bold py-1.5 px-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="new">جديد (في الانتظار)</option>
                  <option value="confirmed">مؤكد</option>
                  <option value="shipping">قيد الشحن</option>
                  <option value="delivered">تم التوصيل</option>
                  <option value="cancelled">ملغي</option>
                </select>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingOrder(order)}
                    className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer"
                    title="تعديل بيانات الطلب أو رقم التتبع"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <a
                    href={formatWhatsAppUrl(
                      order.phone,
                      `السلام عليكم يا ${order.customerName}، معكم متجر ${settings.storeName} بخصوص طلبيتك رقم ${order.orderNumber}. نود تأكيد موعد التوصيل لعنوانكم في ${order.city}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 transition-colors"
                    title="مراسلة الزبون عبر الواتساب"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>

                  <button
                    type="button"
                    onClick={() => onSelectInvoice(order)}
                    className="p-2 rounded-xl bg-amber-100 text-amber-800 cursor-pointer hover:bg-amber-200"
                    title="طباعة بون التوصيل"
                  >
                    <Printer className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onRequestDelete({
                        isOpen: true,
                        title: 'تأكيد حذف الطلبية',
                        description: 'هل أنت متأكد فعلاً من رغبتك في مسح هذا الطلب نهائياً؟',
                        itemLabel: `الطلب رقم ${order.orderNumber} - ${order.customerName}`,
                        onConfirm: async () => {
                          await deleteOrder(order.id);
                        }
                      });
                    }}
                    className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                    title="حذف الطلب نهائياً"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Edit Order Modal */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingOrder(null)}
        >
          <div
            className="bg-white rounded-3xl p-5 max-w-md w-full text-right text-xs space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h4 className="font-black text-sm text-slate-900">تعديل الطلب ({editingOrder.orderNumber})</h4>
              <button onClick={() => setEditingOrder(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditOrder} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">اسم الزبون:</label>
                  <input
                    type="text"
                    required
                    value={editingOrder.customerName}
                    onChange={(e) => setEditingOrder({ ...editingOrder, customerName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">رقم الهاتف:</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={editingOrder.phone}
                    onChange={(e) => setEditingOrder({ ...editingOrder, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border font-mono text-left"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">المدينة:</label>
                  <input
                    type="text"
                    required
                    value={editingOrder.city}
                    onChange={(e) => setEditingOrder({ ...editingOrder, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">كود التتبع (Bultin):</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editingOrder.trackingCode || ''}
                    onChange={(e) => setEditingOrder({ ...editingOrder, trackingCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border font-mono text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">العنوان:</label>
                <input
                  type="text"
                  required
                  value={editingOrder.address}
                  onChange={(e) => setEditingOrder({ ...editingOrder, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">المبلغ ({currency}):</label>
                  <input
                    type="number"
                    min={0}
                    value={editingOrder.totalAmount}
                    onChange={(e) => setEditingOrder({ ...editingOrder, totalAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">الحالة:</label>
                  <select
                    value={editingOrder.status}
                    onChange={(e) => setEditingOrder({ ...editingOrder, status: e.target.value as OrderStatus })}
                    className="w-full px-3 py-2 rounded-xl border bg-white"
                  >
                    <option value="new">جديد</option>
                    <option value="confirmed">مؤكد</option>
                    <option value="shipping">قيد الشحن</option>
                    <option value="delivered">تم التوصيل</option>
                    <option value="cancelled">ملغي</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">ملاحظات:</label>
                <input
                  type="text"
                  value={editingOrder.notes || ''}
                  onChange={(e) => setEditingOrder({ ...editingOrder, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={editSaving}
                  className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl cursor-pointer"
                >
                  {editSaving ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-4 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Manual Order Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="bg-white rounded-3xl p-5 max-w-md w-full text-right text-xs space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h4 className="font-black text-sm text-slate-900">إضافة طلب يدوي جديد (واتساب / هاتف)</h4>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {manualError && <p className="text-red-600 font-bold bg-red-50 p-2 rounded-xl">{manualError}</p>}
            <form onSubmit={handleCreateManual} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">اسم الزبون *</label>
                  <input
                    type="text"
                    required
                    value={manualForm.customerName}
                    onChange={(e) => setManualForm({ ...manualForm, customerName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">الهاتف *</label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={manualForm.phone}
                    onChange={(e) => setManualForm({ ...manualForm, phone: e.target.value })}
                    placeholder="06XXXXXXXX"
                    className="w-full px-3 py-2 rounded-xl border font-mono text-left"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">المدينة *</label>
                  <select
                    value={manualForm.city}
                    onChange={(e) => setManualForm({ ...manualForm, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border bg-white"
                  >
                    {MOROCCAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">الباقة:</label>
                  <select
                    value={manualForm.offerId}
                    onChange={(e) => {
                      const found = offers.find((o) => o.id === e.target.value);
                      setManualForm({
                        ...manualForm,
                        offerId: e.target.value,
                        totalAmount: found?.price || manualForm.totalAmount
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border bg-white"
                  >
                    {offers.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.title} ({o.price} {currency})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">العنوان *</label>
                <input
                  type="text"
                  required
                  value={manualForm.address}
                  onChange={(e) => setManualForm({ ...manualForm, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">المبلغ ({currency}):</label>
                  <input
                    type="number"
                    min={0}
                    value={manualForm.totalAmount}
                    onChange={(e) => setManualForm({ ...manualForm, totalAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">طريقة الأداء:</label>
                  <select
                    value={manualForm.paymentMethod}
                    onChange={(e) => setManualForm({ ...manualForm, paymentMethod: e.target.value as PaymentMethod })}
                    className="w-full px-3 py-2 rounded-xl border bg-white"
                  >
                    <option value="COD">الدفع عند الاستلام</option>
                    <option value="BANK_TRANSFER">تحويل بنكي</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">ملاحظات:</label>
                <input
                  type="text"
                  value={manualForm.notes}
                  onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={manualSaving}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl cursor-pointer"
                >
                  {manualSaving ? 'جاري التسجيل...' : 'تسجيل الطلب اليدوي'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-4 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
