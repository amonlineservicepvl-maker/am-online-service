import {
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  MessageCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { getWhatsAppUrl } from '../data/businessData';

interface ChecklistGroup {
  id: 'esevai' | 'pan-passport' | 'banking-pf' | 'land-farmer';
  tabLabel: string;
  heading: string;
  counterTip: string;
  requiredDocs: {
    title: string;
    detail: string;
  }[];
}

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Visit Counter or Send Photos on WhatsApp',
    description:
      'Walk into our Punalvasal desk or send clear photos of your documents first so we confirm eligibility before you queue.',
    accent: 'text-blue-700',
  },
  {
    number: '02',
    title: 'Live Accuracy Check & Form Submission',
    description:
      'Name spelling, Tamil/English address, Aadhaar mobile OTP, and photo sizing are checked live in front of you before final upload.',
    accent: 'text-teal-700',
  },
  {
    number: '03',
    title: 'Instant Acknowledgement, Receipt & Tracking',
    description:
      'Collect your printed acknowledgement slip immediately, plus WhatsApp updates once certificates, PAN, or smart cards arrive.',
    accent: 'text-rose-700',
  },
] as const;

const DOCUMENT_CHECKLISTS: ChecklistGroup[] = [
  {
    id: 'esevai',
    tabLabel: 'TN e-Sevai Certs',
    heading: 'Community, Income, Nativity & First Graduate Certificates',
    counterTip:
      'Make sure the mobile number linked to your Aadhaar card is active to receive e-Sevai OTP.',
    requiredDocs: [
      {
        title: 'Aadhaar Card (Original / Smart Card)',
        detail: 'Needed for applicant identity & mobile OTP authentication.',
      },
      {
        title: 'Family Smart Ration Card',
        detail: 'Used for household address and family member verification.',
      },
      {
        title: 'Passport Size Photo (2 Copies)',
        detail: 'Can also be taken instantly at our studio photo counter.',
      },
      {
        title: 'Transfer Certificate / Community Proof',
        detail: 'School TC, parent community cert, or salary/VAO proof for Income.',
      },
    ],
  },
  {
    id: 'pan-passport',
    tabLabel: 'PAN & Passport',
    heading: 'New PAN, Correction, Re-Print & Passport Seva Appointments',
    counterTip:
      'For PAN–Aadhaar linking and instant e-PAN, exact Date of Birth must match both documents.',
    requiredDocs: [
      {
        title: 'Aadhaar Card with Linked Mobile',
        detail: 'Mandatory for paperless e-KYC, OTP signature, and Passport Police check.',
      },
      {
        title: 'Birth / SSLC / Voter ID Proof',
        detail: 'Required for Passport DOB verification and PAN name/DOB correction.',
      },
      {
        title: 'Existing PAN Copy (If Correction)',
        detail: 'Bring damaged PAN photo or number for lost reprint / update.',
      },
      {
        title: 'Bank Passbook / Utility Address Proof',
        detail: 'Front page with photo and latest address stamp for Passport Seva.',
      },
    ],
  },
  {
    id: 'banking-pf',
    tabLabel: 'Aadhaar ATM & EPFO',
    heading: 'AEPS Cash Withdrawal, Money Transfer & PF Claims',
    counterTip:
      'Bring your UAN number and active Aadhaar-linked bank passbook for fast Form 19 / Form 31 PF claims.',
    requiredDocs: [
      {
        title: 'Aadhaar Number & Fingerprint Verification',
        detail: 'No ATM card needed for AEPS cash withdrawal or balance enquiry.',
      },
      {
        title: 'UAN Number & EPFO Password',
        detail: 'Required for PF passbook check, e-Nomination, and advance withdrawal.',
      },
      {
        title: 'Cancelled Cheque / Bank Passbook Photo',
        detail: 'Clear IFSC and account holder name printed on page for KYC upload.',
      },
      {
        title: 'Aadhaar-Linked Mobile Phone',
        detail: 'Needed to approve UAN Aadhaar OTP during PF claim submission.',
      },
    ],
  },
  {
    id: 'land-farmer',
    tabLabel: 'Land Patta & AgriStack',
    heading: 'Patta Chitta, FMB Sketch, EC & PM-KISAN / Farmer ID',
    counterTip:
      'Keep Survey Number and Sub-Division Number ready along with District, Taluk, and Revenue Village name.',
    requiredDocs: [
      {
        title: 'Old Patta / Sale Deed / Document No.',
        detail: 'Needed to fetch Encumbrance Certificate (EC), Chitta, and FMB map.',
      },
      {
        title: 'Survey & Sub-Division Numbers',
        detail: 'Ensures exact land parcel lookup on Tamil Nilam portal.',
      },
      {
        title: 'Farmer Aadhaar & Bank Passbook',
        detail: 'Required for AgriStack Farmer ID, PM-KISAN e-KYC & PMFBY crop cover.',
      },
      {
        title: 'Current Crop Sowing Details',
        detail: 'Samba / Kuruvai crop details for PMFBY seasonal crop insurance.',
      },
    ],
  },
];

