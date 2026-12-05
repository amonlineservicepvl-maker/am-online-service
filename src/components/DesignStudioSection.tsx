import {
  ArrowUpRight,
  MessageCircle,
  Palette,
  Printer,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { getWhatsAppUrl } from '../data/businessData';

interface StudioShowcaseCard {
  id: string;
  index: string;
  categoryLabel: string;
  title: string;
  description: string;
  deliverables: string[];
  imageSrc: string;
  imageAlt: string;
  accentGradient: string;
  accentText: string;
  spanClass: string;
  whatsappService: string;
}

const STUDIO_SHOWCASE: StudioShowcaseCard[] = [
  {
    id: 'wedding-invitations',
    index: '01',
    categoryLabel: 'Wedding & Event Cards',
    title: 'Wedding Cards, Tambulam Covers & Digital Video Invites',
    description:
      'Custom Tamil and English wedding invitation cards, engagement folders, ear-piercing invites, and WhatsApp e-card designs crafted with crisp foil-style typography.',
    deliverables: [
      'Traditional & modern card layout',
      'WhatsApp PDF & e-Invite card',
      'Matching gift covers & stickers',
    ],
    imageSrc: '/src/assets/images/portfolio_wedding_invites_1796212349653.jpg',
    imageAlt: 'Printed traditional South Indian wedding invitation cards and envelopes',
    accentGradient: 'from-rose-600 via-pink-600 to-amber-500',
    accentText: 'text-rose-700',
    spanClass: 'lg:col-span-2',
    whatsappService: 'Wedding Invitation Card & Digital Invite Design',
  },
  {
    id: 'flex-banners',
    index: '02',
    categoryLabel: 'Large Format Print',
    title: 'Flex Banners, Shop Boards & Event Backdrops',
    description:
      'Weather-resistant outdoor flex printing for shop openings, temple festivals, family functions, and tuition centres in custom sizes.',
    deliverables: [
      'Star & normal outdoor flex',
      'Shop name boards & vinyl',
      'Birthday & function backdrops',
    ],
    imageSrc: '/src/assets/images/modern_flex_print_1796214766071.jpg',
    imageAlt: 'Wide format flex banner printing station producing vibrant shop banners',
    accentGradient: 'from-amber-500 via-orange-600 to-rose-500',
    accentText: 'text-orange-700',
    spanClass: 'lg:col-span-1',
    whatsappService: 'Flex Banner & Shop Board Printing',
  },
  {
    id: 'business-branding',
    index: '03',
    categoryLabel: 'Business Stationery',
    title: 'Visiting Cards, Bill Books & Notice Pamphlets',
    description:
      'Clean matte & gloss visiting cards, multi-copy bill books, clinic prescription pads, and colourful pamphlet flyers for local businesses.',
    deliverables: [
      'Single & double-side cards',
      'Duplicate & triplicate bill books',
      'A4 / A5 colour notice flyers',
    ],
    imageSrc: '/src/assets/images/portfolio_branding_cards_1796212348160.jpg',
    imageAlt: 'Custom printed business visiting cards and stationery on a studio desk',
    accentGradient: 'from-blue-600 via-indigo-600 to-violet-600',
    accentText: 'text-indigo-700',
    spanClass: 'lg:col-span-1',
    whatsappService: 'Visiting Cards, Bill Books & Pamphlets',
  },
  {
    id: 'photo-pvc-studio',
    index: '04',
    categoryLabel: 'Photo Lab & Smart Cards',
    title: 'Passport Photos, PVC Smart Cards, Lamination & Spiral Binding',
    description:
      'Instant studio-lit passport & visa photos, waterproof PVC card prints for Aadhaar/PAN/RC/Voter ID, thesis binding, and high-speed colour Xerox.',
    deliverables: [
      'Instant passport & stamp photos',
      'Heavy PVC smart card printing',
      'A4/A3 lamination & spiral bind',
    ],
    imageSrc: '/src/assets/images/portfolio_photo_printing_1796212350297.jpg',
    imageAlt: 'High resolution photo printer and lamination desk producing studio prints',
    accentGradient: 'from-teal-600 via-emerald-600 to-cyan-600',
    accentText: 'text-teal-700',
    spanClass: 'lg:col-span-2',
    whatsappService: 'Passport Photos, PVC Card & Document Printing',
  },
];

interface DesignStudioSectionProps {
  onRequestDesign?: (serviceName: string) => void;
}

export function DesignStudioSection({ onRequestDesign }: DesignStudioSectionProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section
      id="design-studio"
      className="border-b border-slate-200 bg-gradient-to-b from-slate-50 via-white to-blue-50/30 py-14 sm:py-18 print:hidden"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-rose-700">
              <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Creative Print &amp; Design Desk · Punalvasal</span>
            </p>
            <h2
              style={{ fontSize: 'clamp(1.65rem, 3vw, 2.35rem)' }}
              className="font-display mt-2 font-bold leading-tight tracking-tight text-slate-950 [text-wrap:balance]"
            >
              AM Designs Custom Printing, Cards &amp; Studio Work
            </h2>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-600">
              Alongside government online services, our studio handles custom graphic
              design, wedding cards, flex banners, visiting cards, and crisp photo prints
              with fast same-day proof approval.
            </p>
          </div>

          <a
            href={getWhatsAppUrl(
              'Hello AM Designs Studio, I would like to order custom design or printing work.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:from-rose-700 hover:to-amber-700 whitespace-nowrap shrink-0"
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Send Print Order on WhatsApp</span>
          </a>
        </div>

        {/* Asymmetric 3-Column Bento Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {STUDIO_SHOWCASE.map((card, index) => {
            const imgBroken = Boolean(failedImages[card.id]);
            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.45,
                  delay: Math.min(index * 0.07, 0.21),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`group flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm transition-shadow duration-300 hover:shadow-lg ${card.spanClass}`}
              >
                <div
                  className={`h-1.5 w-full bg-gradient-to-r ${card.accentGradient}`}
                  aria-hidden="true"
                />

                {/* Photograph Header */}
                <div className="relative h-52 overflow-hidden bg-slate-100 sm:h-60">
                  {!imgBroken ? (
                    <>
                      <img
                        src={card.imageSrc}
                        alt={card.imageAlt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [card.id]: true }))
                        }
                        className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent"
                      />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-5 py-3 text-white">
                        <span className="text-xs font-semibold tracking-wide text-slate-100">
                          {card.index} · {card.categoryLabel}
                        </span>
                        <Printer className="h-4 w-4 text-white/80" aria-hidden="true" />
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-blue-50 p-6 text-center">
                      <Sparkles className="h-7 w-7 text-slate-600" aria-hidden="true" />
                      <p className="mt-2 text-xs font-bold text-slate-700">
                        {card.index} · {card.categoryLabel}
                      </p>
                    </div>
                  )}
                </div>

                {/* Card Copy & Actions */}
                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                  <div>
                    <p className={`text-xs font-bold tracking-wide ${card.accentText}`}>
                      {card.categoryLabel}
                    </p>
                    <h3 className="font-display mt-1 text-lg font-bold leading-snug tracking-tight text-slate-950 sm:text-xl">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {card.description}
                    </p>

                    <ul className="mt-4 grid grid-cols-1 gap-1.5 border-t border-slate-100 pt-3.5 text-xs font-medium text-slate-700 sm:grid-cols-3">
                      {card.deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-1.5">
                          <span
                            aria-hidden="true"
                            className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-r ${card.accentGradient}`}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                    <a
                      href={getWhatsAppUrl(
                        `Hello AM Designs, I need pricing and samples for: ${card.whatsappService}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>WhatsApp Design Desk</span>
                    </a>

                    {onRequestDesign && (
                      <button
                        type="button"
                        onClick={() => onRequestDesign(card.whatsappService)}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                      >
                        <span>Enquire / Book Slot</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
