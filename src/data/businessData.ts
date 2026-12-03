export interface ServiceCategory {
  id:
    | 'esevai-certs'
    | 'pan-services'
    | 'aadhaar-services'
    | 'aadhaar-atm'
    | 'voter-services'
    | 'ration-services'
    | 'passport-services'
    | 'nalavariyam-services'
    | 'epfo-services'
    | 'patta-land'
    | 'fssai-services'
    | 'pmfby-crop'
    | 'agristack-farmer'
    | 'health-insurance'
    | 'utility-billing'
    | 'exams-jobs'
    | 'design-docs';
  index: string;
  title: string;
  subtitle: string;
  portalName: string;
  portalUrl: string;
  imageSrc: string;
  imageAlt: string;
  items: string[];
}

export const BUSINESS_INFO = {
  name: 'AM Designs & Online Service Centre',
  shortName: 'AM Designs',
  location: 'Punalvasal, Thanjavur, Tamil Nadu, India',
  shortLocation: 'Punalvasal, Thanjavur',
  whatsappChannelUrl: 'https://whatsapp.com/channel/0029VbENItv1dAvwQuTDnG13',
  instagramHandle: '@amdesignsonlineservice',
  instagramUrl: 'https://www.instagram.com/amdesignsonlineservice/',
  phones: [
    {
      label: 'Primary Desk',
      display: '63743 42173',
      raw: '6374342173',
      telHref: 'tel:+916374342173',
      waNumber: '916374342173',
    },
    {
      label: 'Support Line',
      display: '80987 68727',
      raw: '8098768727',
      telHref: 'tel:+918098768727',
      waNumber: '918098768727',
    },
  ],
  mapsSearchUrl:
    'https://www.google.com/maps/search/?api=1&query=Punalvasal%2C+Thanjavur%2C+Tamil+Nadu%2C+India',
  mapsDirectionsUrl:
    'https://www.google.com/maps/dir/?api=1&destination=Punalvasal%2C+Thanjavur%2C+Tamil+Nadu%2C+India',
} as const;

