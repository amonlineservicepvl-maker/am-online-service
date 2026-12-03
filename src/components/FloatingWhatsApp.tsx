import { MessageCircle } from 'lucide-react';
import { getWhatsAppUrl } from '../data/businessData';

export function FloatingWhatsApp() {
  return (
    <a
      href={getWhatsAppUrl(
        'Hello AM Designs & Online Service Centre, I would like to enquire about your services.'
      )}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with AM Designs & Online Service Centre on WhatsApp"
      className="fixed right-4 bottom-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-emerald-700 px-4 text-sm font-semibold text-white shadow-lg transition-transform duration-150 hover:scale-[1.03] hover:bg-emerald-800 sm:right-6 sm:bottom-6 print:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    >
      <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline whitespace-nowrap">WhatsApp</span>
    </a>
  );
}
