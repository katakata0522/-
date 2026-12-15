import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Camera,
  Check,
  Image as ImageIcon,
  MapPin,
  PenLine,
  Plus,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  getTemplateById,
  getTemplateCoverFieldLabels,
  getTemplateModuleLabel,
  getTemplateSectionLabels,
} from '../data/templates';
import {
  ALL_MODULES,
  COVER_PRESET_META,
  type Booklet,
  type BookletChapter,
  type BookletModule,
  type CoverPreset,
  type CoverUpdatePayload,
} from '../types/booklet';
import { BLUEPRINT_LIMITS } from '../utils/scheduleText';
import { resizeImageFileToDataUrl } from '../utils/shareCodec';
import { AutoResizeTextarea } from './AutoResizeTextarea';
import { TemplateCoverSheet } from './TemplateCoverSheet';

interface CoverViewProps {
  booklet: Booklet;
  scheduleCount: number;
  keywordCount: number;
  packingCheckedCount: number;
  packingTotalCount: number;
  readOnly?: boolean;
  travelDayMode?: boolean;
  customCoverPhoto?: string;
  onSetCoverPhoto?: (dataUrl: string | undefined) => void;
  onNavigate: (chapter: BookletChapter) => void;
  onUpdateCover: (updates: CoverUpdatePayload) => void;
  onUpdateModules: (modules: BookletModule[]) => void;
}

