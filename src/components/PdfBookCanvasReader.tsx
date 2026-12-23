import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Moon,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  GlobalWorkerOptions,
  getDocument,
  type PDFDocumentProxy,
  type RenderTask,
} from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type PdfTintMode = 'original' | 'warm' | 'night';

interface PdfBookCanvasReaderProps {
  blob: Blob;
  fileName: string;
  title: string;
  accentColor: string;
  accentText: string;
  onDownload: () => void;
  externalFallbackUrl?: string | null;
  isEn?: boolean;
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  containerWidth: number;
  zoom: number;
  tint: PdfTintMode;
  onVisible?: (pageNum: number) => void;
}

const PdfLazyPage: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  containerWidth,
  zoom,
  tint,
  onVisible,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(pageNumber <= 2);
  const [rendered, setRendered] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<number>(1.414);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            if (entry.intersectionRatio >= 0.35) {
              onVisible?.(pageNumber);
            }
          }
        }
      },
      { rootMargin: '450px 0px', threshold: [0.01, 0.35] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onVisible]);

  useEffect(() => {
    if (!inView || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        setAspectRatio(baseViewport.height / Math.max(1, baseViewport.width));

        const targetCssWidth = Math.max(240, (containerWidth - 16) * zoom);
        const cssScale = targetCssWidth / Math.max(1, baseViewport.width);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const viewport = page.getViewport({ scale: cssScale * dpr });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

        renderTask = page.render({
          canvas,
          viewport,
        });
        await renderTask.promise;
        if (!cancelled) {
          setRendered(true);
        }
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException' && !cancelled) {
          setRendered(true);
        }
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore cancel error
        }
      }
    };
  }, [pdfDoc, pageNumber, inView, containerWidth, zoom]);

  const filterStyle =
    tint === 'warm'
      ? 'sepia(0.28) contrast(0.97) brightness(0.97)'
      : tint === 'night'
      ? 'invert(0.9) hue-rotate(180deg) contrast(0.95)'
      : 'none';

  return (
    <div
      id={`pdf-page-${pageNumber}`}
      ref={wrapperRef}
      className="mx-auto flex flex-col items-center justify-center rounded-xl shadow-md overflow-hidden border border-black/10 bg-white relative"
      style={{
        width: `${Math.max(240, Math.floor((containerWidth - 16) * zoom))}px`,
        minHeight: rendered ? undefined : `${Math.round(Math.max(240, (containerWidth - 16) * zoom) * aspectRatio)}px`,
      }}
    >
      {!rendered && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100/80 text-slate-500 text-xs gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="tabular-nums">{pageNumber}</span>
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="block max-w-none"
        style={{ filter: filterStyle }}
      />
    </div>
  );
};

