import type { ServiceCategory } from '../data/businessData';

interface ServiceEmblemProps {
  categoryId: ServiceCategory['id'];
  size?: 'sm' | 'md' | 'lg';
}

export function ServiceEmblem({ categoryId, size = 'md' }: ServiceEmblemProps) {
  const boxSize =
    size === 'lg'
      ? 'h-14 w-14 rounded-2xl'
      : size === 'sm'
        ? 'h-9 w-9 rounded-xl'
        : 'h-12 w-12 rounded-xl';

  const svgSize =
    size === 'lg' ? 'h-9 w-9' : size === 'sm' ? 'h-5 w-5' : 'h-7 w-7';

  switch (categoryId) {
    // 01. Tamil Nadu e-Sevai Temple / Digital Citizen Emblem
    case 'esevai-certs':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path d="M18 4L22 10H14L18 4Z" fill="#FCD34D" />
            <rect
              x="11"
              y="11"
              width="14"
              height="3.5"
              rx="1"
              fill="#FFFFFF"
              fillOpacity="0.95"
            />
            <rect
              x="9"
              y="16"
              width="18"
              height="3.5"
              rx="1"
              fill="#FFFFFF"
              fillOpacity="0.9"
            />
            <path
              d="M7 21H29V29C29 30.1046 28.1046 31 27 31H9C7.89543 31 7 30.1046 7 29V21Z"
              fill="#FFFFFF"
              fillOpacity="0.2"
              stroke="#FFFFFF"
              strokeWidth="1.6"
            />
            <path
              d="M15 31V24.5C15 23.6716 15.6716 23 16.5 23H19.5C20.3284 23 21 23.6716 21 24.5V31"
              fill="#FCD34D"
            />
          </svg>
        </div>
      );

    // 02. PAN Card Royal Blue & Gold Shield / Card Emblem
    case 'pan-services':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-sky-600 to-blue-800 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <rect
              x="4"
              y="8"
              width="28"
              height="20"
              rx="3"
              fill="#E0F2FE"
              fillOpacity="0.22"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
            <rect x="7.5" y="13" width="7" height="9" rx="1.2" fill="#FBBF24" />
            <path
              d="M17.5 13.5H28"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M17.5 18H25.5"
              stroke="#BAE6FD"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M17.5 22.5H23"
              stroke="#BAE6FD"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    // 03. Aadhaar Sunburst & Fingerprint Identity Logo
    case 'aadhaar-services':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-orange-50 to-amber-50 ring-1 ring-orange-200 shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path
              d="M7 22C7 15.9249 11.9249 11 18 11C24.0751 11 29 15.9249 29 22"
              stroke="#F59E0B"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M18 4.5V7.5" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />
            <path
              d="M9.5 8.5L11.5 10.5"
              stroke="#F59E0B"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M26.5 8.5L24.5 10.5"
              stroke="#F59E0B"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M5 16.5L8 17.5"
              stroke="#EA580C"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M31 16.5L28 17.5"
              stroke="#EA580C"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M13 24.5C13 21.7386 15.2386 19.5 18 19.5C20.7614 19.5 23 21.7386 23 24.5"
              stroke="#DC2626"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M15.8 25.2C15.8 23.985 16.785 23 18 23C19.215 23 20.2 23.985 20.2 25.2V28"
              stroke="#DC2626"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path d="M10 29H26" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>
      );

    // 04. Aadhaar ATM (AePS Biometric + Cash)
    case 'aadhaar-atm':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-emerald-600 to-cyan-700 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <rect
              x="5"
              y="7"
              width="26"
              height="22"
              rx="3.5"
              fill="#FFFFFF"
              fillOpacity="0.16"
              stroke="#FFFFFF"
              strokeWidth="1.7"
            />
            <path
              d="M13 13.5H21"
              stroke="#FDE047"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M13 17.2H20"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M14.5 13.5C17.5 13.5 19.5 15 19.5 17C19.5 19.2 17.2 20.5 14 20.5L19.5 25.5"
              stroke="#FDE047"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="25.5" cy="21" r="2.2" fill="#A7F3D0" />
          </svg>
        </div>
      );

    // 05. Voter ID (EPIC Ballot Box + Verified Card)
    case 'voter-services':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-indigo-600 to-blue-700 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <rect
              x="6"
              y="14"
              width="24"
              height="16"
              rx="2.5"
              fill="#FFFFFF"
              fillOpacity="0.18"
              stroke="#FFFFFF"
              strokeWidth="1.7"
            />
            <path
              d="M12 14L15 6H25L22 14"
              fill="#FDE047"
              fillOpacity="0.95"
              stroke="#FFFFFF"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M14.5 22L17 24.5L22 19"
              stroke="#FDE047"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );

    // 06. Smart Ration Card (TNPDS Emerald Household + Grain Emblem)
    case 'ration-services':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <rect
              x="5"
              y="7"
              width="26"
              height="22"
              rx="3"
              fill="#ECFDF5"
              fillOpacity="0.18"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
            <circle cx="13.5" cy="14.5" r="2.2" fill="#FDE047" />
            <path
              d="M9.5 22C9.5 19.7909 11.2909 18 13.5 18C15.7091 18 17.5 19.7909 17.5 22"
              fill="#FFFFFF"
            />
            <circle cx="22.5" cy="15.5" r="1.9" fill="#FFFFFF" />
            <path
              d="M19.2 22C19.2 20.1775 20.6775 18.7 22.5 18.7C24.3225 18.7 25.8 20.1775 25.8 22"
              fill="#A7F3D0"
            />
            <rect x="8.5" y="24.2" width="19" height="1.8" rx="0.9" fill="#FDE047" />
          </svg>
        </div>
      );

    // 07. Passport Seva Navy & Gold Globe Crest
    case 'passport-services':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-indigo-900 to-blue-950 text-amber-300 shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <rect
              x="7.5"
              y="4.5"
              width="21"
              height="27"
              rx="2.5"
              fill="#1E3A8A"
              stroke="#FCD34D"
              strokeWidth="1.7"
            />
            <circle cx="18" cy="16.5" r="5.5" stroke="#FCD34D" strokeWidth="1.5" />
            <ellipse
              cx="18"
              cy="16.5"
              rx="2.5"
              ry="5.5"
              stroke="#FCD34D"
              strokeWidth="1.2"
            />
            <path d="M12.5 16.5H23.5" stroke="#FCD34D" strokeWidth="1.2" />
            <path
              d="M13 26.5H23"
              stroke="#FDE68A"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    // 08. TN Nalavariyam (Workers & Social Welfare Emblem)
    case 'nalavariyam-services':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-cyan-600 to-teal-700 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path
              d="M18 4.5L29 8.8V16.8C29 23.8 24.2 29.4 18 31.5C11.8 29.4 7 23.8 7 16.8V8.8L18 4.5Z"
              fill="#FFFFFF"
              fillOpacity="0.18"
              stroke="#FFFFFF"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path
              d="M11.5 18.5C11.5 14.9101 14.4101 12 18 12C21.5899 12 24.5 14.9101 24.5 18.5H11.5Z"
              fill="#FACC15"
            />
            <path d="M18 10.5V13.5" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M9.5 19H26.5" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
            <path
              d="M12.5 23.5C14 25.5 16 26.5 18 26.5C20 26.5 22 25.5 23.5 23.5"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    // 09. EPFO & PF Services (Provident Vault + Passbook)
    case 'epfo-services':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-violet-600 to-indigo-800 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path
              d="M18 5L29 10.5V12.5H7V10.5L18 5Z"
              fill="#FDE047"
            />
            <rect x="9" y="14.5" width="3.2" height="11" rx="1" fill="#FFFFFF" />
            <rect x="16.4" y="14.5" width="3.2" height="11" rx="1" fill="#FFFFFF" />
            <rect x="23.8" y="14.5" width="3.2" height="11" rx="1" fill="#FFFFFF" />
            <rect x="6" y="27" width="24" height="3.2" rx="1.2" fill="#C4B5FD" />
          </svg>
        </div>
      );

    // 10. Patta Transfer & Land e-Services (Survey Map + Parcel Pin)
    case 'patta-land':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-rose-600 to-pink-700 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path
              d="M6 10L14 7L22 10L30 7V26L22 29L14 26L6 29V10Z"
              fill="#FFFFFF"
              fillOpacity="0.2"
              stroke="#FFFFFF"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path d="M14 7V26" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.7" />
            <path d="M22 10V29" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.7" />
            <circle cx="22" cy="16" r="3" fill="#FDE047" />
          </svg>
        </div>
      );

    // 11. FSSAI Food License (Leaf + Safety Shield)
    case 'fssai-services':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-amber-600 to-red-600 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path
              d="M18 5L28 9.2V17.5C28 24 23.8 29 18 31C12.2 29 8 24 8 17.5V9.2L18 5Z"
              fill="#FFFFFF"
              fillOpacity="0.18"
              stroke="#FFFFFF"
              strokeWidth="1.7"
            />
            <path
              d="M13 21.5C13 15.8 17.5 12 23 12C23 17.5 19.2 22 13 21.5Z"
              fill="#FDE047"
            />
            <path
              d="M13 23.5L17 19"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    // 12. PMFBY Crop Insurance (Shield + Paddy Stalk)
    case 'pmfby-crop':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-green-600 to-emerald-800 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path
              d="M18 5L28.5 9V17C28.5 23.5 24 28.8 18 31C12 28.8 7.5 23.5 7.5 17V9L18 5Z"
              fill="#FFFFFF"
              fillOpacity="0.18"
              stroke="#FFFFFF"
              strokeWidth="1.7"
            />
            <path d="M18 11V25" stroke="#FDE047" strokeWidth="2.1" strokeLinecap="round" />
            <path
              d="M18 15C15 14.5 13 13 13 11C15.5 11.2 17.5 12.6 18 15Z"
              fill="#FDE047"
            />
            <path
              d="M18 15C21 14.5 23 13 23 11C20.5 11.2 18.5 12.6 18 15Z"
              fill="#A7F3D0"
            />
            <path
              d="M18 20.5C15 20 13 18.5 13 16.5C15.5 16.7 17.5 18.1 18 20.5Z"
              fill="#A7F3D0"
            />
            <path
              d="M18 20.5C21 20 23 18.5 23 16.5C20.5 16.7 18.5 18.1 18 20.5Z"
              fill="#FDE047"
            />
          </svg>
        </div>
      );

    // 13. AgriStack Farmer ID (Digital Farmer Card + Sprout)
    case 'agristack-farmer':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-lime-600 to-green-700 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <rect
              x="5"
              y="8"
              width="26"
              height="20"
              rx="3"
              fill="#FFFFFF"
              fillOpacity="0.18"
              stroke="#FFFFFF"
              strokeWidth="1.7"
            />
            <path d="M12 23V16" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
            <path
              d="M12 16.5C9.5 16.2 8.2 14.6 8.5 12.4C10.8 12.4 12.2 14 12 16.5Z"
              fill="#FEF08A"
            />
            <path
              d="M12 16.5C14.5 16.2 15.8 14.6 15.5 12.4C13.2 12.4 11.8 14 12 16.5Z"
              fill="#BEF264"
            />
            <path
              d="M19 14.5H27.5"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M19 19H26"
              stroke="#ECFCCB"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M19 23.2H24"
              stroke="#ECFCCB"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    // 14. PMJAY & CM Health Insurance (Medical Shield + Cross)
    case 'health-insurance':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-rose-600 to-red-700 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path
              d="M18 5L28.5 9.2V17.5C28.5 24 24 29 18 31C12 29 7.5 24 7.5 17.5V9.2L18 5Z"
              fill="#FFFFFF"
              fillOpacity="0.18"
              stroke="#FFFFFF"
              strokeWidth="1.7"
            />
            <path
              d="M16 12H20V16H24V20H20V24H16V20H12V16H16V12Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      );

    // 15. Utility Bills & Recharges Emblem
    case 'utility-billing':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-teal-600 to-cyan-600 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path
              d="M9 6H27V29.5L23.5 27.5L20 29.5L16.5 27.5L13 29.5L9 27.5V6Z"
              fill="#FFFFFF"
              fillOpacity="0.2"
              stroke="#FFFFFF"
              strokeWidth="1.7"
            />
            <path
              d="M19.5 10.5L14 18H18L16.5 24.5L22 17H18L19.5 10.5Z"
              fill="#FDE047"
            />
          </svg>
        </div>
      );

    // 16. Exams, Admissions & Jobs Emblem
    case 'exams-jobs':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <path
              d="M18 7L31 13.5L18 20L5 13.5L18 7Z"
              fill="#FFFFFF"
              fillOpacity="0.95"
            />
            <path
              d="M10.5 17.5V23.5C10.5 25.5 13.8 28 18 28C22.2 28 25.5 25.5 25.5 23.5V17.5"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path d="M29 14.5V22.5" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      );

    // 17. Documents, Tickets & Design CMYK Studio Emblem
    case 'design-docs':
      return (
        <div
          className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-fuchsia-600 to-purple-700 text-white shadow-sm ${boxSize}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" fill="none" className={svgSize}>
            <circle cx="13" cy="14" r="5" fill="#22D3EE" fillOpacity="0.9" />
            <circle cx="23" cy="14" r="5" fill="#F472B6" fillOpacity="0.9" />
            <circle cx="18" cy="22" r="5" fill="#FACC15" fillOpacity="0.95" />
            <circle cx="18" cy="17" r="2.2" fill="#FFFFFF" />
          </svg>
        </div>
      );
  }
}

