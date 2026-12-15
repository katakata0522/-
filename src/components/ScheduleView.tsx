import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Link2,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useDialogBehavior } from '../hooks/useDialogBehavior';
import {
  SPOT_CATEGORY_LABELS,
  type ActiveInspector,
  type KeywordNote,
  type KeywordNotePayload,
  type ScheduleItem,
  type ScheduleSpotUpdatePayload,
  type SpotCategory,
} from '../types/booklet';
import {
  BLUEPRINT_LIMITS,
  buildGoogleMapsUrl,
  canMoveScheduleItem,
  extractKeywordSuggestions,
  filterScheduleItems,
  hasSpotDetails,
  parseTimeToMinutes,
  sortScheduleItems,
  suggestNextScheduleTime,
  tokenizeScheduleText,
  validateScheduleForm,
} from '../utils/scheduleText';
import { SpotInspectorPanel } from './SpotInspectorPanel';

interface ScheduleViewProps {
  dayCount: number;
  scheduleItems: ScheduleItem[];
  keywordNotes: KeywordNote[];
  completedIds: string[];
  inspector: ActiveInspector;
  readOnly?: boolean;
  travelDayMode?: boolean;
  onSelectInspector: (next: ActiveInspector) => void;
  onAddDay: () => void;
  onRemoveLastDay: () => void;
  onToggleComplete: (itemId: string) => void;
  onResetCompleted?: (day: number) => void;
  onShiftScheduleTimes?: (day: number, deltaMinutes: number, fromItemId?: string) => void;
  onReorderScheduleItem: (day: number, itemId: string, direction: 'up' | 'down') => void;
  onAddScheduleItem: (payload: {
    day: number;
    time: string;
    title: string;
    description: string;
    category: SpotCategory;
    initialKeyword?: { keyword: string; memo: string };
  }) => void;
  onUpdateScheduleSpot: (itemId: string, updates: ScheduleSpotUpdatePayload) => void;
  onDuplicateScheduleItem?: (itemId: string) => void;
  onDeleteScheduleItem: (itemId: string) => void;
  onCreateKeywordNote: (scheduleItemId: string, payload: KeywordNotePayload) => void;
  onUpdateKeywordNote: (noteId: string, payload: KeywordNotePayload) => void;
  onDeleteKeywordNote: (noteId: string) => void;
  onOpenPrep?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const CATEGORIES: SpotCategory[] = ['sightseeing', 'food', 'transit', 'shopping', 'memo'];

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  dayCount,
  scheduleItems,
  keywordNotes,
  completedIds,
  inspector,
  readOnly = false,
  travelDayMode = false,
  onSelectInspector,
  onAddDay,
  onRemoveLastDay,
  onToggleComplete,
  onResetCompleted,
  onShiftScheduleTimes,
  onReorderScheduleItem,
  onAddScheduleItem,
  onUpdateScheduleSpot,
  onDuplicateScheduleItem,
  onDeleteScheduleItem,
  onCreateKeywordNote,
  onUpdateKeywordNote,
  onDeleteKeywordNote,
  onOpenPrep,
  onDirtyChange,
}) => {
  const isEditable = !readOnly && !travelDayMode;

  const [activeDay, setActiveDay] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<SpotCategory | 'all'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showInlineKeyword, setShowInlineKeyword] = useState(false);
  const [showTimeShift, setShowTimeShift] = useState(false);
  const [shiftFromCurrent, setShiftFromCurrent] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmRemoveDay, setConfirmRemoveDay] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [inspectorDirty, setInspectorDirty] = useState(false);
  const [selectedPhrase, setSelectedPhrase] = useState<{ itemId: string; phrase: string } | null>(
    null
  );
  const [prefillKeywordRequest, setPrefillKeywordRequest] = useState<{
    scheduleItemId: string;
    phrase: string;
    nonce: number;
  } | null>(null);

  const mobileSheetRef = useRef<HTMLDivElement>(null);
  const addTitleInputRef = useRef<HTMLInputElement>(null);

  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
      if (event.matches) setMobileSheetOpen(false);
    };
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Close edit tools if travel-day mode or readOnly activates
  useEffect(() => {
    if (!isEditable) {
      setShowAddForm(false);
      setShowTimeShift(false);
      setConfirmDeleteId(null);
      setConfirmRemoveDay(false);
      setSelectedPhrase(null);
    }
  }, [isEditable]);

  const closeMobileSheet = React.useCallback(() => setMobileSheetOpen(false), []);
  useDialogBehavior(
    !isDesktop && mobileSheetOpen && Boolean(inspector),
    closeMobileSheet,
    mobileSheetRef
  );

  const [newTime, setNewTime] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCat, setNewCat] = useState<SpotCategory>('sightseeing');
  const [newKwWord, setNewKwWord] = useState('');
  const [newKwMemo, setNewKwMemo] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const addFormDirty =
    showAddForm &&
    (newTitle.trim().length > 0 || newDesc.trim().length > 0 || newKwWord.trim().length > 0);

  useEffect(() => {
    onDirtyChange?.(inspectorDirty || addFormDirty);
    return () => {
      onDirtyChange?.(false);
    };
  }, [inspectorDirty, addFormDirty, onDirtyChange]);

  const addKeywordSuggestions = useMemo(() => {
    if (!newDesc.trim()) return [];
    return extractKeywordSuggestions(newDesc, []);
  }, [newDesc]);

  const safeActiveDay = Math.min(activeDay, Math.max(1, dayCount));

  const sortedScheduleItems = useMemo(
    () => sortScheduleItems(scheduleItems),
    [scheduleItems]
  );

  const dayItems = useMemo(
    () => sortedScheduleItems.filter((item) => item.day === safeActiveDay),
    [sortedScheduleItems, safeActiveDay]
  );

  const isSearchingAllDays = searchQuery.trim().length > 0;
  const isFilterActive = isSearchingAllDays || categoryFilter !== 'all';

  const visibleItems = useMemo(() => {
    const scope = isSearchingAllDays ? sortedScheduleItems : dayItems;
    return filterScheduleItems(scope, keywordNotes, searchQuery, categoryFilter);
  }, [isSearchingAllDays, sortedScheduleItems, dayItems, keywordNotes, searchQuery, categoryFilter]);

  const availableCategories = useMemo(() => {
    const scope = isSearchingAllDays ? sortedScheduleItems : dayItems;
    const set = new Set(scope.map((i) => i.category));
    return CATEGORIES.filter((c) => set.has(c));
  }, [isSearchingAllDays, sortedScheduleItems, dayItems]);

  const suggestedNextTime = useMemo(() => suggestNextScheduleTime(dayItems), [dayItems]);

  useEffect(() => {
    if (showAddForm) {
      window.setTimeout(() => addTitleInputRef.current?.focus(), 0);
    }
  }, [showAddForm]);

  const hasTimedItemsOnDay = useMemo(
    () => dayItems.some((item) => parseTimeToMinutes(item.time) !== Number.MAX_SAFE_INTEGER),
    [dayItems]
  );

  // Keep desktop inspector aligned with the currently viewed day
  useEffect(() => {
    if (!isDesktop) return;
    const inspectedId = inspector
      ? inspector.type === 'schedule'
        ? inspector.itemId
        : inspector.scheduleItemId
      : null;
    const isOnActiveDay = inspectedId ? dayItems.some((item) => item.id === inspectedId) : false;
    if (isOnActiveDay) return;

    if (dayItems.length > 0) {
      onSelectInspector({ type: 'schedule', itemId: dayItems[0].id });
    } else if (inspector !== null) {
      onSelectInspector(null);
    }
  }, [isDesktop, safeActiveDay, dayItems, inspector, onSelectInspector]);

  const inspectedScheduleItem = useMemo(() => {
    if (!inspector) return null;
    const targetId = inspector.type === 'schedule' ? inspector.itemId : inspector.scheduleItemId;
    return scheduleItems.find((item) => item.id === targetId) ?? null;
  }, [inspector, scheduleItems]);

  const inspectedKeywordNote = useMemo(() => {
    if (!inspector || inspector.type !== 'keyword') return null;
    return keywordNotes.find((n) => n.id === inspector.noteId) ?? null;
  }, [inspector, keywordNotes]);

  const relatedKeywords = useMemo(() => {
    if (!inspectedScheduleItem) return [];
    return keywordNotes.filter(
      (n) => n.scheduleItemId === inspectedScheduleItem.id || n.scheduleItemId === 'global'
    );
  }, [inspectedScheduleItem, keywordNotes]);

  const handleSelectDay = (dayNum: number) => {
    setActiveDay(dayNum);
    setCategoryFilter('all');
    setConfirmDeleteId(null);
    setConfirmRemoveDay(false);
    setSelectedPhrase(null);
    if (isDesktop) {
      const targetItems = sortedScheduleItems.filter((item) => item.day === dayNum);
      onSelectInspector(
        targetItems.length > 0 ? { type: 'schedule', itemId: targetItems[0].id } : null
      );
    }
  };

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const dayCompletedCount = useMemo(
    () => dayItems.filter((i) => completedSet.has(i.id)).length,
    [dayItems, completedSet]
  );
  const firstUnfinishedItem = useMemo(
    () => dayItems.find((i) => !completedSet.has(i.id)) ?? null,
    [dayItems, completedSet]
  );
  const nextUpItemId = useMemo(() => {
    if (travelDayMode) return firstUnfinishedItem?.id ?? null;
    if (dayCompletedCount === 0) return null;
    return firstUnfinishedItem?.id ?? null;
  }, [travelDayMode, firstUnfinishedItem, dayCompletedCount]);

  const lastDayItemCount = useMemo(
    () => scheduleItems.filter((i) => i.day === dayCount).length,
    [scheduleItems, dayCount]
  );

  // Anchor item when shifting from current/next spot onward
  const shiftAnchorItem = useMemo(() => {
    if (inspectedScheduleItem && inspectedScheduleItem.day === safeActiveDay) {
      return inspectedScheduleItem;
    }
    return firstUnfinishedItem ?? dayItems[0] ?? null;
  }, [inspectedScheduleItem, safeActiveDay, firstUnfinishedItem, dayItems]);

  const handleOpenSpot = (itemId: string) => {
    onSelectInspector({ type: 'schedule', itemId });
    if (!isDesktop) setMobileSheetOpen(true);
  };

  const handleOpenKeyword = (noteId: string, scheduleItemId: string) => {
    onSelectInspector({ type: 'keyword', noteId, scheduleItemId });
    if (!isDesktop) setMobileSheetOpen(true);
  };

  const handleDescriptionMouseUp = (item: ScheduleItem) => {
    if (!isEditable || !item.description) return;
    const sel = window.getSelection();
    const raw = sel?.toString().trim() ?? '';
    if (!raw || raw.length > BLUEPRINT_LIMITS.keywordMax || raw.includes('\n')) {
      return;
    }
    if (!item.description.includes(raw)) return;
    const alreadyExists = keywordNotes.some(
      (n) => (n.scheduleItemId === item.id || n.scheduleItemId === 'global') && n.keyword === raw
    );
    if (alreadyExists) return;
    setSelectedPhrase({ itemId: item.id, phrase: raw });
  };

  const handleLaunchPrefillKeyword = (itemId: string, phrase: string) => {
    onSelectInspector({ type: 'schedule', itemId });
    setPrefillKeywordRequest({ scheduleItemId: itemId, phrase, nonce: Date.now() });
    setSelectedPhrase(null);
    if (!isDesktop) setMobileSheetOpen(true);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateScheduleForm({
      time: newTime,
      title: newTitle,
      description: newDesc,
    });
    if (!check.valid) {
      setFormError(check.error ?? '入力内容を確認してください。');
      return;
    }
    const trimmedKw = newKwWord.trim();
    onAddScheduleItem({
      day: safeActiveDay,
      time: newTime.trim(),
      title: newTitle.trim(),
      description: newDesc.trim(),
      category: newCat,
      initialKeyword: trimmedKw
        ? {
            keyword: trimmedKw.slice(0, BLUEPRINT_LIMITS.keywordMax),
            memo: newKwMemo.trim().slice(0, BLUEPRINT_LIMITS.memoMax),
          }
        : undefined,
    });
    setNewTime('');
    setNewTitle('');
    setNewDesc('');
    setNewCat('sightseeing');
    setNewKwWord('');
    setNewKwMemo('');
    setShowInlineKeyword(false);
    setFormError(null);
    setShowAddForm(false);
  };

  const focusMapUrl = firstUnfinishedItem ? buildGoogleMapsUrl(firstUnfinishedItem.spotAddress) : null;

  return (
    <section aria-label="行程表とスポット情報" className="w-full">
      <div className="paper-sheet border border-[#D8D1C4] rounded-md shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Page: Timetable */}
          <div className="lg:col-span-7 p-4 sm:p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-[#DDD6C9]">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#DFD8CA] mb-5">
              <div>
                <p className="text-xs text-[#6B655D] mb-1">01. スケジュール表</p>
                <h1 className="font-serif text-2xl font-semibold text-[#1F1D1B]">行程表</h1>
              </div>

              {isEditable && (
                <div className="no-print flex flex-wrap items-center gap-2">
                  {hasTimedItemsOnDay && onShiftScheduleTimes && (
                    <button
                      type="button"
                      onClick={() => setShowTimeShift((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-sm border transition-colors cursor-pointer whitespace-nowrap ${
                        showTimeShift
                          ? 'bg-[#EEF4F0] border-[#2E5A44] text-[#1F4D36]'
                          : 'bg-[#F4F0E6] border-[#D8D1C4] text-[#4A453E] hover:border-[#BDB4A4]'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      時刻をまとめて調整
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowAddForm((prev) => !prev);
                      setConfirmDeleteId(null);
                      setFormError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    {showAddForm ? '閉じる' : '予定を追加'}
                  </button>
                </div>
              )}
            </div>

            {/* Day selector tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div
                className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE4] rounded-sm"
                role="tablist"
                aria-label="日程切り替え"
              >
                {Array.from({ length: dayCount }, (_, i) => i + 1).map((dayNum) => {
                  const active = safeActiveDay === dayNum;
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSelectDay(dayNum)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#FBF9F4] text-[#1F1D1B] shadow-xs'
                          : 'text-[#6B655D] hover:text-[#1F1D1B]'
                      }`}
                    >
                      {dayNum}日目
                    </button>
                  );
                })}
                {isEditable && dayCount < BLUEPRINT_LIMITS.dayMax && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmRemoveDay(false);
                      onAddDay();
                      handleSelectDay(dayCount + 1);
                    }}
                    className="no-print px-2.5 py-1.5 text-xs text-[#2E5A44] hover:text-[#1B3A2A] cursor-pointer whitespace-nowrap"
                  >
                    + 日程を追加
                  </button>
                )}
                {isEditable &&
                  dayCount > 1 &&
                  (confirmRemoveDay ? (
                    <span className="no-print inline-flex items-center gap-1.5 px-2 py-1 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmRemoveDay(false);
                          if (safeActiveDay === dayCount) {
                            setActiveDay(dayCount - 1);
                          }
                          onRemoveLastDay();
                        }}
                        className="text-[#B84A27] font-medium underline cursor-pointer whitespace-nowrap"
                      >
                        {dayCount}日目を削除{lastDayItemCount > 0 ? '（予定は前日へ移動）' : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveDay(false)}
                        className="text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer whitespace-nowrap"
                      >
                        戻す
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (lastDayItemCount === 0) {
                          if (safeActiveDay === dayCount) {
                            setActiveDay(dayCount - 1);
                          }
                          onRemoveLastDay();
                        } else {
                          setConfirmRemoveDay(true);
                        }
                      }}
                      className="no-print px-2 py-1.5 text-xs text-[#736D65] hover:text-[#B84A27] cursor-pointer whitespace-nowrap"
                    >
                      − {dayCount}日目を削除
                    </button>
                  ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B655D]">
                {dayItems.length > 0 && dayCompletedCount > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-[#2E5A44] font-medium">
                      進行 {dayCompletedCount}/{dayItems.length}
                    </span>
                    {!readOnly && onResetCompleted && (
                      <button
                        type="button"
                        onClick={() => onResetCompleted(safeActiveDay)}
                        className="no-print inline-flex items-center gap-1 text-[11px] text-[#736D65] hover:text-[#1F1D1B] underline underline-offset-2 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        リセット
                      </button>
                    )}
                  </div>
                )}
                <p>
                  予定名や
                  <span className="border-b border-dashed border-[#2E5A44] text-[#1F4D36] mx-0.5">
                    点線の文字
                  </span>
                  を押すと情報が開きます
                </p>
              </div>
            </div>

            {/* Travel-Day Mode Focus Card */}
            {travelDayMode && dayItems.length > 0 && (
              <div
                data-testid="travel-day-next-card"
                className="no-print mb-5 p-4 bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm space-y-3"
              >
                {/* Compact Travel-Day Progress Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#2E5A44] font-medium">
                    <span>{safeActiveDay}日目の進行状況</span>
                    <span className="font-mono tabular-nums">
                      {dayCompletedCount} / {dayItems.length} 完了
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#DCE9E1] rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-[#2E5A44] transition-all duration-300"
                      style={{
                        width: `${Math.round((dayCompletedCount / dayItems.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {firstUnfinishedItem ? (
                  <div className="space-y-2.5 pt-1 border-t border-[#D3E3D8]">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#2E5A44] tracking-wider">
                        次の予定
                      </span>
                      <span className="font-mono text-xs font-medium tabular-nums text-[#1F4D36]">
                        {firstUnfinishedItem.time || '時刻未定'}
                      </span>
                    </div>
                    <div>
                      <p className="font-serif text-lg font-semibold text-[#1F1D1B]">
                        {firstUnfinishedItem.title}
                      </p>
                      {(firstUnfinishedItem.spotAccess || firstUnfinishedItem.description) && (
                        <p className="text-xs text-[#4A453E] mt-1 leading-relaxed">
                          {firstUnfinishedItem.spotAccess || firstUnfinishedItem.description}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onToggleComplete(firstUnfinishedItem.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        完了にする
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSpot(firstUnfinishedItem.id)}
                        className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#FBF9F4] text-[#1F1D1B] border border-[#C6DBC9] rounded-sm hover:bg-white transition-colors cursor-pointer"
                      >
                        詳細を見る
                      </button>
                      {focusMapUrl && (
                        <a
                          href={focusMapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#FBF9F4] text-[#2B4C7E] border border-[#C6DBC9] rounded-sm hover:bg-white transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          地図で開く
                        </a>
                      )}
                      {onOpenPrep && (
                        <button
                          type="button"
                          onClick={onOpenPrep}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#4A453E] bg-[#FBF9F4] border border-[#C6DBC9] rounded-sm hover:bg-white transition-colors cursor-pointer"
                        >
                          持ち物・緊急メモ
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#D3E3D8]">
                    <div>
                      <p className="font-serif text-base font-semibold text-[#1F4D36]">
                        {safeActiveDay}日目の予定はすべて完了しました
                      </p>
                      <p className="text-xs text-[#4A453E] mt-0.5">
                        お疲れさまでした。「ふりかえり」ページに旅の記録を残せます。
                      </p>
                    </div>
                    {!readOnly && onResetCompleted && (
                      <button
                        type="button"
                        onClick={() => onResetCompleted(safeActiveDay)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#FBF9F4] text-[#1F1D1B] border border-[#C6DBC9] rounded-sm hover:bg-white cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        進行チェックをリセット
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Time-Shift Utility Bar */}
            {isEditable && showTimeShift && hasTimedItemsOnDay && onShiftScheduleTimes && (
              <div
                data-testid="time-shift-panel"
                className="no-print mb-5 p-3.5 bg-[#F5F1E8] border border-[#DDD6C9] rounded-sm space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#1F1D1B]">
                    {safeActiveDay}日目の時刻をまとめて調整
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowTimeShift(false)}
                    aria-label="時刻調整を閉じる"
                    className="p-1 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#4A453E]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="time-shift-scope"
                      checked={!shiftFromCurrent}
                      onChange={() => setShiftFromCurrent(false)}
                      className="accent-[#2E5A44]"
                    />
                    <span>{safeActiveDay}日目の全予定</span>
                  </label>
                  {shiftAnchorItem && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="time-shift-scope"
                        checked={shiftFromCurrent}
                        onChange={() => setShiftFromCurrent(true)}
                        className="accent-[#2E5A44]"
                      />
                      <span>「{shiftAnchorItem.title}」以降のみ</span>
                    </label>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { delta: -30, label: '−30分' },
                    { delta: -15, label: '−15分' },
                    { delta: 15, label: '+15分' },
                    { delta: 30, label: '+30分' },
                  ].map((opt) => (
                    <button
                      key={opt.delta}
                      type="button"
                      onClick={() =>
                        onShiftScheduleTimes(
                          safeActiveDay,
                          opt.delta,
                          shiftFromCurrent && shiftAnchorItem ? shiftAnchorItem.id : undefined
                        )
                      }
                      className="px-3 py-1.5 text-xs font-mono font-medium bg-white border border-[#D4CCC0] text-[#1F1D1B] rounded-sm hover:border-[#2E5A44] hover:text-[#2E5A44] transition-colors cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#736D65]">
                  HH:MM 形式の時刻だけ一括でずらし、「朝ごろ」「お昼」などの自由表記はそのまま残します。
                </p>
              </div>
            )}

            {/* Add Schedule Form */}
            {isEditable && showAddForm && (
              <form
                onSubmit={handleAddSubmit}
                className="no-print mb-6 p-4 bg-[#F5F1E8] border border-[#DDD6C9] rounded-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-medium text-[#1F1D1B]">
                    {safeActiveDay}日目の予定を追加
                  </h2>
                </div>

                {formError && (
                  <p role="alert" className="text-xs text-[#B84A27] bg-[#FDF2EE] px-3 py-2 rounded-sm">
                    {formError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="add-time" className="block text-xs text-[#57524B] mb-1">
                      時刻
                    </label>
                    <input
                      id="add-time"
                      type="text"
                      value={newTime}
                      onChange={(e) => setNewTime(e.target.value)}
                      maxLength={BLUEPRINT_LIMITS.timeMax}
                      placeholder={suggestedNextTime}
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                    />
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {[suggestedNextTime, '朝ごろ', 'お昼', '夕方'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setNewTime(preset)}
                          className={`px-1.5 py-0.5 text-[11px] rounded-xs border transition-colors cursor-pointer ${
                            newTime === preset
                              ? 'bg-[#2E5A44] text-white border-[#2E5A44]'
                              : 'bg-white text-[#57524B] border-[#D8D1C4] hover:border-[#2E5A44] hover:text-[#2E5A44]'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="add-title" className="block text-xs text-[#57524B] mb-1">
                      場所・予定のタイトル
                    </label>
                    <input
                      ref={addTitleInputRef}
                      id="add-title"
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      maxLength={BLUEPRINT_LIMITS.itemTitleMax}
                      placeholder="例：由比ヶ浜で夕日を見る"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="add-category" className="block text-xs text-[#57524B] mb-1">
                      分類
                    </label>
                    <select
                      id="add-category"
                      value={newCat}
                      onChange={(e) => setNewCat(e.target.value as SpotCategory)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {SPOT_CATEGORY_LABELS[c]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="add-desc" className="block text-xs text-[#57524B] mb-1">
                      行程メモ（文章中の言葉に文字メモを付けられます）
                    </label>
                    <input
                      id="add-desc"
                      type="text"
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      maxLength={BLUEPRINT_LIMITS.itemDescMax}
                      placeholder="例：海辺のベンチでコーヒーを飲みながら休憩"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                    />
                  </div>
                </div>

                {/* Inline optional keyword link creation */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowInlineKeyword((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#2E5A44] hover:text-[#1D3E2D] cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    {showInlineKeyword
                      ? '文字メモの入力を閉じる'
                      : '文章内の言葉に文字メモも一緒に付ける（任意）'}
                  </button>

                  {showInlineKeyword && (
                    <div className="mt-2.5 p-3 bg-[#FBF9F4] border border-[#E2DCD0] rounded-sm space-y-2.5">
                      {addKeywordSuggestions.length > 0 && (
                        <div>
                          <p className="text-[11px] text-[#6B655D] mb-1">行程メモから選ぶ：</p>
                          <div className="flex flex-wrap gap-1.5">
                            {addKeywordSuggestions.map((phrase) => (
                              <button
                                key={phrase}
                                type="button"
                                onClick={() => setNewKwWord(phrase)}
                                className="px-2 py-0.5 text-[11px] text-[#1F4D36] bg-[#EEF4F0] hover:bg-[#DCE9E1] border border-[#C6DBC9] rounded-sm cursor-pointer"
                              >
                                {phrase}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label htmlFor="add-kw-word" className="block text-[11px] text-[#57524B] mb-1">
                            文字メモを付ける言葉
                          </label>
                          <input
                            id="add-kw-word"
                            type="text"
                            value={newKwWord}
                            onChange={(e) => setNewKwWord(e.target.value)}
                            maxLength={BLUEPRINT_LIMITS.keywordMax}
                            placeholder="例：海辺のベンチ"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                          />
                        </div>
                        <div>
                          <label htmlFor="add-kw-memo" className="block text-[11px] text-[#57524B] mb-1">
                            押したときに開くメモ
                          </label>
                          <input
                            id="add-kw-memo"
                            type="text"
                            value={newKwMemo}
                            onChange={(e) => setNewKwMemo(e.target.value)}
                            maxLength={BLUEPRINT_LIMITS.memoMax}
                            placeholder="例：西側の防波堤近くが静か"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3.5 py-2 text-xs text-[#57524B] hover:text-[#1F1D1B] cursor-pointer"
                  >
                    キャンセル
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer"
                  >
                    行程表に追加
                  </button>
                </div>
              </form>
            )}

            {/* Search & Category Filter Bar */}
            {scheduleItems.length > 0 && (
              <div className="no-print mb-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-[#8B8376] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="予定・場所・文字メモ・雨天案を検索…"
                      aria-label="行程表を検索"
                      className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-[#DCD5C8] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="検索をクリア"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8B8376] hover:text-[#1F1D1B] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {availableCategories.length > 1 && (
                    <div
                      className="flex items-center gap-2.5 overflow-x-auto text-xs border-b border-transparent"
                      role="group"
                      aria-label="分類で絞り込み"
                    >
                      <button
                        type="button"
                        onClick={() => setCategoryFilter('all')}
                        className={`py-1 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                          categoryFilter === 'all'
                            ? 'text-[#1F1D1B] font-medium border-[#2E5A44]'
                            : 'text-[#6B655D] border-transparent hover:text-[#1F1D1B]'
                        }`}
                      >
                        すべて
                      </button>
                      {availableCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategoryFilter(cat)}
                          className={`py-1 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                            categoryFilter === cat
                              ? 'text-[#1F1D1B] font-medium border-[#2E5A44]'
                              : 'text-[#6B655D] border-transparent hover:text-[#1F1D1B]'
                          }`}
                        >
                          {SPOT_CATEGORY_LABELS[cat]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {isFilterActive && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#57524B]">
                    <span>
                      {isSearchingAllDays ? '全日程から検索中：' : `${safeActiveDay}日目を絞り込み中：`}
                      <strong className="font-mono tabular-nums text-[#2E5A44]">
                        {visibleItems.length}件
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setCategoryFilter('all');
                      }}
                      className="text-[#2E5A44] underline underline-offset-2 hover:text-[#1D3E2D] cursor-pointer"
                    >
                      絞り込みを解除
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Ruled Schedule Table */}
            {dayItems.length === 0 && !isSearchingAllDays ? (
              <div className="py-14 px-6 text-center border border-dashed border-[#D6CFC2] rounded-sm">
                <p className="font-serif text-base text-[#3F3B36] mb-2">
                  {safeActiveDay}日目の予定はまだありません
                </p>
                <p className="text-xs text-[#6B655D] mb-4">
                  時間と場所を書き込んで、オリジナルの旅のしおりを作りましょう。
                </p>
                {isEditable && (
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    最初の予定を追加
                  </button>
                )}
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="py-10 px-6 text-center border border-dashed border-[#D6CFC2] rounded-sm space-y-2">
                <p className="font-serif text-base text-[#3F3B36]">
                  条件に一致する予定が見つかりませんでした
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                  }}
                  className="text-xs font-medium text-[#2E5A44] underline underline-offset-4 cursor-pointer"
                >
                  すべての予定を表示する
                </button>
              </div>
            ) : (
              <>
                <div className="border-t border-b border-[#CFC7B9]">
                  <div className="grid grid-cols-[20px_54px_1fr_auto] sm:grid-cols-[24px_80px_1fr_auto] gap-2 sm:gap-3 px-2 sm:px-3 py-2 text-[11px] font-medium text-[#6B655D] bg-[#F4F0E6] border-b border-[#DFD8CA]">
                    <span className="no-print" aria-hidden="true" />
                    <span className="whitespace-nowrap">時刻</span>
                    <span className="whitespace-nowrap">行程・スポット</span>
                    <span className="no-print" aria-hidden="true" />
                  </div>

                  <ul className="divide-y divide-[#E4DDD0]" data-testid="schedule-list">
                    {visibleItems.map((item, idx) => {
                      const isRowSelected =
                        inspector?.type === 'schedule' && inspector.itemId === item.id;
                      const isDone = completedSet.has(item.id);
                      const isNextUp = nextUpItemId === item.id;
                      const segments = tokenizeScheduleText(
                        item.description,
                        item.id,
                        keywordNotes
                      );
                      const detailReady = hasSpotDetails(item);
                      const canUp =
                        isEditable && !isFilterActive && canMoveScheduleItem(dayItems, idx, 'up');
                      const canDown =
                        isEditable && !isFilterActive && canMoveScheduleItem(dayItems, idx, 'down');
                      const showReorder = canUp || canDown;
                      const showPhraseChip =
                        isEditable && selectedPhrase?.itemId === item.id;

                      return (
                        <li
                          key={item.id}
                          className={`grid grid-cols-[20px_54px_1fr_auto] sm:grid-cols-[24px_80px_1fr_auto] gap-2 sm:gap-3 px-2 sm:px-3 py-4 transition-colors ${
                            isRowSelected
                              ? 'bg-[#F0F5F1]'
                              : isNextUp
                                ? 'bg-[#F6FAF7]'
                                : 'hover:bg-[#F7F4EC]/70'
                          }`}
                        >
                          <div className="no-print pt-1 flex justify-center">
                            <input
                              type="checkbox"
                              checked={isDone}
                              disabled={readOnly}
                              onChange={() => onToggleComplete(item.id)}
                              aria-label={`予定「${item.title}」を完了にする`}
                              className="w-4 h-4 accent-[#2E5A44] rounded-none cursor-pointer disabled:cursor-default"
                            />
                          </div>

                          <div className="pt-0.5">
                            {isSearchingAllDays && dayCount > 1 && (
                              <p className="text-[10px] font-medium text-[#2E5A44] mb-0.5">
                                {item.day}日目
                              </p>
                            )}
                            <span
                              className={`font-mono text-sm font-medium tabular-nums ${
                                isDone ? 'text-[#9A9389] line-through' : 'text-[#2F2C28]'
                              }`}
                            >
                              {item.time || '--:--'}
                            </span>
                            <p className="text-[11px] text-[#736D65] mt-0.5">
                              {SPOT_CATEGORY_LABELS[item.category]}
                            </p>
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <button
                                type="button"
                                onClick={() => handleOpenSpot(item.id)}
                                className={`text-left font-serif text-base font-semibold transition-colors cursor-pointer underline-offset-4 ${
                                  isDone
                                    ? 'line-through text-[#8B8376]'
                                    : isRowSelected
                                      ? 'text-[#1F4D36] underline decoration-[#2E5A44]'
                                      : 'text-[#1F1D1B] hover:text-[#2E5A44] hover:underline'
                                }`}
                              >
                                {item.title}
                              </button>
                              {isNextUp && (
                                <span className="text-[11px] font-medium text-[#2E5A44]">
                                  次の予定
                                </span>
                              )}
                              {!detailReady && isEditable && (
                                <span className="text-[11px] text-[#8B8376]">情報未設定</span>
                              )}
                            </div>

                            {item.description && (
                              <p
                                onMouseUp={() => handleDescriptionMouseUp(item)}
                                className={`text-sm leading-relaxed mt-1.5 ${
                                  isDone ? 'text-[#8B8376]' : 'text-[#4A453E]'
                                }`}
                              >
                                {segments.map((seg, segIdx) => {
                                  if (seg.type === 'keyword' && seg.note) {
                                    const isKwActive =
                                      inspector?.type === 'keyword' &&
                                      inspector.noteId === seg.note.id;
                                    return (
                                      <button
                                        key={`${item.id}-kw-${segIdx}`}
                                        type="button"
                                        data-active={isKwActive ? 'true' : 'false'}
                                        onClick={() => handleOpenKeyword(seg.note!.id, item.id)}
                                        className="schedule-keyword-btn"
                                        aria-label={`${seg.text} のスポット情報を見る`}
                                      >
                                        {seg.text}
                                      </button>
                                    );
                                  }
                                  return (
                                    <React.Fragment key={`${item.id}-tx-${segIdx}`}>
                                      {seg.text}
                                    </React.Fragment>
                                  );
                                })}
                              </p>
                            )}

                            {showPhraseChip && selectedPhrase && (
                              <div className="no-print mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm text-xs">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleLaunchPrefillKeyword(item.id, selectedPhrase.phrase)
                                  }
                                  className="inline-flex items-center gap-1 font-medium text-[#1F4D36] hover:underline cursor-pointer"
                                >
                                  <Link2 className="w-3 h-3" />
                                  「{selectedPhrase.phrase}」に文字メモを付ける
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedPhrase(null)}
                                  aria-label="候補を閉じる"
                                  className="text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>

                          {isEditable ? (
                            <div className="no-print flex flex-col sm:flex-row items-center sm:items-start gap-1 sm:gap-0.5 pt-0.5 shrink-0">
                              {showReorder && confirmDeleteId !== item.id && (
                                <div className="flex flex-col sm:mr-0.5">
                                  <button
                                    type="button"
                                    disabled={!canUp}
                                    onClick={() =>
                                      onReorderScheduleItem(safeActiveDay, item.id, 'up')
                                    }
                                    aria-label={`「${item.title}」を上に移動`}
                                    className="p-0.5 text-[#736D65] hover:text-[#1F1D1B] disabled:opacity-25 disabled:cursor-default cursor-pointer"
                                  >
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!canDown}
                                    onClick={() =>
                                      onReorderScheduleItem(safeActiveDay, item.id, 'down')
                                    }
                                    aria-label={`「${item.title}」を下に移動`}
                                    className="p-0.5 text-[#736D65] hover:text-[#1F1D1B] disabled:opacity-25 disabled:cursor-default cursor-pointer"
                                  >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              {confirmDeleteId === item.id ? (
                                <div className="flex items-center gap-1.5 text-xs pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteScheduleItem(item.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="text-[#B84A27] font-medium underline cursor-pointer whitespace-nowrap"
                                  >
                                    削除
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer whitespace-nowrap"
                                  >
                                    戻す
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-0.5">
                                  {onDuplicateScheduleItem && (
                                    <button
                                      type="button"
                                      onClick={() => onDuplicateScheduleItem(item.id)}
                                      aria-label={`予定「${item.title}」を複製`}
                                      title="この予定を複製"
                                      className="p-1.5 text-[#9A9389] hover:text-[#2E5A44] transition-colors cursor-pointer"
                                    >
                                      <Copy className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(item.id)}
                                    aria-label={`予定「${item.title}」を削除`}
                                    title="削除"
                                    className="p-1.5 text-[#9A9389] hover:text-[#B84A27] transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="no-print" aria-hidden="true" />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {isEditable && dayItems.length > 1 && (
                  <p className="no-print mt-2.5 text-[11px] text-[#736D65] leading-relaxed">
                    ※ 時刻順に自動で並びます。同じ時刻や「朝ごろ」などの予定には ▲▼ ボタンが表示され、手動で並べ替えられます。文章の一部をドラッグ選択すると文字メモも追加できます。
                  </p>
                )}
              </>
            )}
          </div>

          {/* Right Page: Sticky Spot Inspector (Desktop only) */}
          {isDesktop && (
            <aside aria-label="スポット情報" className="lg:col-span-5 p-8 lg:p-10 bg-[#F7F4EC]">
              <div className="sticky top-6 print:static">
                <SpotInspectorPanel
                  dayCount={dayCount}
                  inspector={inspector}
                  scheduleItem={inspectedScheduleItem}
                  keywordNote={inspectedKeywordNote}
                  relatedKeywords={relatedKeywords}
                  readOnly={!isEditable}
                  prefillKeywordRequest={prefillKeywordRequest}
                  onDirtyChange={setInspectorDirty}
                  onSelectScheduleItem={handleOpenSpot}
                  onSelectKeywordNote={handleOpenKeyword}
                  onUpdateScheduleSpot={onUpdateScheduleSpot}
                  onCreateKeywordNote={onCreateKeywordNote}
                  onUpdateKeywordNote={onUpdateKeywordNote}
                  onDeleteKeywordNote={onDeleteKeywordNote}
                />
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Mobile Bottom Sheet for Spot Info (Mobile/Tablet only) */}
      {!isDesktop && mobileSheetOpen && inspector && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/40 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="スポット情報詳細"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileSheetOpen(false);
          }}
        >
          <div
            ref={mobileSheetRef}
            tabIndex={-1}
            className="w-full max-h-[85vh] overflow-y-auto bg-[#FBF9F4] rounded-t-lg border-t border-[#D8D1C4] p-6 shadow-xl focus:outline-none"
          >
            <SpotInspectorPanel
              dayCount={dayCount}
              inspector={inspector}
              scheduleItem={inspectedScheduleItem}
              keywordNote={inspectedKeywordNote}
              relatedKeywords={relatedKeywords}
              readOnly={!isEditable}
              prefillKeywordRequest={prefillKeywordRequest}
              onDirtyChange={setInspectorDirty}
              onCloseMobile={closeMobileSheet}
              onSelectScheduleItem={handleOpenSpot}
              onSelectKeywordNote={handleOpenKeyword}
              onUpdateScheduleSpot={onUpdateScheduleSpot}
              onCreateKeywordNote={onCreateKeywordNote}
              onUpdateKeywordNote={onUpdateKeywordNote}
              onDeleteKeywordNote={onDeleteKeywordNote}
            />
          </div>
        </div>
      )}
    </section>
  );
};
