import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bookmark,
  Check,
  Clock,
  Download,
  ExternalLink,
  Feather,
  FileText,
  FileUp,
  Globe,
  LayoutGrid,
  Library,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Sparkles,
  Sun,
  Moon,
  BookMarked,
  Trash2,
  Upload,
  User,
  Wand2,
  X,
} from 'lucide-react';
import { LibraryItem, LibraryItemType } from '../types';
import { Lang } from '../utils/i18n';
import {
  formatFileSize,
  getLibraryFileBlob,
  saveLibraryFileBlob,
} from '../utils/libraryFilesDb';
import { registerBackHandler } from '../utils/backButtonManager';
const PdfBookCanvasReader = React.lazy(() =>
  import('./PdfBookCanvasReader').then((m) => ({ default: m.PdfBookCanvasReader }))
);
import { ThemeOption } from './SettingsView';

interface PublicLibraryViewProps {
  items: LibraryItem[];
  currentUserName: string;
  onAddItem: (item: Omit<LibraryItem, 'id' | 'createdAt'>) => void;
  onToggleBookmark: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
  canManage: boolean;
  activeTheme: ThemeOption;
  lang?: Lang;
  aiEnabled?: boolean;
}

interface AiFetchedBook extends Omit<LibraryItem, 'id' | 'createdAt'> {
  tempId: string;
}

interface AiSourceLink {
  title: string;
  url: string;
}

type ReaderPaperMode = 'sepia' | 'day' | 'night';

const COVER_OPTIONS = [
  { id: 'from-cyan-700 to-blue-900', labelAr: 'أزرق المحيط', labelEn: 'Ocean Blue' },
  { id: 'from-emerald-700 to-teal-900', labelAr: 'زمردي هادئ', labelEn: 'Deep Emerald' },
  { id: 'from-amber-700 to-orange-900', labelAr: 'ذهبي عنبري', labelEn: 'Warm Amber' },
  { id: 'from-indigo-700 to-violet-900', labelAr: 'بنفسجي ملكي', labelEn: 'Royal Indigo' },
  { id: 'from-rose-700 to-red-900', labelAr: 'أحمر كلاسيكي', labelEn: 'Classic Crimson' },
  { id: 'from-slate-700 to-zinc-900', labelAr: 'رمادي فولاذي', labelEn: 'Steel Slate' },
];

const AI_BOOK_PROMPTS_AR = [
  'كتب تصميم التناضح العكسي RO',
  'أدلة أغشية FilmTec و Hydranautics',
  'الغسيل الكيميائي للأغشية CIP',
  'معالجة المياه ومؤشر التلوث SDI',
  'استرجاع الطاقة وأجهزة ERD',
  'السلامة المهنية في محطات التحلية HSE',
];

const AI_BOOK_PROMPTS_EN = [
  'SWRO Reverse Osmosis Design Textbooks',
  'DuPont FilmTec & Hydranautics Membrane Manuals',
  'RO Membrane Chemical Cleaning CIP Guides',
  'Seawater Pretreatment & SDI Fouling Control',
  'Energy Recovery Devices ERD & SEC Optimization',
  'Desalination Plant Water Chemistry & HSE',
];

