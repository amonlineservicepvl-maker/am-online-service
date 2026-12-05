import { Briefcase, Lock, LogIn, LogOut, Menu, Phone, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import { BUSINESS_INFO } from '../data/businessData';

const PUBLIC_NAV_LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'Print Studio', href: '#design-studio' },
  { label: 'Checklist', href: '#workflow' },
  { label: 'Reviews', href: '#reviews' },
  { label: 'Contact', href: '#contact' },
];

const CUSTOMER_NAV_LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'Print Studio', href: '#design-studio' },
  { label: 'My Portal', href: '#customer-portal' },
  { label: 'Reviews', href: '#reviews' },
  { label: 'Contact', href: '#contact' },
];

const ADMIN_NAV_LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'Billing', href: '#billing' },
  { label: 'Staff & Pay', href: '#staff-payroll' },
  { label: 'Stocks', href: '#stocks' },
  { label: 'Nalavariyam', href: '#nalavariyam-register' },
];

const STAFF_NAV_LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'Attendance', href: '#staff-workspace' },
  { label: 'Billing', href: '#billing' },
  { label: 'Stocks', href: '#stocks' },
  { label: 'Nalavariyam', href: '#nalavariyam-register' },
];

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isShopOwner, isAdmin, isStaff, isCustomer, openLoginModal, signOutAccount } =
    useShopAuth();

  const navLinks = isAdmin
    ? ADMIN_NAV_LINKS
    : isStaff
      ? STAFF_NAV_LINKS
      : isCustomer
        ? CUSTOMER_NAV_LINKS
        : PUBLIC_NAV_LINKS;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Zone 1 (Left): Mobile Menu Toggle + Single-Line Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <a
            href="#home"
            className="font-display inline-flex items-center gap-2 text-base sm:text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 via-indigo-600 to-rose-600 text-[11px] font-bold text-white shadow-2xs">
              AM
            </span>
            <span>AM Designs</span>
          </a>
        </div>

        {/* Zone 2 (Center): Single-Line Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="relative py-1 text-slate-600 transition-colors duration-150 hover:text-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-0 after:rounded-full after:bg-blue-700 after:transition-all after:duration-200 hover:after:w-full"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3 (Right): Compact Portal Switch/Login + Call CTA */}
        <div className="flex items-center gap-2 shrink-0">
          {isShopOwner ? (
            <>
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => openLoginModal(isAdmin ? 'staff' : 'shop')}
                title="Switch between Shop, Staff, and Admin portals"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {isStaff ? (
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Briefcase className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {isStaff ? 'Admin Portal' : 'Switch Portal'}
                </span>
              </motion.button>
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => void signOutAccount()}
                title={
                  isAdmin ? 'Lock Admin Portal' : 'Sign Out of Staff Portal'
                }
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isStaff
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                    : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {isStaff ? 'Exit Staff' : 'Lock Admin'}
                </span>
              </motion.button>
            </>
          ) : isCustomer ? (
            <>
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => openLoginModal('staff')}
                title="Switch to Staff or Admin Portal"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Switch Portal</span>
              </motion.button>
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => void signOutAccount()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </motion.button>
            </>
          ) : (
            <>
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => openLoginModal('login')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs sm:text-sm font-semibold text-blue-800 transition-colors hover:bg-blue-100 whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Login</span>
              </motion.button>
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => openLoginModal('shop')}
                title="Admin Portal Login"
                className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Admin</span>
              </motion.button>
            </>
          )}

          <motion.a
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            href={BUSINESS_INFO.phones[0].telHref}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-700 to-indigo-700 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-all duration-150 hover:from-blue-800 hover:to-indigo-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Call Now</span>
          </motion.a>
        </div>
      </div>

      {/* Animated mobile/tablet navigation drawer */}
      <AnimatePresence initial={false}>
        {mobileMenuOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden"
          >
            <div className="flex flex-col gap-1">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  {link.label}
                </a>
              ))}
              {!isShopOwner && !isCustomer && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openLoginModal('shop');
                  }}
                  className="flex min-h-[44px] items-center rounded-md px-3 text-left text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                >
                  Admin / Staff Portal Login
                </button>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
