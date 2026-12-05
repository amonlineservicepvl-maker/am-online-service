import { jsPDF } from 'jspdf';
import { BUSINESS_INFO } from '../data/businessData';

export type BillPaperSizeId =
  | 'a4'
  | 'a5'
  | 'a3'
  | 'a6'
  | 'letter'
  | 'legal'
  | 'thermal-80'
  | 'thermal-58';

export type BillPrintOrientation = 'portrait' | 'landscape';

export interface BillPaperSizeSpec {
  id: BillPaperSizeId;
  label: string;
  shortLabel: string;
  dimensionsLabel: string;
  widthMm: number;
  heightMm: number;
  category: 'sheet' | 'thermal';
  marginMm: number;
  supportsLandscape: boolean;
  cssPageToken: string;
  description: string;
}

export const BILL_PAPER_SIZES: readonly BillPaperSizeSpec[] = [
  {
    id: 'a4',
    label: 'A4 Standard',
    shortLabel: 'A4',
    dimensionsLabel: '210 × 297 mm',
    widthMm: 210,
    heightMm: 297,
    category: 'sheet',
    marginMm: 10,
    supportsLandscape: true,
    cssPageToken: 'A4',
    description: 'Standard office laser & inkjet invoice',
  },
  {
    id: 'a5',
    label: 'A5 Half-Sheet',
    shortLabel: 'A5',
    dimensionsLabel: '148 × 210 mm',
    widthMm: 148,
    heightMm: 210,
    category: 'sheet',
    marginMm: 8,
    supportsLandscape: true,
    cssPageToken: 'A5',
    description: 'Compact half-A4 counter receipt',
  },
  {
    id: 'a3',
    label: 'A3 Large Sheet',
    shortLabel: 'A3',
    dimensionsLabel: '297 × 420 mm',
    widthMm: 297,
    heightMm: 420,
    category: 'sheet',
    marginMm: 14,
    supportsLandscape: true,
    cssPageToken: 'A3',
    description: 'Large studio & itemized project bill',
  },
  {
    id: 'a6',
    label: 'A6 Pocket Card',
    shortLabel: 'A6',
    dimensionsLabel: '105 × 148 mm',
    widthMm: 105,
    heightMm: 148,
    category: 'sheet',
    marginMm: 6,
    supportsLandscape: true,
    cssPageToken: '105mm 148mm',
    description: 'Quarter-A4 mini slip / sticker size',
  },
  {
    id: 'letter',
    label: 'US Letter',
    shortLabel: 'Letter',
    dimensionsLabel: '215.9 × 279.4 mm',
    widthMm: 215.9,
    heightMm: 279.4,
    category: 'sheet',
    marginMm: 10,
    supportsLandscape: true,
    cssPageToken: 'letter',
    description: 'North American / corporate standard',
  },
  {
    id: 'legal',
    label: 'Legal Sheet',
    shortLabel: 'Legal',
    dimensionsLabel: '215.9 × 355.6 mm',
    widthMm: 215.9,
    heightMm: 355.6,
    category: 'sheet',
    marginMm: 10,
    supportsLandscape: true,
    cssPageToken: 'legal',
    description: 'Tall registration & document bill sheet',
  },
  {
    id: 'thermal-80',
    label: '80mm Thermal POS',
    shortLabel: '80mm',
    dimensionsLabel: '80 × Auto mm',
    widthMm: 80,
    heightMm: 210,
    category: 'thermal',
    marginMm: 4,
    supportsLandscape: false,
    cssPageToken: '80mm auto',
    description: 'Standard supermarket POS thermal roll',
  },
  {
    id: 'thermal-58',
    label: '58mm Mini Thermal',
    shortLabel: '58mm',
    dimensionsLabel: '58 × Auto mm',
    widthMm: 58,
    heightMm: 195,
    category: 'thermal',
    marginMm: 3,
    supportsLandscape: false,
    cssPageToken: '58mm auto',
    description: 'Portable Bluetooth mini receipt printer',
  },
] as const;

export interface BillPrintableItem {
  name: string;
  qty: number;
  rate: string;
}

export interface BillPrintPayload {
  billNumber: string;
  billDateTime: string;
  customerName: string;
  customerPhone: string;
  paymentMode: string;
  paymentStatus: string;
  items: BillPrintableItem[];
  subtotal: number;
  hasPricedItem: boolean;
  totalDiscountOnBill: number;
  netPayable: number;
  creditsEarned: number;
  notes: string;
  upiId: string;
  qrImageSrc: string;
  stampImageSrc: string;
  showQr: boolean;
}

export function getPaperSizeSpec(sizeId: BillPaperSizeId): BillPaperSizeSpec {
  return BILL_PAPER_SIZES.find((s) => s.id === sizeId) ?? BILL_PAPER_SIZES[0];
}

