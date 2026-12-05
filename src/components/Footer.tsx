import {
  ArrowUpRight,
  Instagram,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  UserPlus,
} from 'lucide-react';
import { useShopAuth } from '../context/ShopAuthContext';
import { BUSINESS_INFO, getWhatsAppUrl } from '../data/businessData';

export function Footer() {
  const year = new Date().getFullYear();
  const {
    user,
    isShopOwner,
    isCustomer,
    authError,
    openLoginModal,
    signOutAccount,
  } = useShopAuth();

  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-300 print:hidden">
      <div
        className="h-1 w-full bg-gradient-to-r from-blue-600 via-amber-500 via-emerald-500 to-rose-600"
        aria-hidden="true"
      />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-display text-lg font-bold tracking-tight text-white">
              {BUSINESS_INFO.name}
            </p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
              Online government &amp; utility services, PAN, Aadhaar, Ration &amp;
              Passport help, wedding invitations, and studio printing.
            </p>
            <p className="mt-4 flex items-center gap-2 text-sm text-slate-300">
              <MapPin className="h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
              <span>{BUSINESS_INFO.location}</span>
            </p>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-xs font-semibold tracking-wide text-slate-400">
              Navigation
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#home" className="transition-colors hover:text-white">
                  Home
                </a>
              </li>
              <li>
                <a href="#services" className="transition-colors hover:text-white">
                  All Services
                </a>
              </li>
              {isCustomer && (
                <li>
                  <a href="#customer-portal" className="transition-colors hover:text-white">
                    My Customer Portal
                  </a>
                </li>
              )}
              {isShopOwner && (
                <>
                  <li>
                    <a href="#billing" className="transition-colors hover:text-white">
                      Billing &amp; Credits
                    </a>
                  </li>
                  <li>
                    <a href="#stocks" className="transition-colors hover:text-white">
                      Stocks &amp; Assets
                    </a>
                  </li>
                  <li>
                    <a
                      href="#nalavariyam-register"
                      className="transition-colors hover:text-white"
                    >
                      Nalavariyam Register
                    </a>
                  </li>
                </>
              )}
              <li>
                <a href="#reviews" className="transition-colors hover:text-white">
                  Reviews &amp; Rating
                </a>
              </li>
              <li>
                <a href="#contact" className="transition-colors hover:text-white">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h2 className="text-xs font-semibold tracking-wide text-slate-400">
              Call, WhatsApp &amp; Channels
            </h2>
            <div className="mt-3 space-y-3 text-sm">
              {BUSINESS_INFO.phones.map((phone, index) => (
                <div key={phone.raw} className="flex flex-wrap items-center gap-3">
                  <a
                    href={phone.telHref}
                    className="inline-flex items-center gap-2 font-semibold tabular-nums text-white transition-colors hover:text-blue-300"
                  >
                    <Phone className="h-4 w-4 text-blue-400" aria-hidden="true" />
                    <span>{phone.display}</span>
                  </a>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <a
                    href={getWhatsAppUrl(undefined, index as 0 | 1)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 transition-colors hover:text-emerald-300"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              ))}

              <div className="space-y-2 border-t border-slate-800/80 pt-3">
                <a
                  href={BUSINESS_INFO.whatsappChannelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-xs font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
                >
                  <Megaphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Join WhatsApp Community Channel</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href={BUSINESS_INFO.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-xs font-semibold text-rose-400 transition-colors hover:text-rose-300"
                >
                  <Instagram className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Instagram: {BUSINESS_INFO.instagramHandle}</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-800/70 bg-amber-950/60 px-4 py-2.5 text-xs text-amber-200"
          >
            <span>{authError}</span>
            {user && (
              <button
                type="button"
                onClick={() => void signOutAccount()}
                className="font-semibold text-white underline hover:text-amber-200"
              >
                Sign out
              </button>
            )}
          </div>
        )}

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            © {year} {BUSINESS_INFO.name}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="mr-2">Serving Punalvasal &amp; Thanjavur, Tamil Nadu</span>
            {isShopOwner ? (
              <button
                type="button"
                onClick={() => void signOutAccount()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-amber-300 transition-colors hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lock Shop Counter</span>
              </button>
            ) : isCustomer ? (
              <>
                <button
                  type="button"
                  onClick={() => void signOutAccount()}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out Customer</span>
                </button>
                <button
                  type="button"
                  onClick={() => openLoginModal('shop')}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-white"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Admin Portal</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openLoginModal('login')}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-3 py-1 text-xs font-medium text-blue-300 transition-colors hover:border-slate-700 hover:text-white"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Up / Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => openLoginModal('shop')}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-white"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Admin Portal</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