export const PdfBookCanvasReader: React.FC<PdfBookCanvasReaderProps> = ({
  blob,
  fileName,
  title,
  accentColor,
  accentText,
  onDownload,
  externalFallbackUrl,
  isEn = false,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1);
  const [tint, setTint] = useState<PdfTintMode>('original');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(680);

  // Track responsive width for crisp page sizing
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(Math.min(w - 16, 860));
    };
    updateWidth();

    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load PDF document directly from Blob ArrayBuffer
  useEffect(() => {
    let cancelled = false;
    let loadingTask: ReturnType<typeof getDocument> | null = null;

    const openPdf = async () => {
      setLoading(true);
      setError(null);
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);

      try {
        const buffer = await blob.arrayBuffer();
        if (cancelled) return;
        loadingTask = getDocument({ data: new Uint8Array(buffer) });
        const doc = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch (err: any) {
        if (!cancelled) {
          setError(
            err?.message ||
              (isEn ? 'Could not parse PDF file.' : 'تعذر قراءة صفحات ملف PDF.')
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void openPdf();

    return () => {
      cancelled = true;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [blob, isEn]);

  const jumpToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(numPages, targetPage));
    setCurrentPage(clamped);
    const pageEl = document.getElementById(`pdf-page-${clamped}`);
    if (pageEl) {
      pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (loading) {
    return (
      <div className="flex-1 min-h-[380px] flex flex-col items-center justify-center gap-3 p-6 text-center">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: accentColor }} />
        <div className="text-sm font-bold">
          {isEn ? 'Opening PDF book pages...' : 'جاري فتح صفحات الكتاب...'}
        </div>
        <div className="text-xs opacity-70">{fileName}</div>
      </div>
    );
  }

  if (error || !pdfDoc) {
    return (
      <div className="flex-1 min-h-[320px] flex flex-col items-center justify-center gap-3 p-6 text-center">
        <AlertCircle className="w-9 h-9 text-rose-500" />
        <p className="text-sm font-bold">
          {error || (isEn ? 'Unable to render this PDF.' : 'تعذر عرض صفحات ملف PDF.')}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onDownload}
            className="btn-accent px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
            style={{ backgroundColor: accentColor, color: accentText }}
          >
            <Download className="w-4 h-4" />
            <span>{isEn ? 'Download PDF' : 'تنزيل الملف'}</span>
          </button>
          {externalFallbackUrl && (
            <a
              href={externalFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{isEn ? 'Open Externally' : 'فتح خارجياً'}</span>
            </a>
          )}
        </div>
      </div>
    );
  }

  const pageNumbers = Array.from({ length: numPages }, (_, idx) => idx + 1);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Clean PDF Control Strip */}
      <div className="px-3 sm:px-5 py-2.5 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        {/* Page Navigation */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => jumpToPage(currentPage - 1)}
            className="p-1.5 rounded-lg border border-black/15 disabled:opacity-40"
            aria-label={isEn ? 'Previous page' : 'الصفحة السابقة'}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="px-2 font-bold tabular-nums">
            {isEn ? `Page ${currentPage} / ${numPages}` : `صفحة ${currentPage} من ${numPages}`}
          </span>
          <button
            type="button"
            disabled={currentPage >= numPages}
            onClick={() => jumpToPage(currentPage + 1)}
            className="p-1.5 rounded-lg border border-black/15 disabled:opacity-40"
            aria-label={isEn ? 'Next page' : 'الصفحة التالية'}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Zoom & Reading Paper Tint */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg border border-black/15"
            aria-label={isEn ? 'Zoom out' : 'تصغير'}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-bold tabular-nums min-w-[42px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg border border-black/15"
            aria-label={isEn ? 'Zoom in' : 'تكبير'}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setTint('original')}
            className="px-2 py-1 rounded-lg border text-[11px] font-bold"
            style={{
              backgroundColor: tint === 'original' ? accentColor : 'transparent',
              color: tint === 'original' ? accentText : undefined,
              borderColor: 'rgba(128,128,128,0.28)',
            }}
          >
            <Sun className="w-3 h-3 inline me-1" />
            {isEn ? 'Clear' : 'أبيض'}
          </button>
          <button
            type="button"
            onClick={() => setTint('warm')}
            className="px-2 py-1 rounded-lg border text-[11px] font-bold"
            style={{
              backgroundColor: tint === 'warm' ? '#9a5b13' : 'transparent',
              color: tint === 'warm' ? '#ffffff' : undefined,
              borderColor: 'rgba(128,128,128,0.28)',
            }}
          >
            {isEn ? 'Warm' : 'دافئ'}
          </button>
          <button
            type="button"
            onClick={() => setTint('night')}
            className="px-2 py-1 rounded-lg border text-[11px] font-bold"
            style={{
              backgroundColor: tint === 'night' ? '#0f172a' : 'transparent',
              color: tint === 'night' ? '#ffffff' : undefined,
              borderColor: 'rgba(128,128,128,0.28)',
            }}
          >
            <Moon className="w-3 h-3 inline me-1" />
            {isEn ? 'Night' : 'ليلي'}
          </button>

          <button
            type="button"
            onClick={onDownload}
            className="btn-accent px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
            style={{ backgroundColor: accentColor, color: accentText }}
            aria-label={title}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isEn ? 'Download PDF' : 'تنزيل PDF'}</span>
          </button>
        </div>
      </div>

      {/* Continuous Scrollable PDF Pages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-5 space-y-4"
        style={{
          backgroundColor: tint === 'night' ? '#0b111b' : tint === 'warm' ? '#efe5d0' : '#eef1f5',
        }}
      >
        {pageNumbers.map((pageNum) => (
          <div key={pageNum} className="space-y-1">
            <PdfLazyPage
              pdfDoc={pdfDoc}
              pageNumber={pageNum}
              containerWidth={containerWidth}
              zoom={zoom}
              tint={tint}
              onVisible={setCurrentPage}
            />
            <div className="text-center text-[10px] font-semibold opacity-60 tabular-nums">
              {pageNum} / {numPages}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