export function getEffectivePageDimensions(
  sizeId: BillPaperSizeId,
  orientation: BillPrintOrientation
): {
  spec: BillPaperSizeSpec;
  widthMm: number;
  heightMm: number;
  effectiveOrientation: BillPrintOrientation;
  cssPageSize: string;
  previewMaxWidthPx: number;
} {
  const spec = getPaperSizeSpec(sizeId);
  const effectiveOrientation: BillPrintOrientation = spec.supportsLandscape
    ? orientation
    : 'portrait';

  const widthMm =
    effectiveOrientation === 'landscape' ? spec.heightMm : spec.widthMm;
  const heightMm =
    effectiveOrientation === 'landscape' ? spec.widthMm : spec.heightMm;

  const cssPageSize =
    spec.category === 'thermal'
      ? `${spec.widthMm}mm auto`
      : spec.id === 'a6'
        ? `${widthMm}mm ${heightMm}mm`
        : `${spec.cssPageToken} ${effectiveOrientation}`;

  const previewMaxWidthPx =
    spec.id === 'thermal-58'
      ? 280
      : spec.id === 'thermal-80'
        ? 340
        : spec.id === 'a6' && effectiveOrientation === 'portrait'
          ? 380
          : spec.id === 'a5' && effectiveOrientation === 'portrait'
            ? 480
            : effectiveOrientation === 'landscape'
              ? 820
              : 700;

  return {
    spec,
    widthMm,
    heightMm,
    effectiveOrientation,
    cssPageSize,
    previewMaxWidthPx,
  };
}

const DYNAMIC_STYLE_ELEMENT_ID = 'am-dynamic-bill-page-style';

export function injectDynamicPrintPageStyle(
  sizeId: BillPaperSizeId,
  orientation: BillPrintOrientation
): void {
  if (typeof document === 'undefined') return;
  const { spec, cssPageSize } = getEffectivePageDimensions(sizeId, orientation);
  let styleEl = document.getElementById(
    DYNAMIC_STYLE_ELEMENT_ID
  ) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = DYNAMIC_STYLE_ELEMENT_ID;
    document.head.appendChild(styleEl);
  }
  const margin = `${spec.marginMm}mm`;
  styleEl.textContent = `@media print { @page { size: ${cssPageSize}; margin: ${margin}; } }`;
}

export function removeDynamicPrintPageStyle(): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(DYNAMIC_STYLE_ELEMENT_ID);
  if (existing) existing.remove();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toSafeAssetUrl(src: string): string {
  if (src.startsWith('data:image/')) return src;
  if (typeof window !== 'undefined' && src.startsWith('/')) {
    return new URL(src, window.location.origin).href;
  }
  return src;
}

function sanitizeFilenamePart(value: string): string {
  const cleaned = value.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  return cleaned || 'AM-BILL';
}

function formatPdfRs(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

async function loadImageAsPngDataUrl(src: string): Promise<string | null> {
  if (!src) return null;
  if (src.startsWith('data:image/png')) return src;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = Math.max(1, img.naturalWidth || 240);
        const h = Math.max(1, img.naturalHeight || 240);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src.startsWith('data:image/') ? src : null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(src.startsWith('data:image/') ? src : null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = toSafeAssetUrl(src);
  });
}

