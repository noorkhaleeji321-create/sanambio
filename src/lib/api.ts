import type { Customer, CustomerReview, Order, OrderStatus, PaymentMethod, ProductOffer, Coupon, StoreSettings } from '../types/store';
import {
  supabase,
  mapSupabaseToOrder,
  fetchOrdersFromSupabase,
  insertOrderToSupabase,
  deleteOrderFromSupabase,
  insertReviewToSupabase,
  deleteReviewFromSupabase,
  saveSettingsToSupabase,
  syncOffersToSupabase,
  syncCouponsToSupabase
} from './supabase';
import { hashPinClient, verifyPinClient } from './scrypt';

function adminHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

function isDirectToken(token: string): boolean {
  return token.startsWith('supabase-direct.');
}

async function verifyAdminViaSupabaseFallback(pin: string): Promise<{ token?: string; expiresAt?: number; error?: string }> {
  const cleanPin = pin.trim();
  if (!cleanPin) return { error: 'يرجى إدخال الرمز السري' };

  try {
    const { data, error } = await supabase
      .from('admin_auth')
      .select('pin_code')
      .eq('id', 'primary')
      .maybeSingle();

    if (error || !data?.pin_code) {
      return { error: 'تعذر التحقق من رمز الدخول في قاعدة البيانات، يرجى المحاولة مرة أخرى.' };
    }

    const storedPin = String(data.pin_code).trim();
    const matched = await verifyPinClient(cleanPin, storedPin);
    if (!matched) {
      return { error: 'الرمز السري غير صحيح! يرجى المحاولة مرة أخرى.' };
    }

    try {
      await supabase
        .from('admin_auth')
        .update({ last_login: new Date().toISOString() })
        .eq('id', 'primary');
    } catch {}

    const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
    return { token: `supabase-direct.${expiresAt}`, expiresAt };
  } catch (err) {
    console.warn('Supabase direct admin login fallback error:', err);
    return { error: 'تعذر الاتصال بقاعدة البيانات، يرجى المحاولة مرة أخرى.' };
  }
}

async function fetchAdminBootstrapDirect(): Promise<{
  orders: Order[];
  customers: Customer[];
  reviews: CustomerReview[] | null;
  coupons: Coupon[];
  hasGeminiKey: boolean;
} | null> {
  try {
    const [orders, { data: customersRows }, { data: reviewsRows }, { data: couponsRows }] = await Promise.all([
      fetchOrdersFromSupabase(),
      supabase.from('customers').select('*').order('updated_at', { ascending: false }),
      supabase.from('reviews').select('*').order('created_at', { ascending: false }),
      supabase.from('coupons').select('*')
    ]);

    const customers: Customer[] = Array.isArray(customersRows)
      ? customersRows.map((row: any) => ({
          id: String(row.id),
          fullName: row.full_name || 'زبون',
          phone: row.phone || '',
          city: row.city || '',
          address: row.address || '',
          totalOrders: Number(row.total_orders || 1),
          totalSpent: Number(row.total_spent || 0),
          createdAt: row.created_at || new Date().toISOString(),
          updatedAt: row.updated_at
        }))
      : [];

    const reviews: CustomerReview[] | null = Array.isArray(reviewsRows)
      ? reviewsRows.map((row: any) => ({
          id: String(row.id),
          name: row.author_name || 'زبون',
          city: row.city || 'المغرب',
          rating: Number(row.rating || 5),
          comment: row.comment,
          verified: row.verified !== false,
          helpfulCount: Number(row.helpful_count ?? 20),
          tag: row.tag || 'شراء مؤكد',
          date: row.created_at ? new Date(row.created_at).toLocaleDateString('ar-MA') : 'مؤخراً',
          status: (row.status || (row.verified !== false ? 'approved' : 'pending')) as 'approved' | 'pending'
        }))
      : null;

    const coupons: Coupon[] = Array.isArray(couponsRows)
      ? couponsRows.map((row: any) => ({
          id: String(row.id),
          code: row.code,
          discountPercent: row.discount_type === 'percentage' ? Number(row.discount_value) : undefined,
          discountFixed: row.discount_type === 'fixed' ? Number(row.discount_value) : undefined,
          minOrder: Number(row.min_order_amount || 0),
          maxUses: Number(row.max_uses || 1000),
          expiryDate: row.expiry_date || undefined,
          active: row.is_active !== false,
          usageCount: Number(row.usage_count || 0)
        }))
      : [];

    return { orders, customers, reviews, coupons, hasGeminiKey: false };
  } catch {
    return null;
  }
}