export function getWhatsAppUrl(message?: string, phoneIndex: 0 | 1 = 0): string {
  const number = BUSINESS_INFO.phones[phoneIndex].waNumber;
  const text =
    message ??
    'Hello AM Designs & Online Service Centre, I would like to enquire about your services.';
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

// Each service category paired with its dedicated professional studio photograph and official processing portal
export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    id: 'esevai-certs',
    index: '01',
    title: 'e-Sevai & Government Certificates',
    subtitle: 'Tamil Nadu Citizen Portal',
    portalName: 'TN e-Sevai Portal',
    portalUrl: 'https://esevai.tn.gov.in/',
    imageSrc: '/src/assets/images/modern_digital_desk_1796214765170.jpg',
    imageAlt: 'Digital e-Sevai service counter desk handling certificate applications',
    items: [
      'Community Certificate Application',
      'Income Certificate Application',
      'Nativity & Residence Certificate',
      'First Graduate Certificate',
      'Legal Heir (Varisu) Certificate',
      'OBC / Widow / Destitute Certificate',
      'No Male Child / Small Farmer Cert',
      'Birth & Death Certificate Online Apply',
    ],
  },
  {
    id: 'pan-services',
    index: '02',
    title: 'PAN Card Services',
    subtitle: 'Income Tax & KYC Desk',
    portalName: 'Protean PAN Portal',
    portalUrl: 'https://tinpan.proteantech.in/',
    imageSrc: '/src/assets/images/service_pan_card_1796265895476.jpg',
    imageAlt: 'PAN card Form 49A application folder, tax card sleeve, and laminated card desk',
    items: [
      'New PAN Card Application (Form 49A)',
      'PAN Name / DOB / Photo Correction',
      'Lost / Damaged PAN Reprint Order',
      'Instant e-PAN Download & Print',
      'PAN Card PVC Laminated Print',
      'Aadhaar - PAN Linking & Status Check',
      'Minor-to-Major PAN Update',
      'Firm / Trust / Association PAN Apply',
    ],
  },
  {
    id: 'aadhaar-services',
    index: '03',
    title: 'Aadhaar Card Services',
    subtitle: 'UIDAI Online Support',
    portalName: 'UIDAI myAadhaar',
    portalUrl: 'https://myaadhaar.uidai.gov.in/',
    imageSrc: '/src/assets/images/service_aadhaar_card_1796265895849.jpg',
    imageAlt: 'Digital KYC counter with biometric scanner, civic identity folder, and verification tablet',
    items: [
      'Aadhaar Address Update Online',
      'Aadhaar PVC Smart Card Order',
      'e-Aadhaar PDF Download & Print',
      'Document Update (POI / POA Upload)',
      'Virtual ID (VID) Generate & Retrieve',
      'Biometric Lock / Unlock Assistance',
      'Update History & Status Tracking',
      'Colour Aadhaar Smart Print & Lamination',
    ],
  },
  {
    id: 'aadhaar-atm',
    index: '04',
    title: 'Aadhaar ATM (AePS) & Banking',
    subtitle: 'Biometric Cash & Transfers',
    portalName: 'CSC Digital Seva',
    portalUrl: 'https://digitalseva.csc.gov.in/',
    imageSrc: '/src/assets/images/service_aadhaar_atm_1796288683737.jpg',
    imageAlt: 'Biometric fingerprint scanner and mini ATM counter desk with cash receipt printer',
    items: [
      'Cash Withdrawal (Biometric Aadhaar ATM)',
      'Bank Account Balance Enquiry',
      'Mini Statement & Transaction Slip Print',
      'Micro-ATM Debit Card Cash Withdrawal',
      'Domestic Money Transfer (DMT Instant)',
      'NPCI / DBT Aadhaar Bank Seeding Check',
      'AEPS Cash Deposit Assistance',
      'Biometric Receipt & SMS Confirmation',
    ],
  },
  {
    id: 'voter-services',
    index: '05',
    title: 'Voter ID (EPIC) Services',
    subtitle: 'ECI Voter Portal & Smart Print',
    portalName: 'ECI Voters Portal',
    portalUrl: 'https://voters.eci.gov.in/',
    imageSrc: '/src/assets/images/service_voter_id_1796288680239.jpg',
    imageAlt: 'Election Voter ID EPIC smart card desk with registration form and verified seal',
    items: [
      'New Voter ID Registration (Form 6)',
      'Address Transfer & Constituency Shift (Form 8)',
      'Name, Photo, DOB & Relative Correction',
      'Aadhaar - Voter ID Linking (Form 6B)',
      'Lost / Damaged Replacement EPIC Order',
      'Name Deletion / Objection Filing (Form 7)',
      'Digital e-EPIC PDF Download & PVC Card',
      'Polling Station & Voter List Search',
    ],
  },
  {
    id: 'ration-services',
    index: '06',
    title: 'Smart Ration Card Services',
    subtitle: 'TNPDS Civil Supplies',
    portalName: 'TNPDS Ration Portal',
    portalUrl: 'https://www.tnpds.gov.in/',
    imageSrc: '/src/assets/images/service_ration_card_1796265895422.jpg',
    imageAlt: 'Emerald smart family ration card sleeve, household register, and card printer on studio desk',
    items: [
      'New Family Smart Ration Card Apply',
      'Add Family Member (Child / Spouse)',
      'Remove / Transfer Family Member',
      'Address & Ration Shop Transfer',
      'Family Head Change & Photo Update',
      'Duplicate Smart Ration Card Order',
      'Card Type Change (PHH / NPHH)',
      'Smart Ration Card Print & Lamination',
    ],
  },
  {
    id: 'passport-services',
    index: '07',
    title: 'Passport Seva Services',
    subtitle: 'Fresh, Renewal & Tatkaal',
    portalName: 'Passport Seva Portal',
    portalUrl: 'https://www.passportindia.gov.in/',
    imageSrc: '/src/assets/images/service_passport_seva_1796265895873.jpg',
    imageAlt: 'Deep navy passport booklet beside leather travel wallet and passport photo envelope on oak desk',
    items: [
      'Fresh Normal Passport Application',
      'Tatkaal Urgent Passport Filing',
      'Passport Renewal & Re-issue',
      'Minor / Child Passport Application',
      'Lost / Damaged Passport Re-issue',
      'Name / Address / ECR Modification',
      'Police Clearance Certificate (PCC)',
      'PSK Appointment Booking & Reschedule',
    ],
  },
  {
    id: 'nalavariyam-services',
    index: '08',
    title: 'TN Nalavariyam (Welfare Board)',
    subtitle: 'Workers & Social Welfare',
    portalName: 'TN Nalavariyam (TNUWWB)',
    portalUrl: 'https://tnuwwb.tn.gov.in/',
    imageSrc: '/src/assets/images/service_nalavariyam_welfare_1796266687932.jpg',
    imageAlt: 'Tamil Nadu Workers Welfare Board counter with registration folder, yellow safety helmet, and portal screen',
    items: [
      'New Nalavariyam ID Card Registration',
      'Nalavariyam Card Renewal & Status Check',
      'Marriage Assistance (Thirumana Uthavi)',
      'Children Education Scholarship Claim',
      'Maternity Assistance Scheme Filing',
      'Monthly Pension & Family Aid Apply',
      'Natural / Accidental Death Relief Claim',
      'Spec / Hearing Aid / Welfare Tool Kit',
    ],
  },
  {
    id: 'epfo-services',
    index: '09',
    title: 'EPFO & PF Services',
    subtitle: 'UAN, KYC & PF Claims Desk',
    portalName: 'EPFO Member Portal',
    portalUrl: 'https://unifiedportal-mem.epfindia.gov.in/memberinterface/',
    imageSrc: '/src/assets/images/service_epfo_pf_1796288681460.jpg',
    imageAlt: 'EPFO provident fund passbook, UAN KYC verification checklist, and desk workstation',
    items: [
      'UAN Number Activation & Password Reset',
      'EPF KYC Update (Aadhaar, PAN & Bank)',
      'PF Passbook Balance & Claim Tracking',
      'PF Partial / Full Withdrawal (Form 31 & 19)',
      'Pension Withdrawal / Scheme Cert (Form 10C / 10D)',
      'Old-to-New PF Account Transfer (Form 13)',
      'e-Nomination Filing & Date of Exit Update',
      'Joint Declaration Name / DOB Correction',
    ],
  },
  {
    id: 'patta-land',
    index: '10',
    title: 'Patta Transfer & Land e-Services',
    subtitle: 'TamilNilam, Chitta, FMB & EC',
    portalName: 'TamilNilam Land Portal',
    portalUrl: 'https://eservices.tn.gov.in/',
    imageSrc: '/src/assets/images/service_land_travel_1796217310132.jpg',
    imageAlt: 'Cadastral land survey map, Patta Chitta folder, and digital land records desk',
    items: [
      'Full Field Patta Transfer Application',
      'Joint / Subdivision Patta Transfer Apply',
      'Patta Name Transfer (Sale Deed / Varisu)',
      'Patta, Chitta & A-Register Online Print',
      'FMB Sketch & Village Field Map Print',
      'Patta Application Status & Order Copy',
      'Encumbrance Certificate (EC) Search & Print',
      'Adangal Extract & Rural Kist Receipt',
    ],
  },
  {
    id: 'fssai-services',
    index: '11',
    title: 'FSSAI Food License & MSME',
    subtitle: 'FoSCoS Registration & Renewal',
    portalName: 'FSSAI FoSCoS Portal',
    portalUrl: 'https://foscos.fssai.gov.in/',
    imageSrc: '/src/assets/images/service_fssai_license_1796288682521.jpg',
    imageAlt: 'FSSAI food business registration certificate folder and commercial kitchen compliance desk',
    items: [
      'New FSSAI Basic Registration (FoSCoS)',
      'State / Central Food License Application',
      'FSSAI License Renewal & Extension',
      'Certificate Modification & Address Update',
      'Food Product Category Addition',
      'FSSAI Certificate Download, Print & Frame',
      'FSSAI Annual Return Filing Assistance',
      'MSME Udyam & Food Shop Registration',
    ],
  },
  {
    id: 'pmfby-crop',
    index: '12',
    title: 'PMFBY Crop Insurance',
    subtitle: 'Kharif, Rabi & Claim Support',
    portalName: 'PMFBY Crop Portal',
    portalUrl: 'https://pmfby.gov.in/',
    imageSrc: '/src/assets/images/service_pmfby_crop_1796288683731.jpg',
    imageAlt: 'Green Thanjavur paddy field agricultural crop insurance registration and claim desk',
    items: [
      'Kharif & Rabi Crop Insurance Enrolment',
      'Crop Premium Calculation & Online Pay',
      '72-Hour Crop Loss / Disaster Claim Intimation',
      'PMFBY Application Status & Receipt Print',
      'Survey No. & Bank Account Correction',
      'Adangal / VAO Sowing Certificate Upload',
      'Policy Copy & Claim Settlement Status',
      'Seasonal Crop Insurance Renewal Support',
    ],
  },
  {
    id: 'agristack-farmer',
    index: '13',
    title: 'AgriStack Farmer ID',
    subtitle: 'Digital Farmer Registry & e-KYC',
    portalName: 'TN AgriStack Registry',
    portalUrl: 'https://tnfr.agristack.gov.in/',
    imageSrc: '',
    imageAlt: 'Digital AgriStack Farmer ID registry and land parcel verification artwork',
    items: [
      'New AgriStack Farmer ID Registration (e-KYC)',
      'Land Parcel & Survey Number Linking',
      'Aadhaar - Mobile OTP Farmer Registry',
      'Digital AgriStack Farmer ID Card Print',
      'Farmer ID Laminated PVC Smart Card',
      'PM-Kisan & AgriStack Data Sync Check',
      'Seasonal Digital Crop Survey Support',
      'Farmer Profile Update & Status Track',
    ],
  },
  {
    id: 'health-insurance',
    index: '14',
    title: 'PMJAY & CM Health Insurance',
    subtitle: 'Ayushman Bharat & CMCHIS Card',
    portalName: 'PMJAY Beneficiary Portal',
    portalUrl: 'https://beneficiary.nha.gov.in/',
    imageSrc: '',
    imageAlt: 'PMJAY Ayushman Bharat and Tamil Nadu Chief Minister Health Insurance smart card artwork',
    items: [
      'Ayushman Bharat (PMJAY) Card Apply & e-KYC',
      'TN CM Health Insurance (CMCHIS) New Card',
      'Add / Update Family Member in CMCHIS',
      'PMJAY & CMCHIS Beneficiary Search',
      'Digital Health Card Download & PVC Print',
      'Aadhaar-Health Card Biometric Verification',
      'Empanelled Hospital & Package Lookup',
      'Health Insurance Card Lost Reprint & Track',
    ],
  },
  {
    id: 'utility-billing',
    index: '15',
    title: 'Bill Payments & Recharges',
    subtitle: 'Instant Printed Receipts',
    portalName: 'CSC Digital Seva',
    portalUrl: 'https://digitalseva.csc.gov.in/',
    imageSrc: '/src/assets/images/service_utility_bills_1796217305935.jpg',
    imageAlt: 'Payment terminal printing receipt beside mobile payment confirmation screen',
    items: [
      'TNEB Electricity Bill Payment',
      'Municipal Water & Property Tax Payment',
      'Mobile Prepaid & Postpaid Recharge',
      'DTH / Cable TV Recharge',
      'FASTag Recharge & Toll Top-Up',
      'LPG Gas Cylinder Booking & Payment',
      'Broadband & Landline Bill Payment',
      'LIC / Insurance Premium & Loan EMI Pay',
    ],
  },
  {
    id: 'exams-jobs',
    index: '16',
    title: 'Exams, Admissions & Jobs',
    subtitle: 'TNPSC, SSC & Scholarships',
    portalName: 'TNPSC Portal',
    portalUrl: 'https://www.tnpsc.gov.in/',
    imageSrc: '/src/assets/images/service_exams_jobs_1796217305964.jpg',
    imageAlt: 'Clean study and application workstation with laptop and printed application forms',
    items: [
      'TNPSC Group Exams Online Application',
      'SSC, RRB, UPSC & Banking Applications',
      'TNUSRB Police & Defence Recruitment',
      'TNEA Engineering & Polytechnic Counselling',
      'Arts, Science & University Admissions',
      'State & Central Scholarship Portals',
      'Hall Ticket Download & Result Printout',
      'Employment Exchange Registration / Renewal',
    ],
  },
  {
    id: 'design-docs',
    index: '17',
    title: 'Documents, Tickets & Design',
    subtitle: 'Print, Travel, Scanning & Branding',
    portalName: 'Canva Design Studio',
    portalUrl: 'https://www.canva.com/',
    imageSrc: '/src/assets/images/modern_flex_print_1796214766071.jpg',
    imageAlt: 'Wide-format color studio printer producing vibrant graphic design prints',
    items: [
      'Colour & Black/White Laser Printout',
      'High-DPI PDF Scan, Xerox & Lamination',
      'Resume Creation & Tamil/English Typing',
      'Passport Size Photo & Portrait Printing',
      'Traditional & Digital Wedding Invitations',
      'Logo Design, Visiting Card & Flex Banner',
      'IRCTC Train, Bus & Flight Ticket Booking',
      'Police Verification / E-Challan Fine Pay',
    ],
  },
];