async function generateThermalPdf(
  payload: BillPrintPayload,
  spec: BillPaperSizeSpec,
  qrDataUrl: string | null,
  stampDataUrl: string | null
): Promise<Blob> {
  const pageWidth = spec.widthMm;
  const margin = spec.marginMm;
  const contentWidth = pageWidth - margin * 2;
  const isMini58 = spec.id === 'thermal-58';

  const baseFont = isMini58 ? 7.2 : 8.4;
  const smallFont = isMini58 ? 6.4 : 7.4;
  const titleFont = isMini58 ? 9.5 : 11;
  const lineH = isMini58 ? 3.4 : 4.0;

  // Measure required roll height cleanly using a temporary scratch jsPDF instance
  const measureDoc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidth, 260],
  });
  measureDoc.setFontSize(baseFont);

  const itemColW = contentWidth * 0.56;
  const measuredItems = payload.items.map((item) => {
    const wrapped = measureDoc.splitTextToSize(item.name || 'Service', itemColW) as string[];
    return { item, wrapped };
  });

  const itemsTotalHeight = measuredItems.reduce(
    (sum, entry) => sum + Math.max(lineH + 1.5, entry.wrapped.length * lineH + 2),
    0
  );

  const qrBlockH = payload.showQr && qrDataUrl ? (isMini58 ? 25 : 29) : 0;
  const stampBlockH = stampDataUrl ? (isMini58 ? 16 : 20) : 6;
  const notesLines = payload.notes.trim()
    ? (measureDoc.splitTextToSize(`Ref: ${payload.notes.trim()}`, contentWidth) as string[]).length
    : 0;

  const calculatedHeight = Math.max(
    115,
    margin * 2 +
      26 + // shop header
      24 + // invoice & customer meta
      10 + // table header
      Math.max(12, itemsTotalHeight) +
      24 + // totals box
      notesLines * lineH +
      qrBlockH +
      stampBlockH +
      18 // footer
  );

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidth, calculatedHeight],
    compress: true,
  });

  let y = margin;

  // Top dark accent bar
  doc.setFillColor(29, 78, 216);
  doc.rect(margin, y, contentWidth, 1.5, 'F');
  y += 4.5;

  // Shop header (Centered)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(titleFont);
  doc.setTextColor(15, 23, 42);
  const bizLines = doc.splitTextToSize(BUSINESS_INFO.name, contentWidth) as string[];
  for (const line of bizLines) {
    doc.text(line, pageWidth / 2, y, { align: 'center' });
    y += lineH + 0.5;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallFont);
  doc.setTextColor(71, 85, 105);
  doc.text(BUSINESS_INFO.location, pageWidth / 2, y, { align: 'center' });
  y += lineH;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Ph: ${BUSINESS_INFO.phones[0].display} / ${BUSINESS_INFO.phones[1].display}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 3;

  doc.setDrawColor(148, 163, 184);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  // Meta rows
  const metaRows: [string, string][] = [
    ['Bill No', payload.billNumber.trim() || 'AM-BILL'],
    ['Date', payload.billDateTime],
    ['Customer', payload.customerName.trim() || 'Walk-in Customer'],
    ...(payload.customerPhone ? [['Mobile', payload.customerPhone] as [string, string]] : []),
    ['Payment', `${payload.paymentMode.split(' ')[0]} · ${payload.paymentStatus}`],
  ];

  doc.setFontSize(smallFont);
  for (const [label, val] of metaRows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`${label}:`, margin, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    const trimmedVal = val.length > (isMini58 ? 22 : 28) ? `${val.slice(0, isMini58 ? 20 : 26)}..` : val;
    doc.text(trimmedVal, pageWidth - margin, y, { align: 'right' });
    y += lineH;
  }

  y += 1;
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  // Table header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallFont);
  doc.setTextColor(51, 65, 85);
  doc.text('Service', margin, y);
  doc.text('Qty', margin + itemColW + 5, y, { align: 'center' });
  doc.text('Amount', pageWidth - margin, y, { align: 'right' });
  y += 2;
  doc.line(margin, y, pageWidth - margin, y);
  y += 3.5;

  // Items
  doc.setFontSize(smallFont);
  if (measuredItems.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.text('No items added', pageWidth / 2, y, { align: 'center' });
    y += lineH + 2;
  } else {
    for (const { item, wrapped } of measuredItems) {
      const rateNum = Number.parseFloat(item.rate);
      const validRate = !Number.isNaN(rateNum) && rateNum > 0;
      const lineAmount = validRate ? item.qty * rateNum : 0;

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(wrapped, margin, y);
      doc.text(String(item.qty), margin + itemColW + 5, y, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(
        validRate ? formatPdfRs(lineAmount) : 'Quote',
        pageWidth - margin,
        y,
        { align: 'right' }
      );
      y += Math.max(lineH + 1, wrapped.length * lineH + 1.5);
    }
  }

  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  if (payload.hasPricedItem) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Subtotal', margin, y);
    doc.text(formatPdfRs(payload.subtotal), pageWidth - margin, y, { align: 'right' });
    y += lineH;
  }

  if (payload.totalDiscountOnBill > 0) {
    doc.setTextColor(4, 120, 87);
    doc.text('Discount / Credits', margin, y);
    doc.text(`- ${formatPdfRs(payload.totalDiscountOnBill)}`, pageWidth - margin, y, {
      align: 'right',
    });
    y += lineH;
  }

  y += 1;
  doc.setFillColor(239, 246, 255);
  doc.rect(margin, y - 3, contentWidth, 8.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(baseFont + 0.8);
  doc.setTextColor(30, 58, 138);
  doc.text('NET TOTAL', margin + 2, y + 2);
  doc.text(
    payload.hasPricedItem ? formatPdfRs(payload.netPayable) : 'As Quoted',
    pageWidth - margin - 2,
    y + 2,
    { align: 'right' }
  );
  y += 9;

  if (payload.notes.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(smallFont);
    doc.setTextColor(71, 85, 105);
    const wrappedNotes = doc.splitTextToSize(`Ref: ${payload.notes.trim()}`, contentWidth) as string[];
    doc.text(wrappedNotes, margin, y);
    y += wrappedNotes.length * lineH + 2;
  }

  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  if (payload.showQr && qrDataUrl) {
    const qrSize = isMini58 ? 20 : 23;
    doc.addImage(qrDataUrl, 'PNG', (pageWidth - qrSize) / 2, y, qrSize, qrSize);
    y += qrSize + 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(smallFont - 0.5);
    doc.setTextColor(30, 64, 175);
    doc.text('SCAN & PAY VIA UPI', pageWidth / 2, y, { align: 'center' });
    y += 4;
  }

  if (stampDataUrl) {
    const stampSize = isMini58 ? 14 : 17;
    doc.addImage(stampDataUrl, 'PNG', (pageWidth - stampSize) / 2, y, stampSize, stampSize);
    y += stampSize + 3;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallFont);
  doc.setTextColor(15, 23, 42);
  doc.text('Thank you! Visit Again', pageWidth / 2, y, { align: 'center' });
  y += lineH;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallFont - 0.6);
  doc.setTextColor(100, 116, 139);
  doc.text(BUSINESS_INFO.instagramHandle, pageWidth / 2, y, { align: 'center' });

  return doc.output('blob');
}

