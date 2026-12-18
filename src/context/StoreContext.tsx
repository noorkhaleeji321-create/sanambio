import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import type {
  ProductOffer,
  Order,
  Customer,
  CustomerReview,
  Coupon,
  StoreSettings,
  OrderStatus
} from '../types/store';
import { INITIAL_OFFERS, INITIAL_REVIEWS, INITIAL_SETTINGS } from '../data/initialData';
import {
  supabase,
  fetchSettingsFromSupabase,
  saveSettingsToSupabase,
  uploadAndSyncMediaSettings,
  mapSupabaseToOrder,
  fetchOrdersFromSupabase
} from '../lib/supabase';
import {
  apiAdminBootstrap,
  apiAdminChangePin,
  apiAdminCreateOrder,
  apiAdminCreateReview,
  apiAdminDeleteOrder,
  apiAdminDeleteReview,
  apiAdminLogin,
  apiAdminSaveSettings,
  apiAdminUpdateOrder,
  apiAdminUpdateReview,
  apiFetchPublicStore,
  apiSubmitPublicOrder,
  apiSubmitPublicReview,
  apiValidateCoupon,
  apiVoteReviewHelpful
} from '../lib/api';
import { formatWhatsAppUrl } from '../lib/contactUtils';

interface StoreContextType {
  // Auth & Session (stored strictly in React memory)
  adminToken: string | null;
  isAuthenticatedAdmin: boolean;
  hasGeminiKey: boolean;
  adminLogin: (pin: string) => Promise<{ success: boolean; error?: string }>;
  adminLogout: () => void;

  // Store Settings
  settings: StoreSettings;
  updateSettings: (newSettings: Partial<StoreSettings>) => void;
  updateAdminPin: (newPin: string) => Promise<{ success: boolean; error?: string }>;

  // Offers / Products
  offers: ProductOffer[];
  addOffer: (offer: Omit<ProductOffer, 'id'>) => void;
  updateOffer: (id: string, updated: Partial<ProductOffer>) => void;
  deleteOffer: (id: string) => void;
  reorderOffer: (id: string, direction: 'up' | 'down') => void;

  // Orders & Customers (only populated when adminToken is active)
  orders: Order[];
  customers: Customer[];
  addOrder: (orderData: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'status'>) => Promise<Order>;
  createManualOrder: (orderData: Partial<Order>) => Promise<{ order?: Order; error?: string }>;
  updateOrder: (orderId: string, updates: Partial<Order>) => Promise<{ success: boolean; error?: string }>;
  updateOrderStatus: (orderId: string, status: OrderStatus, trackingCode?: string) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;

  // Reviews
  reviews: CustomerReview[];
  addReview: (
    review: Omit<CustomerReview, 'id' | 'date' | 'helpfulCount' | 'status'>,
    options?: { isAdminSubmit?: boolean }
  ) => Promise<CustomerReview | null>;
  updateReview: (reviewId: string, updates: Partial<CustomerReview>) => Promise<void>;
  updateReviewStatus: (reviewId: string, status: 'approved' | 'pending') => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  voteHelpful: (reviewId: string) => boolean;
  hasVotedHelpful: (reviewId: string) => boolean;

  // Coupons
  coupons: Coupon[];
  applyCoupon: (code: string, currentTotal: number) => { valid: boolean; discountAmount: number; message: string };
  applyCouponAsync: (code: string, currentTotal: number) => Promise<{ valid: boolean; discountAmount: number; message: string; code?: string }>;
  addCoupon: (coupon: Omit<Coupon, 'id' | 'usageCount'>) => void;
  updateCoupon: (id: string, updated: Partial<Coupon>) => void;
  toggleCoupon: (id: string) => void;
  deleteCoupon: (id: string) => Promise<void>;
  deleteAllCoupons: () => Promise<void>;

  // Mode View
  viewMode: 'landing' | 'admin';
  setViewMode: (mode: 'landing' | 'admin') => void;

  // Active selected offer for checkout
  selectedOfferId: string;
  setSelectedOfferId: (id: string) => void;

  // Admin Notification helper
  newOrderAlert: Order | null;
  dismissOrderAlert: () => void;

