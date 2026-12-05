import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  RotateCw,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  BILL_PAPER_SIZES,
  downloadBillPdf,
  getEffectivePageDimensions,
  type BillPaperSizeId,
  type BillPrintOrientation,
  type BillPrintPayload,
} from '../utils/billPdfGenerator';

interface BillPrintSizeModalProps {
  open: boolean;
  payload: BillPrintPayload | null;
  paperSize: BillPaperSizeId;
  onChangePaperSize: (size: BillPaperSizeId) => void;
  orientation: BillPrintOrientation;
  onChangeOrientation: (orientation: BillPrintOrientation) => void;
  onTriggerBrowserPrint: () => void;
  onDownloadHtml: () => void;
  printBlockedNotice: boolean;
  onClose: () => void;
}

export function BillPrintSizeModal({
  open,
  payload,
  paperSize,
  onChangePaperSize,
  orientation,
  onChangeOrientation,
  onTriggerBrowserPrint,
  onDownloadHtml,
  printBlockedNotice,
  onClose,
}: BillPrintSizeModalProps) {
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [downloadedFileName, setDownloadedFileName] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDownloadedFileName(null);
    setPdfError(null);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !payload) return null;

  const { spec, widthMm, heightMm, effectiveOrientation } = getEffectivePageDimensions(
    paperSize,
    orientation
  );

  const handleDownloadPdf = async () => {
    setGeneratingPdf(true);
    setPdfError(null);
    setDownloadedFileName(null);
    try {
      const fileName = await downloadBillPdf(payload, paperSize, effectiveOrientation);
      setDownloadedFileName(fileName);
    } catch {
      setPdfError('Could not build PDF file. Please try again or use Printable HTML.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const sheetSizes = BILL_PAPER_SIZES.filter((s) => s.category === 'sheet');
  const thermalSizes = BILL_PAPER_SIZES.filter((s) => s.category === 'thermal');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bill-print-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h3
              id="bill-print-modal-title"
              className="font-display text-lg font-bold text-slate-950"
            >
              Print &amp; Export Bill PDF · All Paper Sizes
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
              Bill {payload.billNumber} · {payload.customerName || 'Walk-in Customer'} ·{' '}
              {payload.hasPricedItem
                ? `₹${payload.netPayable.toFixed(2)}`
                : 'As Quoted'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close print size modal"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          {/* Standard Sheet Sizes */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800">
                1. Choose Paper Size (Sheet &amp; Thermal Rolls)
              </p>

              {/* Orientation Switcher */}
              <div className="flex items-center gap-1.5">
                <RotateCw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                {spec.supportsLandscape ? (
                  <div
                    role="group"
                    aria-label="Page orientation"
                    className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                  >
                    {(['portrait', 'landscape'] as const).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => onChangeOrientation(dir)}
                        className={`min-h-[32px] rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors whitespace-nowrap ${
                          effectiveOrientation === dir
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {dir}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] font-medium text-slate-500">
                    Continuous Roll (Portrait)
                  </span>
                )}
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {sheetSizes.map((item) => {
                const active = item.id === paperSize;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangePaperSize(item.id)}
                    className={`flex min-h-[72px] flex-col justify-between rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      active
                        ? 'border-blue-700 bg-blue-50/90 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">
                        {item.label}
                      </span>
                      <span
                        className={`text-[11px] font-mono font-semibold tabular-nums ${
                          active ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      >
                        {item.dimensionsLabel}
                      </span>
                    </div>
                    <span className="mt-1 text-[11px] leading-snug text-slate-600">
                      {item.description}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Thermal Receipt Roll Sizes */}
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {thermalSizes.map((item) => {
                const active = item.id === paperSize;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangePaperSize(item.id)}
                    className={`flex min-h-[68px] flex-col justify-between rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      active
                        ? 'border-emerald-700 bg-emerald-50/90 text-emerald-950'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">
                        {item.label}
                      </span>
                      <span
                        className={`text-[11px] font-mono font-semibold tabular-nums ${
                          active ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {item.dimensionsLabel}
                      </span>
                    </div>
                    <span className="mt-1 text-[11px] leading-snug text-slate-600">
                      {item.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Format Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold text-slate-900">
                  Selected: {spec.label} ({widthMm} ×{' '}
                  {spec.category === 'thermal' ? 'Auto' : heightMm} mm ·{' '}
                  {effectiveOrientation})
                </p>
                <p className="text-[11px] text-slate-600">
                  {payload.items.length}{' '}
                  {payload.items.length === 1 ? 'service item' : 'service items'} · Margin{' '}
                  {spec.marginMm}mm · Scaled cleanly for PDF &amp; direct print
                </p>
              </div>
            </div>
          </div>

          {downloadedFileName && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>
                PDF Downloaded: <strong className="font-mono">{downloadedFileName}</strong>
              </span>
            </div>
          )}

          {pdfError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              <span>{pdfError}</span>
            </div>
          )}

          {printBlockedNotice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <span>
                Browser print dialog was blocked in this preview frame. Click{' '}
                <strong>Download PDF ({spec.shortLabel})</strong> below to save the exact{' '}
                {spec.label} PDF right away and print from your device!
              </span>
            </div>
          )}

          {/* Primary Actions */}
          <div className="grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-4 sm:grid-cols-3">
            <button
              type="button"
              disabled={generatingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {generatingPdf
                  ? 'Building PDF...'
                  : `Download PDF (${spec.shortLabel})`}
              </span>
            </button>

            <button
              type="button"
              onClick={onTriggerBrowserPrint}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Print Now ({spec.shortLabel})</span>
            </button>

            <button
              type="button"
              onClick={onDownloadHtml}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Download HTML Sheet</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