async function generateSheetPdf(
  payload: BillPrintPayload,
  sizeId: BillPaperSizeId,
  orientation: BillPrintOrientation,
  qrDataUrl: string | null,
  stampDataUrl: string | null
): Promise<Blob> {
  const { spec, widthMm, heightMm, effectiveOrientation } = getEffectivePageDimensions(
    sizeId,
    orientation
  );

  const doc = new jsPDF({
    orientation: effectiveOrientation,
    unit: 'mm',
    format: [widthMm, heightMm],
    compress: true,
  });

  // Scale typography and block sizing cleanly to fit A6, A5, A4, Letter, Legal, and A3
  const scale = Math.min(1.22, Math.max(0.58, widthMm / 210));
  const margin = spec.marginMm;
  const contentWidth = widthMm - margin * 2;
  const footerReserve = 36 * scale + margin;

  const h1Size = 15.5 * scale;
  const h2Size = 11 * scale;
  const bodySize = 9.2 * scale;
  const smallSize = 7.8 * scale;
  const lineH = 4.3 * scale;

  let y = margin;

  // Top studio ribbon
  doc.setFillColor(29, 78, 216);
  doc.rect(margin, y, contentWidth * 0.55, 2.2 * scale, 'F');
  doc.setFillColor(79, 70, 229);
  doc.rect(margin + contentWidth * 0.55, y, contentWidth * 0.25, 2.2 * scale, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(margin + contentWidth * 0.8, y, contentWidth * 0.2, 2.2 * scale, 'F');
  y += 6 * scale;

  // Letterhead
  const badgeSize = 11 * scale;
  doc.setFillColor(29, 78, 216);
  doc.roundedRect(margin, y, badgeSize, badgeSize, 2 * scale, 2 * scale, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5 * scale);
  doc.setTextColor(255, 255, 255);
  doc.text('AM', margin + badgeSize / 2, y + badgeSize * 0.66, { align: 'center' });

  const headerTextX = margin + badgeSize + 3.5 * scale;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(h1Size);
  doc.text(BUSINESS_INFO.name, headerTextX, y + 4.2 * scale);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallSize);
  doc.setTextColor(71, 85, 105);
  doc.text(BUSINESS_INFO.location, headerTextX, y + 8.4 * scale);
  doc.text(
    `Ph: ${BUSINESS_INFO.phones[0].display} / ${BUSINESS_INFO.phones[1].display}  ·  ${BUSINESS_INFO.instagramHandle}`,
    headerTextX,
    y + 12.1 * scale
  );

  // Invoice Right Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallSize);
  doc.setTextColor(29, 78, 216);
  doc.text('SERVICE INVOICE', widthMm - margin, y + 3.2 * scale, { align: 'right' });

  doc.setFontSize(h2Size);
  doc.setTextColor(15, 23, 42);
  doc.text(payload.billNumber.trim() || 'AM-BILL', widthMm - margin, y + 7.8 * scale, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallSize);
  doc.setTextColor(71, 85, 105);
  doc.text(payload.billDateTime, widthMm - margin, y + 11.6 * scale, { align: 'right' });

  const isPaid = payload.paymentStatus === 'Paid';
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(isPaid ? 4 : 180, isPaid ? 120 : 83, isPaid ? 87 : 9);
  doc.text(payload.paymentStatus.toUpperCase(), widthMm - margin, y + 15.3 * scale, {
    align: 'right',
  });

  y += 18 * scale;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, widthMm - margin, y);
  y += 4.5 * scale;

  // Customer & Payment Info Card
  const metaBoxH = 19 * scale;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, metaBoxH, 2 * scale, 2 * scale, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallSize * 0.9);
  doc.setTextColor(100, 116, 139);
  doc.text('BILLED TO', margin + 3.5 * scale, y + 4.8 * scale);
  doc.text('PAYMENT INFO', widthMm - margin - 3.5 * scale, y + 4.8 * scale, {
    align: 'right',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(bodySize + 0.8 * scale);
  doc.setTextColor(15, 23, 42);
  doc.text(
    payload.customerName.trim() || 'Walk-in Customer',
    margin + 3.5 * scale,
    y + 9.8 * scale
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallSize);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Mobile: ${payload.customerPhone || 'Not provided'}`,
    margin + 3.5 * scale,
    y + 14.1 * scale
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(bodySize);
  doc.setTextColor(15, 23, 42);
  doc.text(payload.paymentMode, widthMm - margin - 3.5 * scale, y + 9.8 * scale, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallSize);
  doc.setTextColor(71, 85, 105);
  const totalQty = payload.items.reduce((sum, item) => sum + item.qty, 0);
  doc.text(
    payload.showQr
      ? `UPI: ${payload.upiId} · ${payload.items.length} items (${totalQty} qty)`
      : `Items: ${payload.items.length} · Total Qty: ${totalQty}`,
    widthMm - margin - 3.5 * scale,
    y + 14.1 * scale,
    { align: 'right' }
  );

  y += metaBoxH + 5 * scale;

  // Table Columns
  const colIdxW = 10 * scale;
  const colQtyW = 14 * scale;
  const colRateW = 26 * scale;
  const colAmtW = 30 * scale;
  const colDescW = contentWidth - colIdxW - colQtyW - colRateW - colAmtW;

  const colIdxX = margin + 2.5 * scale;
  const colDescX = margin + colIdxW;
  const colQtyX = margin + colIdxW + colDescW + colQtyW / 2;
  const colRateX = margin + colIdxW + colDescW + colQtyW + colRateW - 2 * scale;
  const colAmtX = widthMm - margin - 2.5 * scale;

  const drawTableHeader = () => {
    const headerH = 7.5 * scale;
    doc.setFillColor(15, 23, 42);
    doc.rect(margin, y, contentWidth, headerH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(smallSize);
    doc.setTextColor(255, 255, 255);
    const textY = y + headerH * 0.66;
    doc.text('#', colIdxX, textY);
    doc.text('Service Particulars', colDescX, textY);
    doc.text('Qty', colQtyX, textY, { align: 'center' });
    doc.text('Rate', colRateX, textY, { align: 'right' });
    doc.text('Amount', colAmtX, textY, { align: 'right' });
    y += headerH;
  };

  drawTableHeader();

  if (payload.items.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(bodySize);
    doc.setTextColor(148, 163, 184);
    doc.text('No services added to this bill.', widthMm / 2, y + 8 * scale, {
      align: 'center',
    });
    y += 14 * scale;
  } else {
    payload.items.forEach((row, idx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(bodySize);
      const wrappedDesc = doc.splitTextToSize(
        row.name || 'Service',
        Math.max(20, colDescW - 3 * scale)
      ) as string[];
      const rowH = Math.max(7.2 * scale, wrappedDesc.length * lineH + 3.2 * scale);

      if (y + rowH > heightMm - footerReserve) {
        doc.addPage([widthMm, heightMm], effectiveOrientation);
        y = margin;
        drawTableHeader();
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, rowH, 'F');
      }

      const rateNum = Number.parseFloat(row.rate);
      const validRate = !Number.isNaN(rateNum) && rateNum > 0;
      const lineAmount = validRate ? row.qty * rateNum : 0;
      const textY = y + 4.8 * scale;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(smallSize);
      doc.setTextColor(100, 116, 139);
      doc.text(String(idx + 1).padStart(2, '0'), colIdxX, textY);

      doc.setFontSize(bodySize);
      doc.setTextColor(15, 23, 42);
      doc.text(wrappedDesc, colDescX, textY);

      doc.setTextColor(51, 65, 85);
      doc.text(String(row.qty), colQtyX, textY, { align: 'center' });
      doc.text(validRate ? formatPdfRs(rateNum) : '-', colRateX, textY, {
        align: 'right',
      });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(validRate ? formatPdfRs(lineAmount) : 'As Quoted', colAmtX, textY, {
        align: 'right',
      });

      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + rowH, widthMm - margin, y + rowH);
      y += rowH;
    });
  }

  // Ensure Totals + Footer stay together cleanly
  const summaryAndFooterH = 52 * scale;
  if (y + summaryAndFooterH > heightMm - margin) {
    doc.addPage([widthMm, heightMm], effectiveOrientation);
    y = margin;
  }

  y += 5 * scale;

  // Summary Totals Right Half + Notes Left Half
  const rightHalfX = margin + contentWidth * 0.52;
  const rightHalfW = contentWidth * 0.48;
  const notesYStart = y;

  if (payload.notes.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(smallSize * 0.9);
    doc.setTextColor(100, 116, 139);
    doc.text('REFERENCE / APPLICATION ID', margin, notesYStart + 3 * scale);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(smallSize);
    doc.setTextColor(15, 23, 42);
    const wrappedNotes = doc.splitTextToSize(
      payload.notes.trim(),
      contentWidth * 0.46
    ) as string[];
    doc.text(wrappedNotes, margin, notesYStart + 7 * scale);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(smallSize * 0.95);
    doc.setTextColor(100, 116, 139);
    const noteWrap = doc.splitTextToSize(
      'Computer-generated service receipt from AM Designs & Online Service Centre, Punalvasal.',
      contentWidth * 0.46
    ) as string[];
    doc.text(noteWrap, margin, notesYStart + 4 * scale);
  }

  if (payload.hasPricedItem) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(smallSize);
    doc.setTextColor(71, 85, 105);
    doc.text('Subtotal', rightHalfX, y + 3 * scale);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(formatPdfRs(payload.subtotal), widthMm - margin, y + 3 * scale, {
      align: 'right',
    });
    y += 5 * scale;
  }

  if (payload.totalDiscountOnBill > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(smallSize);
    doc.setTextColor(4, 120, 87);
    doc.text('Discount / Credits', rightHalfX, y + 3 * scale);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `- ${formatPdfRs(payload.totalDiscountOnBill)}`,
      widthMm - margin,
      y + 3 * scale,
      { align: 'right' }
    );
    y += 5 * scale;
  }

  y += 1.5 * scale;
  const totalBoxH = 12 * scale;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(rightHalfX, y, rightHalfW, totalBoxH, 2 * scale, 2 * scale, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallSize * 0.9);
  doc.setTextColor(30, 64, 175);
  doc.text('NET PAYABLE', rightHalfX + 3.5 * scale, y + 4.8 * scale);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallSize * 0.9);
  doc.setTextColor(71, 85, 105);
  doc.text(payload.paymentStatus, rightHalfX + 3.5 * scale, y + 9.2 * scale);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13 * scale);
  doc.setTextColor(30, 58, 138);
  doc.text(
    payload.hasPricedItem ? formatPdfRs(payload.netPayable) : 'As Quoted',
    widthMm - margin - 3.5 * scale,
    y + 8 * scale,
    { align: 'right' }
  );

  y = Math.max(y + totalBoxH, notesYStart + 16 * scale) + 6 * scale;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, widthMm - margin, y);
  y += 4.5 * scale;

  // Footer: QR + Thank you + Official Stamp
  let footerLeftX = margin;
  if (payload.showQr && qrDataUrl) {
    const qrSize = 20 * scale;
    doc.setDrawColor(191, 219, 254);
    doc.roundedRect(margin, y, qrSize + 2 * scale, qrSize + 5 * scale, 1.5 * scale, 1.5 * scale, 'D');
    doc.addImage(qrDataUrl, 'PNG', margin + 1 * scale, y + 1 * scale, qrSize, qrSize);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(smallSize * 0.78);
    doc.setTextColor(30, 58, 138);
    doc.text('SCAN & PAY UPI', margin + (qrSize + 2 * scale) / 2, y + qrSize + 3.8 * scale, {
      align: 'center',
    });
    footerLeftX += qrSize + 6 * scale;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(bodySize);
  doc.setTextColor(15, 23, 42);
  doc.text('Thank you for choosing AM Designs!', footerLeftX, y + 6 * scale);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallSize);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Punalvasal, Thanjavur · Mon-Sat 9:00 AM - 8:30 PM',
    footerLeftX,
    y + 10.5 * scale
  );
  doc.text(
    `Support: ${BUSINESS_INFO.phones[0].display} · ${BUSINESS_INFO.instagramHandle}`,
    footerLeftX,
    y + 14.5 * scale
  );

  // Stamp on bottom right
  if (stampDataUrl) {
    const stampSize = 18 * scale;
    doc.addImage(
      stampDataUrl,
      'PNG',
      widthMm - margin - stampSize - 4 * scale,
      y,
      stampSize,
      stampSize
    );
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(
    widthMm - margin - 34 * scale,
    y + 20 * scale,
    widthMm - margin,
    y + 20 * scale
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallSize);
  doc.setTextColor(30, 41, 59);
  doc.text('Authorized Signatory', widthMm - margin, y + 24 * scale, {
    align: 'right',
  });

  // Page size tag quietly at very bottom
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Format: ${spec.label} (${spec.dimensionsLabel} · ${effectiveOrientation})`,
    margin,
    heightMm - Math.max(4, margin * 0.45)
  );

  return doc.output('blob');
}

