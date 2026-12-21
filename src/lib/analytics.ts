export type StoreAnalyticsEventType =
  | 'page_view'
  | 'select_offer'
  | 'select_pain_area'
  | 'start_checkout'
  | 'whatsapp_click'
  | 'open_ai_bot'
  | 'open_tracking'
  | 'apply_coupon'
  | 'submit_order'
  | 'submit_review';

interface QueuedEvent {
  type: StoreAnalyticsEventType;
  meta?: string;
}

const VISITOR_KEY = 'miracle_cream_vday_v1';
const SAFE_META_RE = /^[a-zA-Z0-9_-]{1,32}$/;

const IMMEDIATE_EVENTS = new Set<StoreAnalyticsEventType>([
  'whatsapp_click',
  'open_ai_bot',
  'open_tracking',
  'submit_order',
  'submit_review'
]);

let queue: QueuedEvent[] = [];
let flushTimer: number | null = null;
let pageViewSentThisMount = false;
let listenersAttached = false;
const oncePerVisitSent = new Set<string>();

function getLocalDayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDailyAnonymousVisitor(): { id: string; isNewToday: boolean } {
  const today = getLocalDayKey();
  try {
    const raw = localStorage.getItem(VISITOR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.day === today && typeof parsed.id === 'string' && parsed.id.length >= 6) {
        return { id: parsed.id, isNewToday: false };
      }
    }
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
        : Math.random().toString(36).slice(2, 14);
    localStorage.setItem(VISITOR_KEY, JSON.stringify({ day: today, id: rand }));
    return { id: rand, isNewToday: true };
  } catch {
    return { id: 'anon', isNewToday: false };
  }
}

function getDeviceType(): 'mobile' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

function flushQueue(useBeacon = false) {
  if (flushTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0) return;

  const eventsToSend = queue.slice(0, 20);
  queue = [];

  const { id, isNewToday } = getDailyAnonymousVisitor();
  const hasPageView = eventsToSend.some((e) => e.type === 'page_view');
  const body = JSON.stringify({
    day: getLocalDayKey(),
    visitorId: id,
    isUniqueToday: hasPageView ? isNewToday : false,
    device: getDeviceType(),
    events: eventsToSend
  });

  try {
    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/analytics/track', blob);
      if (sent) return;
    }
    void fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true
    }).catch(() => {});
  } catch {
    // Analytics must never disrupt shopping UX
  }
}

function ensureLifecycleListeners() {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      flushQueue(true);
    }
  };
  const onPageHide = () => flushQueue(true);

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);
}

/**
 * Queue an anonymous storefront analytics event.
 * Batches multiple actions into a single tiny POST to protect Supabase free-tier quota.
 */
export function trackStoreEvent(
  type: StoreAnalyticsEventType,
  meta?: string,
  options?: { oncePerVisit?: boolean }
) {
  if (typeof window === 'undefined') return;
  // Never count admin view hash traffic as customer visits
  if (window.location.hash === '#admin') return;

  ensureLifecycleListeners();

  if (type === 'page_view') {
    if (pageViewSentThisMount) return;
    pageViewSentThisMount = true;
  }

  const cleanMeta = meta && SAFE_META_RE.test(meta) ? meta : undefined;
  if (options?.oncePerVisit) {
    const key = cleanMeta ? `${type}:${cleanMeta}` : type;
    if (oncePerVisitSent.has(key)) return;
    oncePerVisitSent.add(key);
  }

  queue.push(cleanMeta ? { type, meta: cleanMeta } : { type });

  if (IMMEDIATE_EVENTS.has(type) || queue.length >= 6) {
    flushQueue(false);
    return;
  }

  if (flushTimer === null) {
    const delayMs = type === 'page_view' ? 2500 : 4000;
    flushTimer = window.setTimeout(() => flushQueue(false), delayMs);
  }
}

/**
 * Attach one lightweight delegated click listener for all WhatsApp links across the storefront.
 * Returns a cleanup function for React useEffect.
 */
export function attachWhatsAppClickTracker(): () => void {
  if (typeof document === 'undefined') return () => {};
  const onClick = (ev: MouseEvent) => {
    const target = ev.target as HTMLElement | null;
    const anchor = target?.closest?.('a[href]');
    if (!anchor) return;
    const href = anchor.getAttribute('href') || '';
    if (href.includes('wa.me') || href.includes('api.whatsapp.com')) {
      trackStoreEvent('whatsapp_click');
    }
  };
  document.addEventListener('click', onClick, { capture: true, passive: true });
  return () => document.removeEventListener('click', onClick, { capture: true });
}