export function ServiceWorkflowSection() {
  const [selectedGroupId, setSelectedGroupId] =
    useState<ChecklistGroup['id']>('esevai');

  const activeChecklist =
    DOCUMENT_CHECKLISTS.find((group) => group.id === selectedGroupId) ??
    DOCUMENT_CHECKLISTS[0];

  return (
    <section
      id="workflow"
      className="border-b border-slate-200 bg-white py-14 sm:py-18 print:hidden"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* How Our Punalvasal Counter Works (Editorial 3-Column Strip) */}
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-blue-700">
            <ClipboardList className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Before You Visit · Counter Guide</span>
          </p>
          <h2
            style={{ fontSize: 'clamp(1.65rem, 3vw, 2.35rem)' }}
            className="font-display mt-2 font-bold leading-tight tracking-tight text-slate-950 [text-wrap:balance]"
          >
            Fast 3-Step Counter Process &amp; Document Checklist
          </h2>
          <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-600">
            Save a second trip — review what to bring for common applications or message
            us first to double-check required originals.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 border-y border-slate-200 py-7 md:grid-cols-3">
          {WORKFLOW_STEPS.map((step, index) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.4,
                delay: index * 0.06,
                ease: [0.16, 1, 0.3, 1],
              }}
              className={`${
                index > 0 ? 'border-t border-slate-200 pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-6' : ''
              }`}
            >
              <span
                className={`font-display text-2xl font-bold tracking-tight tabular-nums ${step.accent}`}
              >
                {step.number}.
              </span>
              <h3 className="font-display mt-2 text-base font-bold text-slate-950">
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {step.description}
              </p>
            </motion.div>
          ))}
        </div>

        {/* Interactive Document Readiness Checklist */}
        <div className="mt-10 overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-blue-50/50 via-white to-teal-50/40 shadow-sm">
          <div className="border-b border-slate-200 bg-white px-5 py-5 sm:px-7">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2.5">
                <FileCheck2
                  className="h-5 w-5 shrink-0 text-blue-700"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-950">
                    Document Readiness Checklist
                  </h3>
                  <p className="text-xs text-slate-600">
                    Choose a service category to check required originals
                  </p>
                </div>
              </div>

              {/* Single-Line Interactive Segmented Filter Tabs */}
              <div
                role="tablist"
                aria-label="Document checklist categories"
                className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
              >
                {DOCUMENT_CHECKLISTS.map((group) => {
                  const active = group.id === selectedGroupId;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedGroupId(group.id)}
                      className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-gradient-to-r from-blue-700 to-indigo-700 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white hover:text-slate-950'
                      }`}
                    >
                      {group.tabLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-7">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h4 className="font-display text-base font-bold text-slate-950 sm:text-lg">
                  {activeChecklist.heading}
                </h4>
                <p className="mt-1 text-xs sm:text-sm font-medium text-blue-800">
                  Tip: {activeChecklist.counterTip}
                </p>
              </div>

              <a
                href={getWhatsAppUrl(
                  `Hello AM Designs, please confirm documents needed for ${activeChecklist.heading}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Confirm Docs on WhatsApp</span>
              </a>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {activeChecklist.requiredDocs.map((doc) => (
                <div
                  key={doc.title}
                  className="flex items-start gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs"
                >
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-slate-900">{doc.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      {doc.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
