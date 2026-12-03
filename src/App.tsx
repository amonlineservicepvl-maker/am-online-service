/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ContactSection } from './components/ContactSection';
import { CustomerPortalSection } from './components/CustomerPortalSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { LoginModal } from './components/LoginModal';
import { Navbar } from './components/Navbar';
import {
  OnlineBillingPaymentsSection,
  type BillLineItem,
} from './components/OnlineBillingPaymentsSection';
import { ReviewsSection } from './components/ReviewsSection';
import { ServicesSection } from './components/ServicesSection';
import { StocksAssetsSection } from './components/StocksAssetsSection';
import { NalavariyamTrackerSection } from './components/NalavariyamTrackerSection';
import { ShopAuthProvider, useShopAuth } from './context/ShopAuthContext';
import { ALL_BILLABLE_SERVICES } from './data/businessData';

function AppContent() {
  const { authReady, isShopOwner, isCustomer } = useShopAuth();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const billSectionRef = useRef<HTMLElement | null>(null);
  const portalSectionRef = useRef<HTMLElement | null>(null);
  const [requestedService, setRequestedService] = useState(
    ALL_BILLABLE_SERVICES[0].items[0]
  );

  const [billItems, setBillItems] = useState<BillLineItem[]>([
    {
      id: 'initial-1',
      name: 'TNEB Electricity Bill Payment',
      qty: 1,
      rate: '',
    },
  ]);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const handleAddServiceToBill = (serviceName: string) => {
    const trimmed = serviceName.trim();
    if (!trimmed) return;
    setBillItems((prev) => {
      const existing = prev.find(
        (row) => row.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) {
        return prev.map((row) =>
          row.id === existing.id ? { ...row, qty: row.qty + 1 } : row
        );
      }
      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: trimmed,
          qty: 1,
          rate: '',
        },
      ];
    });
  };

  const handleAddCategoryToBill = (serviceNames: string[]) => {
    setBillItems((prev) => {
      const next = [...prev];
      for (const name of serviceNames) {
        if (!next.some((row) => row.name.toLowerCase() === name.toLowerCase())) {
          next.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name,
            qty: 1,
            rate: '',
          });
        }
      }
      return next;
    });
    if (billSectionRef.current) {
      billSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleRequestService = (serviceName: string) => {
    setRequestedService(serviceName);
    if (portalSectionRef.current) {
      portalSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar />

      <main>
        <HeroSection />
        <ServicesSection
          onAddServiceToBill={handleAddServiceToBill}
          onAddCategoryToBill={handleAddCategoryToBill}
          onRequestService={handleRequestService}
        />

        {/* Customer Portal: visible ONLY when a customer is signed in */}
        {authReady && isCustomer && (
          <CustomerPortalSection
            requestedService={requestedService}
            portalSectionRef={portalSectionRef}
          />
        )}

        {/* Private Shop Counter: visible ONLY when verified shop owner is signed in */}
        {authReady && isShopOwner && (
          <>
            <OnlineBillingPaymentsSection
              billItems={billItems}
              setBillItems={setBillItems}
              billSectionRef={billSectionRef}
            />
            <StocksAssetsSection />
            <NalavariyamTrackerSection />
          </>
        )}

        <ReviewsSection />
        <ContactSection />
      </main>

      <Footer />
      <FloatingWhatsApp />
      <LoginModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ShopAuthProvider>
          <AppContent />
        </ShopAuthProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
