import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Instagram,
  MapPin,
  Megaphone,
  MessageCircle,
  Navigation,
  Phone,
  Send,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import {
  BUSINESS_INFO,
  getWhatsAppUrl,
  REVIEW_SERVICE_OPTIONS,
} from '../data/businessData';
import {
  createServiceEnquiryInFirestore,
  saveLocalMobileEnquiry,
} from '../utils/customerAccounts';
import { LocationMap } from './LocationMap';

interface FormValues {
  name: string;
  phone: string;
  service: string;
  message: string;
}

interface FormErrors {
  name?: string;
  phone?: string;
  service?: string;
  message?: string;
}

function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function validateForm(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  const trimmedName = values.name.trim();
  const normalizedPhone = normalizeIndianPhone(values.phone);
  const trimmedMessage = values.message.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Please enter your full name (at least 2 characters).';
  }

  if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
    errors.phone = 'Please enter a valid 10-digit Indian mobile number.';
  }

  if (!values.service) {
    errors.service = 'Please select the service you need.';
  }

  if (trimmedMessage.length < 10) {
    errors.message =
      'Please share a brief note about your requirement (at least 10 characters).';
  }

  return errors;
}

export function ContactSection() {
  const {
    user,
    isPhoneOtpCustomer,
    isMobileCustomer,
    mobileCustomer,
    customerProfile,
  } = useShopAuth();
  const [values, setValues] = useState<FormValues>({
    name: '',
    phone: '',
    service: REVIEW_SERVICE_OPTIONS[0],
    message: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<FormValues | null>(null);

  useEffect(() => {
    const activeName = customerProfile?.name || mobileCustomer?.name || '';
    const fallbackOtpPhone = user?.phoneNumber
      ? normalizeIndianPhone(user.phoneNumber)
      : '';
    const activePhone =
      customerProfile?.phone || mobileCustomer?.phone || fallbackOtpPhone;
    if (!activeName && !activePhone) return;
    setValues((prev) => ({
      ...prev,
      name: prev.name || activeName,
      phone: prev.phone || activePhone,
    }));
  }, [customerProfile, mobileCustomer, user?.phoneNumber]);

  const handleChange = (field: keyof FormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) {
      setSubmitError(null);
    }
  };

  const persistContactEnquiry = async (cleaned: FormValues) => {
    const createdAt = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    const payload = {
      id: `enq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      customerName: cleaned.name,
      customerPhone: cleaned.phone,
      village: customerProfile?.village || mobileCustomer?.village || '',
      serviceCategory: cleaned.service,
      serviceName: cleaned.service,
      notes: cleaned.message,
      source: 'Contact Form',
      loginType:
        isMobileCustomer || isPhoneOtpCustomer
          ? 'mobile'
          : user
            ? 'google'
            : 'guest',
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
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const validationErrors = validateForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmittedSummary(null);
      return;
    }

    const cleanedPhone = normalizeIndianPhone(values.phone);
    const cleanedSubmission: FormValues = {
      name: values.name.trim(),
      phone: cleanedPhone,
      service: values.service,
      message: values.message.trim(),
    };

    setSubmitting(true);
    setSubmitError(null);
    try {
      await persistContactEnquiry(cleanedSubmission);
      setErrors({});
      setSubmittedSummary(cleanedSubmission);
      setValues({
        name: customerProfile?.name || mobileCustomer?.name || '',
        phone: customerProfile?.phone || mobileCustomer?.phone || '',
        service: REVIEW_SERVICE_OPTIONS[0],
        message: '',
      });
    } catch {
      setSubmitError(
        'Could not send enquiry to shop right now. Please try WhatsApp or call us directly.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const buildWhatsAppMessageFromForm = (data: FormValues) =>
    `Hello AM Designs & Online Service Centre,\nName: ${data.name}\nMobile: ${data.phone}\nService: ${data.service}\nDetails: ${data.message}`;

  const handleSendWhatsAppEnquiry = (e: MouseEvent<HTMLAnchorElement>) => {
    const validationErrors = validateForm(values);
    if (Object.keys(validationErrors).length > 0) {
      e.preventDefault();
      setErrors(validationErrors);
      setSubmittedSummary(null);
      return;
    }
    const cleanedSubmission: FormValues = {
      name: values.name.trim(),
      phone: normalizeIndianPhone(values.phone),
      service: values.service,
      message: values.message.trim(),
    };
    void persistContactEnquiry(cleanedSubmission).catch(() => {
      // Non-blocking fallback when launching WhatsApp directly
    });
  };

  const liveWhatsAppHref = getWhatsAppUrl(
    buildWhatsAppMessageFromForm({
      name: values.name.trim() || 'Customer',
      phone: normalizeIndianPhone(values.phone) || 'Not provided',
      service: values.service,
      message: values.message.trim() || 'Enquiry from website',
    })
  );

  return (
    <section
      id="contact"
      className="bg-gradient-to-b from-white via-blue-50/30 to-emerald-50/30 py-16 sm:py-20 print:hidden"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl"
        >
          <p className="text-xs font-semibold tracking-wide text-blue-700">
            <span>Contact &amp; Location</span>
            <span aria-hidden="true" className="mx-2 text-slate-300">
              ·
            </span>
            <span className="text-teal-700">Punalvasal, Thanjavur</span>
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
            Visit Our Centre, Call Directly, or Send an Enquiry
          </h2>
          <p className="mt-2.5 text-base text-slate-600">
            Call either of our direct numbers, join our official updates channel, or use
            the quick enquiry form below.
          </p>
        </motion.div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Direct Contact + Official Channels + Map */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col gap-6 lg:col-span-6"
          >
            <div className="overflow-hidden rounded-2xl border border-blue-200/80 bg-white shadow-xs">
              <div
                className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-emerald-500 to-rose-500"
                aria-hidden="true"
              />
              <div className="p-6">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Direct Contact &amp; Official Channels
                </h3>

                <div className="mt-5 space-y-5">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white">
                      <MapPin className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">Centre Address</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {BUSINESS_INFO.name}
                      </p>
                      <p className="text-sm text-slate-600">{BUSINESS_INFO.location}</p>
                      <a
                        href={BUSINESS_INFO.mapsDirectionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                      >
                        <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Open Directions in Google Maps</span>
                      </a>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
                    {BUSINESS_INFO.phones.map((phone, index) => (
                      <div
                        key={phone.raw}
                        className="flex flex-col justify-between rounded-xl border border-blue-100 bg-blue-50/40 p-4"
                      >
                        <div>
                          <p className="text-xs font-medium text-slate-500">
                            {phone.label}
                          </p>
                          <a
                            href={phone.telHref}
                            className="mt-1 block font-display text-lg font-bold tabular-nums text-slate-900 transition-colors hover:text-blue-700"
                          >
                            {phone.display}
                          </a>
                        </div>
                        <div className="mt-3 flex items-center gap-2">
                          <a
                            href={phone.telHref}
                            className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                          >
                            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Call</span>
                          </a>
                          <a
                            href={getWhatsAppUrl(undefined, index as 0 | 1)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-md border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 whitespace-nowrap"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Official WhatsApp Community Channel & Instagram ID */}
                  <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
                    <a
                      href={BUSINESS_INFO.whatsappChannelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start gap-3 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/70 p-4 transition-colors hover:border-emerald-400"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
                        <Megaphone className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-emerald-800">
                          WhatsApp Channel
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          Exam, scheme &amp; studio alerts
                        </p>
                        <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-emerald-800 group-hover:underline">
                          <span>Join Channel</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </a>

                    <a
                      href={BUSINESS_INFO.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start gap-3 rounded-xl border border-rose-200 bg-gradient-to-br from-rose-50 via-pink-50/70 to-amber-50/60 p-4 transition-colors hover:border-rose-400"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-tr from-amber-500 via-rose-600 to-purple-600 text-white">
                        <Instagram className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-rose-800">Instagram</p>
                        <p className="mt-0.5 truncate text-xs font-medium text-slate-700">
                          {BUSINESS_INFO.instagramHandle}
                        </p>
                        <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-rose-800 group-hover:underline">
                          <span>Follow Profile</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1">
              <LocationMap />
            </div>
          </motion.div>

          {/* Right Column: Validated Enquiry Form */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="h-full rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
              <h3 className="font-display text-xl font-bold text-slate-900">
                Request a Service or Quote
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Share your requirement below and send it straight to our WhatsApp desk.
              </p>

              {submitError && (
                <div
                  role="alert"
                  className="mt-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              )}

              {submittedSummary && (
                <div
                  role="status"
                  className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <div className="flex-1 text-sm">
                      <p className="font-semibold">
                        Enquiry sent straight to AM Designs Shop Counter!
                      </p>
                      <p className="mt-1 text-emerald-900">
                        Thank you, <strong>{submittedSummary.name}</strong>. Our shop
                        owner has received your enquiry. You can also message on WhatsApp
                        or call{' '}
                        <a
                          href={BUSINESS_INFO.phones[0].telHref}
                          className="font-semibold underline tabular-nums"
                        >
                          {BUSINESS_INFO.phones[0].display}
                        </a>
                        .
                      </p>
                      <div className="mt-3">
                        <a
                          href={getWhatsAppUrl(
                            buildWhatsAppMessageFromForm(submittedSummary)
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Send on WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="enquiry-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="enquiry-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={values.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'enquiry-name-error' : undefined}
                    placeholder="Enter your full name"
                    className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                      errors.name
                        ? 'border-red-500 focus:ring-red-200'
                        : 'border-slate-300 focus:border-blue-700 focus:ring-blue-100'
                    }`}
                  />
                  {errors.name && (
                    <p
                      id="enquiry-name-error"
                      role="alert"
                      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.name}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="enquiry-phone"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Mobile Number (10 digits) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="enquiry-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={values.phone}
                    onChange={(e) => handleChange('phone', e.target.value)}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? 'enquiry-phone-error' : undefined}
                    placeholder="e.g., 9876543210"
                    className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                      errors.phone
                        ? 'border-red-500 focus:ring-red-200'
                        : 'border-slate-300 focus:border-blue-700 focus:ring-blue-100'
                    }`}
                  />
                  {errors.phone && (
                    <p
                      id="enquiry-phone-error"
                      role="alert"
                      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.phone}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="enquiry-service"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Service Needed <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="enquiry-service"
                    name="service"
                    value={values.service}
                    onChange={(e) => handleChange('service', e.target.value)}
                    aria-invalid={Boolean(errors.service)}
                    aria-describedby={errors.service ? 'enquiry-service-error' : undefined}
                    className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 ${
                      errors.service
                        ? 'border-red-500 focus:ring-red-200'
                        : 'border-slate-300 focus:border-blue-700 focus:ring-blue-100'
                    }`}
                  >
                    {REVIEW_SERVICE_OPTIONS.map((serviceOption) => (
                      <option key={serviceOption} value={serviceOption}>
                        {serviceOption}
                      </option>
                    ))}
                    <option value="General Enquiry">General Enquiry</option>
                  </select>
                  {errors.service && (
                    <p
                      id="enquiry-service-error"
                      role="alert"
                      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.service}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="enquiry-message"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Requirement Details <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="enquiry-message"
                    name="message"
                    rows={4}
                    value={values.message}
                    onChange={(e) => handleChange('message', e.target.value)}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? 'enquiry-message-error' : undefined}
                    placeholder="Briefly describe your online application, print quantity, or design need..."
                    className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                      errors.message
                        ? 'border-red-500 focus:ring-red-200'
                        : 'border-slate-300 focus:border-blue-700 focus:ring-blue-100'
                    }`}
                  />
                  {errors.message && (
                    <p
                      id="enquiry-message-error"
                      role="alert"
                      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.message}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{submitting ? 'Sending...' : 'Submit Enquiry'}</span>
                  </button>

                  <a
                    href={liveWhatsAppHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleSendWhatsAppEnquiry}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-emerald-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Send via WhatsApp</span>
                  </a>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
