import {
  ArrowUpRight,
  MessageCircle,
  Phone,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import { BUSINESS_INFO, getWhatsAppUrl } from '../data/businessData';

const HERO_EASE = [0.16, 1, 0.3, 1] as const;

export function HeroSection() {
  const [imgFailed, setImgFailed] = useState(false);
  const { isShopOwner, isCustomer, openLoginModal } = useShopAuth();

  return (
    <section
      id="home"
      className="relative overflow-hidden border-b border-blue-200/70 bg-gradient-to-br from-blue-50/90 via-white to-amber-50/80 pt-8 pb-12 sm:pt-12 sm:pb-16 lg:pt-14 lg:pb-18 print:hidden"
    >
      {/* Subtle studio color washes with gentle ambient motion */}
      <motion.div
        aria-hidden="true"
        animate={{ y: [0, -12, 0], x: [0, 8, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-blue-200/35 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        animate={{ y: [0, 12, 0], x: [0, -8, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-amber-200/35 blur-3xl"
      />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Narrative Column */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <div>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: HERO_EASE }}
                className="text-xs font-semibold tracking-wide text-blue-700"
              >
                <span>Punalvasal, Thanjavur</span>
                <span aria-hidden="true" className="mx-2 text-slate-300">
                  ·
                </span>
                <span className="text-emerald-700">Tamil Nadu</span>
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: HERO_EASE }}
                style={{ fontSize: 'clamp(1.95rem, 4vw, 3.25rem)' }}
                className="font-display mt-3 font-bold leading-[1.08] tracking-tight text-slate-900 [text-wrap:balance]"
              >
                <span className="bg-gradient-to-r from-blue-800 via-indigo-700 to-rose-700 bg-clip-text text-transparent">
                  AM Designs
                </span>{' '}
                &amp; Online Service Centre
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16, ease: HERO_EASE }}
                className="mt-4 max-w-xl text-base leading-relaxed text-slate-700"
              >
                Separate dedicated counters for e-Sevai certificates, PAN, Aadhaar, Smart
                Ration Card, Passport Seva, Utility Bills, Exams, and colourful studio
                printing in one trusted centre.
              </motion.p>

              {/* Primary CTAs — clean full-width stack on small mobile, inline on tablet+ */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.24, ease: HERO_EASE }}
                className="mt-7 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center"
              >
                <motion.a
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  href={BUSINESS_INFO.phones[0].telHref}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:from-blue-800 hover:to-indigo-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Call 63743 42173</span>
                </motion.a>

                <motion.a
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  href={getWhatsAppUrl(
                    'Hello AM Designs & Online Service Centre, I would like to enquire about your services.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>WhatsApp Us</span>
                </motion.a>

                {isShopOwner ? (
                  <motion.a
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    href="#billing"
                    className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0"
                  >
                    <span>Create &amp; Print Bill</span>
                    <ArrowUpRight className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  </motion.a>
                ) : isCustomer ? (
                  <motion.a
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    href="#customer-portal"
                    className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-800 transition-colors hover:bg-indigo-50 whitespace-nowrap shrink-0"
                  >
                    <span>My Portal &amp; Requests</span>
                    <ArrowUpRight className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  </motion.a>
                ) : (
                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => openLoginModal('customer')}
                    className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-900 transition-colors hover:bg-indigo-50 whitespace-nowrap shrink-0"
                  >
                    <UserPlus className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                    <span>New Customer Login</span>
                  </motion.button>
                )}
              </motion.div>
            </div>
          </div>

          {/* Right Hero Photography — Real Color-Corrected Shop Front Showcase */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.14, ease: HERO_EASE }}
            className="lg:col-span-6"
          >
            <div className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white p-2 shadow-lg ring-1 ring-blue-200/80 transition-shadow duration-300 hover:shadow-xl">
              <div
                className="mb-2 h-1.5 w-full shrink-0 rounded-full bg-gradient-to-r from-blue-600 via-rose-500 to-amber-500"
                aria-hidden="true"
              />
              <div className="relative h-64 flex-1 overflow-hidden rounded-2xl bg-slate-100 sm:h-80 lg:min-h-[380px]">
                {!imgFailed ? (
                  <>
                    <img
                      src="/assets/aistudio/am_designs_shop_front_enhanced.jpg"
                      alt="AM Designs and Online Service Centre shop front counter at Punalvasal, Thanjavur"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="h-full w-full object-cover object-center contrast-[1.03] saturate-[1.06] transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-4 py-3 text-white">
                      <div>
                        <p className="font-display text-sm font-bold tracking-tight">
                          AM Designs &amp; Online Service Centre
                        </p>
                        <p className="text-[11px] font-medium text-slate-200">
                          Punalvasal, Thanjavur · Mon–Sat Service Counter
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-white to-amber-50 p-8 text-center">
                    <Sparkles className="h-10 w-10 text-blue-700" aria-hidden="true" />
                    <p className="font-display mt-3 text-lg font-semibold text-slate-900">
                      AM Designs &amp; Online Service Centre
                    </p>
                    <p className="mt-1 text-sm text-slate-600">Punalvasal, Thanjavur</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
