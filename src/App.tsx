/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { AdminStaffPayrollSection } from './components/AdminStaffPayrollSection';
import { ContactSection } from './components/ContactSection';
import { CustomerPortalSection } from './components/CustomerPortalSection';
import { DesignStudioSection } from './components/DesignStudioSection';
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
import { ServiceWorkflowSection } from './components/ServiceWorkflowSection';
import { StaffAttendancePayslipSection } from './components/StaffAttendancePayslipSection';
import { StocksAssetsSection } from './components/StocksAssetsSection';
import { NalavariyamTrackerSection } from './components/NalavariyamTrackerSection';
import { ShopAuthProvider, useShopAuth } from './context/ShopAuthContext';
import { ALL_BILLABLE_SERVICES } from './data/businessData';

function AppContent() {
  const {
    authReady,
    isShopOwner,
    isPasswordShopOwner,
    isCustomer,
    loginWelcome,
    dismissLoginWelcome,
  } = useShopAuth();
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

  useEffect(() => {
    if (!loginWelcome?.visible) return;
    const timer = window.setTimeout(() => {
      dismissLoginWelcome();
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [loginWelcome?.visible, dismissLoginWelcome]);

  if (loginWelcome?.visible) {
    return (
      <div
        className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F5F7FF] px-4 py-10 text-slate-900"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 50% at 15% 15%, rgba(37, 99, 235, 0.22), transparent 60%), radial-gradient(ellipse 55% 45% at 88% 18%, rgba(13, 148, 136, 0.22), transparent 60%), radial-gradient(ellipse 60% 50% at 80% 85%, rgba(245, 158, 11, 0.22), transparent 60%), radial-gradient(ellipse 50% 45% at 12% 85%, rgba(225, 29, 72, 0.16), transparent 60%)',
        }}
      >
        <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl">
          <div
            className="h-2 w-full bg-gradient-to-r from-blue-600 via-teal-500 via-amber-500 to-rose-500"
            aria-hidden="true"
          />
          <div className="p-8 text-center sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg">
              <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
            </div>
            <p className="mt-5 text-xs font-bold tracking-wide text-emerald-700">
              Login Success · {loginWelcome.roleLabel}
            </p>
            <h1 className="font-display mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl [text-wrap:balance]">
              Welcome to{' '}
              <span className="bg-gradient-to-r from-blue-700 via-indigo-700 to-rose-600 bg-clip-text text-transparent">
                AM Design &amp; ONLINE SERVICES
              </span>
            </h1>
            <p className="mt-3 text-sm text-slate-600">
              Signed in as <strong className="text-slate-900">{loginWelcome.name}</strong>.
              Opening your services dashboard...
            </p>
            <button
              type="button"
              onClick={dismissLoginWelcome}
              className="mt-6 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-700 hover:to-indigo-700 whitespace-nowrap"
            >
              <span>Enter Services Now</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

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
    } else {
      document.getElementById('contact')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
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
        {/* Top Hero with Embedded Colorful Login / Sign Up / Staff / Admin Portal */}
        <HeroSection />

        {/* All 17 Dedicated Online & Studio Counters */}
        <ServicesSection
          onAddServiceToBill={handleAddServiceToBill}
          onAddCategoryToBill={handleAddCategoryToBill}
          onRequestService={handleRequestService}
        />

        {/* Custom Print, Cards & Photo Lab Showcase */}
        <DesignStudioSection onRequestDesign={handleRequestService} />

        {/* Counter Process & Document Readiness Checklist */}
        <ServiceWorkflowSection />

        {/* Customer Portal: visible ONLY when a customer is signed in */}
        {authReady && isCustomer && (
          <CustomerPortalSection
            requestedService={requestedService}
            portalSectionRef={portalSectionRef}
          />
        )}

        {/* Private Shop Counter: visible ONLY when verified Admin or Staff is signed in */}
        {(authReady || isPasswordShopOwner) && isShopOwner && (
          <>
            <StaffAttendancePayslipSection />
            <OnlineBillingPaymentsSection
              billItems={billItems}
              setBillItems={setBillItems}
              billSectionRef={billSectionRef}
            />
            <AdminStaffPayrollSection />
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