export const CoverView: React.FC<CoverViewProps> = ({
  booklet,
  scheduleCount,
  keywordCount,
  packingCheckedCount,
  packingTotalCount,
  readOnly = false,
  travelDayMode = false,
  customCoverPhoto,
  onSetCoverPhoto,
  onNavigate,
  onUpdateCover,
  onUpdateModules,
}) => {
  const isEditable = !readOnly && !travelDayMode;

  const [title, setTitle] = useState(booklet.title);
  const [subtitle, setSubtitle] = useState(booklet.subtitle);
  const [destination, setDestination] = useState(booklet.destination);
  const [dateRange, setDateRange] = useState(booklet.dateRange);
  const [companions, setCompanions] = useState(booklet.companions);
  const [ownerName, setOwnerName] = useState(booklet.ownerName);
  const [goalsDraft, setGoalsDraft] = useState<string[]>(booklet.goals);
  const [quickGoalInput, setQuickGoalInput] = useState('');

  const [showArtworkPicker, setShowArtworkPicker] = useState(false);
  const [showModuleConfig, setShowModuleConfig] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [savedWhisper, setSavedWhisper] = useState(false);
  const savedTimerRef = useRef<number | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Sync local drafts when booklet identity or external updates change
  useEffect(() => {
    setTitle(booklet.title);
    setSubtitle(booklet.subtitle);
    setDestination(booklet.destination);
    setDateRange(booklet.dateRange);
    setCompanions(booklet.companions);
    setOwnerName(booklet.ownerName);
    setGoalsDraft(booklet.goals);
  }, [
    booklet.id,
    booklet.title,
    booklet.subtitle,
    booklet.destination,
    booklet.dateRange,
    booklet.companions,
    booklet.ownerName,
    booklet.goals,
  ]);

  useEffect(() => {
    if (!isEditable) {
      setShowArtworkPicker(false);
      setShowModuleConfig(false);
    }
  }, [isEditable]);

  const latestRef = useRef({
    title,
    subtitle,
    destination,
    dateRange,
    companions,
    ownerName,
    goalsDraft,
    booklet,
    isEditable,
    onUpdateCover,
  });

  latestRef.current = {
    title,
    subtitle,
    destination,
    dateRange,
    companions,
    ownerName,
    goalsDraft,
    booklet,
    isEditable,
    onUpdateCover,
  };

  const flashSaved = () => {
    setSavedWhisper(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedWhisper(false);
    }, 2000);
  };

  const buildCleanedGoals = (list: string[]) =>
    list
      .map((line) => line.trim().slice(0, BLUEPRINT_LIMITS.bookletRuleMaxLen))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.bookletGoalsMaxItems);

  const isCoverDirty =
    title.trim() !== booklet.title.trim() ||
    subtitle.trim() !== booklet.subtitle.trim() ||
    destination.trim() !== booklet.destination.trim() ||
    dateRange.trim() !== booklet.dateRange.trim() ||
    companions.trim() !== booklet.companions.trim() ||
    ownerName.trim() !== booklet.ownerName.trim() ||
    JSON.stringify(buildCleanedGoals(goalsDraft)) !== JSON.stringify(booklet.goals);

  const commitDraftNow = (overrides?: Partial<CoverUpdatePayload>) => {
    const cur = latestRef.current;
    if (!cur.isEditable) return;
    const rawTitle = (overrides?.title ?? cur.title).trim();
    const safeTitle = (rawTitle || cur.booklet.title).slice(0, BLUEPRINT_LIMITS.bookletTitleMax);
    const nextSubtitle = (overrides?.subtitle ?? cur.subtitle)
      .trim()
      .slice(0, BLUEPRINT_LIMITS.bookletSubtitleMax);
    const nextDestination = (overrides?.destination ?? cur.destination)
      .trim()
      .slice(0, BLUEPRINT_LIMITS.bookletDestinationMax);
    const nextDateRange = (overrides?.dateRange ?? cur.dateRange)
      .trim()
      .slice(0, BLUEPRINT_LIMITS.bookletDateRangeMax);
    const nextCompanions = (overrides?.companions ?? cur.companions)
      .trim()
      .slice(0, BLUEPRINT_LIMITS.bookletCompanionsMax);
    const nextOwnerName = (overrides?.ownerName ?? cur.ownerName)
      .trim()
      .slice(0, BLUEPRINT_LIMITS.bookletOwnerNameMax);
    const nextCoverPreset = overrides?.coverPreset ?? cur.booklet.coverPreset;
    const nextGoals = overrides?.goals ?? buildCleanedGoals(cur.goalsDraft);

    if (!rawTitle && !overrides?.title) {
      setTitle(cur.booklet.title);
    }

    const changed =
      safeTitle !== cur.booklet.title ||
      nextSubtitle !== cur.booklet.subtitle ||
      nextDestination !== cur.booklet.destination ||
      nextDateRange !== cur.booklet.dateRange ||
      nextCompanions !== cur.booklet.companions ||
      nextOwnerName !== cur.booklet.ownerName ||
      nextCoverPreset !== cur.booklet.coverPreset ||
      JSON.stringify(nextGoals) !== JSON.stringify(cur.booklet.goals);

    if (!changed) return;

    const ownerNameChanged = nextOwnerName !== cur.booklet.ownerName;

    cur.onUpdateCover({
      title: safeTitle,
      subtitle: nextSubtitle,
      destination: nextDestination,
      dateRange: nextDateRange,
      companions: nextCompanions,
      ownerName: nextOwnerName,
      ownerRole: ownerNameChanged ? '' : cur.booklet.ownerRole,
      coverPreset: nextCoverPreset,
      goals: nextGoals,
    });
    flashSaved();
  };

  // Debounced auto-save for seamless inline editing
  useEffect(() => {
    if (!isEditable || !isCoverDirty) return;
    const id = window.setTimeout(() => {
      commitDraftNow();
    }, 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    title,
    subtitle,
    destination,
    dateRange,
    companions,
    ownerName,
    goalsDraft,
    isEditable,
    isCoverDirty,
  ]);

  // Flush pending edits cleanly on unmount (e.g. chapter switch)
  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      commitDraftNow();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onSetCoverPhoto) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 900, 0.8);
      onSetCoverPhoto(dataUrl);
      flashSaved();
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : '写真の読み込みに失敗しました。');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSelectPreset = (preset: CoverPreset) => {
    if (!isEditable) return;
    if (customCoverPhoto && onSetCoverPhoto) {
      onSetCoverPhoto(undefined);
    }
    commitDraftNow({ coverPreset: preset });
  };

  const handleQuickAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;
    const trimmed = quickGoalInput.trim().slice(0, BLUEPRINT_LIMITS.bookletRuleMaxLen);
    if (!trimmed || goalsDraft.length >= BLUEPRINT_LIMITS.bookletGoalsMaxItems) return;
    const nextGoals = [...goalsDraft, trimmed];
    setGoalsDraft(nextGoals);
    setQuickGoalInput('');
    commitDraftNow({ goals: buildCleanedGoals(nextGoals) });
  };

  const handleGoalChange = (idx: number, value: string) => {
    setGoalsDraft((prev) => prev.map((g, i) => (i === idx ? value : g)));
  };

  const handleRemoveGoal = (idx: number) => {
    if (!isEditable) return;
    const nextGoals = goalsDraft.filter((_, i) => i !== idx);
    setGoalsDraft(nextGoals);
    commitDraftNow({ goals: buildCleanedGoals(nextGoals) });
  };

  const toggleModule = (mod: BookletModule) => {
    const exists = booklet.enabledModules.includes(mod);
    const next = exists
      ? booklet.enabledModules.filter((m) => m !== mod)
      : [...booklet.enabledModules, mod];
    onUpdateModules(next);
  };

  const tplMeta = getTemplateById(booklet.templateId);
  const sectionLabels = getTemplateSectionLabels(booklet.templateId);
  const coverFieldLabels = getTemplateCoverFieldLabels(booklet.templateId);
  const activeModuleLabels = booklet.enabledModules.map((m) =>
    getTemplateModuleLabel(booklet.templateId, m)
  );

  return (
    <section aria-label="旅のしおり 表紙とはじめに" className="w-full space-y-6">
      {/* Sheet 1: 表紙 — Pure paper layout with quiet direct inline editing */}
      <div className="paper-sheet border border-[#D8D1C4] rounded-md shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Page: Cover Artwork */}
          <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 bg-[#F4F0E6] border-b lg:border-b-0 lg:border-r border-[#DDD6C9] flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-[#6B655D] mb-5">
              <span>{tplMeta.name}</span>
              <span className="font-mono tabular-nums">全{booklet.dayCount}日間</span>
            </div>

            {/* Live A4 Booklet / Word Cover Sheet — updates as you edit */}
            <div className="w-full max-w-[235px] sm:max-w-[295px] lg:max-w-[320px] mx-auto my-auto">
              <TemplateCoverSheet
                templateId={booklet.templateId}
                size="preview"
                liveData={{
                  title,
                  subtitle,
                  destination,
                  dateRange,
                  companions,
                  ownerName,
                  dayCount: booklet.dayCount,
                  coverPreset: booklet.coverPreset,
                  customCoverPhoto,
                }}
              />
            </div>

            {isEditable ? (
              <div className="no-print mt-4 space-y-3">
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setShowArtworkPicker((v) => !v)}
                    aria-expanded={showArtworkPicker}
                    className="inline-flex items-center gap-1.5 text-xs text-[#57524B] hover:text-[#2E5A44] underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    {showArtworkPicker ? 'イラスト選択を閉じる' : '表紙イラスト・写真を変更'}
                  </button>
                </div>

                {showArtworkPicker && (
                  <div
                    data-testid="cover-artwork-picker"
                    className="p-3 bg-[#FBF9F4] border border-[#DDD6C9] rounded-sm space-y-2.5"
                  >
                    <div className="grid grid-cols-3 gap-1.5">
                      {(Object.keys(COVER_PRESET_META) as CoverPreset[]).map((preset) => {
                        const active = !customCoverPhoto && booklet.coverPreset === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleSelectPreset(preset)}
                            className={`px-1.5 py-1.5 text-[11px] font-medium rounded-xs border text-center transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#2E5A44] text-white border-[#2E5A44]'
                                : 'bg-white text-[#3F3B36] border-[#D8D1C4] hover:border-[#2E5A44]'
                            }`}
                          >
                            {COVER_PRESET_META[preset].label}
                          </button>
                        );
                      })}
                    </div>

                    {onSetCoverPhoto && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EAE4D9]">
                        <input
                          ref={photoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={photoBusy}
                          onClick={() => photoInputRef.current?.click()}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#2E5A44] hover:text-[#1D3E2D] cursor-pointer disabled:opacity-50"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          {photoBusy ? '読み込み中…' : '自分の写真を使う'}
                        </button>
                        {customCoverPhoto && (
                          <button
                            type="button"
                            onClick={() => onSetCoverPhoto(undefined)}
                            className="inline-flex items-center gap-1 text-xs text-[#736D65] hover:text-[#B84A27] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            写真を外す
                          </button>
                        )}
                      </div>
                    )}
                    {photoError && (
                      <p role="alert" className="text-xs text-[#B84A27]">
                        {photoError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="h-2" aria-hidden="true" />
            )}
          </div>

          {/* Right Page: Seamless Direct-Inline-Editable Cover Typography */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-12 flex flex-col justify-between">
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-4 mb-6 min-h-[20px]">
                <p className="text-xs tracking-widest text-[#6B655D]">旅のしおり · 表紙</p>
                {isEditable && (
                  <span
                    aria-live="polite"
                    className="no-print text-[11px] text-[#736D65] whitespace-nowrap"
                  >
                    {savedWhisper ? (
                      <span className="inline-flex items-center gap-1 text-[#2E5A44]">
                        <Check className="w-3 h-3" />
                        保存しました
                      </span>
                    ) : isCoverDirty ? (
                      '保存中…'
                    ) : null}
                  </span>
                )}
              </div>

              {isEditable ? (
                /* Direct Seamless Inline Inputs — look like paper at rest, type immediately on click */
                <div className="space-y-2.5 mb-7">
                  <div>
                    <label htmlFor="inline-cover-title" className="sr-only">
                      しおりのタイトル
                    </label>
                    <AutoResizeTextarea
                      id="inline-cover-title"
                      minRows={1}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      onBlur={() => commitDraftNow()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                      }}
                      maxLength={BLUEPRINT_LIMITS.bookletTitleMax}
                      placeholder="しおりのタイトルを入力"
                      className="w-full -mx-2 px-2 py-1 font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F1D1B] leading-snug bg-transparent border border-transparent rounded-sm hover:bg-[#F5F1E8]/80 focus:bg-white focus:border-[#2E5A44] focus:outline-none transition-colors resize-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="inline-cover-subtitle" className="sr-only">
                      サブタイトル・スローガン
                    </label>
                    <AutoResizeTextarea
                      id="inline-cover-subtitle"
                      minRows={1}
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      onBlur={() => commitDraftNow()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                      }}
                      maxLength={BLUEPRINT_LIMITS.bookletSubtitleMax}
                      placeholder="サブタイトル・旅のテーマ（任意）"
                      className="w-full -mx-2 px-2 py-1 text-base text-[#4A453E] placeholder:text-[#A8A094] leading-relaxed bg-transparent border border-transparent rounded-sm hover:bg-[#F5F1E8]/80 focus:bg-white focus:border-[#2E5A44] focus:outline-none transition-colors resize-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="mb-7">
                  <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F1D1B] leading-snug mb-3.5">
                    {booklet.title}
                  </h1>
                  {booklet.subtitle && (
                    <p className="text-base text-[#4A453E] leading-relaxed max-w-xl">
                      {booklet.subtitle}
                    </p>
                  )}
                </div>
              )}

              {/* Cover Metadata Grid: Spacious 2x2 Stationery Grid with Template-Aware Labels */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 pt-6 border-t border-[#E2DCD0] text-sm">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#6B655D]">
                      {isEditable ? (
                        <label htmlFor="inline-cover-dest">{coverFieldLabels.destination}</label>
                      ) : (
                        coverFieldLabels.destination
                      )}
                    </dt>
                    <dd className="mt-1">
                      {isEditable ? (
                        <AutoResizeTextarea
                          id="inline-cover-dest"
                          minRows={1}
                          value={destination}
                          onChange={(e) => setDestination(e.target.value)}
                          onBlur={() => commitDraftNow()}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              e.currentTarget.blur();
                            }
                          }}
                          maxLength={BLUEPRINT_LIMITS.bookletDestinationMax}
                          placeholder={coverFieldLabels.destinationPlaceholder}
                          className="block w-full -mx-1.5 px-1.5 py-0.5 font-medium text-[#1F1D1B] placeholder:text-[#A8A094] leading-snug bg-transparent border-b border-[#E5DFD3] hover:bg-[#F5F1E8]/80 hover:border-[#BDB4A4] focus:bg-white focus:border-[#2E5A44] focus:outline-none transition-colors resize-none rounded-t-xs"
                        />
                      ) : (
                        <span className="font-medium text-[#1F1D1B] leading-snug">
                          {booklet.destination || '未設定'}
                        </span>
                      )}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#6B655D]">
                      {isEditable ? (
                        <label htmlFor="inline-cover-dates">{coverFieldLabels.dateRange}</label>
                      ) : (
                        coverFieldLabels.dateRange
                      )}
                    </dt>
                    <dd className="mt-1">
                      {isEditable ? (
                        <AutoResizeTextarea
                          id="inline-cover-dates"
                          minRows={1}
                          value={dateRange}
                          onChange={(e) => setDateRange(e.target.value)}
                          onBlur={() => commitDraftNow()}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              e.currentTarget.blur();
                            }
                          }}
                          maxLength={BLUEPRINT_LIMITS.bookletDateRangeMax}
                          placeholder={coverFieldLabels.dateRangePlaceholder}
                          className="block w-full -mx-1.5 px-1.5 py-0.5 font-medium text-[#1F1D1B] placeholder:text-[#A8A094] leading-snug bg-transparent border-b border-[#E5DFD3] hover:bg-[#F5F1E8]/80 hover:border-[#BDB4A4] focus:bg-white focus:border-[#2E5A44] focus:outline-none transition-colors resize-none rounded-t-xs"
                        />
                      ) : (
                        <span className="font-medium text-[#1F1D1B] leading-snug">
                          {booklet.dateRange || '未設定'}
                        </span>
                      )}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#6B655D]">
                      {isEditable ? (
                        <label htmlFor="inline-cover-members">{coverFieldLabels.companions}</label>
                      ) : (
                        coverFieldLabels.companions
                      )}
                    </dt>
                    <dd className="mt-1">
                      {isEditable ? (
                        <AutoResizeTextarea
                          id="inline-cover-members"
                          minRows={1}
                          value={companions}
                          onChange={(e) => setCompanions(e.target.value)}
                          onBlur={() => commitDraftNow()}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              e.currentTarget.blur();
                            }
                          }}
                          maxLength={BLUEPRINT_LIMITS.bookletCompanionsMax}
                          placeholder={coverFieldLabels.companionsPlaceholder}
                          className="block w-full -mx-1.5 px-1.5 py-0.5 font-medium text-[#1F1D1B] placeholder:text-[#A8A094] leading-snug bg-transparent border-b border-[#E5DFD3] hover:bg-[#F5F1E8]/80 hover:border-[#BDB4A4] focus:bg-white focus:border-[#2E5A44] focus:outline-none transition-colors resize-none rounded-t-xs"
                        />
                      ) : (
                        <span className="font-medium text-[#1F1D1B] leading-snug">
                          {booklet.companions || '未設定'}
                        </span>
                      )}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <PenLine className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#6B655D]">
                      {isEditable ? (
                        <label htmlFor="inline-cover-owner">{coverFieldLabels.ownerName}</label>
                      ) : (
                        coverFieldLabels.ownerName
                      )}
                    </dt>
                    <dd className="mt-1">
                      {isEditable ? (
                        <AutoResizeTextarea
                          id="inline-cover-owner"
                          minRows={1}
                          value={ownerName}
                          onChange={(e) => setOwnerName(e.target.value)}
                          onBlur={() => commitDraftNow()}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              e.currentTarget.blur();
                            }
                          }}
                          maxLength={BLUEPRINT_LIMITS.bookletOwnerNameMax}
                          placeholder={coverFieldLabels.ownerPlaceholder}
                          className="block w-full -mx-1.5 px-1.5 py-0.5 font-medium text-[#1F1D1B] placeholder:text-[#A8A094] leading-snug bg-transparent border-b border-[#E5DFD3] hover:bg-[#F5F1E8]/80 hover:border-[#BDB4A4] focus:bg-white focus:border-[#2E5A44] focus:outline-none transition-colors resize-none rounded-t-xs"
                        />
                      ) : (
                        <span className="font-medium text-[#1F1D1B] leading-snug">
                          {booklet.ownerName || '未記入'}
                        </span>
                      )}
                    </dd>
                  </div>
                </div>
              </dl>
            </div>

            {/* Single Dominant Primary CTA — zero button or instructional clutter */}
            <div className="no-print mt-10 pt-6 border-t border-[#E6E0D5] flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer whitespace-nowrap"
              >
                {isEditable ? '行程表をつくる' : '行程表をひらく'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Sheet 2: はじめに (Opening Page — 目的・やりたいこと & もくじ) */}
      <div
        data-testid="opening-page-sheet"
        className="paper-sheet border border-[#D8D1C4] rounded-md shadow-sm overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left: この旅でやりたいこと (Direct inline editing per line) */}
          <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 bg-[#F8F5EE] border-b lg:border-b-0 lg:border-r border-[#DDD6C9] flex flex-col justify-between gap-5">
            <div>
              <div className="mb-4">
                <p className="font-mono text-[11px] tracking-widest text-[#6B655D]">はじめに</p>
                <h2 className="font-serif text-xl font-semibold text-[#1F1D1B] mt-1">
                  {sectionLabels.goalsHeading}
                </h2>
              </div>

              {goalsDraft.length > 0 ? (
                <ol className="space-y-2 text-sm sm:text-[15px] text-[#292522] leading-relaxed">
                  {goalsDraft.map((goal, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 group">
                      <span className="font-mono text-xs font-semibold text-[#2E5A44] tabular-nums shrink-0 mt-1.5">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {isEditable ? (
                        <div className="flex-1 min-w-0 flex items-start gap-1">
                          <label htmlFor={`inline-goal-${idx}`} className="sr-only">
                            {sectionLabels.goalsHeading} {idx + 1}
                          </label>
                          <AutoResizeTextarea
                            id={`inline-goal-${idx}`}
                            minRows={1}
                            value={goal}
                            onChange={(e) => handleGoalChange(idx, e.target.value)}
                            onBlur={() => commitDraftNow()}
                            maxLength={BLUEPRINT_LIMITS.bookletRuleMaxLen}
                            className="flex-1 min-w-0 -mx-1.5 px-1.5 py-0.5 text-sm sm:text-[15px] text-[#292522] leading-relaxed bg-transparent border border-transparent rounded-xs hover:bg-[#EFECE4]/80 focus:bg-white focus:border-[#2E5A44] focus:outline-none transition-colors resize-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveGoal(idx)}
                            aria-label={`項目${idx + 1}を削除`}
                            className="no-print p-1 mt-0.5 text-[#A8A094] hover:text-[#B84A27] opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="py-0.5">{goal}</span>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-2 text-sm text-[#6B655D] leading-relaxed">
                  この旅の目的や、現地でやってみたいことを書き留めておけます。
                </p>
              )}
            </div>

            {isEditable && goalsDraft.length < BLUEPRINT_LIMITS.bookletGoalsMaxItems && (
              <form
                onSubmit={handleQuickAddGoal}
                className="no-print pt-3 border-t border-[#E6E0D5] flex items-center gap-2"
              >
                <label htmlFor="quick-goal-input" className="sr-only">
                  {sectionLabels.goalsHeading}を追加
                </label>
                <input
                  id="quick-goal-input"
                  type="text"
                  value={quickGoalInput}
                  onChange={(e) => setQuickGoalInput(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.bookletRuleMaxLen}
                  placeholder="＋ 項目を追加する"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-transparent hover:bg-white/70 focus:bg-white border border-transparent focus:border-[#2E5A44] rounded-xs focus:outline-none transition-colors placeholder:text-[#8A8277]"
                />
                {quickGoalInput.trim() && (
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#2E5A44] text-white rounded-xs hover:bg-[#234735] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" />
                    追加
                  </button>
                )}
              </form>
            )}
          </div>

          {/* Right: もくじ */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
            <div className="flex items-baseline justify-between gap-3 mb-4">
              <div>
                <p className="font-mono text-[11px] tracking-widest text-[#6B655D]">
                  しおりの構成
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#1F1D1B] mt-1">もくじ</h2>
              </div>
              {isEditable && (
                <button
                  type="button"
                  onClick={() => setShowModuleConfig((v) => !v)}
                  className="no-print inline-flex items-center gap-1 text-xs text-[#6B655D] hover:text-[#2E5A44] cursor-pointer whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {showModuleConfig ? '閉じる' : '項目を調整'}
                </button>
              )}
            </div>

            {isEditable && showModuleConfig && (
              <div className="no-print mb-4 p-3.5 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm">
                <p className="text-xs text-[#57524B] mb-2">
                  「準備・まとめ」に含める項目を切り替えられます
                </p>
                <div className="flex flex-wrap gap-3">
                  {ALL_MODULES.map((mod) => (
                    <label
                      key={mod}
                      className="inline-flex items-center gap-1.5 text-xs text-[#1F1D1B] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={booklet.enabledModules.includes(mod)}
                        onChange={() => toggleModule(mod)}
                        className="accent-[#2E5A44]"
                      />
                      <span>{getTemplateModuleLabel(booklet.templateId, mod)}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="divide-y divide-[#E7E2D7] border-t border-b border-[#E7E2D7]">
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="w-full py-4 flex items-center justify-between gap-4 text-left group hover:bg-[#F5F1E8] px-2 -mx-2 rounded-sm transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-serif text-base font-medium text-[#1F1D1B] group-hover:text-[#2E5A44] transition-colors">
                    01. 行程表とスポット情報
                  </p>
                  <p className="text-xs text-[#6B655D] mt-0.5">
                    予定 <span className="font-mono tabular-nums">{scheduleCount}</span> 件 ·
                    文字メモ <span className="font-mono tabular-nums">{keywordCount}</span> 件
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#8B8376] group-hover:text-[#2E5A44] group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('prep')}
                className="w-full py-4 flex items-center justify-between gap-4 text-left group hover:bg-[#F5F1E8] px-2 -mx-2 rounded-sm transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-serif text-base font-medium text-[#1F1D1B] group-hover:text-[#2E5A44] transition-colors">
                    02. 持ち物・準備まとめ
                  </p>
                  <p className="text-xs text-[#6B655D] mt-0.5">
                    持ち物{' '}
                    <span className="font-mono tabular-nums">
                      {packingCheckedCount} / {packingTotalCount}
                    </span>
                    {activeModuleLabels.length > 0 && ` · ${activeModuleLabels.join(' · ')}`}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#8B8376] group-hover:text-[#2E5A44] group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('reflection')}
                className="w-full py-4 flex items-center justify-between gap-4 text-left group hover:bg-[#F5F1E8] px-2 -mx-2 rounded-sm transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-serif text-base font-medium text-[#1F1D1B] group-hover:text-[#2E5A44] transition-colors">
                    03. ふりかえり・裏表紙
                  </p>
                  <p className="text-xs text-[#6B655D] mt-0.5">
                    帰りの便の最終確認 · 旅のひとこと記録 · 印刷 / Word出力
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#8B8376] group-hover:text-[#2E5A44] group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
