import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { PainPointsInteractive } from './components/PainPointsInteractive';
import { DrYounesAdviceSection } from './components/DrYounesAdviceSection';
import { ProductBenefitsAndIngredients } from './components/ProductBenefitsAndIngredients';
import { HowToUseSection } from './components/HowToUseSection';
import { OffersSection } from './components/OffersSection';
import { CheckoutForm } from './components/CheckoutForm';
import { CustomerReviews } from './components/CustomerReviews';
import { FAQSection } from './components/FAQSection';
import { Footer } from './components/Footer';
import { LiveSalesNotifier } from './components/LiveSalesNotifier';
import { StickyMobileBar } from './components/StickyMobileBar';
import { FloatingEmojisBackground } from './components/FloatingEmojisBackground';
import { SEOHead } from './components/SEOHead';
import { syncPixelScripts, trackPageViewEvent, trackViewContentEvent } from './lib/pixelEvents';
import { attachWhatsAppClickTracker, trackStoreEvent } from './lib/analytics';

const AiDoctorChatBot = lazy(() =>
  import('./components/AiDoctorChatBot').then((m) => ({ default: m.AiDoctorChatBot }))
);
const AdminDashboard = lazy(() =>
  import('./components/Admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AdminLoginModal = lazy(() =>
  import('./components/Admin/AdminLoginModal').then((m) => ({ default: m.AdminLoginModal }))
);
const OrderTrackingModal = lazy(() =>
  import('./components/OrderTrackingModal').then((m) => ({ default: m.OrderTrackingModal }))
);
const LegalPolicyModal = lazy(() =>
  import('./components/LegalPolicyModal').then((m) => ({ default: m.LegalPolicyModal }))
);

export type PolicyTab = 'privacy' | 'terms' | 'returns' | 'shipping';

const MainAppContent: React.FC = () => {
  const { viewMode, isAuthenticatedAdmin, settings, offers } = useStore();
  const [isTrackingModalOpen, setIsTrackingModalOpen] = useState(false);
  const [trackingInitialQuery, setTrackingInitialQuery] = useState('');
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [policyTab, setPolicyTab] = useState<PolicyTab | null>(null);

  const hasDispatchedInitialPixelRef = useRef(false);

  const handleOpenTracking = (orderQuery?: string) => {
    setTrackingInitialQuery(orderQuery || '');
    setIsTrackingModalOpen(true);
    trackStoreEvent('open_tracking');
  };

  // Track real anonymous storefront visit and delegated WhatsApp clicks (never blocks rendering)
  useEffect(() => {
    if (viewMode === 'admin' && isAuthenticatedAdmin) return;
    trackStoreEvent('page_view');
    const detachWa = attachWhatsAppClickTracker();
    return () => detachWa();
  }, [viewMode, isAuthenticatedAdmin]);

  // Gate #admin URL hash cleanly behind AdminLoginModal when not authenticated
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash === '#admin' && !isAuthenticatedAdmin) {
        setIsAdminLoginOpen(true);
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, [isAuthenticatedAdmin]);

  // Sync Pixels cleanly without duplicating initial PageView / ViewContent
  useEffect(() => {
    syncPixelScripts(settings.pixel);
    if (!hasDispatchedInitialPixelRef.current) {
      hasDispatchedInitialPixelRef.current = true;
      trackPageViewEvent(settings.pixel);
      const firstOffer = offers[0];
      if (firstOffer) {
        trackViewContentEvent(
          {
            name: firstOffer.title || settings.storeName,
            price: firstOffer.price || 199,
            id: firstOffer.id
          },
          settings.pixel
        );
      }
    }
  }, [settings.pixel, offers, settings.storeName]);

  if (viewMode === 'admin' && isAuthenticatedAdmin) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#FAF9F5]" />}>
        <AdminDashboard />
      </Suspense>
    );
  }

  return (
    <div
      className="min-h-screen w-full bg-[#FAF9F5] text-slate-800 selection:bg-amber-400 selection:text-amber-950 font-cairo antialiased flex flex-col relative"
      dir="rtl"
    >
      <SEOHead />
      <FloatingEmojisBackground />

      <div className="w-full mx-auto bg-[#FAF9F5] flex-1 flex flex-col shadow-xs pb-20 relative z-10">
        <Header
          onOpenTracking={() => handleOpenTracking()}
          onOpenAdmin={() => setIsAdminLoginOpen(true)}
        />

        <main className="flex-1">
          <HeroSection />
          <PainPointsInteractive />
          <DrYounesAdviceSection />
          <ProductBenefitsAndIngredients />
          <HowToUseSection />
          <OffersSection />
          <CheckoutForm
            onOpenTracking={(orderNum) => handleOpenTracking(orderNum)}
            onOpenPolicy={(tab) => setPolicyTab(tab)}
          />
          <CustomerReviews />
          <FAQSection />
        </main>

        <Footer
          onOpenTracking={() => handleOpenTracking()}
          onOpenAdmin={() => setIsAdminLoginOpen(true)}
          onOpenPolicy={(tab) => setPolicyTab(tab)}
        />
      </div>

      <LiveSalesNotifier />
      <Suspense fallback={null}>
        <AiDoctorChatBot />
      </Suspense>
      <StickyMobileBar />

      {isTrackingModalOpen && (
        <Suspense fallback={null}>
          <OrderTrackingModal
            isOpen={isTrackingModalOpen}
            onClose={() => setIsTrackingModalOpen(false)}
            initialQuery={trackingInitialQuery}
          />
        </Suspense>
      )}

      {isAdminLoginOpen && (
        <Suspense fallback={null}>
          <AdminLoginModal
            isOpen={isAdminLoginOpen}
            onClose={() => setIsAdminLoginOpen(false)}
          />
        </Suspense>
      )}

      {policyTab && (
        <Suspense fallback={null}>
          <LegalPolicyModal
            activeTab={policyTab}
            onChangeTab={(tab) => setPolicyTab(tab)}
            onClose={() => setPolicyTab(null)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <MainAppContent />
    </StoreProvider>
  );
}
