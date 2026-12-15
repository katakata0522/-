import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Compass,
  Copy,
  Download,
  FileText,
  HelpCircle,
  Link2,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  createBookletFromTemplate,
  duplicateBookletBundle,
  getTemplateById,
  getTemplateCoverFieldLabels,
  getTemplateSectionLabels,
} from './data/templates';
import {
  createCloudKeywordNote,
  createCloudPackingItem,
  createCloudScheduleItem,
  deleteCloudBooklet,
  deleteCloudKeywordNote,
  deleteCloudPackingItem,
  deleteCloudScheduleItem,
  fetchBookletDetails,
  fetchUserBooklets,
  getSavedLocalBundlesCount,
  importBundleToCloud,
  loadActiveBookletId,
  loadBookletPhotos,
  loadCompletedScheduleIds,
  loadLocalBundles,
  loadPrintOptions,
  loadTravelDayMode,
  resetCloudPackingChecks,
  saveActiveBookletId,
  saveBookletPhotos,
  saveCompletedScheduleIds,
  saveLocalBundles,
  savePrintOptions,
  saveTravelDayMode,
  toggleCloudPackingItem,
  updateCloudBooklet,
  updateCloudKeywordNote,
  updateCloudPackingItem,
  updateCloudScheduleItem,
} from './services/bookletStore';
import type {
  ActiveInspector,
  Booklet,
  BookletBundle,
  BookletChapter,
  BookletModule,
  BookletPhotos,
  CoverUpdatePayload,
  CreateFromTemplatePayload,
  KeywordNote,
  KeywordNotePayload,
  PackingCategory,
  PackingItem,
  PrepUpdatePayload,
  PrintOptions,
  ReflectionUpdatePayload,
  ScheduleItem,
  ScheduleSpotUpdatePayload,
  SpotCategory,
  TemplateId,
} from './types/booklet';
import {
  BLUEPRINT_LIMITS,
  formatBookletShareText,
  generateEntityId,
  parseBudgetLines,
  parseRoleLines,
  reorderDayScheduleItems,
  shiftScheduleTimes,
} from './utils/scheduleText';
import {
  decodeShareBookletFromHash,
  encodeShareBookletToHash,
  parseImportedBookletJson,
  serializeBookletJson,
} from './utils/shareCodec';
import { CoverView } from './components/CoverView';
import { HomePickerView } from './components/HomePickerView';
import { ScheduleView } from './components/ScheduleView';
import { PrepView } from './components/PrepView';
import { ReflectionView } from './components/ReflectionView';
import { ShowcaseView } from './components/ShowcaseView';
import { BookletShelfDrawer } from './components/BookletShelfDrawer';
import { HelpGuideModal } from './components/HelpGuideModal';
import { TemplateGalleryModal } from './components/TemplateGalleryModal';
import { PrintBookletView } from './components/PrintBookletView';
import { OfflineIndicator } from './components/PWAInstallButton';

const CHAPTERS: { id: BookletChapter; label: string }[] = [
  { id: 'cover', label: '表紙' },
  { id: 'schedule', label: '行程表' },
  { id: 'prep', label: '準備・まとめ' },
  { id: 'reflection', label: 'ふりかえり' },
  { id: 'showcase', label: '完成見本' },
];

interface UndoToastState {
  id: number;
  message: string;
  restore: () => void;
}