export function ServiceBannerArtwork({
  categoryId,
  compact = false,
}: {
  categoryId: ServiceCategory['id'];
  compact?: boolean;
}) {
  if (categoryId === 'agristack-farmer') {
    return (
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-lime-900 via-emerald-800 to-green-950"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 400 250"
          className="h-full w-full object-cover"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="agriSky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#14532d" />
              <stop offset="55%" stopColor="#166534" />
              <stop offset="100%" stopColor="#365314" />
            </linearGradient>
            <linearGradient id="agriCard" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#ecfccb" />
            </linearGradient>
          </defs>
          <rect width="400" height="250" fill="url(#agriSky)" />
          <circle cx="330" cy="48" r="54" fill="#bef264" fillOpacity="0.16" />
          <path
            d="M0 185 Q110 145 220 175 T400 160 L400 250 L0 250 Z"
            fill="#65a30d"
            fillOpacity="0.55"
          />
          <path
            d="M0 205 Q140 175 270 198 T400 190 L400 250 L0 250 Z"
            fill="#84cc16"
            fillOpacity="0.45"
          />
          {!compact && (
            <>
              <rect
                x="70"
                y="46"
                width="260"
                height="148"
                rx="16"
                fill="url(#agriCard)"
                stroke="#d9f99d"
                strokeWidth="2.5"
              />
              <rect x="70" y="46" width="260" height="32" rx="16" fill="#3f6212" />
              <rect x="70" y="64" width="260" height="14" fill="#3f6212" />
              <circle cx="114" cy="126" r="24" fill="#dcfce7" stroke="#16a34a" strokeWidth="2" />
              <path d="M114 140 V115" stroke="#15803d" strokeWidth="3" strokeLinecap="round" />
              <path
                d="M114 122 C104 121 99 115 101 107 C110 107 115 113 114 122Z"
                fill="#22c55e"
              />
              <path
                d="M114 122 C124 121 129 115 127 107 C118 107 113 113 114 122Z"
                fill="#84cc16"
              />
              <rect x="152" y="102" width="144" height="11" rx="5.5" fill="#1e293b" />
              <rect x="152" y="122" width="112" height="8" rx="4" fill="#64748b" />
              <rect x="152" y="138" width="90" height="8" rx="4" fill="#94a3b8" />
              <rect x="152" y="158" width="72" height="20" rx="6" fill="#16a34a" />
            </>
          )}
        </svg>
      </div>
    );
  }

  if (categoryId === 'health-insurance') {
    return (
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-rose-900 via-red-800 to-indigo-950"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 400 250"
          className="h-full w-full object-cover"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="healthBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#881337" />
              <stop offset="55%" stopColor="#9f1239" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </linearGradient>
            <linearGradient id="healthCard" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#fff1f2" />
            </linearGradient>
          </defs>
          <rect width="400" height="250" fill="url(#healthBg)" />
          <circle cx="80" cy="45" r="70" fill="#fb7185" fillOpacity="0.16" />
          <circle cx="340" cy="210" r="85" fill="#818cf8" fillOpacity="0.18" />
          {!compact && (
            <>
              <rect
                x="68"
                y="46"
                width="264"
                height="152"
                rx="16"
                fill="url(#healthCard)"
                stroke="#fecdd3"
                strokeWidth="2.5"
              />
              <rect x="68" y="46" width="264" height="34" rx="16" fill="#be123c" />
              <rect x="68" y="64" width="264" height="16" fill="#be123c" />
              <circle cx="118" cy="134" r="28" fill="#ffe4e6" stroke="#e11d48" strokeWidth="2" />
              <path
                d="M113 119 H123 V129 H133 V139 H123 V149 H113 V139 H103 V129 H113 Z"
                fill="#e11d48"
              />
              <rect x="160" y="102" width="140" height="11" rx="5.5" fill="#0f172a" />
              <rect x="160" y="122" width="118" height="8" rx="4" fill="#64748b" />
              <rect x="160" y="138" width="94" height="8" rx="4" fill="#94a3b8" />
              <rect x="160" y="158" width="84" height="22" rx="6" fill="#059669" />
              <rect x="252" y="158" width="48" height="22" rx="6" fill="#f59e0b" />
            </>
          )}
        </svg>
      </div>
    );
  }

  return (
    <div
      className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-blue-50 p-4"
      aria-hidden="true"
    >
      <ServiceEmblem categoryId={categoryId} size={compact ? 'md' : 'lg'} />
    </div>
  );
}