export interface OfficialPortalTarget {
  label: string;
  url: string;
}

const SPECIFIC_ITEM_PORTALS: Record<string, OfficialPortalTarget> = {
  'Instant e-PAN Download & Print': {
    label: 'Income Tax e-Filing',
    url: 'https://www.incometax.gov.in/',
  },
  'Aadhaar - PAN Linking & Status Check': {
    label: 'Income Tax e-Filing',
    url: 'https://www.incometax.gov.in/',
  },
  'Lost / Damaged PAN Reprint Order': {
    label: 'UTIITSL PAN Portal',
    url: 'https://www.pan.utiitsl.com/',
  },
  'NPCI / DBT Aadhaar Bank Seeding Check': {
    label: 'NPCI BASE Portal',
    url: 'https://www.npci.org.in/',
  },
  'PF Passbook Balance & Claim Tracking': {
    label: 'EPFO Passbook',
    url: 'https://passbook.epfindia.gov.in/',
  },
  'Encumbrance Certificate (EC) Search & Print': {
    label: 'TNREGINET EC Portal',
    url: 'https://tnreginet.gov.in/',
  },
  'MSME Udyam & Food Shop Registration': {
    label: 'Udyam MSME Portal',
    url: 'https://udyamregistration.gov.in/',
  },
  'PM-Kisan & AgriStack Data Sync Check': {
    label: 'PM-Kisan Portal',
    url: 'https://pmkisan.gov.in/',
  },
  'TN CM Health Insurance (CMCHIS) New Card': {
    label: 'TN CMCHIS Portal',
    url: 'https://www.cmchistn.com/',
  },
  'Add / Update Family Member in CMCHIS': {
    label: 'TN CMCHIS Portal',
    url: 'https://www.cmchistn.com/',
  },
  'TNEB Electricity Bill Payment': {
    label: 'TNPDCL / TNEB Online',
    url: 'https://www.tnpdcl.org/',
  },
  'Municipal Water & Property Tax Payment': {
    label: 'TN Urban e-Pay',
    url: 'https://tnurbanepay.tn.gov.in/',
  },
  'SSC, RRB, UPSC & Banking Applications': {
    label: 'SSC Official Portal',
    url: 'https://ssc.gov.in/',
  },
  'TNEA Engineering & Polytechnic Counselling': {
    label: 'TNEA Counselling',
    url: 'https://www.tneaonline.org/',
  },
  'State & Central Scholarship Portals': {
    label: 'National Scholarship Portal',
    url: 'https://scholarships.gov.in/',
  },
  'Employment Exchange Registration / Renewal': {
    label: 'TN Employment Portal',
    url: 'https://tnvelaivaaippu.gov.in/',
  },
  'IRCTC Train, Bus & Flight Ticket Booking': {
    label: 'IRCTC Portal',
    url: 'https://www.irctc.co.in/',
  },
  'Police Verification / E-Challan Fine Pay': {
    label: 'TN Police e-Services',
    url: 'https://eservices.tnpolice.gov.in/',
  },
};

