import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import {
  BUSINESS_INFO,
  getOfficialPortalForService,
  getWhatsAppUrl,
  SERVICE_CATEGORIES,
  type ServiceCategory,
} from '../data/businessData';
import {
  createServiceEnquiryInFirestore,
  saveLocalMobileEnquiry,
} from '../utils/customerAccounts';
import { ServiceBannerArtwork, ServiceEmblem } from './ServiceEmblems';

type CategoryFilter = 'all' | ServiceCategory['id'];

interface CategoryVisualTheme {
  topBar: string;
  activeTab: string;
  cardBorder: string;
  headerBg: string;
  labelText: string;
  itemBorder: string;
  buttonTint: string;
  actionBg: string;
}

const CATEGORY_ACCENTS: Record<ServiceCategory['id'], CategoryVisualTheme> = {
  'esevai-certs': {
    topBar: 'bg-gradient-to-r from-blue-600 to-indigo-600',
    activeTab: 'bg-blue-700 text-white shadow-xs',
    cardBorder: 'border-blue-200/80 hover:border-blue-400',
    headerBg: 'bg-blue-50/50',
    labelText: 'text-blue-700',
    itemBorder: 'border-blue-100 hover:border-blue-300 hover:bg-blue-50/40',
    buttonTint: 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100',
    actionBg: 'bg-blue-700 hover:bg-blue-800 text-white',
  },
  'pan-services': {
    topBar: 'bg-gradient-to-r from-sky-600 to-blue-700',
    activeTab: 'bg-sky-700 text-white shadow-xs',
    cardBorder: 'border-sky-200/80 hover:border-sky-400',
    headerBg: 'bg-sky-50/50',
    labelText: 'text-sky-700',
    itemBorder: 'border-sky-100 hover:border-sky-300 hover:bg-sky-50/40',
    buttonTint: 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100',
    actionBg: 'bg-sky-700 hover:bg-sky-800 text-white',
  },
  'aadhaar-services': {
    topBar: 'bg-gradient-to-r from-orange-500 via-amber-500 to-red-500',
    activeTab: 'bg-orange-600 text-white shadow-xs',
    cardBorder: 'border-orange-200/80 hover:border-orange-400',
    headerBg: 'bg-orange-50/50',
    labelText: 'text-orange-700',
    itemBorder: 'border-orange-100 hover:border-orange-300 hover:bg-orange-50/40',
    buttonTint: 'border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100',
    actionBg: 'bg-orange-600 hover:bg-orange-700 text-white',
  },
  'aadhaar-atm': {
    topBar: 'bg-gradient-to-r from-emerald-600 to-cyan-600',
    activeTab: 'bg-emerald-700 text-white shadow-xs',
    cardBorder: 'border-emerald-200/80 hover:border-emerald-400',
    headerBg: 'bg-emerald-50/50',
    labelText: 'text-emerald-700',
    itemBorder: 'border-emerald-100 hover:border-emerald-300 hover:bg-emerald-50/40',
    buttonTint: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
    actionBg: 'bg-emerald-700 hover:bg-emerald-800 text-white',
  },
  'voter-services': {
    topBar: 'bg-gradient-to-r from-indigo-600 to-blue-700',
    activeTab: 'bg-indigo-700 text-white shadow-xs',
    cardBorder: 'border-indigo-200/80 hover:border-indigo-400',
    headerBg: 'bg-indigo-50/50',
    labelText: 'text-indigo-700',
    itemBorder: 'border-indigo-100 hover:border-indigo-300 hover:bg-indigo-50/40',
    buttonTint: 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100',
    actionBg: 'bg-indigo-700 hover:bg-indigo-800 text-white',
  },
  'ration-services': {
    topBar: 'bg-gradient-to-r from-emerald-600 to-green-600',
    activeTab: 'bg-emerald-700 text-white shadow-xs',
    cardBorder: 'border-emerald-200/80 hover:border-emerald-400',
    headerBg: 'bg-emerald-50/50',
    labelText: 'text-emerald-700',
    itemBorder: 'border-emerald-100 hover:border-emerald-300 hover:bg-emerald-50/40',
    buttonTint: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
    actionBg: 'bg-emerald-700 hover:bg-emerald-800 text-white',
  },
  'passport-services': {
    topBar: 'bg-gradient-to-r from-indigo-800 to-slate-900',
    activeTab: 'bg-indigo-800 text-white shadow-xs',
    cardBorder: 'border-indigo-200/80 hover:border-indigo-400',
    headerBg: 'bg-indigo-50/50',
    labelText: 'text-indigo-800',
    itemBorder: 'border-indigo-100 hover:border-indigo-300 hover:bg-indigo-50/40',
    buttonTint: 'border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100',
    actionBg: 'bg-indigo-800 hover:bg-indigo-900 text-white',
  },
  'nalavariyam-services': {
    topBar: 'bg-gradient-to-r from-cyan-600 via-teal-600 to-amber-500',
    activeTab: 'bg-cyan-700 text-white shadow-xs',
    cardBorder: 'border-cyan-200/80 hover:border-cyan-400',
    headerBg: 'bg-cyan-50/50',
    labelText: 'text-cyan-800',
    itemBorder: 'border-cyan-100 hover:border-cyan-300 hover:bg-cyan-50/40',
    buttonTint: 'border-cyan-200 bg-cyan-50 text-cyan-900 hover:bg-cyan-100',
    actionBg: 'bg-cyan-700 hover:bg-cyan-800 text-white',
  },
  'epfo-services': {
    topBar: 'bg-gradient-to-r from-violet-600 to-indigo-700',
    activeTab: 'bg-violet-700 text-white shadow-xs',
    cardBorder: 'border-violet-200/80 hover:border-violet-400',
    headerBg: 'bg-violet-50/50',
    labelText: 'text-violet-700',
    itemBorder: 'border-violet-100 hover:border-violet-300 hover:bg-violet-50/40',
    buttonTint: 'border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100',
    actionBg: 'bg-violet-700 hover:bg-violet-800 text-white',
  },
  'patta-land': {
    topBar: 'bg-gradient-to-r from-rose-600 to-pink-600',
    activeTab: 'bg-rose-700 text-white shadow-xs',
    cardBorder: 'border-rose-200/80 hover:border-rose-400',
    headerBg: 'bg-rose-50/50',
    labelText: 'text-rose-700',
    itemBorder: 'border-rose-100 hover:border-rose-300 hover:bg-rose-50/40',
    buttonTint: 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100',
    actionBg: 'bg-rose-700 hover:bg-rose-800 text-white',
  },
  'fssai-services': {
    topBar: 'bg-gradient-to-r from-amber-600 to-red-600',
    activeTab: 'bg-amber-700 text-white shadow-xs',
    cardBorder: 'border-amber-200/80 hover:border-amber-400',
    headerBg: 'bg-amber-50/50',
    labelText: 'text-amber-800',
    itemBorder: 'border-amber-100 hover:border-amber-300 hover:bg-amber-50/40',
    buttonTint: 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100',
    actionBg: 'bg-amber-700 hover:bg-amber-800 text-white',
  },
  'pmfby-crop': {
    topBar: 'bg-gradient-to-r from-green-600 to-emerald-700',
    activeTab: 'bg-green-700 text-white shadow-xs',
    cardBorder: 'border-green-200/80 hover:border-green-400',
    headerBg: 'bg-green-50/50',
    labelText: 'text-green-700',
    itemBorder: 'border-green-100 hover:border-green-300 hover:bg-green-50/40',
    buttonTint: 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100',
    actionBg: 'bg-green-700 hover:bg-green-800 text-white',
  },
  'agristack-farmer': {
    topBar: 'bg-gradient-to-r from-lime-600 to-green-700',
    activeTab: 'bg-lime-700 text-white shadow-xs',
    cardBorder: 'border-lime-200/80 hover:border-lime-500',
    headerBg: 'bg-lime-50/60',
    labelText: 'text-lime-800',
    itemBorder: 'border-lime-100 hover:border-lime-300 hover:bg-lime-50/40',
    buttonTint: 'border-lime-300 bg-lime-50 text-lime-900 hover:bg-lime-100',
    actionBg: 'bg-lime-700 hover:bg-lime-800 text-white',
  },
  'health-insurance': {
    topBar: 'bg-gradient-to-r from-rose-600 via-red-600 to-indigo-700',
    activeTab: 'bg-rose-700 text-white shadow-xs',
    cardBorder: 'border-rose-200/80 hover:border-rose-400',
    headerBg: 'bg-rose-50/60',
    labelText: 'text-rose-700',
    itemBorder: 'border-rose-100 hover:border-rose-300 hover:bg-rose-50/40',
    buttonTint: 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100',
    actionBg: 'bg-rose-700 hover:bg-rose-800 text-white',
  },
  'utility-billing': {
    topBar: 'bg-gradient-to-r from-teal-600 to-cyan-600',
    activeTab: 'bg-teal-700 text-white shadow-xs',
    cardBorder: 'border-teal-200/80 hover:border-teal-400',
    headerBg: 'bg-teal-50/50',
    labelText: 'text-teal-700',
    itemBorder: 'border-teal-100 hover:border-teal-300 hover:bg-teal-50/40',
    buttonTint: 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100',
    actionBg: 'bg-teal-700 hover:bg-teal-800 text-white',
  },
  'exams-jobs': {
    topBar: 'bg-gradient-to-r from-amber-500 to-orange-500',
    activeTab: 'bg-amber-600 text-white shadow-xs',
    cardBorder: 'border-amber-200/80 hover:border-amber-400',
    headerBg: 'bg-amber-50/50',
    labelText: 'text-amber-700',
    itemBorder: 'border-amber-100 hover:border-amber-300 hover:bg-amber-50/40',
    buttonTint: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
    actionBg: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  'design-docs': {
    topBar: 'bg-gradient-to-r from-fuchsia-600 to-purple-600',
    activeTab: 'bg-fuchsia-700 text-white shadow-xs',
    cardBorder: 'border-fuchsia-200/80 hover:border-fuchsia-400',
    headerBg: 'bg-fuchsia-50/50',
    labelText: 'text-fuchsia-700',
    itemBorder: 'border-fuchsia-100 hover:border-fuchsia-300 hover:bg-fuchsia-50/40',
    buttonTint: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800 hover:bg-fuchsia-100',
    actionBg: 'bg-fuchsia-700 hover:bg-fuchsia-800 text-white',
  },
};

const FILTER_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All Services' },
  { id: 'esevai-certs', label: 'e-Sevai' },
  { id: 'pan-services', label: 'PAN Card' },
  { id: 'aadhaar-services', label: 'Aadhaar' },
  { id: 'aadhaar-atm', label: 'Aadhaar ATM' },
  { id: 'voter-services', label: 'Voter ID' },
  { id: 'ration-services', label: 'Ration Card' },
  { id: 'passport-services', label: 'Passport' },
  { id: 'nalavariyam-services', label: 'Nalavariyam' },
  { id: 'epfo-services', label: 'EPFO / PF' },
  { id: 'patta-land', label: 'Patta & Land' },
  { id: 'fssai-services', label: 'FSSAI' },
  { id: 'pmfby-crop', label: 'PMFBY Crop' },
  { id: 'agristack-farmer', label: 'AgriStack ID' },
  { id: 'health-insurance', label: 'PMJAY & CM Health' },
  { id: 'utility-billing', label: 'Bills & Recharges' },
  { id: 'exams-jobs', label: 'Exams & Jobs' },
  { id: 'design-docs', label: 'Docs & Design' },
];