export async function apiFetchPublicStore(): Promise<{
  settings: any;
  offers: ProductOffer[] | null;
  reviews: CustomerReview[] | null;
  hasGeminiKey: boolean;
} | null> {
  try {
    if (typeof window !== 'undefined' && (window as any).__PUBLIC_STORE_PROMISE__) {
      const earlyPromise = (window as any).__PUBLIC_STORE_PROMISE__;
      (window as any).__PUBLIC_STORE_PROMISE__ = null;
      const earlyData = await earlyPromise;
      if (earlyData && typeof earlyData === 'object') {
        return earlyData;
      }
    }
    const res = await fetch(`/api/store/public?_=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function apiValidateCoupon(code: string, amount: number): Promise<{
  valid: boolean;
  discountAmount: number;
  code?: string;
  message: string;
}> {
  try {
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, amount })
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.status !== 404 && res.status < 500 && contentType.includes('application/json')) {
      return await res.json();
    }
  } catch {}

  try {
    const normalized = String(code || '').trim().toUpperCase();
    if (!normalized) return { valid: false, discountAmount: 0, message: 'يرجى إدخال رمز الكوبون' };
    const { data: coupon } = await supabase
      .from('coupons')
      .select('*')
      .ilike('code', normalized)
      .maybeSingle();

    if (!coupon || coupon.is_active === false) {
      return { valid: false, discountAmount: 0, message: 'كوبون الخصم غير صالح أو منتهي الصلاحية' };
    }
    if (coupon.expiry_date && new Date(coupon.expiry_date).getTime() < Date.now()) {
      return { valid: false, discountAmount: 0, message: 'انتهت صلاحية هذا الكوبون' };
    }
    if (Number(coupon.max_uses || 1000) <= Number(coupon.usage_count || 0)) {
      return { valid: false, discountAmount: 0, message: 'تم استنفاد الحد الأقصى لاستخدام هذا الكوبون' };
    }
    const minOrder = Number(coupon.min_order_amount || 0);
    if (Number(amount) < minOrder) {
      return { valid: false, discountAmount: 0, message: `الحد الأدنى لاستخدام هذا الكوبون هو ${minOrder} درهم` };
    }
    const discountAmount =
      coupon.discount_type === 'percentage'
        ? Math.round((Number(amount) * Number(coupon.discount_value || 0)) / 100)
        : Math.min(Number(amount), Number(coupon.discount_value || 0));

    return {
      valid: true,
      discountAmount,
      code: coupon.code,
      message: `تم تفعيل الخصم بنجاح (-${discountAmount} درهم)`
    };
  } catch {}

  return { valid: false, discountAmount: 0, message: 'تعذر التحقق من الكوبون حالياً' };
}

export async function apiSubmitPublicOrder(orderData: {
  customerName: string;
  phone: string;
  city: string;
  address: string;
  offerId: string;
  offerTitle: string;
  quantity: number;
  totalAmount: number;
  shippingCost?: number;
  notes?: string;
  couponCode?: string;
  paymentMethod: PaymentMethod;
}): Promise<{ order?: Order; error?: string }> {
  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData)
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.status !== 404 && res.status < 500 && contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) {
        return { error: data?.error || 'تعذر تسجيل الطلب حالياً' };
      }
      return { order: data.order };
    }
  } catch (err: any) {
    console.warn('apiSubmitPublicOrder serverless fallback:', err);
  }

  // Fallback directly to Supabase if serverless endpoint is unavailable
  const generatedId = `MRC-${Math.floor(1000 + Math.random() * 9000)}`;
  const generatedTracking = `MA-EXP-${Math.floor(1000 + Math.random() * 9000)}`;
  const fallbackOrder: Order = {
    id: generatedId,
    orderNumber: generatedId,
    customerName: orderData.customerName,
    phone: orderData.phone,
    city: orderData.city,
    address: orderData.address,
    offerId: orderData.offerId,
    offerTitle: orderData.offerTitle,
    quantity: orderData.quantity,
    totalAmount: orderData.totalAmount,
    shippingCost: orderData.shippingCost || 0,
    status: 'new',
    notes: orderData.notes || '',
    couponCode: orderData.couponCode || '',
    createdAt: new Date().toISOString(),
    trackingCode: generatedTracking,
    paymentMethod: orderData.paymentMethod
  };
  const saved = await insertOrderToSupabase(fallbackOrder);
  if (saved) return { order: fallbackOrder };
  return { error: 'تعذر تسجيل الطلب حالياً، يرجى المحاولة مرة أخرى أو التواصل عبر الواتساب.' };
}

export async function apiTrackOrder(orderNumber: string, phone: string): Promise<{
  order?: {
    orderNumber: string;
    customerName: string;
    offerTitle: string;
    quantity: number;
    totalAmount: number;
    status: OrderStatus;
    trackingCode?: string;
    paymentMethod: PaymentMethod;
    city: string;
    createdAt: string;
    updatedAt?: string;
  };
  error?: string;
}> {
  try {
    const res = await fetch('/api/orders/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber, phone })
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.status !== 404 && res.status < 500 && contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) {
        return { error: data?.error || 'لم يتم العثور على طلب مطابق لهذه البيانات.' };
      }
      return { order: data.order };
    }
  } catch {}
  return { error: 'لم يتم العثور على طلب مطابق لهذه البيانات.' };
}

export async function apiSubmitPublicReview(review: {
  name: string;
  city: string;
  rating: number;
  comment: string;
}): Promise<{ review?: CustomerReview; error?: string }> {
  try {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(review)
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.status !== 404 && res.status < 500 && contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) return { error: data?.error || 'تعذر إرسال التقييم' };
      return { review: data.review };
    }
  } catch {}
  return { error: 'تعذر إرسال التقييم حالياً' };
}

export async function apiVoteReviewHelpful(reviewId: string): Promise<void> {
  await fetch('/api/reviews/helpful', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reviewId })
  }).catch(() => {});
}

export async function apiAdminLogin(pin: string): Promise<{ token?: string; expiresAt?: number; error?: string }> {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.status !== 404 && res.status < 500 && contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) return { error: data?.error || 'الرمز السري غير صحيح' };
      return { token: data.token, expiresAt: data.expiresAt };
    }
  } catch (err: any) {
    console.warn('Server login endpoint unavailable, using encrypted Supabase verification:', err);
  }

  return await verifyAdminViaSupabaseFallback(pin);
}

export async function apiAdminChangePin(token: string, pin: string): Promise<{ success: boolean; error?: string }> {
  if (!isDirectToken(token)) {
    try {
      const res = await fetch('/api/admin/pin', {
        method: 'POST',
        headers: adminHeaders(token),
        body: JSON.stringify({ pin })
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.status !== 404 && res.status < 500 && contentType.includes('application/json')) {
        const data = await res.json();
        return { success: res.ok && !!data.success, error: data?.error };
      }
    } catch {}
  }

  const cleanPin = pin.trim();
  if (cleanPin.length < 4) {
    return { success: false, error: 'يجب أن يتكون الرمز السري من 4 أحرف/أرقام على الأقل' };
  }
  try {
    const hashed = await hashPinClient(cleanPin);
    const { error } = await supabase
      .from('admin_auth')
      .upsert({ id: 'primary', pin_code: hashed, username: 'admin', updated_at: new Date().toISOString() }, { onConflict: 'id' });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch {
    return { success: false, error: 'تعذر تغيير الرمز السري حالياً' };
  }
}

export async function apiAdminBootstrap(token: string): Promise<{
  orders: Order[];
  customers: Customer[];
  reviews: CustomerReview[] | null;
  coupons: Coupon[];
  hasGeminiKey: boolean;
} | null> {
  if (!isDirectToken(token)) {
    try {
      const res = await fetch('/api/admin/bootstrap', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        return await res.json();
      }
    } catch {}
  }

  return await fetchAdminBootstrapDirect();
}

export async function apiAdminSaveSettings(
  token: string,
  settings: StoreSettings,
  extra?: { offers?: ProductOffer[]; coupons?: Coupon[] }
): Promise<boolean> {
  if (!isDirectToken(token)) {
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: adminHeaders(token),
        body: JSON.stringify({ settings, offers: extra?.offers, coupons: extra?.coupons })
      });
      if (res.ok) return true;
    } catch {}
  }

  const okSettings = await saveSettingsToSupabase(settings, extra);
  if (extra?.offers) await syncOffersToSupabase(extra.offers);
  if (extra?.coupons) await syncCouponsToSupabase(extra.coupons);
  return okSettings;
}

export async function apiAdminCreateOrder(token: string, payload: Partial<Order>): Promise<{ order?: Order; error?: string }> {
  if (!isDirectToken(token)) {
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: adminHeaders(token),
        body: JSON.stringify(payload)
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.status !== 404 && res.status < 500 && contentType.includes('application/json')) {
        const data = await res.json();
        if (!res.ok) return { error: data?.error || 'فشل إنشاء الطلب' };
        return { order: data.order };
      }
    } catch {}
  }

  const order: Order = {
    id: payload.id || `ORD-${Math.floor(100000 + Math.random() * 900000)}`,
    orderNumber: payload.orderNumber || payload.id || `ORD-${Math.floor(100000 + Math.random() * 900000)}`,
    customerName: payload.customerName || 'زبون',
    phone: payload.phone || '',
    city: payload.city || '',
    address: payload.address || '',
    offerId: payload.offerId || 'offer-1',
    offerTitle: payload.offerTitle || 'كريم المعجزة (Miracle Cream)',
    quantity: Number(payload.quantity || 1),
    totalAmount: Number(payload.totalAmount || 0),
    shippingCost: Number(payload.shippingCost || 0),
    status: payload.status || 'new',
    notes: payload.notes || '',
    couponCode: payload.couponCode || '',
    discountAmount: Number(payload.discountAmount || 0),
    createdAt: payload.createdAt || new Date().toISOString(),
    trackingCode: payload.trackingCode || '',
    paymentMethod: payload.paymentMethod || 'COD'
  };
  order.orderNumber = order.id;
  const ok = await insertOrderToSupabase(order);
  return ok ? { order } : { error: 'فشل إنشاء الطلب' };
}

export async function apiAdminUpdateOrder(
  token: string,
  orderId: string,
  updates: Partial<Order>
): Promise<{ order?: Order; error?: string }> {
  if (!isDirectToken(token)) {
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: adminHeaders(token),
        body: JSON.stringify(updates)
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.status !== 404 && res.status < 500 && contentType.includes('application/json')) {
        const data = await res.json();
        if (!res.ok) return { error: data?.error || 'فشل تحديث الطلب' };
        return { order: data.order };
      }
    } catch {}
  }

  try {
    const { data: existing, error: fetchErr } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();
    if (fetchErr || !existing) {
      return { error: 'الطلب غير موجود' };
    }

    const prevCustomer = existing.customer || {};
    const nextCustomer = {
      ...prevCustomer,
      fullName: updates.customerName !== undefined ? updates.customerName.trim() : prevCustomer.fullName,
      name: updates.customerName !== undefined ? updates.customerName.trim() : prevCustomer.name,
      phone: updates.phone !== undefined ? updates.phone.trim() : prevCustomer.phone,
      city: updates.city !== undefined ? updates.city.trim() : prevCustomer.city,
      address: updates.address !== undefined ? updates.address.trim() : prevCustomer.address,
      notes: updates.notes !== undefined ? updates.notes.trim() : prevCustomer.notes
    };

    const updatePayload: any = {
      customer: nextCustomer,
      updated_at: new Date().toISOString()
    };
    if (updates.status !== undefined) updatePayload.status = updates.status;
    if (updates.trackingCode !== undefined) updatePayload.status_note = String(updates.trackingCode).trim();
    if (updates.totalAmount !== undefined) updatePayload.total = Number(updates.totalAmount);
    if (updates.paymentMethod !== undefined) {
      updatePayload.payment_method = updates.paymentMethod === 'BANK_TRANSFER' ? 'bank_transfer' : 'cod';
    }

    const { data: updated, error } = await supabase
      .from('orders')
      .update(updatePayload)
      .eq('id', orderId)
      .select()
      .single();

    if (error || !updated) {
      return { error: error?.message || 'فشل تحديث الطلب' };
    }
    return { order: mapSupabaseToOrder(updated) };
  } catch {
    return { error: 'فشل تحديث الطلب' };
  }
}

export async function apiAdminDeleteOrder(token: string, orderId: string): Promise<boolean> {
  if (!isDirectToken(token)) {
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) return true;
    } catch {}
  }
  return await deleteOrderFromSupabase(orderId);
}

export async function apiAdminCreateReview(
  token: string,
  review: { name: string; city: string; rating: number; comment: string; tag?: string; status?: 'approved' | 'pending' }
): Promise<{ id?: string }> {
  if (!isDirectToken(token)) {
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'POST',
        headers: adminHeaders(token),
        body: JSON.stringify(review)
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        return await res.json();
      }
    } catch {}
  }
  await insertReviewToSupabase({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name: review.name,
    city: review.city,
    rating: review.rating,
    comment: review.comment,
    verified: true,
    helpfulCount: 1,
    tag: review.tag || 'شراء مؤكد',
    date: new Date().toLocaleDateString('ar-MA'),
    status: review.status || 'approved'
  });
  return {};
}

export async function apiAdminUpdateReview(
  token: string,
  reviewId: string,
  updates: Partial<CustomerReview>
): Promise<boolean> {
  if (!isDirectToken(token)) {
    try {
      const res = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'PATCH',
        headers: adminHeaders(token),
        body: JSON.stringify(updates)
      });
      if (res.ok) return true;
    } catch {}
  }
  try {
    const payload: any = {};
    if (updates.status !== undefined) {
      payload.status = updates.status;
      payload.verified = updates.status === 'approved';
    }
    if (updates.comment !== undefined) payload.comment = updates.comment;
    if (updates.rating !== undefined) payload.rating = updates.rating;
    const { error } = await supabase.from('reviews').update(payload).eq('id', reviewId);
    return !error;
  } catch {
    return false;
  }
}

export async function apiAdminDeleteReview(token: string, reviewId: string): Promise<boolean> {
  if (!isDirectToken(token)) {
    try {
      const res = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) return true;
    } catch {}
  }
  return await deleteReviewFromSupabase(reviewId);
}

export interface QuotaTableStat {
  table: string;
  label: string;
  rows: number;
  bytes: number;
}

export interface QuotaStorageFolderStat {
  folder: string;
  fileCount: number;
  bytes: number;
}

export interface QuotaLargeFile {
  folder: string;
  name: string;
  bytes: number;
  contentType: string;
  createdAt?: string;
}

export interface QuotaAnalyticsDay {
  day: string;
  uv: number;
  pv: number;
  mob: number;
  desk: number;
  ev: Record<string, number>;
  offers: Record<string, number>;
  pains: Record<string, number>;
}

export interface QuotaStatsResponse {
  source: 'measured' | 'estimated';
  measuredAt: string;
  cached?: boolean;
  cooldownRemainingSec?: number;
  tables: QuotaTableStat[];
  totalPayloadBytes: number;
  publicStoreBytes: number;
  analytics?: {
    days: QuotaAnalyticsDay[];
    storageBytes: number;
    realOrdersTotal: number;
    realReviewsTotal: number;
    pendingBuffered: number;
  };
  storage: {
    bucket: string;
    totalBytes: number;
    totalFiles: number;
    folders: QuotaStorageFolderStat[];
    largeFiles: QuotaLargeFile[];
    duplicateSizeGroups: number;
    error: string | null;
  };
  limits: {
    dbSizeBytes: number;
    storageBytes: number;
    egressBytesPerMonth: number;
    mauPerMonth: number;
    realtimePeakConnections: number;
  };
  runtime?: {
    startedAt: string;
    publicStoreHits: number;
    publicStoreMisses: number;
    sitemapHits: number;
    sitemapMisses: number;
    imgProxyHits: number;
    imgProxyErrors: number;
    adminBootstrapCalls: number;
    dbReads: number;
    dbWrites: number;
  };
}

export async function apiAdminQuotaStats(
  token: string,
  forceRefresh = false
): Promise<QuotaStatsResponse | null> {
  if (isDirectToken(token)) return null;
  try {
    const query = forceRefresh ? '?refresh=1' : '';
    const res = await fetch(`/api/admin/quota-stats${query}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      return await res.json();
    }
    return null;
  } catch {
    return null;
  }
}

