import type { Customer, CustomerReview, Order, OrderStatus, PaymentMethod, ProductOffer, Coupon, StoreSettings } from '../types/store';

function adminHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

export async function apiFetchPublicStore(): Promise<{
  settings: any;
  offers: ProductOffer[] | null;
  reviews: CustomerReview[] | null;
  hasGeminiKey: boolean;
} | null> {
  try {
    const res = await fetch('/api/store/public');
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
    if (contentType.includes('application/json')) {
      return await res.json();
    }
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
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) {
        return { error: data?.error || 'تعذر تسجيل الطلب حالياً' };
      }
      return { order: data.order };
    }
  } catch (err: any) {
    console.warn('apiSubmitPublicOrder error:', err);
  }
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
    if (contentType.includes('application/json')) {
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
    if (contentType.includes('application/json')) {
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
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) return { error: data?.error || 'الرمز السري غير صحيح' };
      return { token: data.token, expiresAt: data.expiresAt };
    }
    return { error: 'استجابة غير متوقعة من الخادم. تأكد من تفعيل Serverless Functions على Vercel.' };
  } catch (err: any) {
    console.error('apiAdminLogin error:', err);
    return { error: 'تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.' };
  }
}

export async function apiAdminChangePin(token: string, pin: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch('/api/admin/pin', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify({ pin })
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      return { success: res.ok && !!data.success, error: data?.error };
    }
  } catch {}
  return { success: false, error: 'تعذر تغيير الرمز السري حالياً' };
}

export async function apiAdminBootstrap(token: string): Promise<{
  orders: Order[];
  customers: Customer[];
  reviews: CustomerReview[] | null;
  coupons: Coupon[];
  hasGeminiKey: boolean;
} | null> {
  try {
    const res = await fetch('/api/admin/bootstrap', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function apiAdminSaveSettings(
  token: string,
  settings: StoreSettings,
  extra?: { offers?: ProductOffer[]; coupons?: Coupon[] }
): Promise<boolean> {
  try {
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify({ settings, offers: extra?.offers, coupons: extra?.coupons })
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function apiAdminCreateOrder(token: string, payload: Partial<Order>): Promise<{ order?: Order; error?: string }> {
  try {
    const res = await fetch('/api/admin/orders', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload)
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) return { error: data?.error || 'فشل إنشاء الطلب' };
      return { order: data.order };
    }
  } catch {}
  return { error: 'فشل إنشاء الطلب' };
}

export async function apiAdminUpdateOrder(
  token: string,
  orderId: string,
  updates: Partial<Order>
): Promise<{ order?: Order; error?: string }> {
  try {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: adminHeaders(token),
      body: JSON.stringify(updates)
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) return { error: data?.error || 'فشل تحديث الطلب' };
      return { order: data.order };
    }
  } catch {}
  return { error: 'فشل تحديث الطلب' };
}

export async function apiAdminDeleteOrder(token: string, orderId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function apiAdminCreateReview(
  token: string,
  review: { name: string; city: string; rating: number; comment: string; tag?: string; status?: 'approved' | 'pending' }
): Promise<{ id?: string }> {
  try {
    const res = await fetch('/api/admin/reviews', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(review)
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return await res.json();
    }
  } catch {}
  return {};
}

export async function apiAdminUpdateReview(
  token: string,
  reviewId: string,
  updates: Partial<CustomerReview>
): Promise<boolean> {
  try {
    const res = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'PATCH',
      headers: adminHeaders(token),
      body: JSON.stringify(updates)
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function apiAdminDeleteReview(token: string, reviewId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.ok;
  } catch {
    return false;
  }
}