function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function formatNowLabel(): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

interface ServicesSectionProps {
  onAddServiceToBill: (serviceName: string) => void;
  onAddCategoryToBill: (serviceNames: string[]) => void;
  onRequestService?: (serviceName: string) => void;
}

export function ServicesSection({
  onAddServiceToBill,
  onAddCategoryToBill,
  onRequestService,
}: ServicesSectionProps) {
  const {
    user,
    isShopOwner,
    isCustomer,
    isPhoneOtpCustomer,
    isMobileCustomer,
    mobileCustomer,
    customerProfile,
    openLoginModal,
  } = useShopAuth();
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [recentlyAdded, setRecentlyAdded] = useState<string | null>(null);
  const [activeModalId, setActiveModalId] = useState<ServiceCategory['id'] | null>(null);

  // Inline Quick Enquiry state inside Service Counter Modal (routes every enquiry live to Shop Owner)
  const [enquiryServiceName, setEnquiryServiceName] = useState<string | null>(null);
  const [enqName, setEnqName] = useState('');
  const [enqPhone, setEnqPhone] = useState('');
  const [enqVillage, setEnqVillage] = useState('');
  const [enqNotes, setEnqNotes] = useState('');
  const [enqError, setEnqError] = useState<string | null>(null);
  const [enqSubmitting, setEnqSubmitting] = useState(false);
  const [enqSentInfo, setEnqSentInfo] = useState<{
    serviceName: string;
    name: string;
    phone: string;
    notes: string;
  } | null>(null);

  const totalServicesCount = useMemo(
    () => SERVICE_CATEGORIES.reduce((sum, cat) => sum + cat.items.length, 0),
    []
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SERVICE_CATEGORIES.filter(
      (cat) => selectedCategory === 'all' || cat.id === selectedCategory
    )
      .map((cat) => {
        if (!q) return cat;
        const matchingItems = cat.items.filter(
          (item) =>
            item.toLowerCase().includes(q) ||
            cat.title.toLowerCase().includes(q) ||
            cat.subtitle.toLowerCase().includes(q)
        );
        return { ...cat, items: matchingItems };
      })
      .filter((cat) => cat.items.length > 0);
  }, [selectedCategory, searchQuery]);

  const activeModalCategory = useMemo(
    () => SERVICE_CATEGORIES.find((cat) => cat.id === activeModalId) ?? null,
    [activeModalId]
  );

  useEffect(() => {
    if (!activeModalId) {
      setEnquiryServiceName(null);
      setEnqError(null);
      setEnqSentInfo(null);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveModalId(null);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeModalId]);

  const handleQuickAdd = (serviceName: string) => {
    onAddServiceToBill(serviceName);
    setRecentlyAdded(serviceName);
    setTimeout(() => {
      setRecentlyAdded((curr) => (curr === serviceName ? null : curr));
    }, 1600);
  };

  const openInlineEnquiry = (serviceName: string) => {
    setEnquiryServiceName(serviceName);
    setEnqError(null);
    setEnqSentInfo(null);
    setEnqNotes('');
    if (customerProfile) {
      setEnqName(customerProfile.name);
      setEnqPhone(customerProfile.phone);
      setEnqVillage(customerProfile.village);
    } else if (mobileCustomer) {
      setEnqName(mobileCustomer.name);
      setEnqPhone(mobileCustomer.phone);
      setEnqVillage(mobileCustomer.village);
    } else if (user) {
      setEnqName(user.displayName ?? '');
      if (user.phoneNumber) {
        setEnqPhone(normalizeIndianPhone(user.phoneNumber));
      }
    }
  };

  const handleSubmitCounterEnquiry = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeModalCategory || !enquiryServiceName) return;

    const cleanName = enqName.trim();
    const cleanPhone = normalizeIndianPhone(enqPhone);

    if (cleanName.length < 2) {
      setEnqError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setEnqError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setEnqSubmitting(true);
    setEnqError(null);

    try {
      const id = `enq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const createdAt = formatNowLabel();
      const loginType =
        isMobileCustomer || isPhoneOtpCustomer
          ? 'mobile'
          : user
            ? 'google'
            : 'guest';
      const source =
        isMobileCustomer || isPhoneOtpCustomer
          ? 'Mobile Customer Portal'
          : user
            ? 'Google Customer Portal'
            : 'Service Counter';

      const payload = {
        id,
        customerName: cleanName,
        customerPhone: cleanPhone,
        village: enqVillage.trim(),
        serviceCategory: activeModalCategory.title,
        serviceName: enquiryServiceName,
        notes: enqNotes.trim(),
        source,
        loginType,
        customerUid: user?.uid ?? '',
        createdAt,
      } as const;

      await createServiceEnquiryInFirestore(payload);

      if (isMobileCustomer && mobileCustomer) {
        saveLocalMobileEnquiry(mobileCustomer.phone, {
          ...payload,
          status: 'Pending',
          createdAtMillis: Date.now(),
        });
      }

      setEnqSentInfo({
        serviceName: enquiryServiceName,
        name: cleanName,
        phone: cleanPhone,
        notes: enqNotes.trim(),
      });
      setEnqNotes('');
    } catch {
      setEnqError(
        'Could not send enquiry right now. Please try again or call our desk directly.'
      );
    } finally {
      setEnqSubmitting(false);
    }
  };

  return (
    <section
      id="services"
      className="border-b border-slate-200 bg-gradient-to-b from-white via-blue-50/20 to-amber-50/25 py-14 sm:py-20 print:hidden"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header + Search */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-blue-700">
              <span>Our Services</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span className="text-emerald-700 tabular-nums">
                {totalServicesCount} Services Across {SERVICE_CATEGORIES.length} Counters
              </span>
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Tap Any Service Counter to Explore &amp; Enquire
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Select Voter ID, EPFO, Aadhaar ATM, Patta &amp; Chitta, FSSAI, PMFBY Crop
              Insurance, AgriStack Farmer ID, Health Insurance, or any counter to send an
              enquiry directly to our shop desk.
            </p>
          </div>

          <div className="w-full shrink-0 lg:w-72">
            <label htmlFor="service-directory-search" className="sr-only">
              Search services
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-blue-600"
                aria-hidden="true"
              />
              <input
                id="service-directory-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Voter ID, EPFO, Patta, FSSAI, PMFBY..."
                className="block min-h-[44px] w-full rounded-lg border border-blue-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>
        </motion.div>

        {/* Category Filter Tabs */}
        <div
          role="group"
          aria-label="Filter services by category"
          className="mt-6 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-2xs"
        >
          {FILTER_TABS.map((tab) => {
            const isSelected = selectedCategory === tab.id;
            const activeBg =
              tab.id === 'all'
                ? 'bg-slate-900 shadow-xs'
                : CATEGORY_ACCENTS[tab.id]?.activeTab ?? 'bg-blue-700 shadow-xs';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`relative min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  isSelected
                    ? 'text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="servicesActiveFilter"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-lg ${activeBg}`}
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modern Logo-First Interactive Service Tiles */}
        {filteredCategories.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              No service matched &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="mt-3 inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Show All Services
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredCategories.map((category, idx) => {
              const accent = CATEGORY_ACCENTS[category.id];
              const showPhoto = Boolean(category.imageSrc) && !failedImages[category.id];
              const fullCategory =
                SERVICE_CATEGORIES.find((c) => c.id === category.id) ?? category;
              const previewHighlights = category.items.slice(0, 2).join(' · ');
              const remainingCount = Math.max(0, fullCategory.items.length - 2);

              return (
                <motion.div
                  key={category.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{
                    duration: 0.4,
                    delay: Math.min((idx % 3) * 0.05, 0.15),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -4 }}
                  className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-white text-left transition-shadow duration-200 hover:shadow-lg ${accent.cardBorder}`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveModalId(category.id)}
                    aria-label={`Open ${category.title} services`}
                    className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    {/* Top Vibrant Accent Bar */}
                    <div className={`h-1.5 w-full ${accent.topBar}`} aria-hidden="true" />

                    {/* Photo Banner or Custom Vector Artwork Banner */}
                    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-slate-200 bg-slate-100">
                      {showPhoto ? (
                        <img
                          src={category.imageSrc}
                          alt={category.imageAlt}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [category.id]: true }))
                          }
                          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]">
                          <ServiceBannerArtwork categoryId={category.id} />
                        </div>
                      )}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/55 via-slate-950/15 to-transparent"
                      />
                    </div>

                    {/* Floating Official-Style Service Logo / Emblem */}
                    <div className="relative z-10 -mt-7 ml-5 inline-flex rounded-2xl bg-white p-1.5 shadow-md ring-1 ring-slate-200/90 transition-transform duration-150 group-hover:scale-105">
                      <ServiceEmblem categoryId={category.id} size="md" />
                    </div>

                    {/* Crisp Concise Card Summary */}
                    <div className="px-5 pt-3 pb-4">
                      <p className="text-xs font-medium text-slate-500">
                        <span className={`font-bold tabular-nums ${accent.labelText}`}>
                          {category.index}.
                        </span>{' '}
                        <span aria-hidden="true" className="mx-1 text-slate-300">
                          ·
                        </span>{' '}
                        <span>{category.subtitle}</span>
                      </p>

                      <h3 className="font-display mt-1 text-lg font-bold text-slate-900 transition-colors group-hover:text-blue-800">
                        {category.title}
                      </h3>

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {previewHighlights}
                        {remainingCount > 0 && !searchQuery.trim()
                          ? ` & ${remainingCount} more services`
                          : ''}
                      </p>
                    </div>
                  </button>

                  {/* Card Action Footer */}
                  <div
                    className={`flex w-full items-center justify-between gap-2 border-t border-slate-100 px-5 py-3.5 ${accent.headerBg}`}
                  >
                    {isShopOwner ? (
                      <>
                        <a
                          href={category.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap hover:underline ${accent.labelText}`}
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{category.portalName}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setActiveModalId(category.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-700 hover:text-slate-950 whitespace-nowrap"
                        >
                          <span>{fullCategory.items.length} Services</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveModalId(category.id)}
                        className="flex w-full items-center justify-between gap-2 text-left"
                      >
                        <span className="text-xs font-semibold tabular-nums text-slate-600">
                          {fullCategory.items.length} Services
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap ${accent.labelText}`}
                        >
                          <span>Open Counter</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </span>
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modern Click-to-Open Interactive Service Detail Modal */}
      <AnimatePresence>
        {activeModalCategory && (
          <motion.div
            key="service-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => setActiveModalId(null)}
          >
            <motion.div
              key="service-modal-panel"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top Category Gradient Accent */}
              <div
                className={`h-2 w-full shrink-0 ${CATEGORY_ACCENTS[activeModalCategory.id].topBar}`}
                aria-hidden="true"
              />

              {/* Modal Header with Photo / Artwork + Bespoke Logo + Quick Close */}
              <div
                className={`relative shrink-0 border-b border-slate-200 px-5 py-5 sm:px-7 ${CATEGORY_ACCENTS[activeModalCategory.id].headerBg}`}
              >
                <button
                  type="button"
                  onClick={() => setActiveModalId(null)}
                  aria-label="Close service details"
                  className="absolute top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="flex flex-col gap-4 pr-12 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-4">
                    <div className="rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200">
                      <ServiceEmblem categoryId={activeModalCategory.id} size="lg" />
                    </div>
                    <div className="hidden h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:block">
                      {activeModalCategory.imageSrc &&
                      !failedImages[activeModalCategory.id] ? (
                        <img
                          src={activeModalCategory.imageSrc}
                          alt={activeModalCategory.imageAlt}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ServiceBannerArtwork
                          categoryId={activeModalCategory.id}
                          compact
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-600">
                      <span
                        className={`font-bold tabular-nums ${CATEGORY_ACCENTS[activeModalCategory.id].labelText}`}
                      >
                        {activeModalCategory.index}.
                      </span>
                      <span aria-hidden="true" className="mx-1.5 text-slate-300">
                        ·
                      </span>
                      <span>{activeModalCategory.subtitle}</span>
                      <span aria-hidden="true" className="mx-1.5 text-slate-300">
                        ·
                      </span>
                      <span className="tabular-nums">
                        {activeModalCategory.items.length} Services
                      </span>
                    </p>
                    <h3
                      id="service-modal-title"
                      className="font-display mt-1 text-xl font-bold text-slate-900 sm:text-2xl"
                    >
                      {activeModalCategory.title}
                    </h3>
                  </div>
                </div>

                {/* Quick Switch Between Service Counters Inside Modal */}
                <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
                  {SERVICE_CATEGORIES.map((cat) => {
                    const isCurrent = cat.id === activeModalCategory.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setActiveModalId(cat.id);
                          setEnquiryServiceName(null);
                          setEnqSentInfo(null);
                          setEnqError(null);
                        }}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isCurrent
                            ? `${CATEGORY_ACCENTS[cat.id].activeTab} border-transparent`
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{cat.index}.</span>
                        <span>
                          {cat.title
                            .replace(' Services', '')
                            .replace(' & Government Certificates', '')
                            .replace('Smart ', '')
                            .replace('TN ', '')
                            .replace(' (Welfare Board)', '')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Modal Body: Sub-Services Grid + Live Shop-Owner Enquiry Box */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-7">
                {!isShopOwner && enquiryServiceName && (
                  <div className="mb-5 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold tracking-wide text-blue-700 uppercase">
                          Direct Enquiry to AM Designs Shop Owner
                        </p>
                        <h4 className="font-display mt-0.5 text-base font-bold text-slate-900">
                          {enquiryServiceName}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEnquiryServiceName(null);
                          setEnqError(null);
                          setEnqSentInfo(null);
                        }}
                        aria-label="Close enquiry form"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-900"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {enqSentInfo ? (
                      <div
                        role="status"
                        className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950"
                      >
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2
                            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                            aria-hidden="true"
                          />
                          <div className="flex-1">
                            <p className="font-bold">
                              Enquiry sent directly to AM Designs Shop Counter!
                            </p>
                            <p className="mt-1 text-emerald-900">
                              We received your enquiry for{' '}
                              <strong>{enqSentInfo.serviceName}</strong> (Mobile:{' '}
                              <span className="tabular-nums">{enqSentInfo.phone}</span>).
                              Our shop owner will contact you shortly.
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <a
                                href={getWhatsAppUrl(
                                  `Hello AM Designs & Online Service Centre,\nName: ${enqSentInfo.name}\nMobile: ${enqSentInfo.phone}\nService: ${enqSentInfo.serviceName}${enqSentInfo.notes ? `\nDetails: ${enqSentInfo.notes}` : ''}`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                              >
                                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Also Message on WhatsApp</span>
                              </a>
                              {isCustomer && onRequestService && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveModalId(null);
                                    onRequestService(enqSentInfo.serviceName);
                                  }}
                                  className="inline-flex min-h-[38px] items-center rounded-lg border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50"
                                >
                                  View in My Portal
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitCounterEnquiry} noValidate className="mt-3">
                        {enqError && (
                          <div
                            role="alert"
                            className="mb-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                          >
                            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{enqError}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label
                              htmlFor="counter-enq-name"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Your Name <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="counter-enq-name"
                              type="text"
                              value={enqName}
                              onChange={(e) => setEnqName(e.target.value)}
                              placeholder="e.g., Senthil Kumar"
                              className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="counter-enq-phone"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Mobile No. (10 digits) <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="counter-enq-phone"
                              type="tel"
                              inputMode="tel"
                              value={enqPhone}
                              onChange={(e) => setEnqPhone(e.target.value)}
                              placeholder="e.g., 9876543210"
                              className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="counter-enq-village"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Village / Area (Optional)
                            </label>
                            <input
                              id="counter-enq-village"
                              type="text"
                              value={enqVillage}
                              onChange={(e) => setEnqVillage(e.target.value)}
                              placeholder="e.g., Punalvasal"
                              className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="mt-3">
                          <label
                            htmlFor="counter-enq-notes"
                            className="block text-[11px] font-semibold text-slate-700"
                          >
                            Application / Survey No. / Requirement Notes (Optional)
                          </label>
                          <input
                            id="counter-enq-notes"
                            type="text"
                            value={enqNotes}
                            onChange={(e) => setEnqNotes(e.target.value)}
                            placeholder="e.g., New apply, renewal date check, or document details"
                            className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                          />
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="submit"
                            disabled={enqSubmitting}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {enqSubmitting ? 'Sending...' : 'Send Enquiry to Shop Owner'}
                            </span>
                          </button>

                          <a
                            href={getWhatsAppUrl(
                              `Hello AM Designs & Online Service Centre, I need help with "${enquiryServiceName}" (${activeModalCategory.title}).`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>WhatsApp Directly</span>
                          </a>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeModalCategory.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                  >
                    {activeModalCategory.items.map((item, idx) => {
                      const isAdded = recentlyAdded === item;
                      const isEnquiring = enquiryServiceName === item;
                      const itemNum = String(idx + 1).padStart(2, '0');
                      const portal = isShopOwner
                        ? getOfficialPortalForService(activeModalCategory.id, item)
                        : null;

                      return (
                        <div
                          key={item}
                          className={`flex items-center justify-between gap-3 rounded-xl border bg-white p-3.5 transition-colors ${
                            isEnquiring
                              ? 'border-blue-500 ring-2 ring-blue-100'
                              : CATEGORY_ACCENTS[activeModalCategory.id].itemBorder
                          }`}
                        >
                          {isShopOwner && portal ? (
                            <a
                              href={portal.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Open ${portal.label} for ${item}`}
                              className="group/link flex min-w-0 flex-1 items-start gap-3"
                            >
                              <span
                                className={`mt-0.5 text-xs font-bold tabular-nums shrink-0 ${CATEGORY_ACCENTS[activeModalCategory.id].labelText}`}
                              >
                                {itemNum}
                              </span>
                              <div className="min-w-0">
                                <span className="block text-sm font-semibold leading-snug text-slate-900 group-hover/link:text-blue-700 group-hover/link:underline">
                                  {item}
                                </span>
                                <span
                                  className={`mt-1 inline-flex items-center gap-1 text-[11px] font-bold ${CATEGORY_ACCENTS[activeModalCategory.id].labelText}`}
                                >
                                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>Open {portal.label}</span>
                                </span>
                              </div>
                            </a>
                          ) : (
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className={`text-xs font-bold tabular-nums shrink-0 ${CATEGORY_ACCENTS[activeModalCategory.id].labelText}`}
                              >
                                {itemNum}
                              </span>
                              <span className="text-sm font-medium leading-snug text-slate-900">
                                {item}
                              </span>
                            </div>
                          )}

                          {isShopOwner ? (
                            <button
                              type="button"
                              onClick={() => handleQuickAdd(item)}
                              aria-label={`Add ${item} to printable bill`}
                              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                isAdded
                                  ? 'border-emerald-700 bg-emerald-600 text-white'
                                  : CATEGORY_ACCENTS[activeModalCategory.id].buttonTint
                              }`}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Bill</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openInlineEnquiry(item)}
                              aria-label={`Enquire about ${item}`}
                              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                isEnquiring
                                  ? 'border-blue-700 bg-blue-700 text-white'
                                  : CATEGORY_ACCENTS[activeModalCategory.id].buttonTint
                              }`}
                            >
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isCustomer ? 'Request' : 'Enquire'}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Modal Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:px-7">
                <div className="flex flex-wrap items-center gap-2.5">
                  {isShopOwner ? (
                    <>
                      <a
                        href={activeModalCategory.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${CATEGORY_ACCENTS[activeModalCategory.id].actionBg}`}
                      >
                        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Open {activeModalCategory.portalName}</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          onAddCategoryToBill(activeModalCategory.items);
                          setActiveModalId(null);
                        }}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${CATEGORY_ACCENTS[activeModalCategory.id].buttonTint}`}
                      >
                        <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Add All {activeModalCategory.items.length} to Bill</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openInlineEnquiry(activeModalCategory.title)}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${CATEGORY_ACCENTS[activeModalCategory.id].actionBg}`}
                      >
                        <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Send Counter Enquiry</span>
                      </button>

                      <a
                        href={getWhatsAppUrl(
                          `Hello AM Designs & Online Service Centre, I need help with ${activeModalCategory.title}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>WhatsApp</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </a>

                      {!isCustomer && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveModalId(null);
                            openLoginModal('customer');
                          }}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-blue-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-blue-800 transition-colors hover:bg-blue-50 whitespace-nowrap shrink-0"
                        >
                          <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Customer Login</span>
                        </button>
                      )}
                    </>
                  )}

                  <a
                    href={BUSINESS_INFO.phones[0].telHref}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    <Phone className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">{BUSINESS_INFO.phones[0].display}</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveModalId(null)}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