type PendingNavigation =
  | { type: 'chapter'; chapter: BookletChapter }
  | { type: 'booklet'; bookletId: string };

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy fallback
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [{ initialBundles, initialActiveId, initialShared, initialTravelMode }] = useState(() => {
    const loaded = loadLocalBundles();
    const savedId = loadActiveBookletId();
    const matched = savedId && loaded.some((b) => b.booklet.id === savedId);
    const shared =
      typeof window !== 'undefined' ? decodeShareBookletFromHash(window.location.hash) : null;
    const travelMode = loadTravelDayMode();
    return {
      initialBundles: loaded,
      initialActiveId: matched ? savedId : (loaded[0]?.booklet.id ?? ''),
      initialShared: shared,
      initialTravelMode: travelMode,
    };
  });

  const [bundles, setBundles] = useState<BookletBundle[]>(initialBundles);
  const [sharedBundle, setSharedBundle] = useState<BookletBundle | null>(initialShared);
  const [cloudActive, setCloudActive] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [localBundlesCount, setLocalBundlesCount] = useState<number>(() =>
    getSavedLocalBundlesCount()
  );

  const [activeBookletId, setActiveBookletId] = useState<string>(initialActiveId);
  const [travelDayMode, setTravelDayMode] = useState<boolean>(initialTravelMode);
  const [hasEnteredBooklet, setHasEnteredBooklet] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('tabinoshiori_entered_v1') === '1';
    } catch {
      return false;
    }
  });
  const [chapter, setChapter] = useState<BookletChapter>(() => {
    if (initialShared) return 'cover';
    if (initialTravelMode) return 'schedule';
    try {
      const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
      const entered = window.localStorage.getItem('tabinoshiori_entered_v1') === '1';
      return autostart || entered ? 'cover' : 'home';
    } catch {
      return 'home';
    }
  });
  const [inspector, setInspector] = useState<ActiveInspector>(null);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [templateGalleryOpen, setTemplateGalleryOpen] = useState(false);
  const [showcaseTemplateId, setShowcaseTemplateId] = useState<TemplateId>('ensoku');
  const [galleryInitialTemplateId, setGalleryInitialTemplateId] = useState<TemplateId>('ensoku');

  const [completedMap, setCompletedMap] = useState<Record<string, string[]>>(() =>
    loadCompletedScheduleIds()
  );
  const [photosMap, setPhotosMap] = useState<Record<string, BookletPhotos>>(() =>
    loadBookletPhotos()
  );
  const [printOptions, setPrintOptions] = useState<PrintOptions>(() => loadPrintOptions());

  const [isFormDirty, setIsFormDirty] = useState(false);
  const [wordExporting, setWordExporting] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const [pendingNav, setPendingNav] = useState<PendingNavigation | null>(null);
  const [undoToast, setUndoToast] = useState<UndoToastState | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [exportMenuOpen]);

  const showStatusToast = useCallback((message: string) => {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    setStatusToast(message);
    statusTimerRef.current = window.setTimeout(() => {
      setStatusToast((cur) => (cur === message ? null : cur));
    }, 3200);
  }, []);

  const showUndoToast = useCallback((message: string, restore: () => void) => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setStatusToast(null);
    const id = Date.now();
    setUndoToast({ id, message, restore });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast((cur) => (cur?.id === id ? null : cur));
    }, 6000);
  }, []);

  const dismissUndoToast = useCallback(() => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  // Listen to hash changes so opening a #share=... URL works even after initial load
  useEffect(() => {
    const onHashChange = () => {
      const decoded = decodeShareBookletFromHash(window.location.hash);
      if (decoded) {
        setSharedBundle(decoded);
        setChapter('cover');
        setInspector(null);
        setIsFormDirty(false);
        setPendingNav(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const runCloudSync = useCallback((task: () => Promise<void>) => {
    task()
      .then(() => {
        setSyncError(null);
      })
      .catch((err) => {
        console.error('Cloud sync failed:', err);
        const msg = 'クラウド同期に失敗しました。通信状況を確認してください。';
        setSyncMessage(msg);
        setSyncError(msg);
      });
  }, []);

  // Persist local bundles and preferences
  useEffect(() => {
    if (!cloudActive) {
      saveLocalBundles(bundles);
      setLocalBundlesCount(bundles.length);
    }
  }, [bundles, cloudActive]);

  useEffect(() => {
    if (activeBookletId) {
      saveActiveBookletId(activeBookletId);
    }
  }, [activeBookletId]);

  useEffect(() => {
    saveCompletedScheduleIds(completedMap);
  }, [completedMap]);

  useEffect(() => {
    saveBookletPhotos(photosMap);
  }, [photosMap]);

  useEffect(() => {
    saveTravelDayMode(travelDayMode);
  }, [travelDayMode]);

  useEffect(() => {
    savePrintOptions(printOptions);
  }, [printOptions]);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setLocalBundlesCount(getSavedLocalBundlesCount());

      if (!nextUser) {
        setCloudActive(false);
        const local = loadLocalBundles();
        const savedId = loadActiveBookletId();
        const matched = savedId && local.some((b) => b.booklet.id === savedId);
        setBundles(local);
        setActiveBookletId(matched ? savedId : (local[0]?.booklet.id ?? ''));
        return;
      }

      setLoadingCloud(true);
      try {
        const cloudBooklets = await fetchUserBooklets(nextUser.uid);
        if (cloudBooklets.length > 0) {
          const detailed = await Promise.all(
            cloudBooklets.map((b) => fetchBookletDetails(nextUser.uid, b))
          );
          const savedId = loadActiveBookletId();
          const matched = savedId && detailed.some((b) => b.booklet.id === savedId);
          setBundles(detailed);
          setActiveBookletId(matched ? savedId : detailed[0].booklet.id);
          setCloudActive(true);
          setSyncMessage('クラウドと同期しました');
        } else {
          setCloudActive(false);
          setSyncMessage('ログイン済みです。「ブラウザのしおりを取込む」でクラウド保存できます');
        }
      } catch (err) {
        console.error('Failed to fetch cloud booklets:', err);
        setSyncMessage('クラウドの読み込みに失敗しました。ローカルのしおりを表示しています');
      } finally {
        setLoadingCloud(false);
      }
    });
    return unsubscribe;
  }, []);

  const ownedActiveBundle = useMemo(
    () => bundles.find((b) => b.booklet.id === activeBookletId) ?? bundles[0],
    [bundles, activeBookletId]
  );

  const isViewingShared = sharedBundle !== null;
  const activeBundle = sharedBundle ?? ownedActiveBundle;

  const mutateActiveBundle = useCallback(
    (updater: (bundle: BookletBundle) => BookletBundle) => {
      if (isViewingShared || !ownedActiveBundle) return;
      const targetId = ownedActiveBundle.booklet.id;
      setBundles((prev) => prev.map((b) => (b.booklet.id === targetId ? updater(b) : b)));
    },
    [isViewingShared, ownedActiveBundle]
  );

  const requestChapterChange = useCallback(
    (nextChapter: BookletChapter) => {
      if (nextChapter === chapter) return;
      if (isFormDirty && !isViewingShared) {
        setPendingNav({ type: 'chapter', chapter: nextChapter });
        return;
      }
      setPendingNav(null);
      setChapter(nextChapter);
    },
    [chapter, isFormDirty, isViewingShared]
  );

  const requestBookletChange = useCallback(
    (nextBookletId: string) => {
      if (nextBookletId === activeBookletId && !isViewingShared) return;
      if (isFormDirty && !isViewingShared) {
        setPendingNav({ type: 'booklet', bookletId: nextBookletId });
        return;
      }
      setPendingNav(null);
      setSharedBundle(null);
      setActiveBookletId(nextBookletId);
      setInspector(null);
      setChapter(travelDayMode ? 'schedule' : 'cover');
    },
    [activeBookletId, isFormDirty, isViewingShared, travelDayMode]
  );

  const confirmPendingNav = () => {
    if (!pendingNav) return;
    setIsFormDirty(false);
    if (pendingNav.type === 'chapter') {
      setChapter(pendingNav.chapter);
    } else {
      setSharedBundle(null);
      setActiveBookletId(pendingNav.bookletId);
      setInspector(null);
      setChapter(travelDayMode ? 'schedule' : 'cover');
    }
    setPendingNav(null);
  };

  const clearShareHash = () => {
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#share=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleExitSharedView = () => {
    clearShareHash();
    setSharedBundle(null);
    setInspector(null);
    setChapter(travelDayMode ? 'schedule' : 'cover');
  };

  const handleSaveSharedAsOwn = () => {
    if (!sharedBundle) return;
    const ownerId = user && cloudActive ? user.uid : 'local';
    const remapped = duplicateBookletBundle(sharedBundle, ownerId);
    // Keep the shared booklet's original title cleanly without "（コピー）"
    remapped.booklet.title = sharedBundle.booklet.title.slice(0, BLUEPRINT_LIMITS.bookletTitleMax);
    setBundles((prev) => [remapped, ...prev]);
    setActiveBookletId(remapped.booklet.id);
    clearShareHash();
    setSharedBundle(null);
    setInspector(null);
    setChapter('cover');
    if (user && cloudActive) {
      runCloudSync(() => importBundleToCloud(user.uid, remapped));
    }
  };

  const handleToggleTravelDayMode = (next: boolean) => {
    if (next && isFormDirty) {
      setIsFormDirty(false);
      setPendingNav(null);
    }
    setTravelDayMode(next);
  };

  const handleCreateFromTemplate = (payload: CreateFromTemplatePayload) => {
    const ownerId = user && cloudActive ? user.uid : 'local';
    const newBundle = createBookletFromTemplate(payload.templateId, {
      ownerId,
      title: payload.title,
      destination: payload.destination,
      dateRange: payload.dateRange,
      ownerName: payload.ownerName,
      enabledModules: payload.enabledModules,
      startBlank: payload.startBlank,
    });

    clearShareHash();
    setSharedBundle(null);
    setBundles((prev) => [newBundle, ...prev]);
    setActiveBookletId(newBundle.booklet.id);
    setInspector(null);
    setIsFormDirty(false);
    setPendingNav(null);
    setChapter('cover');

    if (user && cloudActive) {
      runCloudSync(() => importBundleToCloud(user.uid, newBundle));
    }
  };

  const handleOpenTemplateGallery = (templateId?: TemplateId) => {
    setGalleryInitialTemplateId(templateId ?? activeBundle?.booklet.templateId ?? 'ensoku');
    setTemplateGalleryOpen(true);
  };

  const handleOpenShowcase = (templateId?: TemplateId) => {
    setShowcaseTemplateId(templateId ?? activeBundle?.booklet.templateId ?? 'ensoku');
    requestChapterChange('showcase');
  };

  const handleOpenCompletedExample = (templateId: TemplateId) => {
    const ownerId = user && cloudActive ? user.uid : 'local';
    const tpl = getTemplateById(templateId);
    const created = createBookletFromTemplate(templateId, { ownerId });
    const completedBundle: BookletBundle = {
      ...created,
      booklet: {
        ...created.booklet,
        reflectionNote: tpl.sample.completedReflectionNote,
      },
    };

    clearShareHash();
    setSharedBundle(null);
    setBundles((prev) => [completedBundle, ...prev]);
    setActiveBookletId(completedBundle.booklet.id);
    setInspector(null);
    setIsFormDirty(false);
    setPendingNav(null);
    setChapter('cover');

    if (user && cloudActive) {
      runCloudSync(() => importBundleToCloud(user.uid, completedBundle));
    }
  };

  const handleDuplicateBooklet = (bookletId: string) => {
    const target = bundles.find((b) => b.booklet.id === bookletId);
    if (!target) return;
    const ownerId = user && cloudActive ? user.uid : 'local';
    const copy = duplicateBookletBundle(target, ownerId);

    setBundles((prev) => [copy, ...prev]);
    setActiveBookletId(copy.booklet.id);
    setInspector(null);
    setChapter('cover');

    if (user && cloudActive) {
      runCloudSync(() => importBundleToCloud(user.uid, copy));
    }
  };

  const handleCopyShareText = async (): Promise<boolean> => {
    if (!activeBundle) return false;
    const coverLabels = getTemplateCoverFieldLabels(activeBundle.booklet.templateId);
    const sectionLabels = getTemplateSectionLabels(activeBundle.booklet.templateId);
    const text = formatBookletShareText(activeBundle, {
      destination: coverLabels.destination,
      dateRange: coverLabels.dateRange,
      companions: coverLabels.companions,
      ownerName: coverLabels.ownerName,
      goalsHeading: sectionLabels.goalsHeading,
      lodgingHeading: sectionLabels.lodgingHeading,
      rolesHeading: sectionLabels.rolesHeading,
      budgetHeading: sectionLabels.budgetHeading,
      rulesHeading: sectionLabels.rulesHeading,
      emergencyHeading: sectionLabels.emergencyHeading,
    });
    return copyTextToClipboard(text);
  };

  const handleCopyShareLink = async (): Promise<boolean> => {
    if (!activeBundle || typeof window === 'undefined') return false;
    const hash = encodeShareBookletToHash(activeBundle);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    return copyTextToClipboard(url);
  };

  const handleExportJson = () => {
    if (!activeBundle) return;
    const json = serializeBookletJson(activeBundle);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName =
      activeBundle.booklet.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || 'tabi-no-shiori';
    a.href = url;
    a.download = `${safeName}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showStatusToast(`「${safeName}.json」を保存しました`);
  };

  const handleExportWord = async () => {
    if (!activeBundle || wordExporting) return;
    setWordExporting(true);
    setSyncError(null);
    try {
      const { exportBookletToWord } = await import('./utils/wordExport');
      const { blob, filename } = await exportBookletToWord(
        activeBundle,
        printOptions,
        activePhotos
      );
      const docxBlob = new Blob([blob], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const url = URL.createObjectURL(docxBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showStatusToast(`「${filename}」を書き出しました`);
    } catch (err) {
      console.error('Word export error:', err);
      setSyncError('Wordファイル（.docx）の書き出しに失敗しました。もう一度お試しください。');
    } finally {
      setWordExporting(false);
    }
  };

  const handleImportJson = async (file: File) => {
    const text = await file.text();
    const ownerId = user && cloudActive ? user.uid : 'local';
    const imported = parseImportedBookletJson(text, ownerId);
    if (!imported) {
      throw new Error('しおりデータの形式が正しくありません。JSONファイルを確認してください。');
    }
    clearShareHash();
    setSharedBundle(null);
    setBundles((prev) => [imported, ...prev]);
    setActiveBookletId(imported.booklet.id);
    setInspector(null);
    setChapter('cover');
    if (user && cloudActive) {
      runCloudSync(() => importBundleToCloud(user.uid, imported));
    }
  };

  const handleDeleteBooklet = (bookletId: string) => {
    const target = bundles.find((b) => b.booklet.id === bookletId);
    if (!target || bundles.length <= 1) return;

    const remaining = bundles.filter((b) => b.booklet.id !== bookletId);
    setBundles(remaining);
    setCompletedMap((prev) => {
      if (!(bookletId in prev)) return prev;
      const next = { ...prev };
      delete next[bookletId];
      return next;
    });
    setPhotosMap((prev) => {
      if (!(bookletId in prev)) return prev;
      const next = { ...prev };
      delete next[bookletId];
      return next;
    });
    if (activeBookletId === bookletId) {
      setActiveBookletId(remaining[0].booklet.id);
      setInspector(null);
    }
    if (user && cloudActive) {
      runCloudSync(() => deleteCloudBooklet(user.uid, target));
    }
  };

  const handleSetBookletPhoto = (
    field: keyof BookletPhotos,
    dataUrl: string | undefined
  ) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const bookletId = ownedActiveBundle.booklet.id;
    setPhotosMap((prev) => {
      const current = prev[bookletId] ?? {};
      const nextEntry: BookletPhotos = { ...current };
      if (dataUrl) {
        nextEntry[field] = dataUrl;
      } else {
        delete nextEntry[field];
      }
      if (!nextEntry.coverDataUrl && !nextEntry.reflectionDataUrl) {
        const nextMap = { ...prev };
        delete nextMap[bookletId];
        return nextMap;
      }
      return { ...prev, [bookletId]: nextEntry };
    });
  };

  const handleUpdateCover = (updates: CoverUpdatePayload) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const updated: Booklet = {
      ...ownedActiveBundle.booklet,
      ...updates,
      updatedAt: Date.now(),
    };
    mutateActiveBundle((b) => ({ ...b, booklet: updated }));
    if (user && cloudActive) {
      runCloudSync(() => updateCloudBooklet(user.uid, updated, 'cover'));
    }
  };

  const handleUpdateModules = (nextModules: BookletModule[]) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const updated: Booklet = {
      ...ownedActiveBundle.booklet,
      enabledModules: nextModules,
      updatedAt: Date.now(),
    };
    mutateActiveBundle((b) => ({ ...b, booklet: updated }));
    if (user && cloudActive) {
      runCloudSync(() => updateCloudBooklet(user.uid, updated, 'modules'));
    }
  };

  const handleUpdatePrep = (updates: PrepUpdatePayload) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const prevBooklet = ownedActiveBundle.booklet;
    const updated: Booklet = {
      ...prevBooklet,
      ...updates,
      updatedAt: Date.now(),
    };
    mutateActiveBundle((b) => ({ ...b, booklet: updated }));
    if (user && cloudActive) {
      runCloudSync(() => updateCloudBooklet(user.uid, updated, 'prep'));
    }

    // Detect deletions in rules, roles, or budget lines to offer instant Undo
    const prevRoles = parseRoleLines(prevBooklet.rolesText);
    const nextRoles = parseRoleLines(updates.rolesText);
    const prevBudgets = parseBudgetLines(prevBooklet.budgetText);
    const nextBudgets = parseBudgetLines(updates.budgetText);
    let undoLabel: string | null = null;
    if (updates.rules.length < prevBooklet.rules.length) {
      undoLabel = '旅のルールを削除しました';
    } else if (nextRoles.length < prevRoles.length) {
      undoLabel = '役割分担を削除しました';
    } else if (nextBudgets.length < prevBudgets.length) {
      undoLabel = '予算項目を削除しました';
    }
    if (undoLabel) {
      const restorePrep: PrepUpdatePayload = {
        rules: prevBooklet.rules,
        lodgingText: prevBooklet.lodgingText,
        rolesText: prevBooklet.rolesText,
        budgetText: prevBooklet.budgetText,
        emergencyText: prevBooklet.emergencyText,
      };
      showUndoToast(undoLabel, () => {
        const restored: Booklet = { ...updated, ...restorePrep, updatedAt: Date.now() };
        setBundles((prev) =>
          prev.map((b) => (b.booklet.id === prevBooklet.id ? { ...b, booklet: restored } : b))
        );
        if (user && cloudActive) {
          runCloudSync(() => updateCloudBooklet(user.uid, restored, 'prep'));
        }
      });
    }
  };

  const handleUpdateReflection = (updates: ReflectionUpdatePayload) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const updated: Booklet = {
      ...ownedActiveBundle.booklet,
      ...updates,
      updatedAt: Date.now(),
    };
    mutateActiveBundle((b) => ({ ...b, booklet: updated }));
    if (user && cloudActive) {
      runCloudSync(() => updateCloudBooklet(user.uid, updated, 'reflection'));
    }
  };

  const handleAddDay = () => {
    if (isViewingShared || !ownedActiveBundle) return;
    if (ownedActiveBundle.booklet.dayCount >= BLUEPRINT_LIMITS.dayMax) return;
    const updated: Booklet = {
      ...ownedActiveBundle.booklet,
      dayCount: ownedActiveBundle.booklet.dayCount + 1,
      updatedAt: Date.now(),
    };
    mutateActiveBundle((b) => ({ ...b, booklet: updated }));
    if (user && cloudActive) {
      runCloudSync(() => updateCloudBooklet(user.uid, updated, 'dayCount'));
    }
  };

  const handleRemoveLastDay = () => {
    if (isViewingShared || !ownedActiveBundle) return;
    if (ownedActiveBundle.booklet.dayCount <= BLUEPRINT_LIMITS.dayMin) return;
    const oldDay = ownedActiveBundle.booklet.dayCount;
    const nextDayCount = oldDay - 1;
    const now = Date.now();
    const updatedBooklet: Booklet = {
      ...ownedActiveBundle.booklet,
      dayCount: nextDayCount,
      updatedAt: now,
    };
    const movedItems: ScheduleItem[] = [];
    const nextScheduleItems = ownedActiveBundle.scheduleItems.map((item) => {
      if (item.day >= oldDay) {
        const moved: ScheduleItem = { ...item, day: nextDayCount, updatedAt: now };
        movedItems.push(moved);
        return moved;
      }
      return item;
    });

    mutateActiveBundle((b) => ({
      ...b,
      booklet: updatedBooklet,
      scheduleItems: nextScheduleItems,
    }));

    if (user && cloudActive) {
      runCloudSync(async () => {
        await updateCloudBooklet(user.uid, updatedBooklet, 'dayCount');
        await Promise.all(movedItems.map((item) => updateCloudScheduleItem(user.uid, item)));
      });
    }
  };

  const handleToggleScheduleComplete = (itemId: string) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const bookletId = ownedActiveBundle.booklet.id;
    setCompletedMap((prev) => {
      const current = prev[bookletId] ?? [];
      const exists = current.includes(itemId);
      const nextIds = exists ? current.filter((id) => id !== itemId) : [...current, itemId];
      return { ...prev, [bookletId]: nextIds };
    });
  };

  const handleResetCompleted = (day: number) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const bookletId = ownedActiveBundle.booklet.id;
    const dayItemIds = new Set(
      ownedActiveBundle.scheduleItems.filter((s) => s.day === day).map((s) => s.id)
    );
    setCompletedMap((prev) => {
      const current = prev[bookletId] ?? [];
      const nextIds = current.filter((id) => !dayItemIds.has(id));
      return { ...prev, [bookletId]: nextIds };
    });
  };

  const handleShiftScheduleTimes = (day: number, deltaMinutes: number, fromItemId?: string) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const shifted = shiftScheduleTimes(
      ownedActiveBundle.scheduleItems,
      day,
      deltaMinutes,
      fromItemId
    );
    if (shifted === ownedActiveBundle.scheduleItems) return;

    const now = Date.now();
    const prevTimeById = new Map(ownedActiveBundle.scheduleItems.map((s) => [s.id, s.time]));
    const changedItems: ScheduleItem[] = [];
    const finalized = shifted.map((item) => {
      if (prevTimeById.get(item.id) !== item.time) {
        const updated = { ...item, updatedAt: now };
        changedItems.push(updated);
        return updated;
      }
      return item;
    });

    if (changedItems.length === 0) return;

    mutateActiveBundle((b) => ({
      ...b,
      scheduleItems: finalized,
    }));
    showStatusToast(
      `${changedItems.length}件の時刻を${deltaMinutes > 0 ? `+${deltaMinutes}` : deltaMinutes}分調整しました`
    );

    if (user && cloudActive) {
      runCloudSync(async () => {
        await Promise.all(changedItems.map((item) => updateCloudScheduleItem(user.uid, item)));
      });
    }
  };

  const handleReorderScheduleItem = (
    day: number,
    itemId: string,
    direction: 'up' | 'down'
  ) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const reordered = reorderDayScheduleItems(
      ownedActiveBundle.scheduleItems,
      day,
      itemId,
      direction
    );
    if (reordered === ownedActiveBundle.scheduleItems) return;

    const now = Date.now();
    const prevOrderById = new Map(ownedActiveBundle.scheduleItems.map((s) => [s.id, s.order]));
    const changedItems: ScheduleItem[] = [];
    const finalized = reordered.map((item) => {
      if (prevOrderById.get(item.id) !== item.order) {
        const updated = { ...item, updatedAt: now };
        changedItems.push(updated);
        return updated;
      }
      return item;
    });

    if (changedItems.length === 0) return;

    mutateActiveBundle((b) => ({
      ...b,
      scheduleItems: finalized,
    }));

    if (user && cloudActive) {
      runCloudSync(async () => {
        await Promise.all(changedItems.map((item) => updateCloudScheduleItem(user.uid, item)));
      });
    }
  };

  const handleAddScheduleItem = (payload: {
    day: number;
    time: string;
    title: string;
    description: string;
    category: SpotCategory;
    initialKeyword?: { keyword: string; memo: string };
  }) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const now = Date.now();
    const ownerId = user && cloudActive ? user.uid : 'local';
    const nextItem: ScheduleItem = {
      id: generateEntityId('spot'),
      ownerId,
      bookletId: ownedActiveBundle.booklet.id,
      day: payload.day,
      time: payload.time,
      title: payload.title,
      description: payload.description,
      category: payload.category,
      order: ownedActiveBundle.scheduleItems.length,
      spotAddress: '',
      spotAccess: '',
      spotHours: '',
      spotBudget: '',
      spotBackup: '',
      spotUrl: '',
      spotMemo: '',
      createdAt: now,
      updatedAt: now,
    };

    const initialNote: KeywordNote | null = payload.initialKeyword?.keyword.trim()
      ? {
          id: generateEntityId('kw'),
          ownerId,
          bookletId: ownedActiveBundle.booklet.id,
          scheduleItemId: nextItem.id,
          keyword: payload.initialKeyword.keyword.trim().slice(0, BLUEPRINT_LIMITS.keywordMax),
          category: payload.category,
          address: '',
          hours: '',
          budget: '',
          url: '',
          memo: payload.initialKeyword.memo.trim().slice(0, BLUEPRINT_LIMITS.memoMax),
          createdAt: now,
          updatedAt: now,
        }
      : null;

    mutateActiveBundle((b) => ({
      ...b,
      scheduleItems: [...b.scheduleItems, nextItem],
      keywordNotes: initialNote ? [...b.keywordNotes, initialNote] : b.keywordNotes,
    }));
    setInspector({ type: 'schedule', itemId: nextItem.id });

    if (user && cloudActive) {
      runCloudSync(async () => {
        await createCloudScheduleItem(user.uid, nextItem);
        if (initialNote) {
          await createCloudKeywordNote(user.uid, initialNote);
        }
      });
    }
    showStatusToast(`予定「${nextItem.title}」を追加しました`);
  };

  const handleDuplicateScheduleItem = (itemId: string) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const source = ownedActiveBundle.scheduleItems.find((s) => s.id === itemId);
    if (!source) return;
    const now = Date.now();
    const ownerId = user && cloudActive ? user.uid : 'local';
    const suffix = '（コピー）';
    const baseTitle = source.title.slice(0, BLUEPRINT_LIMITS.itemTitleMax - suffix.length);
    const copiedItem: ScheduleItem = {
      ...source,
      id: generateEntityId('spot'),
      ownerId,
      title: `${baseTitle}${suffix}`,
      order: source.order + 1,
      createdAt: now,
      updatedAt: now,
    };

    mutateActiveBundle((b) => ({
      ...b,
      scheduleItems: [...b.scheduleItems, copiedItem],
    }));
    setInspector({ type: 'schedule', itemId: copiedItem.id });
    showStatusToast(`予定「${source.title}」を複製しました`);

    if (user && cloudActive) {
      runCloudSync(() => createCloudScheduleItem(user.uid, copiedItem));
    }
  };

  const handleUpdateScheduleSpot = (itemId: string, updates: ScheduleSpotUpdatePayload) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const target = ownedActiveBundle.scheduleItems.find((s) => s.id === itemId);
    if (!target) return;
    const updated: ScheduleItem = {
      ...target,
      ...updates,
      updatedAt: Date.now(),
    };
    mutateActiveBundle((b) => ({
      ...b,
      scheduleItems: b.scheduleItems.map((s) => (s.id === itemId ? updated : s)),
    }));
    if (user && cloudActive) {
      runCloudSync(() => updateCloudScheduleItem(user.uid, updated));
    }
  };

  const handleDeleteScheduleItem = (itemId: string) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const deletedItem = ownedActiveBundle.scheduleItems.find((s) => s.id === itemId);
    if (!deletedItem) return;
    const relatedNotes = ownedActiveBundle.keywordNotes.filter(
      (n) => n.scheduleItemId === itemId
    );
    const bookletId = ownedActiveBundle.booklet.id;

    mutateActiveBundle((b) => ({
      ...b,
      scheduleItems: b.scheduleItems.filter((s) => s.id !== itemId),
      keywordNotes: b.keywordNotes.filter((n) => n.scheduleItemId !== itemId),
    }));
    if (
      inspector &&
      ((inspector.type === 'schedule' && inspector.itemId === itemId) ||
        (inspector.type === 'keyword' && inspector.scheduleItemId === itemId))
    ) {
      setInspector(null);
    }
    if (user && cloudActive) {
      runCloudSync(async () => {
        await deleteCloudScheduleItem(bookletId, itemId);
        await Promise.all(
          relatedNotes.map((note) => deleteCloudKeywordNote(bookletId, note.id))
        );
      });
    }

    showUndoToast(`予定「${deletedItem.title}」を削除しました`, () => {
      setBundles((prev) =>
        prev.map((b) =>
          b.booklet.id === bookletId
            ? {
                ...b,
                scheduleItems: [...b.scheduleItems, deletedItem],
                keywordNotes: [...b.keywordNotes, ...relatedNotes],
              }
            : b
        )
      );
      if (user && cloudActive) {
        runCloudSync(async () => {
          await createCloudScheduleItem(user.uid, deletedItem);
          await Promise.all(
            relatedNotes.map((note) => createCloudKeywordNote(user.uid, note))
          );
        });
      }
    });
  };

  const handleCreateKeywordNote = (scheduleItemId: string, payload: KeywordNotePayload) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const now = Date.now();
    const ownerId = user && cloudActive ? user.uid : 'local';
    const note: KeywordNote = {
      id: generateEntityId('kw'),
      ownerId,
      bookletId: ownedActiveBundle.booklet.id,
      scheduleItemId,
      keyword: payload.keyword,
      category: payload.category,
      address: payload.address,
      hours: payload.hours,
      budget: payload.budget,
      url: payload.url,
      memo: payload.memo,
      createdAt: now,
      updatedAt: now,
    };

    mutateActiveBundle((b) => ({
      ...b,
      keywordNotes: [...b.keywordNotes, note],
    }));
    setInspector({ type: 'keyword', noteId: note.id, scheduleItemId });

    if (user && cloudActive) {
      runCloudSync(() => createCloudKeywordNote(user.uid, note));
    }
  };

  const handleUpdateKeywordNote = (noteId: string, payload: KeywordNotePayload) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const target = ownedActiveBundle.keywordNotes.find((n) => n.id === noteId);
    if (!target) return;
    const updated: KeywordNote = {
      ...target,
      ...payload,
      updatedAt: Date.now(),
    };
    mutateActiveBundle((b) => ({
      ...b,
      keywordNotes: b.keywordNotes.map((n) => (n.id === noteId ? updated : n)),
    }));
    if (user && cloudActive) {
      runCloudSync(() => updateCloudKeywordNote(user.uid, updated));
    }
  };

  const handleDeleteKeywordNote = (noteId: string) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const target = ownedActiveBundle.keywordNotes.find((n) => n.id === noteId);
    if (!target) return;
    const bookletId = ownedActiveBundle.booklet.id;
    mutateActiveBundle((b) => ({
      ...b,
      keywordNotes: b.keywordNotes.filter((n) => n.id !== noteId),
    }));
    if (ownedActiveBundle.scheduleItems.some((s) => s.id === target.scheduleItemId)) {
      setInspector({ type: 'schedule', itemId: target.scheduleItemId });
    } else {
      setInspector(null);
    }
    if (user && cloudActive) {
      runCloudSync(() => deleteCloudKeywordNote(bookletId, noteId));
    }

    showUndoToast(`文字メモ「${target.keyword}」を削除しました`, () => {
      setBundles((prev) =>
        prev.map((b) =>
          b.booklet.id === bookletId ? { ...b, keywordNotes: [...b.keywordNotes, target] } : b
        )
      );
      if (user && cloudActive) {
        runCloudSync(() => createCloudKeywordNote(user.uid, target));
      }
    });
  };

  const handleTogglePacking = (itemId: string) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const target = ownedActiveBundle.packingItems.find((p) => p.id === itemId);
    if (!target) return;
    const nextChecked = !target.checked;
    const bookletId = ownedActiveBundle.booklet.id;
    mutateActiveBundle((b) => ({
      ...b,
      packingItems: b.packingItems.map((p) =>
        p.id === itemId ? { ...p, checked: nextChecked, updatedAt: Date.now() } : p
      ),
    }));
    if (user && cloudActive) {
      runCloudSync(() => toggleCloudPackingItem(bookletId, itemId, nextChecked));
    }
  };

  const handleAddPacking = (label: string, category: PackingCategory) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const now = Date.now();
    const ownerId = user && cloudActive ? user.uid : 'local';
    const item: PackingItem = {
      id: generateEntityId('pack'),
      ownerId,
      bookletId: ownedActiveBundle.booklet.id,
      label,
      category,
      checked: false,
      order: ownedActiveBundle.packingItems.length,
      createdAt: now,
      updatedAt: now,
    };
    mutateActiveBundle((b) => ({
      ...b,
      packingItems: [...b.packingItems, item],
    }));
    if (user && cloudActive) {
      runCloudSync(() => createCloudPackingItem(user.uid, item));
    }
  };

  const handleUpdatePacking = (
    itemId: string,
    updates: { label: string; category: PackingCategory }
  ) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const target = ownedActiveBundle.packingItems.find((p) => p.id === itemId);
    if (!target) return;
    const updated: PackingItem = {
      ...target,
      label: updates.label,
      category: updates.category,
      updatedAt: Date.now(),
    };
    mutateActiveBundle((b) => ({
      ...b,
      packingItems: b.packingItems.map((p) => (p.id === itemId ? updated : p)),
    }));
    if (user && cloudActive) {
      runCloudSync(() => updateCloudPackingItem(user.uid, updated));
    }
  };

  const handleResetPackingChecks = () => {
    if (isViewingShared || !ownedActiveBundle) return;
    const checkedItems = ownedActiveBundle.packingItems.filter((p) => p.checked);
    if (checkedItems.length === 0) return;
    const bookletId = ownedActiveBundle.booklet.id;
    const now = Date.now();
    mutateActiveBundle((b) => ({
      ...b,
      packingItems: b.packingItems.map((p) =>
        p.checked ? { ...p, checked: false, updatedAt: now } : p
      ),
    }));
    if (user && cloudActive) {
      runCloudSync(() =>
        resetCloudPackingChecks(
          bookletId,
          checkedItems.map((p) => p.id)
        )
      );
    }
  };

  const handleDeletePacking = (itemId: string) => {
    if (isViewingShared || !ownedActiveBundle) return;
    const target = ownedActiveBundle.packingItems.find((p) => p.id === itemId);
    if (!target) return;
    const bookletId = ownedActiveBundle.booklet.id;
    mutateActiveBundle((b) => ({
      ...b,
      packingItems: b.packingItems.filter((p) => p.id !== itemId),
    }));
    if (user && cloudActive) {
      runCloudSync(() => deleteCloudPackingItem(bookletId, itemId));
    }

    showUndoToast(`持ち物「${target.label}」を削除しました`, () => {
      setBundles((prev) =>
        prev.map((b) =>
          b.booklet.id === bookletId ? { ...b, packingItems: [...b.packingItems, target] } : b
        )
      );
      if (user && cloudActive) {
        runCloudSync(() => createCloudPackingItem(user.uid, target));
      }
    });
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setSyncMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Sign-in error:', err);
      setSyncMessage('ログインがキャンセルされたか、失敗しました。');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setSyncMessage(null);
      setSyncError(null);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleImportLocalToCloud = async () => {
    if (!user) return;
    setAuthBusy(true);
    setSyncMessage('クラウドへ保存中…');
    try {
      const localBundles = loadLocalBundles();
      const imported: BookletBundle[] = [];
      for (const b of localBundles) {
        const newBookletId = generateEntityId('booklet');
        const remapped: BookletBundle = {
          booklet: { ...b.booklet, id: newBookletId, ownerId: user.uid },
          scheduleItems: b.scheduleItems.map((s) => ({
            ...s,
            bookletId: newBookletId,
            ownerId: user.uid,
          })),
          keywordNotes: b.keywordNotes.map((k) => ({
            ...k,
            bookletId: newBookletId,
            ownerId: user.uid,
          })),
          packingItems: b.packingItems.map((p) => ({
            ...p,
            bookletId: newBookletId,
            ownerId: user.uid,
          })),
        };
        await importBundleToCloud(user.uid, remapped);
        imported.push(remapped);
      }
      setBundles((prev) => (cloudActive ? [...imported, ...prev] : imported));
      setActiveBookletId(imported[0]?.booklet.id ?? activeBookletId);
      setCloudActive(true);
      setSyncMessage(`${imported.length}冊のしおりをクラウドに取込みました`);
    } catch (err) {
      console.error('Import error:', err);
      setSyncMessage('クラウドへの保存に失敗しました');
    } finally {
      setAuthBusy(false);
    }
  };

  if (!activeBundle) {
    return null;
  }

  const activeTemplate = getTemplateById(activeBundle.booklet.templateId);
  const packingCheckedCount = activeBundle.packingItems.filter((p) => p.checked).length;
  const activeCompletedIds = isViewingShared
    ? []
    : (completedMap[activeBundle.booklet.id] ?? []);
  const activePhotos = isViewingShared ? undefined : photosMap[activeBundle.booklet.id];

  return (
    <div className="min-h-screen bg-[#EFECE5] print:bg-white text-[#1F1D1B] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="no-print bg-[#FBF9F4] border-b border-[#DDD6C9]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark -> returns to 6-cover start picker */}
          <button
            type="button"
            onClick={() => requestChapterChange('home')}
            className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#1F1D1B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            旅のしおり
          </button>

          {/* Zone 2: 4 single-line chapter navigation links */}
          <nav
            aria-label="しおりの章"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57524B]"
          >
            {CHAPTERS.map((item) => {
              const active = chapter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => requestChapterChange(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#1F1D1B] border-[#2E5A44]'
                      : 'border-transparent hover:text-[#1F1D1B] hover:border-[#C9C1B3]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quiet ? Help Chip + Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="使い方・よくある質問"
              title="使い方・よくある質問"
              className="w-8 h-8 rounded-full border border-[#D4CCC0] text-[#57524B] hover:border-[#2E5A44] hover:text-[#2E5A44] hover:bg-[#F4F0E6] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleOpenTemplateGallery()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1F1D1B] text-[#FBF9F4] rounded-sm hover:bg-[#35322E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              新しく作る
            </button>
          </div>
        </div>

        {/* Mobile Chapter Tabs (Non-sticky, compact) */}
        <nav
          aria-label="しおりの章（モバイル）"
          className="md:hidden border-t border-[#EAE4D9] px-2 flex items-center justify-between gap-0.5 bg-[#F7F4EC]"
        >
          {CHAPTERS.map((item) => {
            const active = chapter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => requestChapterChange(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex-1 py-2.5 px-1 text-[11px] font-medium text-center border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-[#1F1D1B] border-[#2E5A44]'
                    : 'text-[#6B655D] border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <OfflineIndicator />

      {/* Main Booklet Desk */}
      <main className="print:hidden flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10">
        {/* Shared Read-Only Booklet Banner */}
        {isViewingShared && (
          <div
            data-testid="shared-booklet-banner"
            className="no-print mb-5 p-4 bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm flex flex-wrap items-center justify-between gap-3"
          >
            <div className="text-xs text-[#1F4D36]">
              <p className="font-medium text-sm">共有されたしおりを閲覧しています（読み取り専用）</p>
              <p className="mt-0.5 text-[#3F5E4E]">
                そのまま読む・印刷できるほか、自分のしおりとして取り込んで編集できます。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveSharedAsOwn}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                自分のしおりとして保存
              </button>
              <button
                type="button"
                onClick={handleExitSharedView}
                className="px-3 py-2 text-xs text-[#4A453E] bg-white border border-[#C6DBC9] rounded-sm hover:border-[#1F1D1B] cursor-pointer whitespace-nowrap"
              >
                自分のしおりに戻る
              </button>
            </div>
          </div>
        )}

        {/* Slim Single-Row Utility Strip (hidden on start picker & standalone Showcase) */}
        {chapter !== 'home' && chapter !== 'showcase' && (
          <div
            data-testid="workspace-mode-bar"
            className="no-print mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-[#57524B]"
          >
            {/* Left: Quiet Booklet Switcher + Cloud Status */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setShelfOpen(true)}
                className="inline-flex items-center gap-1.5 text-left min-w-0 max-w-full group cursor-pointer py-1"
                aria-label={`しおりを切り替える（現在：${activeBundle.booklet.title}・全${bundles.length}冊）`}
              >
                <BookOpen className="w-3.5 h-3.5 text-[#2E5A44] shrink-0" />
                <span className="font-medium text-[#1F1D1B] group-hover:text-[#2E5A44] transition-colors truncate max-w-[180px] sm:max-w-[280px]">
                  {chapter === 'cover' ? 'しおり一覧' : activeBundle.booklet.title}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[#6B655D] group-hover:text-[#2E5A44] whitespace-nowrap shrink-0">
                  （{bundles.length}冊）
                  <ChevronDown className="w-3.5 h-3.5" />
                </span>
              </button>

              {loadingCloud ? (
                <span className="text-[#736D65]">同期中…</span>
              ) : (
                authReady && (
                  <>
                    <span aria-hidden="true" className="hidden sm:inline text-[#C4BDB0]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => setShelfOpen(true)}
                      className="hidden sm:inline text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer whitespace-nowrap"
                    >
                      {user ? 'クラウド同期中' : 'ログイン・同期'}
                    </button>
                  </>
                )
              )}
            </div>

            {/* Right: Compact Mode Toggle (編集 | 当日) + Unified 共有・出力 Menu */}
            <div className="flex items-center gap-2.5 shrink-0">
              {!isViewingShared && (
                <div
                  className="inline-flex items-center p-0.5 bg-[#E4DED3] rounded-sm"
                  role="group"
                  aria-label="表示モード切替"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleTravelDayMode(false)}
                    aria-pressed={!travelDayMode}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                      !travelDayMode
                        ? 'bg-[#2E5A44] text-white shadow-xs'
                        : 'text-[#57524B] hover:text-[#1F1D1B]'
                    }`}
                  >
                    <Pencil className="w-3 h-3" />
                    編集
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleTravelDayMode(true)}
                    aria-pressed={travelDayMode}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                      travelDayMode
                        ? 'bg-[#1F1D1B] text-[#FBF9F4] shadow-xs'
                        : 'text-[#57524B] hover:text-[#1F1D1B]'
                    }`}
                  >
                    <Compass className="w-3 h-3" />
                    当日
                  </button>
                </div>
              )}

              {/* Unified Share & Export Popover */}
              <div ref={exportMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setExportMenuOpen((prev) => !prev)}
                  aria-expanded={exportMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#2F2C28] bg-[#FBF9F4] border border-[#D4CCC0] rounded-sm hover:border-[#2E5A44] hover:text-[#1F4D36] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  共有・出力
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>

                {exportMenuOpen && (
                  <div
                    role="menu"
                    aria-label="共有と書き出しメニュー"
                    className="absolute right-0 mt-1.5 w-56 bg-[#FBF9F4] border border-[#D4CCC0] rounded-sm shadow-lg py-1.5 z-40"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      disabled={wordExporting}
                      onClick={() => {
                        setExportMenuOpen(false);
                        void handleExportWord();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-[#1F1D1B] hover:bg-[#EFECE4] flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#2B4C7E] shrink-0" />
                      <span>{wordExporting ? 'Wordファイル作成中…' : 'Word（.docx）で保存'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportMenuOpen(false);
                        window.print();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-[#1F1D1B] hover:bg-[#EFECE4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#57524B] shrink-0" />
                      <span>印刷 / PDF保存</span>
                    </button>
                    <div className="my-1 border-t border-[#E6E0D5]" role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setExportMenuOpen(false);
                        const ok = await handleCopyShareLink();
                        if (ok) showStatusToast('閲覧用リンクをコピーしました');
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-[#1F1D1B] hover:bg-[#EFECE4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5 text-[#2E5A44] shrink-0" />
                      <span>閲覧用リンクをコピー</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setExportMenuOpen(false);
                        const ok = await handleCopyShareText();
                        if (ok) showStatusToast('テキスト形式でコピーしました');
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-[#1F1D1B] hover:bg-[#EFECE4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#57524B] shrink-0" />
                      <span>テキスト形式でコピー</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Unsaved Edit Confirmation Bar */}
        {pendingNav && (
          <div
            role="alert"
            data-testid="unsaved-nav-guard"
            className="no-print mb-4 px-4 py-3 bg-[#FFF8EC] border border-[#E5CFA0] rounded-sm flex flex-wrap items-center justify-between gap-3 text-xs text-[#5E4315]"
          >
            <span>編集中の内容が未保存です。変更を破棄して移動しますか？</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPendingNav(null)}
                className="px-3 py-1.5 font-medium bg-white border border-[#D4CCC0] text-[#1F1D1B] rounded-sm hover:border-[#1F1D1B] cursor-pointer"
              >
                編集を続ける
              </button>
              <button
                type="button"
                onClick={confirmPendingNav}
                className="px-3 py-1.5 font-medium bg-[#B84A27] text-white rounded-sm hover:bg-[#993B1D] cursor-pointer"
              >
                破棄して移動
              </button>
            </div>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            className="no-print mb-4 px-3.5 py-2.5 bg-[#FDF2EE] border border-[#EBC7BA] rounded-sm flex items-center justify-between gap-3 text-xs text-[#9E3B1D]"
          >
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              aria-label="同期エラー通知を閉じる"
              className="p-0.5 text-[#9E3B1D] hover:text-[#6E2712] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* First-Screen 6-Cover Start Picker */}
        {chapter === 'home' && (
          <HomePickerView
            activeBookletTitle={activeBundle.booklet.title}
            activeBookletCount={bundles.length}
            hasReturnedBefore={hasEnteredBooklet}
            onResumeActive={() => {
              setHasEnteredBooklet(true);
              try {
                window.localStorage.setItem('tabinoshiori_entered_v1', '1');
              } catch {
                // ignore storage quota errors
              }
              requestChapterChange('cover');
            }}
            onPickTemplate={(templateId) => {
              setHasEnteredBooklet(true);
              try {
                window.localStorage.setItem('tabinoshiori_entered_v1', '1');
              } catch {
                // ignore storage quota errors
              }
              setTravelDayMode(false);
              const existing = bundles.find((b) => b.booklet.templateId === templateId);
              if (existing) {
                setActiveBookletId(existing.booklet.id);
                setChapter('cover');
                setInspector(null);
              } else {
                const tpl = getTemplateById(templateId);
                handleCreateFromTemplate({
                  templateId,
                  title: tpl.sample.title,
                  destination: tpl.sample.destination,
                  dateRange: tpl.sample.dateRange,
                  ownerName: tpl.sample.ownerName,
                  enabledModules: [...tpl.defaultModules],
                  startBlank: false,
                });
              }
            }}
          />
        )}

        {/* Active Booklet Chapter */}
        {chapter === 'cover' && (
          <CoverView
            key={`${activeBundle.booklet.id}-${isViewingShared ? 'shared' : 'owned'}`}
            booklet={activeBundle.booklet}
            scheduleCount={activeBundle.scheduleItems.length}
            keywordCount={activeBundle.keywordNotes.length}
            packingCheckedCount={packingCheckedCount}
            packingTotalCount={activeBundle.packingItems.length}
            readOnly={isViewingShared}
            travelDayMode={!isViewingShared && travelDayMode}
            customCoverPhoto={activePhotos?.coverDataUrl}
            onSetCoverPhoto={
              isViewingShared
                ? undefined
                : (dataUrl) => handleSetBookletPhoto('coverDataUrl', dataUrl)
            }
            onNavigate={requestChapterChange}
            onUpdateCover={handleUpdateCover}
            onUpdateModules={handleUpdateModules}
          />
        )}

        {chapter === 'schedule' && (
          <ScheduleView
            key={`${activeBundle.booklet.id}-${isViewingShared ? 'shared' : 'owned'}`}
            dayCount={activeBundle.booklet.dayCount}
            scheduleItems={activeBundle.scheduleItems}
            keywordNotes={activeBundle.keywordNotes}
            completedIds={activeCompletedIds}
            inspector={inspector}
            readOnly={isViewingShared}
            travelDayMode={!isViewingShared && travelDayMode}
            onSelectInspector={setInspector}
            onAddDay={handleAddDay}
            onRemoveLastDay={handleRemoveLastDay}
            onToggleComplete={handleToggleScheduleComplete}
            onResetCompleted={handleResetCompleted}
            onShiftScheduleTimes={handleShiftScheduleTimes}
            onReorderScheduleItem={handleReorderScheduleItem}
            onAddScheduleItem={handleAddScheduleItem}
            onUpdateScheduleSpot={handleUpdateScheduleSpot}
            onDuplicateScheduleItem={handleDuplicateScheduleItem}
            onDeleteScheduleItem={handleDeleteScheduleItem}
            onCreateKeywordNote={handleCreateKeywordNote}
            onUpdateKeywordNote={handleUpdateKeywordNote}
            onDeleteKeywordNote={handleDeleteKeywordNote}
            onOpenPrep={() => requestChapterChange('prep')}
            onDirtyChange={setIsFormDirty}
          />
        )}

        {chapter === 'prep' && (
          <PrepView
            key={`${activeBundle.booklet.id}-${isViewingShared ? 'shared' : 'owned'}`}
            booklet={activeBundle.booklet}
            packingItems={activeBundle.packingItems}
            readOnly={isViewingShared}
            travelDayMode={!isViewingShared && travelDayMode}
            onTogglePacking={handleTogglePacking}
            onAddPacking={handleAddPacking}
            onUpdatePacking={handleUpdatePacking}
            onDeletePacking={handleDeletePacking}
            onResetPackingChecks={handleResetPackingChecks}
            onUpdatePrep={handleUpdatePrep}
            onUpdateModules={handleUpdateModules}
          />
        )}

        {chapter === 'reflection' && (
          <ReflectionView
            key={`${activeBundle.booklet.id}-${isViewingShared ? 'shared' : 'owned'}`}
            booklet={activeBundle.booklet}
            scheduleCount={activeBundle.scheduleItems.length}
            keywordCount={activeBundle.keywordNotes.length}
            packingCheckedCount={packingCheckedCount}
            packingTotalCount={activeBundle.packingItems.length}
            readOnly={isViewingShared}
            travelDayMode={!isViewingShared && travelDayMode}
            customReflectionPhoto={activePhotos?.reflectionDataUrl}
            onSetReflectionPhoto={
              isViewingShared
                ? undefined
                : (dataUrl) => handleSetBookletPhoto('reflectionDataUrl', dataUrl)
            }
            printOptions={printOptions}
            onChangePrintOptions={setPrintOptions}
            onExportWord={handleExportWord}
            wordExporting={wordExporting}
            onUpdateReflection={handleUpdateReflection}
          />
        )}

        {chapter === 'showcase' && (
          <ShowcaseView
            initialTemplateId={showcaseTemplateId}
            activeBookletTitle={activeBundle.booklet.title}
            onReturnToActiveBooklet={() => requestChapterChange('cover')}
            onCustomizeTemplate={(tplId) => handleOpenTemplateGallery(tplId)}
            onOpenCompletedExample={handleOpenCompletedExample}
          />
        )}

        {/* Archival Booklet Page-Turn Footer (shown on inner chapters to avoid duplicate CTA on Cover) */}
        {chapter !== 'home' &&
          chapter !== 'showcase' &&
          chapter !== 'cover' &&
          (() => {
            const BOOKLET_FLOW: Array<{ id: BookletChapter; label: string }> = [
              { id: 'cover', label: '表紙' },
              { id: 'schedule', label: '01. 行程表' },
              { id: 'prep', label: '02. 持ち物・準備まとめ' },
              { id: 'reflection', label: '03. ふりかえり・裏表紙' },
            ];
            const curIdx = BOOKLET_FLOW.findIndex((c) => c.id === chapter);
            if (curIdx === -1) return null;
            const prevChapter = curIdx > 0 ? BOOKLET_FLOW[curIdx - 1] : null;
            const nextChapter = curIdx < BOOKLET_FLOW.length - 1 ? BOOKLET_FLOW[curIdx + 1] : null;
            const flipTo = (target: BookletChapter) => {
              requestChapterChange(target);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            };
            return (
              <nav
                aria-label="ページめくり"
                className="no-print mt-6 pt-4 border-t border-[#DFD8CA] flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  {prevChapter && (
                    <button
                      type="button"
                      onClick={() => flipTo(prevChapter.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-[#4A453E] bg-[#FBF9F4] border border-[#D8D1C4] rounded-sm hover:border-[#2E5A44] hover:text-[#2E5A44] transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>前のページ：{prevChapter.label}</span>
                    </button>
                  )}
                </div>
                <div>
                  {nextChapter && (
                    <button
                      type="button"
                      onClick={() => flipTo(nextChapter.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 font-medium text-[#1F4D36] bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm hover:bg-[#DCE9E1] hover:border-[#2E5A44] transition-colors cursor-pointer"
                    >
                      <span>次のページ：{nextChapter.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </nav>
            );
          })()}
      </main>

      {/* Complete Multi-Page Print / PDF Booklet View (always includes all chapters) */}
      <PrintBookletView
        bundle={activeBundle}
        printOptions={printOptions}
        photos={activePhotos}
      />

      {/* Quiet Reassuring Status Toast */}
      {!undoToast && statusToast && (
        <div
          role="status"
          data-testid="status-toast"
          className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#2E5A44] text-[#FBF9F4] px-4 py-2.5 rounded-sm shadow-lg flex items-center gap-2.5 text-xs max-w-[92vw]"
        >
          <Check className="w-3.5 h-3.5 text-[#A8D5BA] shrink-0" />
          <span className="truncate">{statusToast}</span>
          <button
            type="button"
            onClick={() => setStatusToast(null)}
            aria-label="完了通知を閉じる"
            className="p-0.5 text-[#C6DBC9] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Floating Undo Toast for Instant Deletions */}
      {undoToast && (
        <div
          role="status"
          data-testid="undo-toast"
          className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1F1D1B] text-[#FBF9F4] px-4 py-2.5 rounded-sm shadow-lg flex items-center gap-3 text-xs max-w-[92vw]"
        >
          <span className="truncate">{undoToast.message}</span>
          <button
            type="button"
            onClick={() => {
              undoToast.restore();
              dismissUndoToast();
            }}
            className="inline-flex items-center gap-1 font-medium text-[#A8D5BA] hover:text-white underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            元に戻す
          </button>
          <button
            type="button"
            onClick={dismissUndoToast}
            aria-label="通知を閉じる"
            className="p-0.5 text-[#9A9389] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <footer className="no-print py-6 border-t border-[#DFD8CA] text-center text-xs text-[#736D65]">
        旅のしおり — 学校のしおりのわかりやすさを、日常の旅へ
      </footer>

      <HelpGuideModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onOpenShowcase={() => handleOpenShowcase(activeBundle.booklet.templateId)}
        onOpenTemplates={() => handleOpenTemplateGallery()}
      />

      <TemplateGalleryModal
        open={templateGalleryOpen}
        initialTemplateId={galleryInitialTemplateId}
        onClose={() => setTemplateGalleryOpen(false)}
        onCreateFromTemplate={handleCreateFromTemplate}
        onOpenShowcase={(tplId) => handleOpenShowcase(tplId)}
      />

      <BookletShelfDrawer
        open={shelfOpen}
        bundles={bundles}
        activeBookletId={activeBundle.booklet.id}
        user={user}
        authBusy={authBusy}
        syncMessage={syncMessage}
        hasLocalToImport={Boolean(user) && localBundlesCount > 0}
        printOptions={printOptions}
        onChangePrintOptions={setPrintOptions}
        onClose={() => setShelfOpen(false)}
        onSelectBooklet={requestBookletChange}
        onOpenTemplates={() => handleOpenTemplateGallery()}
        onDuplicateBooklet={handleDuplicateBooklet}
        onDeleteBooklet={handleDeleteBooklet}
        onCopyShareText={handleCopyShareText}
        onCopyShareLink={handleCopyShareLink}
        onExportWord={handleExportWord}
        wordExporting={wordExporting}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onImportLocal={handleImportLocalToCloud}
      />
    </div>
  );
}