export function getOfficialPortalForService(
  categoryId: ServiceCategory['id'],
  itemName?: string
): OfficialPortalTarget {
  if (itemName && SPECIFIC_ITEM_PORTALS[itemName]) {
    return SPECIFIC_ITEM_PORTALS[itemName];
  }
  const cat = SERVICE_CATEGORIES.find((c) => c.id === categoryId);
  return {
    label: cat?.portalName ?? 'Official Portal',
    url: cat?.portalUrl ?? 'https://esevai.tn.gov.in/',
  };
}

export function findOfficialPortalByServiceName(
  serviceName: string
): OfficialPortalTarget | null {
  if (SPECIFIC_ITEM_PORTALS[serviceName]) {
    return SPECIFIC_ITEM_PORTALS[serviceName];
  }
  const normalized = serviceName.trim().toLowerCase();
  for (const cat of SERVICE_CATEGORIES) {
    if (
      cat.title.toLowerCase() === normalized ||
      cat.items.some((item) => item.toLowerCase() === normalized)
    ) {
      return { label: cat.portalName, url: cat.portalUrl };
    }
  }
  if (normalized.includes('patta') || normalized.includes('chitta')) {
    return { label: 'TamilNilam Land Portal', url: 'https://eservices.tn.gov.in/' };
  }
  if (normalized.includes('voter')) {
    return { label: 'ECI Voters Portal', url: 'https://voters.eci.gov.in/' };
  }
  if (normalized.includes('epfo') || normalized.includes('pf ')) {
    return {
      label: 'EPFO Member Portal',
      url: 'https://unifiedportal-mem.epfindia.gov.in/memberinterface/',
    };
  }
  if (normalized.includes('fssai')) {
    return { label: 'FSSAI FoSCoS Portal', url: 'https://foscos.fssai.gov.in/' };
  }
  if (normalized.includes('pmfby') || normalized.includes('crop')) {
    return { label: 'PMFBY Crop Portal', url: 'https://pmfby.gov.in/' };
  }
  if (normalized.includes('agristack') || normalized.includes('farmer id')) {
    return { label: 'TN AgriStack Registry', url: 'https://tnfr.agristack.gov.in/' };
  }
  if (normalized.includes('cmchis')) {
    return { label: 'TN CMCHIS Portal', url: 'https://www.cmchistn.com/' };
  }
  if (normalized.includes('pmjay') || normalized.includes('health insurance')) {
    return { label: 'PMJAY Beneficiary Portal', url: 'https://beneficiary.nha.gov.in/' };
  }
  if (normalized.includes('pan')) {
    return { label: 'Protean PAN Portal', url: 'https://tinpan.proteantech.in/' };
  }
  if (normalized.includes('aadhaar atm') || normalized.includes('aeps')) {
    return { label: 'CSC Digital Seva', url: 'https://digitalseva.csc.gov.in/' };
  }
  if (normalized.includes('aadhaar')) {
    return { label: 'UIDAI myAadhaar', url: 'https://myaadhaar.uidai.gov.in/' };
  }
  if (normalized.includes('ration')) {
    return { label: 'TNPDS Ration Portal', url: 'https://www.tnpds.gov.in/' };
  }
  if (normalized.includes('passport')) {
    return { label: 'Passport Seva Portal', url: 'https://www.passportindia.gov.in/' };
  }
  if (normalized.includes('nalavariyam')) {
    return { label: 'TN Nalavariyam (TNUWWB)', url: 'https://tnuwwb.tn.gov.in/' };
  }
  return null;
}

export const ALL_BILLABLE_SERVICES: { group: string; items: string[] }[] =
  SERVICE_CATEGORIES.map((cat) => ({
    group: cat.title,
    items: cat.items,
  }));

export const REVIEW_SERVICE_OPTIONS: string[] = [
  'e-Sevai & Government Certificates',
  'PAN Card Services',
  'Aadhaar Card Services',
  'Aadhaar ATM (AePS) & Banking',
  'Voter ID (EPIC) Services',
  'Smart Ration Card Services',
  'Passport Seva Services',
  'TN Nalavariyam (Welfare Board)',
  'EPFO & PF Services',
  'Patta Transfer & Land e-Services',
  'FSSAI Food License & MSME',
  'PMFBY Crop Insurance',
  'AgriStack Farmer ID',
  'PMJAY & CM Health Insurance',
  'Utility Bill Payments & Recharges',
  'Exam, Scholarship & Job Applications',
  'Document Printing, Tickets & Design',
  'Wedding & Digital Invitations',
  'Flex Banners, Logos & Visiting Cards',
];