  // Database Status
  isSupabaseConnected: boolean;
  isLoadingFromSupabase: boolean;
  syncWithSupabase: () => Promise<void>;
  saveAllSettingsToSupabase: (overrideSettings?: StoreSettings) => Promise<boolean>;
}

const VOTED_REVIEWS_KEY = 'sanambio_voted_reviews_v1';

function sanitizeCachedSettings(raw: any): StoreSettings {
  const merged: any = { ...INITIAL_SETTINGS, ...(raw || {}) };
  delete merged.adminPin;
  if (merged.aiBot) {
    const { geminiApiKey: _drop, ...safeBot } = merged.aiBot;
    merged.aiBot = { ...INITIAL_SETTINGS.aiBot, ...safeBot };
  }
  return merged;
}

// Clear stale cached store media/offers synchronously before first render so deleted images never flash
try {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('sanambio_cached_coupons');
    localStorage.removeItem('sanambio_cached_settings');
    localStorage.removeItem('sanambio_cached_offers');
    localStorage.removeItem('sanambio_cached_reviews');
  }
} catch {}

function preloadImageUrls(urls: (string | undefined | null)[]) {
  if (typeof window === 'undefined') return;
  const unique = Array.from(
    new Set(urls.filter((u): u is string => typeof u === 'string' && /^https?:\/\//i.test(u.trim())))
  );
  unique.forEach((url) => {
    const img = new window.Image();
    img.decoding = 'async';
    img.src = url.trim();
  });
}

const getVotedReviewIds = (): string[] => {
  try {
    const raw = localStorage.getItem(VOTED_REVIEWS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const StoreProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [hasGeminiKey, setHasGeminiKey] = useState<boolean>(false);

  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [offers, setOffers] = useState<ProductOffer[]>(INITIAL_OFFERS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>(INITIAL_REVIEWS);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [votedIds, setVotedIds] = useState<string[]>(getVotedReviewIds);

  const [viewMode, setViewModeState] = useState<'landing' | 'admin'>('landing');
  const [selectedOfferId, setSelectedOfferId] = useState<string>('offer-3');
  const [newOrderAlert, setNewOrderAlert] = useState<Order | null>(null);

  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(true);
  const [isLoadingFromSupabase, setIsLoadingFromSupabase] = useState<boolean>(true);

  const adminTokenRef = useRef<string | null>(adminToken);
  adminTokenRef.current = adminToken;

  const setViewMode = useCallback((mode: 'landing' | 'admin') => {
    if (mode === 'admin' && !adminTokenRef.current) {
      setViewModeState('landing');
      return;
    }
    setViewModeState(mode);
  }, []);

  const mergePublicSettings = useCallback((pubSettings: any) => {
    if (!pubSettings) return;
    const extraSettings = { ...(pubSettings.extraSettings || {}) };
    delete extraSettings.adminPin;

    setSettings((prev) => {
      const incomingGallery = Array.isArray(extraSettings.media?.productGallery)
        ? extraSettings.media.productGallery
        : Array.isArray(pubSettings.media?.productGallery)
          ? pubSettings.media.productGallery
          : undefined;

      const mergedMedia = {
        ...INITIAL_SETTINGS.media,
        ...(prev.media || {}),
        ...(pubSettings.media || {}),
        ...(extraSettings.media || {}),
        ...(pubSettings.videoUrl ? { doctorVideoUrl: pubSettings.videoUrl } : {}),
        ...(pubSettings.anatomyImageUrl ? { anatomicalImage: pubSettings.anatomyImageUrl } : {}),
        ...(pubSettings.desertBgImageUrl ? { lifestyleImage: pubSettings.desertBgImageUrl } : {}),
        ...(extraSettings.media?.heroProductImage
          ? { heroProductImage: extraSettings.media.heroProductImage }
          : prev.media?.heroProductImage
            ? { heroProductImage: prev.media.heroProductImage }
            : {}),
        ...(incomingGallery !== undefined
          ? {
              productGallery: Array.from(
                new Set(
                  incomingGallery
                    .filter((u: any): u is string => typeof u === 'string' && u.trim().length > 0)
                    .map((u: string) => u.trim())
                )
              )
            }
          : {})
      };

      const rawBot = {
        ...INITIAL_SETTINGS.aiBot,
        ...(extraSettings.aiBot || {}),
        ...(pubSettings.aiBot || {})
      } as any;
      delete rawBot.geminiApiKey;

      const nextSettings: StoreSettings = sanitizeCachedSettings({
        ...prev,
        ...extraSettings,
        storeName: pubSettings.storeName || prev.storeName,
        brandTagline: pubSettings.brandTagline || prev.brandTagline,
        heroHeadline: pubSettings.heroHeadline || extraSettings.heroHeadline || prev.heroHeadline,
        heroSubheadline: pubSettings.heroSubheadline || extraSettings.heroSubheadline || prev.heroSubheadline,
        phone: pubSettings.phone || prev.phone,
        whatsappNumber: pubSettings.whatsappNumber || prev.whatsappNumber,
        whatsappSupportUrl: formatWhatsAppUrl(pubSettings.whatsappNumber || prev.whatsappNumber),
        announcementText: pubSettings.announcementText || prev.announcementText,
        currency: pubSettings.currency || prev.currency,
        freeShippingThreshold: Number(pubSettings.freeShippingThreshold ?? prev.freeShippingThreshold),
        logoUrl: mergedMedia.logoUrl || extraSettings.logoUrl || prev.logoUrl,
        networkStatusIconUrl: mergedMedia.networkStatusIconUrl || extraSettings.networkStatusIconUrl || prev.networkStatusIconUrl,
        media: mergedMedia,
        aiBot: rawBot,
        payment: {
          ...INITIAL_SETTINGS.payment,
          ...(extraSettings.payment || {}),
          ...(pubSettings.payment || {})
        },
        pixel: {
          ...INITIAL_SETTINGS.pixel,
          ...(extraSettings.pixel || {}),
          ...(pubSettings.pixel || {}),
          ...(pubSettings.facebookPixelId ? { facebookPixelId: pubSettings.facebookPixelId } : {}),
          ...(pubSettings.tiktokPixelId ? { tiktokPixelId: pubSettings.tiktokPixelId } : {})
        },
        seo: {
          ...INITIAL_SETTINGS.seo,
          ...(extraSettings.seo || {})
        }
      });

      preloadImageUrls([
        mergedMedia.logoUrl,
        mergedMedia.heroProductImage,
        mergedMedia.lifestyleImage,
        ...(mergedMedia.productGallery || [])
      ]);

      return nextSettings;
    });
  }, []);

  const syncWithSupabase = useCallback(async () => {
    setIsLoadingFromSupabase(true);
    try {
      // Fetch directly from Supabase AND from /api/store/public in parallel so Vercel cold starts never delay store media
      const directPromise = fetchSettingsFromSupabase(INITIAL_SETTINGS)
        .then((remote) => {
          if (!remote) return false;
          const clean = sanitizeCachedSettings(remote.settings);
          if (clean.media?.productGallery) {
            clean.media.productGallery = Array.from(
              new Set(clean.media.productGallery.map((u) => u.trim()).filter(Boolean))
            );
          }
          setSettings(clean);
          preloadImageUrls([
            clean.media?.logoUrl,
            clean.media?.heroProductImage,
            clean.media?.lifestyleImage,
            ...(clean.media?.productGallery || [])
          ]);
          if (Array.isArray(remote.extraState?.offers) && remote.extraState.offers.length > 0) {
            setOffers(remote.extraState.offers);
          }
          if (Array.isArray(remote.extraState?.reviews) && !adminTokenRef.current) {
            setReviews(remote.extraState.reviews);
          }
          return true;
        })
        .catch(() => false);

      const apiPromise = apiFetchPublicStore()
        .then((publicData) => {
          if (!publicData) return false;
          setHasGeminiKey(Boolean(publicData.hasGeminiKey));
          if (publicData.settings) {
            mergePublicSettings(publicData.settings);
          }
          if (Array.isArray(publicData.offers) && publicData.offers.length > 0) {
            setOffers(publicData.offers);
          }
          if (Array.isArray(publicData.reviews) && !adminTokenRef.current) {
            setReviews(publicData.reviews);
          }
          return true;
        })
        .catch(() => false);

      await Promise.race([directPromise, apiPromise]);
      await Promise.allSettled([directPromise, apiPromise]);

      if (adminTokenRef.current) {
        const adminData = await apiAdminBootstrap(adminTokenRef.current);
        if (adminData) {
          setOrders(adminData.orders || []);
          setCustomers(adminData.customers || []);
          setCoupons(adminData.coupons || []);
          setHasGeminiKey(Boolean(adminData.hasGeminiKey));
          if (Array.isArray(adminData.reviews)) {
            setReviews(adminData.reviews);
          }
        }
      }

      setIsSupabaseConnected(true);
    } catch (err) {
      console.warn('Sync warning:', err);
    } finally {
      setIsLoadingFromSupabase(false);
    }
  }, [mergePublicSettings]);

  // Initial public sync + public settings Realtime subscription
  useEffect(() => {
    syncWithSupabase();

    const channel = supabase
      .channel('public_settings_realtime')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'store_settings' },
        (payload) => {
          if (payload.new) {
            const raw = payload.new as any;
            let extra: any = {};
            if (raw.about_story_p1) {
              try {
                extra = JSON.parse(raw.about_story_p1);
              } catch {
                extra = {};
              }
            }
            const extraSettings = { ...(extra.settings || {}) };
            delete extraSettings.adminPin;

            mergePublicSettings({
              storeName: raw.store_name,
              brandTagline: raw.store_slogan,
              heroHeadline: raw.hero_headline,
              heroSubheadline: raw.hero_subheadline,
              phone: raw.phone,
              whatsappNumber: raw.whatsapp,
              announcementText: raw.announcement_text,
              currency: raw.currency,
              freeShippingThreshold: raw.free_shipping_threshold,
              videoUrl: raw.video_url,
              anatomyImageUrl: raw.anatomy_image_url,
              desertBgImageUrl: raw.desert_bg_image_url,
              facebookPixelId: raw.facebook_pixel_id,
              tiktokPixelId: raw.tiktok_pixel_id,
              aiBot: raw.ai_bot_settings,
              media: raw.media,
              payment: raw.payment_settings,
              pixel: raw.pixel_settings,
              extraSettings
            });

            if (Array.isArray(extra.offers) && extra.offers.length > 0) {
              setOffers(extra.offers);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [syncWithSupabase, mergePublicSettings]);

  // Authenticated Admin-only Realtime listener for Orders
  useEffect(() => {
    if (!adminToken) return;

    const adminChannel = supabase
      .channel('admin_orders_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const incoming = mapSupabaseToOrder(payload.new);
            setOrders((prev) => (prev.some((o) => o.id === incoming.id) ? prev : [incoming, ...prev]));
            setNewOrderAlert(incoming);
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const updated = mapSupabaseToOrder(payload.new);
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          } else if (payload.eventType === 'DELETE' && payload.old) {
            setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(adminChannel);
    };
  }, [adminToken]);

  const adminLogin = async (pin: string): Promise<{ success: boolean; error?: string }> => {
    const res = await apiAdminLogin(pin);
    if (!res.token) {
      return { success: false, error: res.error || 'الرمز السري غير صحيح! يرجى المحاولة مرة أخرى.' };
    }
    setAdminToken(res.token);
    adminTokenRef.current = res.token;

    const adminData = await apiAdminBootstrap(res.token);
    if (adminData) {
      setOrders(adminData.orders || []);
      setCustomers(adminData.customers || []);
      setCoupons(adminData.coupons || []);
      setHasGeminiKey(Boolean(adminData.hasGeminiKey));
      if (Array.isArray(adminData.reviews)) {
        setReviews(adminData.reviews);
      }
    } else {
      try {
        const directOrders = await fetchOrdersFromSupabase();
        if (directOrders && Array.isArray(directOrders)) {
          setOrders(directOrders);
        }
      } catch (err) {
        console.warn('Direct orders fallback warning:', err);
      }
    }

    setViewModeState('admin');
    return { success: true };
  };

  const adminLogout = () => {
    setAdminToken(null);
    adminTokenRef.current = null;
    setOrders([]);
    setCustomers([]);
    setCoupons([]);
    setNewOrderAlert(null);
    setViewModeState('landing');
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const debouncedSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerBackgroundSave = useCallback(
    (
      updatedSettings: StoreSettings,
      extraState?: { offers?: ProductOffer[]; coupons?: Coupon[] }
    ) => {
      const cleanSettings = sanitizeCachedSettings(updatedSettings);

      if (debouncedSaveRef.current) {
        clearTimeout(debouncedSaveRef.current);
      }

      debouncedSaveRef.current = setTimeout(async () => {
        if (adminTokenRef.current) {
          const ok = await apiAdminSaveSettings(adminTokenRef.current, cleanSettings, extraState);
          if (ok) return;
        }
        saveSettingsToSupabase(cleanSettings, extraState).catch(() => {});
      }, 500);
    },
    []
  );

  const updateSettings = (newSettings: Partial<StoreSettings>) => {
    const updated = sanitizeCachedSettings({ ...settings, ...newSettings });
    setSettings(updated);
    triggerBackgroundSave(updated, { offers, coupons });
  };

  const updateAdminPin = async (newPin: string): Promise<{ success: boolean; error?: string }> => {
    if (!adminTokenRef.current) {
      return { success: false, error: 'يجب تسجيل الدخول كمدير أولاً' };
    }
    return await apiAdminChangePin(adminTokenRef.current, newPin);
  };

  const addOffer = (offerData: Omit<ProductOffer, 'id'>) => {
    const newOffer: ProductOffer = {
      ...offerData,
      id: `offer-${Date.now()}`
    };
    const nextOffers = [...offers, newOffer];
    setOffers(nextOffers);
    triggerBackgroundSave(settings, { offers: nextOffers, coupons });
  };

  const updateOffer = (id: string, updated: Partial<ProductOffer>) => {
    const updatedOffers = offers.map((o) => (o.id === id ? { ...o, ...updated } : o));
    setOffers(updatedOffers);
    triggerBackgroundSave(settings, { offers: updatedOffers, coupons });
  };

  const deleteOffer = (id: string) => {
    if (offers.length <= 1) return;
    const nextOffers = offers.filter((o) => o.id !== id);
    setOffers(nextOffers);
    if (selectedOfferId === id && nextOffers[0]) {
      setSelectedOfferId(nextOffers[0].id);
    }
    triggerBackgroundSave(settings, { offers: nextOffers, coupons });
  };

  const reorderOffer = (id: string, direction: 'up' | 'down') => {
    const idx = offers.findIndex((o) => o.id === id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= offers.length) return;
    const copy = [...offers];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    setOffers(copy);
    triggerBackgroundSave(settings, { offers: copy, coupons });
  };

  const addOrder = async (
    orderData: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'status'>
  ): Promise<Order> => {
    const res = await apiSubmitPublicOrder({
      customerName: orderData.customerName,
      phone: orderData.phone,
      city: orderData.city,
      address: orderData.address,
      offerId: orderData.offerId,
      offerTitle: orderData.offerTitle,
      quantity: orderData.quantity,
      totalAmount: orderData.totalAmount,
      shippingCost: orderData.shippingCost,
      notes: orderData.notes,
      couponCode: orderData.couponCode,
      paymentMethod: orderData.paymentMethod
    });

    if (res.error || !res.order) {
      throw new Error(res.error || 'تعذر تسجيل الطلب حالياً، يرجى المحاولة مرة أخرى.');
    }

    setSettings((prev) => ({
      ...prev,
      remainingStock: Math.max(1, prev.remainingStock - orderData.quantity)
    }));

    if (adminTokenRef.current) {
      setOrders((prev) => [res.order!, ...prev]);
    }
    return res.order;
  };

  const createManualOrder = async (
    orderData: Partial<Order>
  ): Promise<{ order?: Order; error?: string }> => {
    if (!adminTokenRef.current) return { error: 'غير مصرح لك' };
    const res = await apiAdminCreateOrder(adminTokenRef.current, orderData);
    if (res.order) {
      setOrders((prev) => [res.order!, ...prev]);
      const refreshed = await apiAdminBootstrap(adminTokenRef.current);
      if (refreshed) setCustomers(refreshed.customers || []);
    }
    return res;
  };

  const updateOrder = async (
    orderId: string,
    updates: Partial<Order>
  ): Promise<{ success: boolean; error?: string }> => {
    if (!adminTokenRef.current) return { success: false, error: 'غير مصرح لك' };
    const res = await apiAdminUpdateOrder(adminTokenRef.current, orderId, updates);
    if (res.order) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      return { success: true };
    }
    return { success: false, error: res.error || 'تعذر تحديث الطلب' };
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus, trackingCode?: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status,
              trackingCode: trackingCode !== undefined ? trackingCode : o.trackingCode,
              updatedAt: new Date().toISOString()
            }
          : o
      )
    );
    if (adminTokenRef.current) {
      await apiAdminUpdateOrder(adminTokenRef.current, orderId, {
        status,
        ...(trackingCode !== undefined ? { trackingCode } : {})
      });
    }
  };

  const deleteOrder = async (orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    if (adminTokenRef.current) {
      await apiAdminDeleteOrder(adminTokenRef.current, orderId);
    }
  };

  const addReview = async (
    review: Omit<CustomerReview, 'id' | 'date' | 'helpfulCount' | 'status'>,
    options?: { isAdminSubmit?: boolean }
  ): Promise<CustomerReview | null> => {
    if (options?.isAdminSubmit && adminTokenRef.current) {
      const res = await apiAdminCreateReview(adminTokenRef.current, {
        name: review.name,
        city: review.city,
        rating: review.rating,
        comment: review.comment,
        tag: review.tag || 'شراء مؤكد',
        status: 'approved'
      });
      const newRev: CustomerReview = {
        ...review,
        id: res.id || `rev-${Date.now()}`,
        date: 'الآن',
        helpfulCount: 1,
        tag: review.tag || 'شراء مؤكد',
        status: 'approved'
      };
      setReviews((prev) => [newRev, ...prev]);
      return newRev;
    }

    const res = await apiSubmitPublicReview({
      name: review.name,
      city: review.city,
      rating: review.rating,
      comment: review.comment
    });
    if (res.review) {
      if (adminTokenRef.current) {
        setReviews((prev) => [res.review!, ...prev]);
      }
      return res.review;
    }
    return null;
  };

  const updateReview = async (reviewId: string, updates: Partial<CustomerReview>) => {
    setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, ...updates } : r)));
    if (adminTokenRef.current) {
      await apiAdminUpdateReview(adminTokenRef.current, reviewId, updates);
    }
  };

  const updateReviewStatus = async (reviewId: string, status: 'approved' | 'pending') => {
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? { ...r, status, verified: status === 'approved', tag: status === 'approved' ? 'شراء مؤكد' : 'قيد المراجعة' }
          : r
      )
    );
    if (adminTokenRef.current) {
      await apiAdminUpdateReview(adminTokenRef.current, reviewId, {
        status,
        tag: status === 'approved' ? 'شراء مؤكد' : 'قيد المراجعة'
      });
    }
  };

  const deleteReview = async (reviewId: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    if (adminTokenRef.current) {
      await apiAdminDeleteReview(adminTokenRef.current, reviewId);
    }
  };

  const hasVotedHelpful = (reviewId: string) => votedIds.includes(reviewId);

  const voteHelpful = (reviewId: string): boolean => {
    if (votedIds.includes(reviewId)) return false;
    const nextVoted = [...votedIds, reviewId];
    setVotedIds(nextVoted);
    try {
      localStorage.setItem(VOTED_REVIEWS_KEY, JSON.stringify(nextVoted));
    } catch {}
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r))
    );
    apiVoteReviewHelpful(reviewId).catch(() => {});
    return true;
  };

  const applyCoupon = (code: string, currentTotal: number) => {
    const cleanCode = code.trim().toUpperCase();
    const found = coupons.find((c) => c.code.toUpperCase() === cleanCode && c.active);

    if (!found) {
      return { valid: false, discountAmount: 0, message: 'رمز القسيمة غير صالح أو منتهي الصلاحية' };
    }
    if (found.expiryDate) {
      const exp = new Date(found.expiryDate);
      exp.setHours(23, 59, 59, 999);
      if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
        return { valid: false, discountAmount: 0, message: 'انتهت صلاحية هذا الكوبون' };
      }
    }
    if (found.maxUses && found.usageCount >= found.maxUses) {
      return { valid: false, discountAmount: 0, message: 'تم استنفاد الحد الأقصى لاستخدام الكوبون' };
    }
    if (found.minOrder && currentTotal < found.minOrder) {
      return { valid: false, discountAmount: 0, message: `الحد الأدنى لتطبيق هذا الكود هو ${found.minOrder} ${settings.currency}` };
    }

    let discount = 0;
    if (found.discountPercent) {
      discount = Math.round((currentTotal * found.discountPercent) / 100);
    } else if (found.discountFixed) {
      discount = Math.min(currentTotal, found.discountFixed);
    }

    return { valid: true, discountAmount: discount, message: `تم تفعيل الخصم بنجاح! (-${discount} ${settings.currency})` };
  };

  const applyCouponAsync = async (code: string, currentTotal: number) => {
    try {
      const res = await apiValidateCoupon(code, currentTotal);
      return res;
    } catch {
      return { valid: false, discountAmount: 0, message: 'تعذر التحقق من الكوبون حالياً' };
    }
  };

  const addCoupon = (coupon: Omit<Coupon, 'id' | 'usageCount'>) => {
    const newCoupon: Coupon = {
      ...coupon,
      id: `cp-${Date.now()}`,
      code: coupon.code.toUpperCase().trim(),
      usageCount: 0
    };
    const updatedCoupons = [newCoupon, ...coupons];
    setCoupons(updatedCoupons);
    triggerBackgroundSave(settings, { offers, coupons: updatedCoupons });
  };

  const updateCoupon = (id: string, updated: Partial<Coupon>) => {
    const updatedCoupons = coupons.map((c) => (c.id === id ? { ...c, ...updated } : c));
    setCoupons(updatedCoupons);
    triggerBackgroundSave(settings, { offers, coupons: updatedCoupons });
  };

  const toggleCoupon = (id: string) => {
    const updatedCoupons = coupons.map((c) => (c.id === id ? { ...c, active: !c.active } : c));
    setCoupons(updatedCoupons);
    triggerBackgroundSave(settings, { offers, coupons: updatedCoupons });
  };

  const deleteCoupon = async (id: string) => {
    const updatedCoupons = coupons.filter((c) => c.id !== id);
    setCoupons(updatedCoupons);
    triggerBackgroundSave(settings, { offers, coupons: updatedCoupons });
  };

  const deleteAllCoupons = async () => {
    setCoupons([]);
    triggerBackgroundSave(settings, { offers, coupons: [] });
  };

  const saveAllSettingsToSupabase = async (overrideSettings?: StoreSettings): Promise<boolean> => {
    if (debouncedSaveRef.current) {
      clearTimeout(debouncedSaveRef.current);
    }
    let currentSettings = sanitizeCachedSettings(overrideSettings || settings);
    try {
      if (currentSettings.media) {
        const syncedMedia = await uploadAndSyncMediaSettings(currentSettings.media);
        if (syncedMedia) {
          currentSettings = { ...currentSettings, media: syncedMedia };
          setSettings(currentSettings);
        }
      }
    } catch (err) {
      console.warn('Pre-sync media warning:', err);
    }

    if (adminTokenRef.current) {
      const ok = await apiAdminSaveSettings(adminTokenRef.current, currentSettings, { offers, coupons });
      if (ok) return true;
    }

    return await saveSettingsToSupabase(currentSettings, { offers, coupons });
  };

  const dismissOrderAlert = () => setNewOrderAlert(null);

  return (
    <StoreContext.Provider
      value={{
        adminToken,
        isAuthenticatedAdmin: Boolean(adminToken),
        hasGeminiKey,
        adminLogin,
        adminLogout,
        settings,
        updateSettings,
        updateAdminPin,
        offers,
        addOffer,
        updateOffer,
        deleteOffer,
        reorderOffer,
        orders,
        customers,
        addOrder,
        createManualOrder,
        updateOrder,
        updateOrderStatus,
        deleteOrder,
        reviews,
        addReview,
        updateReview,
        updateReviewStatus,
        deleteReview,
        voteHelpful,
        hasVotedHelpful,
        coupons,
        applyCoupon,
        applyCouponAsync,
        addCoupon,
        updateCoupon,
        toggleCoupon,
        deleteCoupon,
        deleteAllCoupons,
        viewMode,
        setViewMode,
        selectedOfferId,
        setSelectedOfferId,
        newOrderAlert,
        dismissOrderAlert,
        isSupabaseConnected,
        isLoadingFromSupabase,
        syncWithSupabase,
        saveAllSettingsToSupabase
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
