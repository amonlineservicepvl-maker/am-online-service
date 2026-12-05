import {
  ArrowDown,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Lock,
  LogOut,
  MessageCircle,
  Phone,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import { BUSINESS_INFO, getWhatsAppUrl, SERVICE_CATEGORIES } from '../data/businessData';
import { PortalLoginCard } from './LoginGatewayPage';

const HERO_EASE = [0.16, 1, 0.3, 1] as const;

const TOTAL_SERVICE_ITEMS = SERVICE_CATEGORIES.reduce(
  (sum, cat) => sum + cat.items.length,
  0
);

const HERO_HIGHLIGHTS = [
  {
    value: `${SERVICE_CATEGORIES.length}`,
    label: 'Service Counters',
    detail: 'e-Sevai, PAN, Aadhaar, Banking & Print',
  },
  {
    value: `${TOTAL_SERVICE_ITEMS}+`,
    label: 'Online & Studio Tasks',
    detail: 'Every application handled end-to-end',
  },
  {
    value: 'Same-Day',
    label: 'Print & Bill Desk',
    detail: 'PVC cards, Xerox, flex & instant receipts',
  },
  {
    value: 'Mon–Sat',
    label: '9:00 AM – 8:30 PM',
    detail: 'Direct counter help in Punalvasal',
  },
] as const;

export function HeroSection() {
  const [imgFailed, setImgFailed] = useState(false);
  const {
    isAuthenticated,
    isAdmin,
    isStaff,
    isCustomer,
    shopAdminUsername,
    shopStaffFullName,
    mobileCustomer,
    customerProfile,
    user,
    openLoginModal,
    signOutAccount,
  } = useShopAuth();

  const activeAccountName = isAdmin
    ? shopAdminUsername || 'Shop Admin'
    : isStaff
      ? shopStaffFullName || shopAdminUsername || 'Counter Staff'
      : customerProfile?.name ||
        mobileCustomer?.name ||
        user?.displayName ||
        'Registered Member';

  const activeRoleTitle = isAdmin
    ? 'Admin Portal Active'
    : isStaff
      ? 'Staff Portal Active'
      : 'Customer Portal Active';

  const activePortalHref = isAdmin
    ? '#staff-payroll'
    : isStaff
      ? '#staff-workspace'
      : '#customer-portal';

  const activePortalButtonLabel = isAdmin
    ? 'Open Admin & Payroll'
    : isStaff
      ? 'Open Attendance & Payslip'
      : 'Open My Portal & Requests';

  return (
    <section
      id="home"
      className="relative overflow-hidden border-b border-blue-200/70 bg-[#F5F7FF] pt-6 pb-12 sm:pt-9 sm:pb-14 lg:pt-11 lg:pb-16 print:hidden"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 68% 52% at 10% 10%, rgba(37, 99, 235, 0.16), transparent 60%), radial-gradient(ellipse 56% 48% at 90% 12%, rgba(20, 184, 166, 0.16), transparent 58%), radial-gradient(ellipse 60% 50% at 85% 90%, rgba(245, 158, 11, 0.15), transparent 60%), radial-gradient(ellipse 52% 45% at 15% 88%, rgba(225, 29, 72, 0.10), transparent 60%)',
      }}
    >
      {/* Subtle architectural dot backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Narrative + Real Punalvasal Studio Showcase */}
          <div className="flex flex-col lg:col-span-6">
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: HERO_EASE }}
              className="text-xs font-bold tracking-wide text-blue-700"
            >
              <span>Punalvasal, Thanjavur</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span className="text-emerald-700">Tamil Nadu</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span className="text-slate-600">e-Sevai &amp; Print Studio</span>
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.06, ease: HERO_EASE }}
              style={{ fontSize: 'clamp(1.95rem, 3.8vw, 3.1rem)' }}
              className="font-display mt-3 font-bold leading-[1.08] tracking-tight text-slate-950 [text-wrap:balance]"
            >
              <span className="bg-gradient-to-r from-blue-700 via-indigo-700 to-rose-600 bg-clip-text text-transparent">
                AM Designs
              </span>{' '}
              &amp; Online Service Centre
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: HERO_EASE }}
              className="mt-3.5 max-w-xl text-sm sm:text-base leading-relaxed text-slate-700"
            >
              Complete online government services, banking, land records, exam applications,
              and custom colour printing under one roof. Browse all 17 service counters
              below or sign in at the top to manage requests, staff attendance, and
              billing.
            </motion.p>

            {/* Primary Storefront CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18, ease: HERO_EASE }}
              className="mt-6 flex flex-wrap items-center gap-3"
            >
              <a
                href="#services"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-800 hover:to-indigo-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <span>Explore {TOTAL_SERVICE_ITEMS}+ Services</span>
                <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>

              <a
                href={BUSINESS_INFO.phones[0].telHref}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-xs transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Phone className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">Call 63743 42173</span>
              </a>

              <a
                href={getWhatsAppUrl(
                  'Hello AM Designs & Online Service Centre, I would like to enquire about a service.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>WhatsApp Desk</span>
              </a>
            </motion.div>

            {/* Real Punalvasal Shop Front Photograph */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.22, ease: HERO_EASE }}
              className="mt-7 overflow-hidden rounded-3xl border border-blue-200/80 bg-white p-2 shadow-md"
            >
              <div className="relative h-56 overflow-hidden rounded-2xl bg-slate-100 sm:h-64">
                {!imgFailed ? (
                  <>
                    <img
                      src="/assets/aistudio/am_designs_shop_front_enhanced.jpg"
                      alt="AM Designs and Online Service Centre shop front counter at Punalvasal, Thanjavur"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="h-full w-full object-cover object-center contrast-[1.03] saturate-[1.05]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-4 py-3.5 text-white">
                      <div>
                        <p className="font-display text-sm font-bold tracking-tight">
                          AM Designs &amp; Online Service Centre
                        </p>
                        <p className="text-[11px] font-medium text-slate-200">
                          Main Counter · Punalvasal, Thanjavur · Mon–Sat 9 AM – 8:30 PM
                        </p>
                      </div>
                      <a
                        href="#design-studio"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/25 whitespace-nowrap"
                      >
                        <span>Print Studio</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-white to-amber-50 p-6 text-center">
                    <Sparkles className="h-8 w-8 text-blue-700" aria-hidden="true" />
                    <p className="font-display mt-2 text-base font-bold text-slate-900">
                      AM Designs &amp; Online Service Centre
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Punalvasal, Thanjavur · Digital &amp; Print Studio
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>

          {/* Right Top Column: Full Colorful Login / Sign Up / Staff / Admin Card when signed out,
              or Active Session Workspace Switcher when signed in */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.14, ease: HERO_EASE }}
            className="lg:col-span-6"
          >
            {!isAuthenticated ? (
              <PortalLoginCard />
            ) : (
              <div
                id="portal-login"
                className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl"
              >
                <div
                  className="h-2 w-full bg-gradient-to-r from-emerald-500 via-teal-500 via-blue-600 to-indigo-600"
                  aria-hidden="true"
                />
                <div className="p-6 sm:p-8">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                        {isAdmin ? (
                          <Lock className="h-6 w-6" aria-hidden="true" />
                        ) : isStaff ? (
                          <Briefcase className="h-6 w-6" aria-hidden="true" />
                        ) : (
                          <UserCheck className="h-6 w-6" aria-hidden="true" />
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-bold tracking-wide text-emerald-700">
                          {activeRoleTitle}
                        </p>
                        <h2 className="font-display text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
                          Welcome, {activeAccountName}
                        </h2>
                      </div>
                    </div>

                    <CheckCircle2
                      className="h-6 w-6 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-600">
                    {isAdmin
                      ? 'Full Admin control unlocked: manage Staff IDs, monthly salaries, attendance logs, customer bills, stocks, and Nalavariyam records below.'
                      : isStaff
                        ? 'Counter Staff workspace unlocked: mark daily attendance, view or print your monthly salary slip, prepare customer bills, and update records.'
                        : 'Your customer portal is active. Browse all 17 service counters below and send service requests directly to our Punalvasal desk.'}
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <a
                      href={activePortalHref}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:from-blue-800 hover:to-indigo-800 whitespace-nowrap"
                    >
                      <span>{activePortalButtonLabel}</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>

                    {isAdmin || isStaff ? (
                      <a
                        href="#billing"
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-950 transition-colors hover:bg-amber-100 whitespace-nowrap"
                      >
                        <span>Counter Billing &amp; Print</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      <a
                        href="#services"
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 whitespace-nowrap"
                      >
                        <span>Browse 136+ Services</span>
                        <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        openLoginModal(isAdmin ? 'staff' : isCustomer ? 'staff' : 'shop')
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Lock className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                      <span>Switch Account / Portal</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void signOutAccount()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 whitespace-nowrap"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>

        {/* Clean 4-Column Verifiable Studio Highlights Strip */}
        <div className="mt-10 grid grid-cols-2 overflow-hidden rounded-2xl border border-blue-200/80 bg-white/90 shadow-xs lg:grid-cols-4">
          {HERO_HIGHLIGHTS.map((item, idx) => (
            <div
              key={item.label}
              className={`px-4 py-4 sm:px-6 ${
                idx > 0 ? 'border-t border-slate-200/80 lg:border-t-0 lg:border-l' : ''
              } ${idx % 2 === 1 ? 'border-l border-slate-200/80 lg:border-l' : ''}`}
            >
              <p className="font-display text-lg font-bold tracking-tight tabular-nums text-blue-900 sm:text-xl">
                {item.value}
              </p>
              <p className="mt-0.5 text-xs font-bold text-slate-900">{item.label}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