function stripFileExtension(fileName: string): string {
  return fileName
    .replace(/\.(pdf|txt|md|markdown|epub|docx?)$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function triggerBookTextDownload(item: {
  title: string;
  author: string;
  category: string;
  summary: string;
  content: string;
  externalUrl?: string;
}) {
  const safeName =
    item.title
      .replace(/[^\p{L}\p{N}\-_ ]+/gu, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'library_book';

  const body = [
    item.title,
    '='.repeat(Math.min(60, Math.max(20, item.title.length))),
    `Author / Source: ${item.author}`,
    `Category: ${item.category}`,
    item.externalUrl ? `Reference URL: ${item.externalUrl}` : '',
    '',
    '--- Summary ---',
    item.summary,
    '',
    '--- Content ---',
    item.content,
    '',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const blob = new Blob(['\ufeff' + body], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, `${safeName}.txt`);
}

export const PublicLibraryView: React.FC<PublicLibraryViewProps> = ({
  items,
  currentUserName,
  onAddItem,
  onToggleBookmark,
  onDeleteItem,
  canManage,
  activeTheme,
  lang = 'ar',
  aiEnabled = true,
}) => {
  const isEn = lang === 'en';
  const isLight = activeTheme.mode === 'light';

  const [tab, setTab] = useState<'all' | 'book' | 'post' | 'saved'>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Reader modal state
  const [readingItem, setReadingItem] = useState<(LibraryItem | AiFetchedBook) | null>(null);
  const [readerFontSize, setReaderFontSize] = useState<number>(16);
  const [readerPaper, setReaderPaper] = useState<ReaderPaperMode>(isLight ? 'sepia' : 'night');
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfBlobData, setPdfBlobData] = useState<Blob | null>(null);
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [readerTab, setReaderTab] = useState<'pdf' | 'text'>('pdf');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const readerContainerRef = useRef<HTMLDivElement | null>(null);

  const toggleFullscreen = () => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next) {
        try {
          const el = readerContainerRef.current || document.documentElement;
          if (el.requestFullscreen && !document.fullscreenElement) {
            void el.requestFullscreen().catch(() => {});
          }
        } catch {}
      } else {
        try {
          if (document.fullscreenElement && document.exitFullscreen) {
            void document.exitFullscreen().catch(() => {});
          }
        } catch {}
      }
      return next;
    });
  };

  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, [isFullscreen]);

  // Phone back button integration for modals and reader
  useEffect(() => {
    if (!isFullscreen) return;
    return registerBackHandler(() => {
      toggleFullscreen();
    });
  }, [isFullscreen]);

  useEffect(() => {
    if (!readingItem) return;
    return registerBackHandler(() => {
      setReadingItem(null);
    });
  }, [readingItem]);

  // Add File (PDF / Book) drawer state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadAuthor, setUploadAuthor] = useState(currentUserName);
  const [uploadCategory, setUploadCategory] = useState('');
  const [uploadPages, setUploadPages] = useState('');
  const [uploadSummary, setUploadSummary] = useState('');
  const [uploadCover, setUploadCover] = useState(COVER_OPTIONS[0].id);
  const [uploadTextPreview, setUploadTextPreview] = useState('');
  const [uploadSaving, setUploadSaving] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Manual add modal/drawer
  const [showAddForm, setShowAddForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Dedicated AI Book Fetching Assistant state
  const [showAiPanel, setShowAiPanel] = useState<boolean>(false);
  const [aiQuery, setAiQuery] = useState<string>('');
  const [aiCategoryHint, setAiCategoryHint] = useState<string>('');
  const [aiCount, setAiCount] = useState<number>(4);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState<string>('');
  const [aiBooks, setAiBooks] = useState<AiFetchedBook[]>([]);
  const [aiSources, setAiSources] = useState<AiSourceLink[]>([]);
  const [addedTitles, setAddedTitles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!showUploadForm) return;
    return registerBackHandler(() => {
      setShowUploadForm(false);
    });
  }, [showUploadForm]);

  useEffect(() => {
    if (!showAiPanel) return;
    return registerBackHandler(() => {
      setShowAiPanel(false);
    });
  }, [showAiPanel]);

  useEffect(() => {
    if (!showAddForm) return;
    return registerBackHandler(() => {
      setShowAddForm(false);
    });
  }, [showAddForm]);

  // Manual add item draft
  const [draftType, setDraftType] = useState<LibraryItemType>('book');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftAuthor, setDraftAuthor] = useState(currentUserName);
  const [draftCategory, setDraftCategory] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftPages, setDraftPages] = useState<string>('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftTags, setDraftTags] = useState('');
  const [draftCover, setDraftCover] = useState(COVER_OPTIONS[0].id);

  // Load stored PDF/binary file into ObjectURL when opening reader
  useEffect(() => {
    let activeUrl: string | null = null;
    let cancelled = false;

    const loadStoredFile = async () => {
      if (!readingItem || !readingItem.fileStorageKey) {
        setPdfBlobUrl(null);
        setPdfBlobData(null);
        setPdfError(null);
        setPdfLoading(false);
        setReaderTab('text');
        return;
      }

      const isPdf =
        readingItem.fileMimeType?.includes('pdf') ||
        readingItem.fileName?.toLowerCase().endsWith('.pdf');

      if (!isPdf) {
        setPdfBlobUrl(null);
        setPdfBlobData(null);
        setPdfError(null);
        setPdfLoading(false);
        setReaderTab('text');
        return;
      }

      setPdfLoading(true);
      setPdfError(null);
      setPdfBlobData(null);
      setReaderTab('pdf');

      try {
        const record = await getLibraryFileBlob(readingItem.fileStorageKey);
        if (cancelled) return;
        if (!record) {
          setPdfError(
            isEn
              ? 'The PDF file was not found in browser storage.'
              : 'تعذر العثور على ملف PDF داخل تخزين المتصفح المحلي.'
          );
          setPdfBlobUrl(null);
          setPdfBlobData(null);
        } else {
          const pdfBlob =
            record.blob.type === 'application/pdf'
              ? record.blob
              : new Blob([record.blob], { type: 'application/pdf' });
          activeUrl = URL.createObjectURL(pdfBlob);
          setPdfBlobUrl(activeUrl);
          setPdfBlobData(pdfBlob);
        }
      } catch (err: any) {
        if (!cancelled) {
          setPdfError(
            err?.message ||
              (isEn ? 'Failed to open PDF file.' : 'حدث خطأ أثناء فتح ملف PDF.')
          );
        }
      } finally {
        if (!cancelled) {
          setPdfLoading(false);
        }
      }
    };

    void loadStoredFile();

    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [readingItem, isEn]);

  const existingTitleSet = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => set.add(i.title.trim().toLowerCase()));
    return set;
  }, [items]);

  const categories = useMemo(
    () => Array.from(new Set(items.map((i) => i.category).filter(Boolean))),
    [items]
  );

  const counts = useMemo(
    () => ({
      all: items.length,
      book: items.filter((i) => i.type === 'book').length,
      post: items.filter((i) => i.type === 'post').length,
      saved: items.filter((i) => i.bookmarked).length,
    }),
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const seenIds = new Set<string>();
    return items.filter((item) => {
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      if (tab === 'book' && item.type !== 'book') return false;
      if (tab === 'post' && item.type !== 'post') return false;
      if (tab === 'saved' && !item.bookmarked) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        (item.fileName || '').toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, tab, categoryFilter, search]);

  const handlePickFile = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadError(null);
    const lower = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
    const isText =
      file.type.startsWith('text/') ||
      lower.endsWith('.txt') ||
      lower.endsWith('.md') ||
      lower.endsWith('.markdown');

    if (!isPdf && !isText) {
      setUploadError(
        isEn
          ? 'Please select a PDF file (.pdf) or a text book file (.txt / .md).'
          : 'يرجى اختيار ملف بصيغة PDF أو ملف نصي (.txt / .md).'
      );
      return;
    }

    setSelectedFile(file);
    if (!uploadTitle.trim()) {
      setUploadTitle(stripFileExtension(file.name));
    }

    if (isText) {
      try {
        const text = await file.text();
        setUploadTextPreview(text);
        if (!uploadSummary.trim()) {
          setUploadSummary(text.trim().slice(0, 160));
        }
      } catch {
        setUploadTextPreview('');
      }
    } else {
      setUploadTextPreview('');
    }
  };

  const handleSaveUploadedFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError(
        isEn ? 'Please select a PDF or book file first.' : 'يرجى اختيار ملف الكتاب أو ملف PDF أولاً.'
      );
      return;
    }

    const finalTitle = uploadTitle.trim() || stripFileExtension(selectedFile.name) || selectedFile.name;
    const isPdf =
      selectedFile.type === 'application/pdf' || selectedFile.name.toLowerCase().endsWith('.pdf');
    const mimeType = selectedFile.type || (isPdf ? 'application/pdf' : 'text/plain');
    const storageKey = `libfile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    setUploadSaving(true);
    setUploadError(null);

    try {
      await saveLibraryFileBlob(storageKey, selectedFile, selectedFile.name, mimeType);

      const contentText = uploadTextPreview.trim()
        ? uploadTextPreview.trim()
        : uploadSummary.trim() ||
          (isEn
            ? `Uploaded PDF document: ${selectedFile.name} (${formatFileSize(selectedFile.size)}). Click Read PDF or Download PDF to view the full document.`
            : `كتاب مرفوع بصيغة PDF: ${selectedFile.name} (${formatFileSize(selectedFile.size)}). يمكنك قراءة الكتاب مباشرة داخل العارض أو تنزيله على جهازك.`);

      const words = contentText.split(/\s+/).length;

      onAddItem({
        type: 'book',
        title: finalTitle,
        author: uploadAuthor.trim() || currentUserName,
        category: uploadCategory.trim() || (isEn ? 'PDF Books' : 'كتب ومراجع PDF'),
        summary:
          uploadSummary.trim() ||
          (isEn
            ? `PDF book (${formatFileSize(selectedFile.size)}) ready for reading & download.`
            : `كتاب إلكتروني بصيغة ${isPdf ? 'PDF' : 'نص'} (${formatFileSize(selectedFile.size)}) متاح للقراءة والتنزيل.`),
        content: contentText,
        coverColor: uploadCover,
        readMinutes: Math.max(2, Math.round(words / 180)),
        pages: uploadPages ? Number(uploadPages) : undefined,
        fileStorageKey: storageKey,
        fileName: selectedFile.name,
        fileMimeType: mimeType,
        fileSizeBytes: selectedFile.size,
        tags: isPdf ? ['PDF', 'مكتبتي'] : ['كتاب', 'نص'],
      });

      setSelectedFile(null);
      setUploadTitle('');
      setUploadCategory('');
      setUploadPages('');
      setUploadSummary('');
      setUploadTextPreview('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setShowUploadForm(false);
    } catch (err: any) {
      setUploadError(
        err?.message ||
          (isEn ? 'Failed to store uploaded file in library.' : 'تعذر حفظ الملف المرفوع في المكتبة.')
      );
    } finally {
      setUploadSaving(false);
    }
  };

  const handleDownloadLibraryItem = async (item: LibraryItem | AiFetchedBook) => {
    if (item.fileStorageKey) {
      try {
        const record = await getLibraryFileBlob(item.fileStorageKey);
        if (record) {
          triggerBlobDownload(record.blob, record.fileName || item.fileName || `${item.title}.pdf`);
          return;
        }
      } catch {
        // fallback below if storage read fails
      }
    }
    triggerBookTextDownload(item);
  };

  const handleSubmitManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim() || !draftContent.trim()) return;
    const words = draftContent.trim().split(/\s+/).length;
    onAddItem({
      type: draftType,
      title: draftTitle.trim(),
      author: draftAuthor.trim() || currentUserName,
      category:
        draftCategory.trim() ||
        (draftType === 'book' ? (isEn ? 'Reference' : 'مرجع عام') : isEn ? 'Notes' : 'تدوينة'),
      summary: draftSummary.trim() || draftContent.trim().slice(0, 140),
      content: draftContent.trim(),
      coverColor: draftCover,
      readMinutes: Math.max(1, Math.round(words / 180)),
      pages: draftType === 'book' && draftPages ? Number(draftPages) : undefined,
      externalUrl: draftUrl.trim() || undefined,
      tags: draftTags
        .split(/[,،]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 6),
    });
    setDraftTitle('');
    setDraftSummary('');
    setDraftContent('');
    setDraftCategory('');
    setDraftPages('');
    setDraftUrl('');
    setDraftTags('');
    setShowAddForm(false);
  };

  const handleAiDiscover = async (overrideQuery?: string) => {
    const queryToUse = (overrideQuery ?? aiQuery).trim();
    if (!queryToUse && !aiCategoryHint.trim()) return;
    if (overrideQuery !== undefined) {
      setAiQuery(overrideQuery);
    }

    if (!aiEnabled) {
      setAiError(
        isEn
          ? 'AI features are currently disabled in system settings.'
          : 'ميزة الذكاء الاصطناعي معطّلة حالياً من إعدادات النظام.'
      );
      return;
    }

    setShowAiPanel(true);
    setShowUploadForm(false);
    setAiLoading(true);
    setAiError(null);
    setAiMessage('');
    setAiBooks([]);
    setAiSources([]);

    try {
      const res = await fetch('/api/gemini/fetch-books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: queryToUse,
          category: aiCategoryHint.trim(),
          count: aiCount,
          language: lang,
          existingTitles: items.map((i) => i.title).slice(0, 30),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      const fetchedList: AiFetchedBook[] = Array.isArray(data?.books)
        ? data.books.map((b: Omit<LibraryItem, 'id' | 'createdAt'>, idx: number) => ({
            ...b,
            tempId: `ai-book-${Date.now()}-${idx}`,
          }))
        : [];

      setAiBooks(fetchedList);
      setAiMessage(typeof data?.assistantMessage === 'string' ? data.assistantMessage : '');
      setAiSources(Array.isArray(data?.sources) ? data.sources : []);
      if (fetchedList.length === 0) {
        setAiError(
          isEn
            ? 'No matching books returned for this query. Try broadening your topic.'
            : 'لم يتم العثور على كتب مطابقة لهذا الوصف، جرّب صياغة موضوع أوسع قليلاً.'
        );
      }
    } catch (err: any) {
      setAiError(
        err?.message ||
          (isEn
            ? 'Failed to contact the AI book assistant.'
            : 'تعذر الاتصال بمساعد جلب الكتب الذكي، تأكد من إعداد مفتاح Gemini أو الاتصال بالشبكة.')
      );
    } finally {
      setAiLoading(false);
    }
  };

  const isBookAlreadyInLibrary = (title: string) => {
    const key = title.trim().toLowerCase();
    return Boolean(addedTitles[key] || existingTitleSet.has(key));
  };

  const handleImportAiBook = (book: AiFetchedBook) => {
    const key = book.title.trim().toLowerCase();
    if (isBookAlreadyInLibrary(book.title)) return;
    const { tempId: _omit, ...payload } = book;
    onAddItem(payload);
    setAddedTitles((prev) => ({ ...prev, [key]: true }));
  };

  const handleImportAllAiBooks = () => {
    const batchAdded = new Set<string>();
    aiBooks.forEach((b) => {
      const key = b.title.trim().toLowerCase();
      if (!batchAdded.has(key) && !isBookAlreadyInLibrary(b.title)) {
        batchAdded.add(key);
        handleImportAiBook(b);
      }
    });
  };

  const unaddedAiCount = aiBooks.filter((b) => !isBookAlreadyInLibrary(b.title)).length;

  const readerStyles =
    readerPaper === 'sepia'
      ? {
          bg: '#f7efe0',
          headerBg: '#efe3cb',
          text: '#2c2218',
          muted: '#6f5c47',
          border: '#dfd0b4',
          accent: '#9a5b13',
        }
      : readerPaper === 'day'
      ? {
          bg: '#ffffff',
          headerBg: '#f8fafc',
          text: '#0f172a',
          muted: '#475569',
          border: '#e2e8f0',
          accent: activeTheme.accent,
        }
      : {
          bg: '#0d1420',
          headerBg: '#131d2d',
          text: '#e2e8f0',
          muted: '#94a3b8',
          border: '#1e293b',
          accent: '#38bdf8',
        };

  const isReadingStoredPdf = Boolean(
    readingItem?.fileStorageKey &&
      (readingItem.fileMimeType?.includes('pdf') ||
        readingItem.fileName?.toLowerCase().endsWith('.pdf'))
  );

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-6 space-y-5">
      {/* Maktabti Editorial Library Header + Integrated Search */}
      <section
        className="rounded-3xl border p-5 sm:p-7 shadow-sm space-y-5"
        style={{
          background: isLight
            ? 'linear-gradient(145deg, #fbf7ee 0%, #ffffff 60%, #f3f7fb 100%)'
            : 'linear-gradient(145deg, #111927 0%, #162133 60%, #0f172a 100%)',
          borderColor: activeTheme.border,
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-bold" style={{ color: activeTheme.accent }}>
              <BookMarked className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Maktabti — RO. KABO Digital Library' : 'مكتبتي الرقمية — مكتبة محطة RO. KABO'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight" style={{ color: activeTheme.text }}>
              {isEn ? 'Browse, Read & Upload PDF Books' : 'تصفّح واقرأ وحمّل كتب وملفات PDF'}
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: activeTheme.muted }}>
              {isEn
                ? 'Upload your own PDF books, browse curated desalination references, or use the smart AI librarian to discover and save new technical manuals.'
                : 'مكتبة عربية أنيقة مستوحاة من «مكتبتي»؛ يمكنك إضافة أي كتاب أو ملف PDF ليظهر بنفس غلاف الكتب وتفتحه مباشرة للقراءة أو التنزيل، أو الاستعانة بالمساعد الذكي.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6 shrink-0">
            <div className="text-center">
              <div className="text-xl font-black tabular-nums" style={{ color: activeTheme.text }}>
                {counts.book}
              </div>
              <div className="text-[11px] font-semibold" style={{ color: activeTheme.muted }}>
                {isEn ? 'Books' : 'كتاب ومرجع'}
              </div>
            </div>
            <div className="w-px h-8" style={{ backgroundColor: activeTheme.border }} />
            <div className="text-center">
              <div className="text-xl font-black tabular-nums" style={{ color: activeTheme.text }}>
                {counts.post}
              </div>
              <div className="text-[11px] font-semibold" style={{ color: activeTheme.muted }}>
                {isEn ? 'Notes' : 'تدوينة'}
              </div>
            </div>
            <div className="w-px h-8" style={{ backgroundColor: activeTheme.border }} />
            <div className="text-center">
              <div className="text-xl font-black tabular-nums" style={{ color: activeTheme.accent }}>
                {counts.saved}
              </div>
              <div className="text-[11px] font-semibold" style={{ color: activeTheme.muted }}>
                {isEn ? 'Saved' : 'المحفوظة'}
              </div>
            </div>
          </div>
        </div>

        {/* Maktabti Search & Primary Action Buttons */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search
              className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 ${
                lang === 'ar' ? 'right-3.5' : 'left-3.5'
              }`}
              style={{ color: activeTheme.muted }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isEn
                  ? 'Search book title, author, category, or PDF name...'
                  : 'ابحث باسم الكتاب، المؤلف، التصنيف، أو اسم ملف PDF...'
              }
              className={`w-full min-h-[44px] py-2.5 rounded-2xl border text-sm focus:outline-none ${
                lang === 'ar' ? 'pr-10 pl-9' : 'pl-10 pr-9'
              }`}
              style={{
                backgroundColor: activeTheme.card,
                borderColor: activeTheme.border,
                color: activeTheme.text,
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={isEn ? 'Clear search' : 'مسح البحث'}
                className={`p-1 rounded-lg absolute top-1/2 -translate-y-1/2 hover:opacity-80 ${
                  lang === 'ar' ? 'left-2.5' : 'right-2.5'
                }`}
                style={{ color: activeTheme.muted }}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            {/* Dedicated Add File (PDF / Book) Button */}
            <button
              type="button"
              onClick={() => {
                setShowUploadForm((v) => !v);
                setShowAddForm(false);
                setShowAiPanel(false);
              }}
              className="btn-accent min-h-[44px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold shadow-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition hover:opacity-95"
              style={{
                backgroundColor: activeTheme.accent,
                color: activeTheme.accentText,
              }}
            >
              <FileUp className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Add File / PDF' : 'إضافة ملف'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAiPanel((v) => !v);
                setShowUploadForm(false);
                setShowAddForm(false);
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition hover:opacity-90"
              style={{
                backgroundColor: activeTheme.card,
                borderColor: `${activeTheme.accent}66`,
                color: activeTheme.accent,
              }}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'AI Book Assistant' : 'مساعد جلب الكتب الذكي'}</span>
            </button>

            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setShowAddForm((v) => !v);
                  setShowUploadForm(false);
                }}
                className="min-h-[44px] px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition hover:opacity-90"
                style={{
                  backgroundColor: activeTheme.card,
                  borderColor: activeTheme.border,
                  color: activeTheme.text,
                }}
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Write Post / Book' : 'كتابة كتاب'}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Upload Book / PDF File Panel */}
      {showUploadForm && (
        <form
          onSubmit={handleSaveUploadedFile}
          className="rounded-3xl border p-4 sm:p-6 shadow-md space-y-4"
          style={{
            backgroundColor: activeTheme.card,
            borderColor: `${activeTheme.accent}66`,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileUp className="w-5 h-5 shrink-0" style={{ color: activeTheme.accent }} />
              <div>
                <h2 className="text-base sm:text-lg font-black" style={{ color: activeTheme.text }}>
                  {isEn ? 'Add PDF or Book File to Library' : 'إضافة كتاب أو ملف PDF إلى المكتبة'}
                </h2>
                <p className="text-xs" style={{ color: activeTheme.muted }}>
                  {isEn
                    ? 'Select any PDF or text book file from your device. It will appear as a library book ready for reading and download.'
                    : 'اختر ملف PDF أو كتاب نصي من جهازك، وسيظهر فوراً على رف المكتبة بنفس تصميم الكتب متاحاً للقراءة والتنزيل.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="p-2 rounded-xl border hover:opacity-80"
              style={{ borderColor: activeTheme.border, color: activeTheme.muted }}
              aria-label={isEn ? 'Close upload panel' : 'إغلاق'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drag & Drop / Browse File Zone */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf,.txt,.md,.markdown,text/plain"
            className="hidden"
            onChange={(e) => void handlePickFile(e.target.files?.[0])}
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              void handlePickFile(e.dataTransfer.files?.[0]);
            }}
            className="cursor-pointer rounded-2xl border-2 border-dashed p-5 sm:p-6 text-center transition"
            style={{
              backgroundColor: isDraggingFile ? `${activeTheme.accent}14` : activeTheme.cardAlt,
              borderColor: isDraggingFile || selectedFile ? activeTheme.accent : activeTheme.border,
            }}
          >
            {selectedFile ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <div
                  className={`w-12 h-16 rounded-lg bg-gradient-to-br ${uploadCover} text-white flex items-center justify-center shadow shrink-0`}
                  data-keep-white="true"
                >
                  <FileText className="w-6 h-6" />
                </div>
                <div className="text-center sm:text-start space-y-1 min-w-0">
                  <div className="text-sm font-black truncate max-w-md" style={{ color: activeTheme.text }}>
                    {selectedFile.name}
                  </div>
                  <div className="text-xs font-semibold tabular-nums" style={{ color: activeTheme.accent }}>
                    {formatFileSize(selectedFile.size)} ·{' '}
                    {selectedFile.name.toLowerCase().endsWith('.pdf') ? 'PDF' : 'Text'}
                  </div>
                  <div className="text-[11px]" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Click to choose a different file' : 'اضغط لاختيار ملف آخر'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <Upload className="w-8 h-8 mx-auto" style={{ color: activeTheme.accent }} />
                <div className="text-sm font-bold" style={{ color: activeTheme.text }}>
                  {isEn
                    ? 'Click to choose a PDF or Book file, or drag & drop it here'
                    : 'اضغط هنا لاختيار ملف PDF أو كتاب من جهازك، أو اسحبه وأفلته هنا'}
                </div>
                <div className="text-xs" style={{ color: activeTheme.muted }}>
                  {isEn ? 'Supports PDF (.pdf) and Text (.txt, .md)' : 'يدعم ملفات PDF والكتب النصية (.txt, .md)'}
                </div>
              </div>
            )}
          </div>

          {uploadError && (
            <div
              className="rounded-xl border p-3 flex items-center gap-2 text-xs"
              style={{
                backgroundColor: isLight ? '#fef2f2' : 'rgba(127, 29, 29, 0.28)',
                borderColor: isLight ? '#fca5a5' : 'rgba(244, 63, 94, 0.45)',
                color: isLight ? '#991b1b' : '#fecdd3',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Book Metadata Customization */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Book Title *' : 'عنوان الكتاب *'}
              </label>
              <input
                type="text"
                required
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder={isEn ? 'Auto-filled from filename' : 'يُملأ تلقائياً من اسم الملف'}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Author / Publisher' : 'المؤلف / الجهة'}
              </label>
              <input
                type="text"
                value={uploadAuthor}
                onChange={(e) => setUploadAuthor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Category' : 'القسم / التصنيف'}
              </label>
              <input
                type="text"
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                placeholder={isEn ? 'e.g., RO Manuals, Safety' : 'مثال: التناضح العكسي، أدلة تشغيل'}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Book Cover Style' : 'لون غلاف الكتاب'}
              </label>
              <select
                value={uploadCover}
                onChange={(e) => setUploadCover(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              >
                {COVER_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isEn ? c.labelEn : c.labelAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Pages (optional)' : 'عدد الصفحات (اختياري)'}
              </label>
              <input
                type="number"
                min={1}
                value={uploadPages}
                onChange={(e) => setUploadPages(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Short Description (optional)' : 'نبذة مختصرة (اختياري)'}
              </label>
              <input
                type="text"
                value={uploadSummary}
                onChange={(e) => setUploadSummary(e.target.value)}
                placeholder={isEn ? 'Brief book summary...' : 'وصف مختصر لمحتوى الكتاب...'}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="px-4 py-2 rounded-xl border text-xs font-semibold"
              style={{ borderColor: activeTheme.border, color: activeTheme.muted }}
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="submit"
              disabled={!selectedFile || uploadSaving}
              className="btn-accent min-h-[40px] px-5 py-2 rounded-xl text-xs font-bold shadow-sm inline-flex items-center gap-2 disabled:opacity-50"
              style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
            >
              {uploadSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isEn ? 'Saving...' : 'جاري الحفظ...'}</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{isEn ? 'Add Book to Library' : 'إضافة الكتاب للمكتبة'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Dedicated AI Book Discovery & Fetching Assistant */}
      {showAiPanel && (
        <section
          className="rounded-3xl border p-4 sm:p-6 shadow-md space-y-4"
          style={{
            backgroundColor: activeTheme.card,
            borderColor: `${activeTheme.accent}66`,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 shrink-0" style={{ color: activeTheme.accent }} />
                <h2 className="text-base sm:text-lg font-black" style={{ color: activeTheme.text }}>
                  {isEn ? 'Maktabti AI Book Discovery Assistant' : 'مساعد مكتبتي الذكي لجلب الكتب والمراجع'}
                </h2>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: activeTheme.muted }}>
                {isEn
                  ? 'Describe any engineering topic or manual you need. The assistant searches live web sources, summarizes key technical chapters, and prepares books ready to read and save into your library.'
                  : 'اكتب اسم كتاب أو موضوعاً هندسياً تبحث عنه، وسيقوم المساعد بالبحث عبر الويب وإحضار الكتب والأدلة الفنية مع ملخص ومحتوى جاهز للقراءة والإضافة بضغطة واحدة.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAiPanel(false)}
              className="p-2 rounded-xl border hover:opacity-80"
              style={{ borderColor: activeTheme.border, color: activeTheme.muted }}
              aria-label={isEn ? 'Close AI panel' : 'إغلاق لوحة المساعد'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAiDiscover();
            }}
            className="grid grid-cols-1 md:grid-cols-12 gap-2.5"
          >
            <div className="md:col-span-6">
              <input
                type="text"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g., RO membrane scaling control, FilmTec manual, seawater intake...'
                    : 'مثال: كتب التناضح العكسي، دليل FilmTec، الغسيل الكيميائي للأغشية...'
                }
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none"
                style={{
                  backgroundColor: activeTheme.cardAlt,
                  borderColor: activeTheme.border,
                  color: activeTheme.text,
                }}
              />
            </div>
            <div className="md:col-span-3">
              <input
                type="text"
                value={aiCategoryHint}
                onChange={(e) => setAiCategoryHint(e.target.value)}
                placeholder={isEn ? 'Category (optional)' : 'التصنيف المستهدف (اختياري)'}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-xs focus:outline-none"
                style={{
                  backgroundColor: activeTheme.cardAlt,
                  borderColor: activeTheme.border,
                  color: activeTheme.text,
                }}
              />
            </div>
            <div className="md:col-span-1">
              <select
                value={aiCount}
                onChange={(e) => setAiCount(Number(e.target.value))}
                aria-label={isEn ? 'Book count' : 'عدد الكتب'}
                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-bold focus:outline-none"
                style={{
                  backgroundColor: activeTheme.cardAlt,
                  borderColor: activeTheme.border,
                  color: activeTheme.text,
                }}
              >
                <option value={3}>3 {isEn ? 'books' : 'كتب'}</option>
                <option value={4}>4 {isEn ? 'books' : 'كتب'}</option>
                <option value={6}>6 {isEn ? 'books' : 'كتب'}</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={aiLoading || (!aiQuery.trim() && !aiCategoryHint.trim())}
                className="btn-accent w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition"
                style={{
                  backgroundColor: activeTheme.accent,
                  color: activeTheme.accentText,
                }}
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isEn ? 'Searching...' : 'جاري الجلب...'}</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>{isEn ? 'Fetch Books' : 'جلب الكتب'}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold" style={{ color: activeTheme.muted }}>
              {isEn ? 'Quick topics:' : 'اقتراحات سريعة:'}
            </span>
            {(isEn ? AI_BOOK_PROMPTS_EN : AI_BOOK_PROMPTS_AR).map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={aiLoading}
                onClick={() => handleAiDiscover(preset)}
                className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: activeTheme.cardAlt,
                  borderColor: activeTheme.border,
                  color: activeTheme.text,
                }}
              >
                {preset}
              </button>
            ))}
          </div>

          {aiError && (
            <div
              className="rounded-2xl border p-3.5 flex items-start gap-2.5 text-xs"
              style={{
                backgroundColor: isLight ? '#fef2f2' : 'rgba(127, 29, 29, 0.28)',
                borderColor: isLight ? '#fca5a5' : 'rgba(244, 63, 94, 0.45)',
                color: isLight ? '#991b1b' : '#fecdd3',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {aiBooks.length > 0 && (
            <div className="space-y-4 pt-2 border-t" style={{ borderColor: activeTheme.border }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs font-bold" style={{ color: activeTheme.accent }}>
                  {aiMessage ||
                    (isEn ? `Discovered ${aiBooks.length} books` : `تم العثور على ${aiBooks.length} كتب ومراجع`)}
                </div>
                {unaddedAiCount > 0 && (
                  <button
                    type="button"
                    onClick={handleImportAllAiBooks}
                    className="btn-accent min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? `Add All to Library (${unaddedAiCount})`
                        : `إضافة كل الكتب للمكتبة (${unaddedAiCount})`}
                    </span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {aiBooks.map((book) => {
                  const added = isBookAlreadyInLibrary(book.title);
                  return (
                    <div
                      key={book.tempId}
                      className="rounded-2xl border p-3.5 flex gap-3.5 items-stretch"
                      style={{
                        backgroundColor: activeTheme.cardAlt,
                        borderColor: activeTheme.border,
                      }}
                    >
                      <div
                        onClick={() => setReadingItem(book)}
                        className={`cursor-pointer relative w-20 sm:w-24 shrink-0 rounded-xl bg-gradient-to-br ${book.coverColor} text-white p-2.5 flex flex-col justify-between shadow-md overflow-hidden`}
                        data-keep-white="true"
                      >
                        <div className="absolute inset-y-0 start-0 w-1.5 bg-black/25" />
                        <span className="text-[9px] font-bold opacity-85 line-clamp-1">{book.category}</span>
                        <div className="text-[11px] font-black leading-snug line-clamp-3">{book.title}</div>
                        <span className="text-[9px] opacity-80 truncate">{book.author}</span>
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div className="space-y-1">
                          <h3 className="text-sm font-black leading-snug line-clamp-2" style={{ color: activeTheme.text }}>
                            {book.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: activeTheme.muted }}>
                            <span className="font-semibold" style={{ color: activeTheme.text }}>
                              {book.author}
                            </span>
                            <span>·</span>
                            <span className="tabular-nums">
                              {book.pages ? `${book.pages} ${isEn ? 'p' : 'صفحة'}` : `${book.readMinutes} ${isEn ? 'min' : 'د'}`}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed line-clamp-2" style={{ color: activeTheme.muted }}>
                            {book.summary}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setReadingItem(book)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition hover:opacity-85"
                            style={{
                              backgroundColor: activeTheme.card,
                              borderColor: activeTheme.border,
                              color: activeTheme.text,
                            }}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Preview' : 'معاينة'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={added}
                            onClick={() => handleImportAiBook(book)}
                            className={`min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition ${
                              added ? 'opacity-80 cursor-default' : 'btn-accent hover:opacity-95'
                            }`}
                            style={
                              added
                                ? {
                                    backgroundColor: isLight ? '#ecfdf5' : 'rgba(16, 185, 129, 0.2)',
                                    color: isLight ? '#065f46' : '#6ee7b7',
                                    border: `1px solid ${isLight ? '#6ee7b7' : 'rgba(16, 185, 129, 0.4)'}`,
                                  }
                                : {
                                    backgroundColor: activeTheme.accent,
                                    color: activeTheme.accentText,
                                  }
                            }
                          >
                            {added ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>{isEn ? 'Added to Library' : 'تمت الإضافة للمكتبة'}</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                <span>{isEn ? 'Add to Library' : 'إضافة للمكتبة'}</span>
                              </>
                            )}
                          </button>

                          {book.externalUrl && (
                            <a
                              href={book.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 hover:opacity-85"
                              style={{
                                backgroundColor: activeTheme.card,
                                borderColor: activeTheme.border,
                                color: activeTheme.accent,
                              }}
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>{isEn ? 'Source' : 'المصدر'}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {aiSources.length > 0 && (
                <div className="pt-2 border-t space-y-1.5" style={{ borderColor: activeTheme.border }}>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: activeTheme.muted }}>
                    <Globe className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Grounded Web Sources:' : 'مصادر البحث الموثوقة:'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {aiSources.map((src, idx) => (
                      <a
                        key={`${src.url}-${idx}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] hover:underline max-w-xs truncate"
                        style={{
                          backgroundColor: activeTheme.card,
                          borderColor: activeTheme.border,
                          color: activeTheme.accent,
                        }}
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{src.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Manual Add Book / Post Form */}
      {showAddForm && canManage && (
        <form
          onSubmit={handleSubmitManual}
          className="rounded-3xl border p-4 sm:p-6 shadow-md space-y-3.5"
          style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-black" style={{ color: activeTheme.text }}>
              {isEn ? 'Publish Book or Note' : 'كتابة ونشر كتاب أو تدوينة جديدة في المكتبة'}
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1.5 rounded-lg opacity-75 hover:opacity-100"
              style={{ color: activeTheme.muted }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Type' : 'النوع'}
              </label>
              <select
                value={draftType}
                onChange={(e) => setDraftType(e.target.value as LibraryItemType)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              >
                <option value="book">{isEn ? 'Book / Reference' : 'كتاب / مرجع'}</option>
                <option value="post">{isEn ? 'Article / Blog Post' : 'تدوينة / مقال'}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Title *' : 'العنوان *'}
              </label>
              <input
                required
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Author' : 'المؤلف / الكاتب'}
              </label>
              <input
                type="text"
                value={draftAuthor}
                onChange={(e) => setDraftAuthor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Category' : 'التصنيف'}
              </label>
              <input
                type="text"
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value)}
                placeholder={isEn ? 'e.g., RO Basics, CIP, Safety' : 'مثال: التناضح العكسي، CIP، سلامة'}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Cover Theme' : 'لون الغلاف'}
              </label>
              <select
                value={draftCover}
                onChange={(e) => setDraftCover(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              >
                {COVER_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isEn ? c.labelEn : c.labelAr}
                  </option>
                ))}
              </select>
            </div>
            {draftType === 'book' ? (
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                  {isEn ? 'Pages (optional)' : 'عدد الصفحات (اختياري)'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={draftPages}
                  onChange={(e) => setDraftPages(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs"
                  style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                  {isEn ? 'Tags (comma separated)' : 'الوسوم (افصل بفاصلة)'}
                </label>
                <input
                  type="text"
                  value={draftTags}
                  onChange={(e) => setDraftTags(e.target.value)}
                  placeholder="SWRO, CIP, طاقة"
                  className="w-full px-3 py-2 rounded-xl border text-xs"
                  style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Short Summary' : 'ملخص قصير'}
              </label>
              <input
                type="text"
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'External PDF / Link (optional)' : 'رابط PDF أو مرجع خارجي (اختياري)'}
              </label>
              <input
                type="url"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
              {isEn ? 'Full Text / Content *' : 'النص الكامل أو محتوى الكتاب *'}
            </label>
            <textarea
              required
              rows={5}
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border text-xs leading-relaxed"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl border text-xs font-semibold"
              style={{ borderColor: activeTheme.border, color: activeTheme.muted }}
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="submit"
              className="btn-accent px-5 py-2 rounded-xl text-xs font-bold shadow-sm"
              style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
            >
              {isEn ? 'Publish' : 'نشر في المكتبة'}
            </button>
          </div>
        </form>
      )}

      {/* Maktabti Shelves & Category Navigation Bar */}
      <div
        className="rounded-2xl border p-3 space-y-3"
        style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: isEn ? `All (${counts.all})` : `الكل (${counts.all})`, icon: Library },
              { id: 'book', label: isEn ? `Books (${counts.book})` : `الكتب (${counts.book})`, icon: BookOpen },
              { id: 'post', label: isEn ? `Notes (${counts.post})` : `التدوينات (${counts.post})`, icon: Feather },
              { id: 'saved', label: isEn ? `Saved (${counts.saved})` : `المحفوظة (${counts.saved})`, icon: Bookmark },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                    active ? 'btn-accent shadow-sm' : ''
                  }`}
                  style={
                    active
                      ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText, borderColor: activeTheme.accent }
                      : { backgroundColor: activeTheme.cardAlt, color: activeTheme.muted, borderColor: activeTheme.border }
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label={isEn ? 'Bookshelf grid view' : 'عرض شبكة الأغلفة'}
              className={`p-2 rounded-xl border transition ${viewMode === 'grid' ? 'btn-accent' : ''}`}
              style={
                viewMode === 'grid'
                  ? { backgroundColor: activeTheme.accent, borderColor: activeTheme.accent, color: activeTheme.accentText }
                  : { backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.muted }
              }
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label={isEn ? 'Catalog list view' : 'عرض قائمة مفصلة'}
              className={`p-2 rounded-xl border transition ${viewMode === 'list' ? 'btn-accent' : ''}`}
              style={
                viewMode === 'list'
                  ? { backgroundColor: activeTheme.accent, borderColor: activeTheme.accent, color: activeTheme.accentText }
                  : { backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.muted }
              }
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t" style={{ borderColor: activeTheme.border }}>
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition ${
                categoryFilter === 'all' ? 'btn-accent' : ''
              }`}
              style={
                categoryFilter === 'all'
                  ? { backgroundColor: activeTheme.accent, borderColor: activeTheme.accent, color: activeTheme.accentText }
                  : { backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.muted }
              }
            >
              {isEn ? 'All Categories' : 'كل الأقسام'}
            </button>
            {categories.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(active ? 'all' : cat)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition ${
                    active ? 'btn-accent' : ''
                  }`}
                  style={
                    active
                      ? { backgroundColor: activeTheme.accent, borderColor: activeTheme.accent, color: activeTheme.accentText }
                      : { backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.muted }
                  }
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bookshelf Showcase */}
      {filtered.length === 0 ? (
        <div
          className="p-10 rounded-3xl border border-dashed text-center space-y-3"
          style={{ borderColor: activeTheme.border, backgroundColor: activeTheme.card }}
        >
          <p className="text-sm font-semibold" style={{ color: activeTheme.muted }}>
            {isEn
              ? 'No books in your shelf match this search yet.'
              : 'لا توجد كتب مطابقة للبحث الحالي في المكتبة.'}
          </p>
          {search.trim() && (
            <button
              type="button"
              onClick={() => handleAiDiscover(search.trim())}
              className="btn-accent min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2"
              style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isEn
                  ? `Ask AI Assistant to fetch books for "${search.trim()}"`
                  : `ابحث بالمساعد الذكي لجلب كتب عن «${search.trim()}»`}
              </span>
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((item) => {
            const hasUploadedPdf = Boolean(
              item.fileStorageKey &&
                (item.fileMimeType?.includes('pdf') || item.fileName?.toLowerCase().endsWith('.pdf'))
            );
            return (
              <article
                key={item.id}
                className="group rounded-2xl border overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
                style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
              >
                {/* Maktabti-inspired Vertical Book Cover with Binding Spine */}
                <div
                  onClick={() => setReadingItem(item)}
                  className="p-4 pb-3 flex justify-center cursor-pointer"
                  style={{
                    backgroundColor: isLight ? '#f6f2e9' : activeTheme.cardAlt,
                  }}
                >
                  <div
                    className={`relative w-full max-w-[190px] aspect-[3/4] rounded-xl bg-gradient-to-br ${item.coverColor} text-white p-4 flex flex-col justify-between shadow-lg transition-transform duration-200 group-hover:-translate-y-1 overflow-hidden`}
                    data-keep-white="true"
                  >
                    <div className="absolute inset-y-0 start-0 w-2.5 bg-gradient-to-r from-black/35 via-white/15 to-transparent pointer-events-none" />
                    <div className="absolute inset-y-0 end-0 w-1 bg-white/20 pointer-events-none" />

                    <div className="flex items-start justify-between gap-2 relative z-10">
                      <span className="text-[10px] font-bold bg-black/25 px-2 py-0.5 rounded-md truncate max-w-[115px]">
                        {hasUploadedPdf ? 'PDF · ' + item.category : item.category}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBookmark(item.id);
                        }}
                        title={isEn ? 'Save book' : 'حفظ الكتاب'}
                        className="p-1.5 rounded-lg bg-black/25 hover:bg-black/45 transition"
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${item.bookmarked ? 'fill-amber-400 text-amber-400' : 'text-white'}`}
                        />
                      </button>
                    </div>

                    <div className="relative z-10 my-auto py-2">
                      <div className="w-8 h-0.5 bg-white/50 mb-2 rounded-full" />
                      <h3 className="text-sm sm:text-base font-black leading-snug line-clamp-4 drop-shadow-sm">
                        {item.title}
                      </h3>
                    </div>

                    <div className="relative z-10 pt-2 border-t border-white/20 flex items-center justify-between text-[10px] font-semibold opacity-90 gap-2">
                      <span className="truncate">{item.author}</span>
                      {item.pages ? (
                        <span className="tabular-nums shrink-0">{item.pages} ص</span>
                      ) : item.fileSizeBytes ? (
                        <span className="tabular-nums shrink-0">{formatFileSize(item.fileSizeBytes)}</span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Book Metadata & Dual Action Strip */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: activeTheme.muted }}>
                      <span className="inline-flex items-center gap-1 font-semibold truncate" style={{ color: activeTheme.text }}>
                        <User className="w-3 h-3 shrink-0" style={{ color: activeTheme.accent }} />
                        <span className="truncate">{item.author}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                        {hasUploadedPdf && item.fileSizeBytes ? (
                          <span>{formatFileSize(item.fileSizeBytes)}</span>
                        ) : (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>
                              {item.readMinutes} {isEn ? 'min' : 'د'}
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed line-clamp-2" style={{ color: activeTheme.muted }}>
                      {item.summary}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t flex items-center gap-1.5" style={{ borderColor: activeTheme.border }}>
                    <button
                      type="button"
                      onClick={() => setReadingItem(item)}
                      className="btn-accent flex-1 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition hover:opacity-95"
                      style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Read' : 'قراءة'}</span>
                    </button>

                    {item.fileStorageKey ? (
                      <button
                        type="button"
                        onClick={() => void handleDownloadLibraryItem(item)}
                        title={isEn ? 'Download file' : 'تنزيل الملف'}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1 transition hover:opacity-85"
                        style={{
                          backgroundColor: activeTheme.cardAlt,
                          borderColor: activeTheme.border,
                          color: activeTheme.text,
                        }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{hasUploadedPdf ? 'PDF' : isEn ? 'Save' : 'تنزيل'}</span>
                      </button>
                    ) : item.externalUrl ? (
                      <a
                        href={item.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={isEn ? 'Open PDF / Source' : 'تنزيل / فتح PDF'}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1 transition hover:opacity-85"
                        style={{
                          backgroundColor: activeTheme.cardAlt,
                          borderColor: activeTheme.border,
                          color: activeTheme.text,
                        }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleDownloadLibraryItem(item)}
                        title={isEn ? 'Download book copy' : 'تنزيل نسخة نصية'}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center transition hover:opacity-85"
                        style={{
                          backgroundColor: activeTheme.cardAlt,
                          borderColor: activeTheme.border,
                          color: activeTheme.text,
                        }}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {canManage &&
                      (confirmDeleteId === item.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteItem(item.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold"
                        >
                          {isEn ? 'Confirm' : 'تأكيد'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          title={isEn ? 'Delete' : 'حذف'}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-rose-500 border-rose-500/30 hover:bg-rose-500/10 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Catalog List View */
        <div className="space-y-3">
          {filtered.map((item) => {
            const hasUploadedPdf = Boolean(
              item.fileStorageKey &&
                (item.fileMimeType?.includes('pdf') || item.fileName?.toLowerCase().endsWith('.pdf'))
            );
            return (
              <article
                key={item.id}
                className="rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 shadow-sm hover:shadow-md transition"
                style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
              >
                <div
                  onClick={() => setReadingItem(item)}
                  className={`cursor-pointer relative w-20 h-28 shrink-0 rounded-xl bg-gradient-to-br ${item.coverColor} text-white p-2.5 flex flex-col justify-between shadow-md overflow-hidden`}
                  data-keep-white="true"
                >
                  <div className="absolute inset-y-0 start-0 w-1.5 bg-black/30" />
                  <span className="text-[9px] font-bold opacity-85 line-clamp-1">
                    {hasUploadedPdf ? 'PDF' : item.type === 'book' ? 'كتاب' : 'تدوينة'}
                  </span>
                  <div className="text-[11px] font-black leading-tight line-clamp-3">{item.title}</div>
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: activeTheme.muted }}>
                    <span className="font-bold" style={{ color: activeTheme.accent }}>
                      {item.category}
                    </span>
                    <span>·</span>
                    <span className="font-semibold" style={{ color: activeTheme.text }}>
                      {item.author}
                    </span>
                    {item.fileSizeBytes ? (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">{formatFileSize(item.fileSizeBytes)}</span>
                      </>
                    ) : (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">
                          {item.readMinutes} {isEn ? 'min' : 'د'}
                        </span>
                      </>
                    )}
                    {item.pages && (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">
                          {item.pages} {isEn ? 'pages' : 'صفحة'}
                        </span>
                      </>
                    )}
                  </div>
                  <h3
                    onClick={() => setReadingItem(item)}
                    className="text-base font-black cursor-pointer hover:underline"
                    style={{ color: activeTheme.text }}
                  >
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed line-clamp-2" style={{ color: activeTheme.muted }}>
                    {item.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(item.id)}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border transition"
                    style={{
                      backgroundColor: activeTheme.cardAlt,
                      borderColor: activeTheme.border,
                      color: item.bookmarked ? '#f59e0b' : activeTheme.muted,
                    }}
                  >
                    <Bookmark className={`w-4 h-4 ${item.bookmarked ? 'fill-amber-400 text-amber-400' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadingItem(item)}
                    className="btn-accent min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                    style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Read' : 'قراءة'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadLibraryItem(item)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
                    style={{
                      backgroundColor: activeTheme.cardAlt,
                      borderColor: activeTheme.border,
                      color: activeTheme.text,
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Download' : 'تنزيل'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Comfortable Maktabti Multi-Mode Book & PDF Reader Modal */}
      {readingItem && (
        <div
          className={`fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center ${
            isFullscreen ? 'p-0' : 'p-2 sm:p-6'
          }`}
        >
          <div
            ref={readerContainerRef}
            className={`w-full ${
              isFullscreen
                ? 'h-screen w-screen max-w-none max-h-none rounded-none m-0 border-0 flex flex-col'
                : isReadingStoredPdf && readerTab === 'pdf'
                ? 'max-w-5xl h-[90vh] rounded-3xl border shadow-2xl overflow-hidden flex flex-col'
                : 'max-w-5xl max-h-[94vh] rounded-3xl border shadow-2xl overflow-hidden flex flex-col'
            }`}
            style={{
              backgroundColor: readerStyles.bg,
              borderColor: readerStyles.border,
            }}
          >
            {/* Reader Toolbar */}
            <div
              className="p-4 sm:p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
              style={{
                backgroundColor: readerStyles.headerBg,
                borderColor: readerStyles.border,
              }}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold" style={{ color: readerStyles.accent }}>
                  <span>{readingItem.category}</span>
                  <span>·</span>
                  <span>{readingItem.author}</span>
                  {readingItem.fileSizeBytes && (
                    <>
                      <span>·</span>
                      <span className="tabular-nums">{formatFileSize(readingItem.fileSizeBytes)}</span>
                    </>
                  )}
                  {readingItem.pages && (
                    <>
                      <span>·</span>
                      <span className="tabular-nums">
                        {readingItem.pages} {isEn ? 'pages' : 'صفحة'}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-black leading-snug" style={{ color: readerStyles.text }}>
                  {readingItem.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {isReadingStoredPdf && (
                  <>
                    <button
                      type="button"
                      onClick={() => setReaderTab('pdf')}
                      className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold"
                      style={{
                        backgroundColor: readerTab === 'pdf' ? readerStyles.accent : 'transparent',
                        color: readerTab === 'pdf' ? '#ffffff' : readerStyles.text,
                        borderColor: readerStyles.border,
                      }}
                    >
                      {isEn ? 'PDF View' : 'عرض PDF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReaderTab('text')}
                      className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold"
                      style={{
                        backgroundColor: readerTab === 'text' ? readerStyles.accent : 'transparent',
                        color: readerTab === 'text' ? '#ffffff' : readerStyles.text,
                        borderColor: readerStyles.border,
                      }}
                    >
                      {isEn ? 'Notes' : 'نبذة الكتاب'}
                    </button>
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition"
                      style={{
                        backgroundColor: isFullscreen ? readerStyles.accent : 'transparent',
                        color: isFullscreen ? '#ffffff' : readerStyles.text,
                        borderColor: readerStyles.border,
                      }}
                      title={isFullscreen ? (isEn ? 'Exit Fullscreen' : 'تصغير الشاشة') : (isEn ? 'Fullscreen' : 'ملء الشاشة')}
                    >
                      {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      <span>{isFullscreen ? (isEn ? 'Exit' : 'تصغير') : (isEn ? 'Fullscreen' : 'ملء الشاشة')}</span>
                    </button>
                  </>
                )}

                {(!isReadingStoredPdf || readerTab === 'text') && (
                  <>
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition"
                      style={{
                        backgroundColor: isFullscreen ? readerStyles.accent : 'transparent',
                        color: isFullscreen ? '#ffffff' : readerStyles.text,
                        borderColor: readerStyles.border,
                      }}
                      title={isFullscreen ? (isEn ? 'Exit Fullscreen' : 'تصغير الشاشة') : (isEn ? 'Fullscreen' : 'ملء الشاشة')}
                    >
                      {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      <span>{isFullscreen ? (isEn ? 'Exit' : 'تصغير') : (isEn ? 'Fullscreen' : 'ملء الشاشة')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReaderPaper('sepia')}
                      className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold"
                      style={{
                        backgroundColor: readerPaper === 'sepia' ? '#9a5b13' : '#f7efe0',
                        color: readerPaper === 'sepia' ? '#ffffff' : '#2c2218',
                        borderColor: '#d4be98',
                      }}
                    >
                      {isEn ? 'Warm' : 'ورقي دافئ'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReaderPaper('day')}
                      className="px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1"
                      style={{
                        backgroundColor: readerPaper === 'day' ? '#0f172a' : '#ffffff',
                        color: readerPaper === 'day' ? '#ffffff' : '#0f172a',
                        borderColor: '#cbd5e1',
                      }}
                    >
                      <Sun className="w-3 h-3" />
                      <span>{isEn ? 'Day' : 'نهاري'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReaderPaper('night')}
                      className="px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1"
                      style={{
                        backgroundColor: readerPaper === 'night' ? '#38bdf8' : '#0f172a',
                        color: readerPaper === 'night' ? '#0f172a' : '#e2e8f0',
                        borderColor: '#334155',
                      }}
                    >
                      <Moon className="w-3 h-3" />
                      <span>{isEn ? 'Night' : 'ليلي'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReaderFontSize((s) => Math.max(13, s - 1))}
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-bold"
                      style={{ borderColor: readerStyles.border, color: readerStyles.text }}
                    >
                      A-
                    </button>
                    <button
                      type="button"
                      onClick={() => setReaderFontSize((s) => Math.min(24, s + 1))}
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-bold"
                      style={{ borderColor: readerStyles.border, color: readerStyles.text }}
                    >
                      A+
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => void handleDownloadLibraryItem(readingItem)}
                  title={isEn ? 'Download file' : 'تنزيل الملف'}
                  className="px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5"
                  style={{ borderColor: readerStyles.border, color: readerStyles.text }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Download' : 'تنزيل'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setReadingItem(null)}
                  className="p-2 rounded-lg border"
                  style={{ borderColor: readerStyles.border, color: readerStyles.text }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body: In-App Native PDF Canvas Reader or Book Reading Column */}
            {isReadingStoredPdf && readerTab === 'pdf' ? (
              <div className="flex-1 min-h-0 flex flex-col">
                {pdfLoading ? (
                  <div className="flex-1 min-h-[360px] flex flex-col items-center justify-center gap-2" style={{ color: readerStyles.muted }}>
                    <Loader2 className="w-7 h-7 animate-spin" style={{ color: readerStyles.accent }} />
                    <span className="text-xs font-semibold">
                      {isEn ? 'Loading PDF book...' : 'جاري تجهيز ملف PDF للقراءة...'}
                    </span>
                  </div>
                ) : pdfError || !pdfBlobData ? (
                  <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center gap-3 text-center p-6">
                    <AlertCircle className="w-8 h-8 text-rose-500" />
                    <p className="text-sm font-semibold" style={{ color: readerStyles.text }}>
                      {pdfError || (isEn ? 'PDF preview unavailable.' : 'تعذر عرض معاينة PDF.')}
                    </p>
                  </div>
                ) : (
                  <React.Suspense
                    fallback={
                      <div className="flex-1 min-h-[360px] flex flex-col items-center justify-center gap-2" style={{ color: readerStyles.muted }}>
                        <Loader2 className="w-7 h-7 animate-spin" style={{ color: readerStyles.accent }} />
                        <span className="text-xs font-semibold">
                          {isEn ? 'Loading PDF reader...' : 'جاري تحميل قارئ PDF...'}
                        </span>
                      </div>
                    }
                  >
                    <PdfBookCanvasReader
                      blob={pdfBlobData}
                      fileName={readingItem.fileName || `${readingItem.title}.pdf`}
                      title={readingItem.title}
                      accentColor={activeTheme.accent}
                      accentText={activeTheme.accentText}
                      onDownload={() => void handleDownloadLibraryItem(readingItem)}
                      externalFallbackUrl={pdfBlobUrl}
                      isEn={isEn}
                    />
                  </React.Suspense>
                )}
              </div>
            ) : (
              <div className="p-5 sm:p-9 overflow-y-auto flex-1">
                <div className="max-w-[68ch] mx-auto space-y-5">
                  <p
                    className="font-semibold pb-4 border-b leading-relaxed"
                    style={{
                      fontSize: `${Math.max(13, readerFontSize - 1)}px`,
                      color: readerStyles.accent,
                      borderColor: readerStyles.border,
                    }}
                  >
                    {readingItem.summary}
                  </p>

                  <div
                    className="whitespace-pre-line leading-[1.95]"
                    style={{
                      fontSize: `${readerFontSize}px`,
                      color: readerStyles.text,
                    }}
                  >
                    {readingItem.content}
                  </div>

                  {readingItem.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-4 border-t" style={{ borderColor: readerStyles.border }}>
                      {readingItem.tags.map((tag, idx) => (
                        <span
                          key={`${tag}-${idx}`}
                          className="text-xs font-semibold px-2.5 py-1 rounded-lg border"
                          style={{
                            borderColor: readerStyles.border,
                            color: readerStyles.muted,
                          }}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    {'tempId' in readingItem && !isBookAlreadyInLibrary(readingItem.title) && (
                      <button
                        type="button"
                        onClick={() => handleImportAiBook(readingItem)}
                        className="btn-accent min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-sm"
                        style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                      >
                        <Plus className="w-4 h-4" />
                        <span>{isEn ? 'Add Book to My Library' : 'إضافة الكتاب إلى مكتبتي'}</span>
                      </button>
                    )}

                    {readingItem.externalUrl && (
                      <a
                        href={readingItem.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2"
                        style={{
                          borderColor: readerStyles.accent,
                          color: readerStyles.accent,
                        }}
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>{isEn ? 'Open External PDF / Reference' : 'فتح ملف PDF أو المرجع الخارجي'}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