export async function generateBillPdfBlob(
  payload: BillPrintPayload,
  sizeId: BillPaperSizeId,
  orientation: BillPrintOrientation
): Promise<Blob> {
  const spec = getPaperSizeSpec(sizeId);
  const [qrDataUrl, stampDataUrl] = await Promise.all([
    payload.showQr ? loadImageAsPngDataUrl(payload.qrImageSrc) : Promise.resolve(null),
    loadImageAsPngDataUrl(payload.stampImageSrc),
  ]);

  if (spec.category === 'thermal') {
    return generateThermalPdf(payload, spec, qrDataUrl, stampDataUrl);
  }
  return generateSheetPdf(payload, sizeId, orientation, qrDataUrl, stampDataUrl);
}

export async function downloadBillPdf(
  payload: BillPrintPayload,
  sizeId: BillPaperSizeId,
  orientation: BillPrintOrientation
): Promise<string> {
  const { spec, effectiveOrientation } = getEffectivePageDimensions(sizeId, orientation);
  const blob = await generateBillPdfBlob(payload, sizeId, orientation);
  const cleanBillNo = sanitizeFilenamePart(payload.billNumber);
  const orientSuffix =
    spec.category === 'sheet' && effectiveOrientation === 'landscape'
      ? '-Landscape'
      : '';
  const fileName = `AM-Bill-${cleanBillNo}-${spec.shortLabel}${orientSuffix}.pdf`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return fileName;
}

export function buildPrintableBillHtmlDocument(
  payload: BillPrintPayload,
  sizeId: BillPaperSizeId,
  orientation: BillPrintOrientation
): string {
  const { spec, cssPageSize, previewMaxWidthPx } = getEffectivePageDimensions(
    sizeId,
    orientation
  );
  const isThermal = spec.category === 'thermal';
  const cleanBillNo = escapeHtml(payload.billNumber.trim() || 'AM-BILL');
  const cleanDate = escapeHtml(payload.billDateTime.trim());
  const cleanCustomer = escapeHtml(payload.customerName.trim() || 'Walk-in Customer');
  const cleanPhone = escapeHtml(payload.customerPhone || 'Not provided');
  const cleanPayMode = escapeHtml(payload.paymentMode);
  const cleanPayStatus = escapeHtml(payload.paymentStatus);
  const cleanNotes = escapeHtml(payload.notes.trim());
  const cleanBizName = escapeHtml(BUSINESS_INFO.name);
  const cleanBizLoc = escapeHtml(BUSINESS_INFO.location);
  const cleanPhones = escapeHtml(
    `${BUSINESS_INFO.phones[0].display} / ${BUSINESS_INFO.phones[1].display}`
  );
  const cleanInsta = escapeHtml(BUSINESS_INFO.instagramHandle);
  const qrUrl = escapeHtml(toSafeAssetUrl(payload.qrImageSrc));
  const stampUrl = escapeHtml(toSafeAssetUrl(payload.stampImageSrc));

  const rowsHtml = payload.items
    .map((row, idx) => {
      const rateNum = Number.parseFloat(row.rate);
      const validRate = !Number.isNaN(rateNum) && rateNum > 0;
      const lineAmount = validRate ? row.qty * rateNum : 0;
      return `<tr>
        <td>${String(idx + 1).padStart(2, '0')}</td>
        <td>${escapeHtml(row.name)}</td>
        <td style="text-align:center">${row.qty}</td>
        <td style="text-align:right">${validRate ? `&#8377;${rateNum.toFixed(2)}` : '&mdash;'}</td>
        <td style="text-align:right;font-weight:700">${validRate ? `&#8377;${lineAmount.toFixed(2)}` : 'As Quoted'}</td>
      </tr>`;
    })
    .join('');

  const totalText = payload.hasPricedItem
    ? `&#8377;${payload.netPayable.toFixed(2)}`
    : 'As Quoted';

  const sizeOptionsHtml = BILL_PAPER_SIZES.map(
    (s) =>
      `<option value="${s.id}" ${s.id === sizeId ? 'selected' : ''}>${escapeHtml(
        `${s.label} (${s.dimensionsLabel})`
      )}</option>`
  ).join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Invoice ${cleanBillNo} (${escapeHtml(spec.label)}) - ${cleanBizName}</title>
<style id="page-rule-style">
  @page { size: ${cssPageSize}; margin: ${spec.marginMm}mm; }
</style>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 16px; font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #0f172a; background: #f1f5f9; }
  .toolbar { max-width: 780px; margin: 0 auto 14px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 14px; }
  .toolbar select { padding: 7px 10px; border-radius: 7px; border: 1px solid #cbd5e1; font-size: 12px; font-weight: 600; }
  .print-btn { background: #0f172a; color: #fff; border: 0; border-radius: 8px; padding: 9px 16px; font-weight: 700; cursor: pointer; font-size: 12px; }
  .sheet { margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: ${isThermal ? '0' : '12px'}; max-width: ${previewMaxWidthPx}px; overflow: visible; }
  .bar { height: 6px; background: linear-gradient(90deg, #1d4ed8, #4f46e5, #f59e0b); }
  .pad { padding: ${isThermal ? '12px' : spec.id === 'a6' ? '14px' : '22px'}; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; }
  h1 { margin: 0; font-size: ${isThermal ? '14px' : spec.id === 'a6' ? '16px' : '20px'}; }
  .muted { color: #475569; font-size: ${isThermal || spec.id === 'a6' ? '10.5px' : '12px'}; margin: 3px 0 0; }
  .meta { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; margin: 12px 0; font-size: ${isThermal || spec.id === 'a6' ? '10.5px' : '12px'}; }
  table { width: 100%; border-collapse: collapse; font-size: ${isThermal || spec.id === 'a6' ? '10.5px' : '12px'}; }
  th { background: #0f172a; color: #fff; padding: 7px; text-align: left; }
  td { padding: 7px; border-bottom: 1px solid #e2e8f0; }
  .total-box { margin-top: 12px; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 8px; padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; }
  .total-val { font-size: ${isThermal ? '16px' : '20px'}; font-weight: 800; color: #1e3a8a; font-variant-numeric: tabular-nums; }
  .footer { margin-top: 16px; padding-top: 12px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; font-size: 11px; }
  .qr { width: 78px; height: 78px; object-fit: contain; border: 1px solid #bfdbfe; border-radius: 8px; padding: 4px; background: #fff; }
  .stamp { width: 70px; height: 70px; object-fit: contain; }
  @media print {
    body { background: #fff; padding: 0; }
    .toolbar { display: none !important; }
    .sheet { border: 1px solid #cbd5e1; max-width: 100%; width: 100%; border-radius: 0; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      <label for="paperSizeSelect" style="font-size:12px;font-weight:700">Paper Size:</label>
      <select id="paperSizeSelect">${sizeOptionsHtml}</select>
    </div>
    <button type="button" class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div id="invoiceSheet" class="sheet">
    <div class="bar"></div>
    <div class="pad">
      <div class="header">
        <div>
          <h1>${cleanBizName}</h1>
          <p class="muted">${cleanBizLoc}</p>
          <p class="muted">Ph: ${cleanPhones} &middot; ${cleanInsta}</p>
        </div>
        <div style="text-align:right">
          <div style="font-size:11px;font-weight:700;color:#1d4ed8;text-transform:uppercase">Service Invoice</div>
          <div style="font-family:monospace;font-weight:700;font-size:14px;margin-top:2px">${cleanBillNo}</div>
          <div class="muted">${cleanDate}</div>
          <div style="margin-top:4px;font-size:11px;font-weight:700">${cleanPayStatus}</div>
        </div>
      </div>

      <div class="meta">
        <div>
          <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase">Billed To</div>
          <div style="font-weight:700;font-size:13px;margin-top:2px">${cleanCustomer}</div>
          <div class="muted">Mobile: ${cleanPhone}</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase">Payment Info</div>
          <div style="font-weight:600;margin-top:2px">${cleanPayMode}</div>
          ${payload.showQr ? `<div class="muted">UPI: ${escapeHtml(payload.upiId)}</div>` : ''}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Service Particulars</th>
            <th style="text-align:center">Qty</th>
            <th style="text-align:right">Rate</th>
            <th style="text-align:right">Amount</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      ${payload.totalDiscountOnBill > 0 ? `<p class="muted" style="text-align:right;margin-top:10px;color:#047857">Discount / Credits: - &#8377;${payload.totalDiscountOnBill.toFixed(2)}</p>` : ''}
      ${cleanNotes ? `<p class="muted" style="margin-top:10px"><strong>Ref:</strong> ${cleanNotes}</p>` : ''}

      <div class="total-box">
        <div>
          <div style="font-size:10px;font-weight:700;color:#1e40af;text-transform:uppercase">Net Payable</div>
          <div class="muted">${cleanPayStatus}</div>
        </div>
        <div class="total-val">${totalText}</div>
      </div>

      <div class="footer">
        <div style="display:flex;align-items:flex-end;gap:12px">
          ${payload.showQr ? `<img class="qr" src="${qrUrl}" alt="UPI QR" />` : ''}
          <div>
            <strong>Thank you for choosing AM Designs!</strong>
            <div class="muted">Punalvasal, Thanjavur &middot; ${cleanInsta}</div>
          </div>
        </div>
        <div style="text-align:right">
          <img class="stamp" src="${stampUrl}" alt="Official Stamp" />
          <div style="border-top:1px solid #cbd5e1;padding-top:3px;font-weight:700">Authorized Signatory</div>
        </div>
      </div>
    </div>
  </div>
  <script>
    (function() {
      var map = {
        a4: { page: 'A4 portrait', margin: '10mm', max: '700px' },
        a5: { page: 'A5 portrait', margin: '8mm', max: '480px' },
        a3: { page: 'A3 portrait', margin: '14mm', max: '780px' },
        a6: { page: '105mm 148mm', margin: '6mm', max: '380px' },
        letter: { page: 'letter portrait', margin: '10mm', max: '700px' },
        legal: { page: 'legal portrait', margin: '10mm', max: '700px' },
        'thermal-80': { page: '80mm auto', margin: '4mm', max: '320px' },
        'thermal-58': { page: '58mm auto', margin: '3mm', max: '250px' }
      };
      var sel = document.getElementById('paperSizeSelect');
      var rule = document.getElementById('page-rule-style');
      var sheet = document.getElementById('invoiceSheet');
      if (sel && rule && sheet) {
        sel.addEventListener('change', function() {
          var cfg = map[sel.value] || map.a4;
          rule.textContent = '@page { size: ' + cfg.page + '; margin: ' + cfg.margin + '; }';
          sheet.style.maxWidth = cfg.max;
        });
      }
    })();
  </script>
</body>
</html>`;
}
