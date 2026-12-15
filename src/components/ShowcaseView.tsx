import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  PenLine,
  Printer,
  Users,
} from 'lucide-react';
import {
  BOOKLET_TEMPLATES,
  buildTemplateShowcaseBundle,
  getTemplateById,
  getTemplateCoverFieldLabels,
  getTemplateModuleLabel,
  getTemplateSectionLabels,
} from '../data/templates';
import {
  ALL_MODULES,
  COVER_PRESET_META,
  PACKING_CATEGORY_LABELS,
  SPOT_CATEGORY_LABELS,
  type KeywordNote,
  type PackingCategory,
  type ScheduleItem,
  type TemplateId,
} from '../types/booklet';
import { TemplateCoverSheet } from './TemplateCoverSheet';
import {
  buildGoogleMapsUrl,
  computeBudgetSummary,
  estimateCompanionCount,
  parseBudgetLines,
  parseRoleLines,
  sortScheduleItems,
  tokenizeScheduleText,
} from '../utils/scheduleText';

type ShowcasePageId = 'cover' | 'schedule' | 'prep' | 'backcover';

interface ShowcasePageTab {
  id: ShowcasePageId;
  index: string;
  label: string;
  shortLabel: string;
}

const SHOWCASE_PAGES: ShowcasePageTab[] = [
  { id: 'cover', index: '01', label: '表紙の仕上がり', shortLabel: '表紙' },
  { id: 'schedule', index: '02', label: '行程表＋文字メモ', shortLabel: '行程' },
  { id: 'prep', index: '03', label: '持ち物・準備まとめ', shortLabel: '準備' },
  { id: 'backcover', index: '04', label: '裏表紙・印刷イメージ', shortLabel: '裏表紙' },
];

const PACKING_CATEGORIES: PackingCategory[] = ['essentials', 'clothes', 'gadgets', 'other'];

type PreviewInspector =
  | { type: 'keyword'; note: KeywordNote }
  | { type: 'schedule'; item: ScheduleItem }
  | null;

interface ShowcaseViewProps {
  initialTemplateId?: TemplateId;
  activeBookletTitle: string;
  onReturnToActiveBooklet: () => void;
  onCustomizeTemplate: (templateId: TemplateId) => void;
  onOpenCompletedExample: (templateId: TemplateId) => void;
}

export const ShowcaseView: React.FC<ShowcaseViewProps> = ({
  initialTemplateId = 'ensoku',
  activeBookletTitle,
  onReturnToActiveBooklet,
  onCustomizeTemplate,
  onOpenCompletedExample,
}) => {
  const [selectedId, setSelectedId] = useState<TemplateId>(initialTemplateId);
  const [activePage, setActivePage] = useState<ShowcasePageId>('cover');
  const [activeDay, setActiveDay] = useState<number>(1);
  const [previewInspector, setPreviewInspector] = useState<PreviewInspector>(null);

  useEffect(() => {
    setSelectedId(initialTemplateId);
  }, [initialTemplateId]);

  const template = useMemo(() => getTemplateById(selectedId), [selectedId]);
  const sectionLabels = useMemo(() => getTemplateSectionLabels(selectedId), [selectedId]);
  const coverFieldLabels = useMemo(() => getTemplateCoverFieldLabels(selectedId), [selectedId]);
  const bundle = useMemo(() => buildTemplateShowcaseBundle(selectedId), [selectedId]);
  const { booklet, scheduleItems, keywordNotes, packingItems } = bundle;

  const sortedSchedule = useMemo(() => sortScheduleItems(scheduleItems), [scheduleItems]);
  const dayItems = useMemo(
    () => sortedSchedule.filter((item) => item.day === activeDay),
    [sortedSchedule, activeDay]
  );

  // Reset day & select the first keyword note whenever switching template or day
  useEffect(() => {
    setActiveDay(1);
  }, [selectedId]);

  useEffect(() => {
    const dayIds = new Set(dayItems.map((i) => i.id));
    const firstKw = keywordNotes.find((kw) => dayIds.has(kw.scheduleItemId));
    if (firstKw) {
      setPreviewInspector({ type: 'keyword', note: firstKw });
    } else if (dayItems[0]) {
      setPreviewInspector({ type: 'schedule', item: dayItems[0] });
    } else {
      setPreviewInspector(null);
    }
  }, [selectedId, activeDay, dayItems, keywordNotes]);

  const coverMeta = COVER_PRESET_META[booklet.coverPreset];
  const roleEntries = useMemo(() => parseRoleLines(booklet.rolesText), [booklet.rolesText]);
  const budgetEntries = useMemo(() => parseBudgetLines(booklet.budgetText), [booklet.budgetText]);
  const companionCount = useMemo(
    () => estimateCompanionCount(booklet.companions),
    [booklet.companions]
  );
  const budgetSummary = useMemo(
    () => computeBudgetSummary(budgetEntries, companionCount),
    [budgetEntries, companionCount]
  );

  const groupedPacking = useMemo(
    () =>
      PACKING_CATEGORIES.map((category) => ({
        category,
        label: PACKING_CATEGORY_LABELS[category],
        items: packingItems
          .filter((p) => p.category === category)
          .sort((a, b) => a.order - b.order),
      })).filter((g) => g.items.length > 0),
    [packingItems]
  );

  const packingCheckedCount = packingItems.filter((p) => p.checked).length;
  const packingProgressPct =
    packingItems.length > 0 ? Math.round((packingCheckedCount / packingItems.length) * 100) : 0;

  const pageIndex = SHOWCASE_PAGES.findIndex((p) => p.id === activePage);
  const canPrevPage = pageIndex > 0;
  const canNextPage = pageIndex < SHOWCASE_PAGES.length - 1;

  const goToRelativePage = (delta: -1 | 1) => {
    const nextIdx = pageIndex + delta;
    if (nextIdx >= 0 && nextIdx < SHOWCASE_PAGES.length) {
      setActivePage(SHOWCASE_PAGES[nextIdx].id);
    }
  };

  const hasModule = (mod: (typeof ALL_MODULES)[number]) =>
    booklet.enabledModules.includes(mod);

  return (
    <section aria-label="完成見本ギャラリー" className="w-full space-y-8">
      {/* Editorial Header & Return Breadcrumb */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#D8D1C4]">
        <div className="max-w-3xl">
          <p className="text-xs tracking-widest text-[#2E5A44] mb-1.5">
            完成見本ギャラリー · 全6種（定番5＋独自1）
          </p>
          <h1 className="font-serif text-[22px] sm:text-3xl font-semibold text-[#1F1D1B] leading-snug">
            こんな<span className="whitespace-nowrap">「旅のしおり」</span>が完成します
          </h1>
          <p className="text-sm text-[#4A453E] mt-2 leading-relaxed">
            定番5種とサイト独自1種の完成形を、ページをめくりながらそのまま体験できます。
          </p>
        </div>

        <button
          type="button"
          onClick={onReturnToActiveBooklet}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57524B] hover:text-[#1F1D1B] underline underline-offset-4 self-start md:self-auto whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          自分のしおり（{activeBookletTitle}）に戻る
        </button>
      </div>

      {/* 5-Pattern Selector Strip */}
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h2 className="text-xs font-medium tracking-widest text-[#6B655D]">
            1. 旅のパターンを選ぶ
          </h2>
          <p className="text-xs text-[#6B655D] hidden sm:block">
            選ぶと下の完成見本（全4ページ）が切り替わります
          </p>
        </div>

        <div
          className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
          role="tablist"
          aria-label="完成見本のテンプレートパターン"
        >
          {BOOKLET_TEMPLATES.map((tpl) => {
            const active = tpl.id === selectedId;
            const thumb = COVER_PRESET_META[tpl.coverPreset].imagePath;
            return (
              <button
                key={tpl.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedId(tpl.id)}
                className={`text-left p-3 rounded-sm border transition-colors cursor-pointer flex items-start gap-2.5 ${
                  active
                    ? 'bg-[#FBF9F4] border-[#2E5A44] shadow-xs'
                    : 'bg-[#F6F3EB] border-[#DDD6C9] hover:border-[#B6AD9E]'
                }`}
              >
                <div className="w-10 h-13 rounded-xs overflow-hidden border border-[#D4CCC0] bg-[#EFECE5] shrink-0">
                  <img
                    src={thumb}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <p className="font-mono text-[11px] text-[#2E5A44] tabular-nums">
                      {tpl.indexLabel}.
                    </p>
                    {tpl.isOriginal && (
                      <span className="text-[10px] font-medium text-[#8B5A2B] whitespace-nowrap">
                        サイト独自
                      </span>
                    )}
                  </div>
                  <p className="font-serif text-sm font-semibold text-[#1F1D1B] leading-snug mt-0.5 truncate">
                    {tpl.shortName}
                  </p>
                  <p className="text-[11px] text-[#6B655D] mt-0.5 truncate">
                    {tpl.defaultDays}日間 · {tpl.sample.schedule.length}予定
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Interactive Finished-Booklet Spread */}
      <div
        id="showcase-spread-top"
        data-testid="showcase-booklet-spread"
        className="paper-sheet border border-[#D8D1C4] rounded-md shadow-sm overflow-hidden"
      >
        {/* Spread Header Bar: Page Switcher + Tactile Prev/Next */}
        <div className="px-4 sm:px-6 lg:px-8 py-3.5 bg-[#F4F0E6] border-b border-[#DDD6C9] flex flex-wrap items-center justify-between gap-3">
          <div
            className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-[#E7E1D5] rounded-sm w-full sm:w-auto"
            role="tablist"
            aria-label="完成見本のページ切替"
          >
            {SHOWCASE_PAGES.map((pg) => {
              const active = pg.id === activePage;
              return (
                <button
                  key={pg.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActivePage(pg.id)}
                  className={`px-2 sm:px-3 py-1.5 text-xs font-medium rounded-xs transition-colors whitespace-nowrap text-center cursor-pointer ${
                    active
                      ? 'bg-[#FBF9F4] text-[#1F1D1B] shadow-xs'
                      : 'text-[#57524B] hover:text-[#1F1D1B]'
                  }`}
                >
                  <span className="font-mono text-[11px] text-[#2E5A44] mr-1 tabular-nums hidden sm:inline">
                    {pg.index}
                  </span>
                  <span className="hidden sm:inline">{pg.label}</span>
                  <span className="sm:hidden">{pg.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#57524B]">
            <button
              type="button"
              onClick={() => goToRelativePage(-1)}
              disabled={!canPrevPage}
              aria-label="前のページを見る"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#FBF9F4] border border-[#D4CCC0] rounded-sm hover:border-[#2E5A44] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">前へ</span>
            </button>
            <span className="font-mono tabular-nums px-1.5 text-[#1F1D1B]">
              {pageIndex + 1} / {SHOWCASE_PAGES.length}
            </span>
            <button
              type="button"
              onClick={() => goToRelativePage(1)}
              disabled={!canNextPage}
              aria-label="次のページを見る"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#FBF9F4] border border-[#D4CCC0] rounded-sm hover:border-[#2E5A44] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <span className="hidden sm:inline">次へ</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Page 01: Finished Cover Spread */}
        {activePage === 'cover' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left Page: Artwork & Nameplate */}
            <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 bg-[#F4F0E6] border-b lg:border-b-0 lg:border-r border-[#DDD6C9] flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-[#6B655D] mb-4">
                <span>
                  {template.indexLabel}. {template.name}
                </span>
                <span>全{booklet.dayCount}日間</span>
              </div>

              <div className="w-full max-w-[310px] mx-auto my-auto">
                <TemplateCoverSheet
                  templateId={booklet.templateId}
                  size="preview"
                  liveData={{
                    title: booklet.title,
                    subtitle: booklet.subtitle,
                    destination: booklet.destination,
                    dateRange: booklet.dateRange,
                    companions: booklet.companions,
                    ownerName: booklet.ownerName,
                    dayCount: booklet.dayCount,
                    coverPreset: booklet.coverPreset,
                  }}
                />
              </div>

              <div className="h-2" aria-hidden="true" />
            </div>

            {/* Right Page: Cover Title, Meta, Goals & Pattern Strengths */}
            <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between space-y-6">
              <div>
                <p className="text-xs tracking-widest text-[#6B655D] mb-2">
                  {template.categoryTag} · 全{booklet.dayCount}日間 · {template.finishFormat}
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1D1B] leading-snug">
                  {booklet.title}
                </h2>
                <p className="text-sm sm:text-base text-[#4A453E] mt-2 leading-relaxed">
                  {booklet.subtitle}
                </p>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 py-4 my-5 border-y border-[#E2DCD0] text-sm">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <dt className="text-xs text-[#6B655D]">{coverFieldLabels.destination}</dt>
                      <dd className="font-medium text-[#1F1D1B] mt-0.5">{booklet.destination}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <dt className="text-xs text-[#6B655D]">{coverFieldLabels.dateRange}</dt>
                      <dd className="font-medium text-[#1F1D1B] mt-0.5">{booklet.dateRange}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Users className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <dt className="text-xs text-[#6B655D]">{coverFieldLabels.companions}</dt>
                      <dd className="font-medium text-[#1F1D1B] mt-0.5">{booklet.companions}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <PenLine className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <dt className="text-xs text-[#6B655D]">{coverFieldLabels.ownerName}</dt>
                      <dd className="font-medium text-[#1F1D1B] mt-0.5">
                        {booklet.ownerName || '未記入'}
                      </dd>
                    </div>
                  </div>
                </dl>

                {/* Trip Goals — pure booklet content with zero meta-explanation noise */}
                <div>
                  <h3 className="text-xs font-medium tracking-widest text-[#6B655D] mb-2.5">
                    {sectionLabels.goalsHeading}
                  </h3>
                  <ol className="space-y-2 text-sm sm:text-[15px] text-[#292522] leading-relaxed">
                    {booklet.goals.map((goal, idx) => (
                      <li key={`${idx}-${goal}`} className="flex items-baseline gap-2.5">
                        <span className="font-mono text-xs font-semibold text-[#2E5A44] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{goal}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="pt-6 border-t border-[#E6E0D5] flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setActivePage('schedule')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E5A44] hover:text-[#1D3E2D] underline underline-offset-4 cursor-pointer"
                >
                  次のページ「行程表」をめくる
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Page 02: Interactive Schedule & Live Keyword Tap Demo */}
        {activePage === 'schedule' && (
          <div className="p-5 sm:p-7 lg:p-9 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#E2DCD0]">
              <div>
                <p className="text-xs tracking-widest text-[#6B655D]">
                  01. スケジュール表 · インタラクティブ見本
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1D1B] mt-0.5">
                  {booklet.title} の行程表
                </h2>
                <p className="text-xs text-[#2E5A44] mt-1">
                  本文中の緑の下線ワードや予定行を押すと、右のスポット詳細カードが切り替わります
                </p>
              </div>

              {booklet.dayCount > 1 && (
                <div
                  className="inline-flex items-center gap-1 p-1 bg-[#EAE4D8] rounded-sm"
                  role="tablist"
                  aria-label="見本の日程切替"
                >
                  {Array.from({ length: booklet.dayCount }, (_, i) => i + 1).map((dayNum) => (
                    <button
                      key={dayNum}
                      type="button"
                      role="tab"
                      aria-selected={activeDay === dayNum}
                      onClick={() => setActiveDay(dayNum)}
                      className={`px-3 py-1 text-xs font-medium rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                        activeDay === dayNum
                          ? 'bg-[#FBF9F4] text-[#1F1D1B] shadow-xs'
                          : 'text-[#57524B] hover:text-[#1F1D1B]'
                      }`}
                    >
                      {dayNum}日目
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Timeline Column */}
              <div className="lg:col-span-7 divide-y divide-[#E4DDD0] border-t border-b border-[#D8D1C4]">
                {dayItems.map((item) => {
                  const segments = tokenizeScheduleText(item.description, item.id, keywordNotes);
                  const isSpotSelected =
                    previewInspector?.type === 'schedule' &&
                    previewInspector.item.id === item.id;
                  const activeKwId =
                    previewInspector?.type === 'keyword' ? previewInspector.note.id : null;

                  return (
                    <div
                      key={item.id}
                      className={`py-4 px-3 -mx-1 rounded-xs transition-colors ${
                        isSpotSelected ? 'bg-[#F4F0E6]' : 'hover:bg-[#F9F6EF]'
                      }`}
                    >
                      <div className="grid grid-cols-[64px_1fr] sm:grid-cols-[76px_1fr] gap-3 sm:gap-4 items-start">
                        <div>
                          <p className="font-mono text-sm font-semibold tabular-nums text-[#1F1D1B]">
                            {item.time}
                          </p>
                          <p className="text-[11px] text-[#6B655D] mt-0.5">
                            {SPOT_CATEGORY_LABELS[item.category]}
                          </p>
                        </div>

                        <div className="min-w-0 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewInspector({ type: 'schedule', item })}
                              className="text-left font-serif text-base font-semibold text-[#1F1D1B] hover:text-[#2E5A44] transition-colors cursor-pointer"
                            >
                              {item.title}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewInspector({ type: 'schedule', item })}
                              className="text-[11px] text-[#6B655D] hover:text-[#2E5A44] underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              詳細
                            </button>
                          </div>

                          <p className="text-sm text-[#3F3B36] leading-relaxed">
                            {segments.map((seg, idx) =>
                              seg.type === 'keyword' && seg.note ? (
                                <button
                                  key={`${item.id}-skw-${idx}`}
                                  type="button"
                                  data-keyword-link="true"
                                  aria-label={`「${seg.text}」の文字メモを見る`}
                                  onClick={() =>
                                    setPreviewInspector({ type: 'keyword', note: seg.note! })
                                  }
                                  className={`inline font-medium border-b-2 transition-colors px-0.5 mx-0.5 rounded-xs cursor-pointer ${
                                    activeKwId === seg.note.id
                                      ? 'bg-[#2E5A44] text-white border-[#2E5A44]'
                                      : 'text-[#1F4D36] bg-[#EEF4F0] border-[#2E5A44] hover:bg-[#DCE9E1]'
                                  }`}
                                >
                                  {seg.text}
                                </button>
                              ) : (
                                <React.Fragment key={`${item.id}-stx-${idx}`}>
                                  {seg.text}
                                </React.Fragment>
                              )
                            )}
                          </p>

                          {item.spotBackup && (
                            <p className="text-xs text-[#2B4C7E] pt-0.5">
                              雨天・予備：{item.spotBackup}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live Inspector Detail Card */}
              <aside
                aria-label="見本スポット詳細"
                data-testid="showcase-inspector-card"
                className="lg:col-span-5 p-5 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm space-y-4"
              >
                {previewInspector?.type === 'keyword' && (
                  <>
                    <div className="pb-3 border-b border-[#DFD8CA]">
                      <p className="text-[11px] text-[#2E5A44] font-medium">
                        文字メモ · {SPOT_CATEGORY_LABELS[previewInspector.note.category]}
                      </p>
                      <h3 className="font-serif text-xl font-semibold text-[#1F1D1B] mt-1">
                        {previewInspector.note.keyword}
                      </h3>
                    </div>

                    <dl className="space-y-2.5 text-xs sm:text-sm">
                      {previewInspector.note.address && (
                        <div>
                          <dt className="text-xs text-[#6B655D]">場所・住所</dt>
                          <dd className="text-[#1F1D1B] mt-0.5">{previewInspector.note.address}</dd>
                        </div>
                      )}
                      {previewInspector.note.hours && (
                        <div>
                          <dt className="text-xs text-[#6B655D]">時間・目安</dt>
                          <dd className="text-[#1F1D1B] mt-0.5">{previewInspector.note.hours}</dd>
                        </div>
                      )}
                      {previewInspector.note.budget && (
                        <div>
                          <dt className="text-xs text-[#6B655D]">料金・予算</dt>
                          <dd className="text-[#1F1D1B] mt-0.5 font-mono tabular-nums">
                            {previewInspector.note.budget}
                          </dd>
                        </div>
                      )}
                      {previewInspector.note.memo && (
                        <div className="pt-2 border-t border-[#DFD8CA]">
                          <dt className="text-xs text-[#6B655D] mb-1">現地で役立つメモ</dt>
                          <dd className="text-[#2F2C28] leading-relaxed whitespace-pre-wrap">
                            {previewInspector.note.memo}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {buildGoogleMapsUrl(previewInspector.note.address) && (
                      <a
                        href={buildGoogleMapsUrl(previewInspector.note.address)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E5A44] hover:text-[#1D3E2D] underline underline-offset-4"
                      >
                        Googleマップで場所を確認
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </>
                )}

                {previewInspector?.type === 'schedule' && (
                  <>
                    <div className="pb-3 border-b border-[#DFD8CA]">
                      <p className="text-[11px] text-[#2E5A44] font-medium">
                        予定スポット詳細 · {previewInspector.item.time} ·{' '}
                        {SPOT_CATEGORY_LABELS[previewInspector.item.category]}
                      </p>
                      <h3 className="font-serif text-xl font-semibold text-[#1F1D1B] mt-1">
                        {previewInspector.item.title}
                      </h3>
                    </div>

                    <dl className="space-y-2.5 text-xs sm:text-sm">
                      {previewInspector.item.spotAddress && (
                        <div>
                          <dt className="text-xs text-[#6B655D]">住所・場所</dt>
                          <dd className="text-[#1F1D1B] mt-0.5">
                            {previewInspector.item.spotAddress}
                          </dd>
                        </div>
                      )}
                      {previewInspector.item.spotAccess && (
                        <div>
                          <dt className="text-xs text-[#6B655D]">アクセス</dt>
                          <dd className="text-[#1F1D1B] mt-0.5">
                            {previewInspector.item.spotAccess}
                          </dd>
                        </div>
                      )}
                      {previewInspector.item.spotHours && (
                        <div>
                          <dt className="text-xs text-[#6B655D]">営業時間・運行</dt>
                          <dd className="text-[#1F1D1B] mt-0.5">
                            {previewInspector.item.spotHours}
                          </dd>
                        </div>
                      )}
                      {previewInspector.item.spotBudget && (
                        <div>
                          <dt className="text-xs text-[#6B655D]">予算目安</dt>
                          <dd className="text-[#1F1D1B] mt-0.5 font-mono tabular-nums">
                            {previewInspector.item.spotBudget}
                          </dd>
                        </div>
                      )}
                      {previewInspector.item.spotBackup && (
                        <div>
                          <dt className="text-xs text-[#2B4C7E] font-medium">雨天・代替プラン</dt>
                          <dd className="text-[#2F2C28] mt-0.5">
                            {previewInspector.item.spotBackup}
                          </dd>
                        </div>
                      )}
                      {previewInspector.item.spotMemo && (
                        <div className="pt-2 border-t border-[#DFD8CA]">
                          <dt className="text-xs text-[#6B655D] mb-1">ひとことメモ</dt>
                          <dd className="text-[#2F2C28] leading-relaxed whitespace-pre-wrap">
                            {previewInspector.item.spotMemo}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </>
                )}
              </aside>
            </div>
          </div>
        )}

        {/* Page 03: Finished Prep, Packing, Budget & Optional Modules */}
        {activePage === 'prep' && (
          <div className="p-5 sm:p-7 lg:p-9 space-y-6">
            <div className="pb-4 border-b border-[#E2DCD0]">
              <p className="text-xs tracking-widest text-[#6B655D]">02. 持ち物と準備の仕上がり</p>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1D1B] mt-0.5">
                持ち物リスト・旅のまとめ
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Categorized Packing List */}
              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold text-[#1F1D1B]">持ち物リスト</h3>
                  <span className="font-mono text-sm font-semibold text-[#2E5A44] tabular-nums">
                    {packingCheckedCount} / {packingItems.length} 準備完了
                  </span>
                </div>
                <div className="h-1.5 bg-[#E6E0D5] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#2E5A44]"
                    style={{ width: `${packingProgressPct}%` }}
                  />
                </div>

                <div className="space-y-4 pt-1">
                  {groupedPacking.map((group) => (
                    <div key={group.category}>
                      <p className="text-xs font-medium text-[#6B655D] border-b border-[#E6E0D5] pb-1 mb-2">
                        {group.label}
                      </p>
                      <ul className="space-y-1.5 text-sm">
                        {group.items.map((item) => (
                          <li key={item.id} className="flex items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className={`w-4 h-4 rounded-xs border flex items-center justify-center shrink-0 ${
                                item.checked
                                  ? 'bg-[#2E5A44] border-[#2E5A44] text-white'
                                  : 'bg-white border-[#BDB4A4]'
                              }`}
                            >
                              {item.checked && <Check className="w-3 h-3" />}
                            </span>
                            <span
                              className={
                                item.checked ? 'line-through text-[#8B8376]' : 'text-[#1F1D1B]'
                              }
                            >
                              {item.label}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Template-Specific Modules */}
              <div className="lg:col-span-7 space-y-5">
                {hasModule('lodging') && booklet.lodgingText && (
                  <div className="p-4 sm:p-5 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm">
                    <h3 className="font-serif text-base font-semibold text-[#1F1D1B] mb-2">
                      {sectionLabels.lodgingHeading}
                    </h3>
                    <p className="text-sm text-[#2F2C28] leading-relaxed whitespace-pre-wrap">
                      {booklet.lodgingText}
                    </p>
                  </div>
                )}

                {hasModule('roles') && roleEntries.length > 0 && (
                  <div className="p-4 sm:p-5 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm">
                    <h3 className="font-serif text-base font-semibold text-[#1F1D1B] mb-2.5">
                      {sectionLabels.rolesHeading}
                    </h3>
                    <ul className="divide-y divide-[#DFD8CA] text-sm">
                      {roleEntries.map((entry, idx) => (
                        <li
                          key={`${entry.member}-${idx}`}
                          className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <span className="font-medium text-[#1F1D1B]">{entry.member}</span>
                          <span className="text-[#4A453E]">{entry.role}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {hasModule('budget') && budgetEntries.length > 0 && (
                  <div className="p-4 sm:p-5 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                      <h3 className="font-serif text-base font-semibold text-[#1F1D1B]">
                        {sectionLabels.budgetHeading}
                      </h3>
                      <span className="font-mono text-sm font-semibold text-[#2E5A44] tabular-nums">
                        1人あたり ¥{budgetSummary.perPersonTotal.toLocaleString('ja-JP')}
                      </span>
                    </div>
                    <ul className="divide-y divide-[#DFD8CA] text-sm">
                      {budgetEntries.map((entry, idx) => (
                        <li
                          key={`${entry.label}-${idx}`}
                          className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <span className="text-[#2F2C28]">
                            {entry.label}
                            {entry.scope === 'shared' ? '（割り勘）' : ''}
                          </span>
                          <span className="font-mono tabular-nums text-[#1F1D1B]">
                            ¥{entry.amount.toLocaleString('ja-JP')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {hasModule('rules') && booklet.rules.length > 0 && (
                  <div className="p-4 sm:p-5 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm">
                    <h3 className="font-serif text-base font-semibold text-[#1F1D1B] mb-2">
                      {sectionLabels.rulesHeading}
                    </h3>
                    <ol className="space-y-1.5 text-sm text-[#2F2C28]">
                      {booklet.rules.map((rule, idx) => (
                        <li key={`${rule}-${idx}`} className="flex items-baseline gap-2.5">
                          <span className="font-mono text-xs text-[#2E5A44] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {hasModule('emergency') && booklet.emergencyText && (
                  <div className="p-4 sm:p-5 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm">
                    <h3 className="font-serif text-base font-semibold text-[#1F1D1B] mb-2">
                      {sectionLabels.emergencyHeading}
                    </h3>
                    <p className="text-sm text-[#2F2C28] leading-relaxed whitespace-pre-wrap">
                      {booklet.emergencyText}
                    </p>
                  </div>
                )}

              </div>
            </div>
          </div>
        )}

        {/* Page 04: Completed Reflection & A4 Print Spread Preview */}
        {activePage === 'backcover' && (
          <div className="p-5 sm:p-7 lg:p-9 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Return Confirmation & Colophon */}
              <div className="lg:col-span-5 space-y-5">
                <div>
                  <p className="text-xs tracking-widest text-[#6B655D]">
                    03. 裏表紙・ふりかえりの仕上がり
                  </p>
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1D1B] mt-0.5">
                    帰りの確認と旅のきろく
                  </h2>
                </div>

                <div className="p-4 sm:p-5 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm space-y-2">
                  <p className="text-xs font-medium text-[#6B655D]">
                    帰りの電車・お土産・忘れ物メモ
                  </p>
                  <p className="text-sm font-medium text-[#1F1D1B] leading-relaxed">
                    {booklet.returnMemo}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E2DCD0] space-y-1.5 text-xs text-[#57524B]">
                  <p className="font-medium text-[#1F1D1B]">しおりの奥付</p>
                  <p>
                    書名：{booklet.title}（{template.name}）
                  </p>
                  <p>
                    {coverFieldLabels.ownerName}：{booklet.ownerName}
                    {booklet.ownerRole ? `（${booklet.ownerRole}）` : ''}
                  </p>
                  <p>
                    仕上がり目安：{template.finishFormat} · 全{scheduleItems.length}予定
                  </p>
                </div>
              </div>

              {/* Right: Filled-in Post-Trip Reflection */}
              <div className="lg:col-span-7 p-5 sm:p-6 bg-[#FBF9F4] border border-[#D8D1C4] rounded-sm space-y-3">
                <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-[#E6E0D5]">
                  <h3 className="font-serif text-lg font-semibold text-[#1F1D1B]">
                    旅のふりかえり・ひとこと記録（記入イメージ）
                  </h3>
                  <span className="text-[11px] text-[#6B655D] whitespace-nowrap">旅のあとに記録</span>
                </div>
                <p className="text-sm text-[#292522] leading-8 whitespace-pre-wrap">
                  {booklet.reflectionNote}
                </p>
                <p className="text-xs text-[#6B655D] pt-2 border-t border-[#EFEAE0]">
                  ※ 実際の編集画面では、旅先で撮ったお気に入りの写真1枚をこの上に貼り付けて一緒に印刷できます。
                </p>
              </div>
            </div>

            {/* 4-Page Miniature A4 Print Layout Strip */}
            <div className="pt-6 border-t border-[#DDD6C9] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Printer className="w-4 h-4 text-[#2E5A44]" />
                  <h3 className="font-serif text-base font-semibold text-[#1F1D1B]">
                    紙に印刷・PDF保存したときの全体イメージ
                  </h3>
                </div>
                <span className="text-xs text-[#6B655D]">
                  省スペース印刷・チェックを外して白紙印刷にも対応
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {/* Mini Page 1 */}
                <button
                  type="button"
                  onClick={() => setActivePage('cover')}
                  className="text-left p-3 bg-white border border-[#D4CCC0] rounded-xs hover:border-[#2E5A44] transition-colors cursor-pointer flex flex-col justify-between min-h-[168px]"
                >
                  <div>
                    <p className="font-mono text-[10px] text-[#6B655D] mb-1.5">P.01 表紙</p>
                    <div className="flex gap-2 items-start">
                      <img
                        src={coverMeta.imagePath}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-10 h-14 object-cover border border-[#DDD6C9] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-serif text-xs font-semibold text-[#1F1D1B] line-clamp-2 leading-snug">
                          {booklet.title}
                        </p>
                        <p className="text-[10px] text-[#6B655D] mt-1 truncate">
                          {booklet.dateRange}
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="text-[10px] text-[#57524B] pt-2 border-t border-[#EEEAE2] truncate">
                    {coverFieldLabels.companions}：{booklet.companions} · {sectionLabels.goalsHeading}{' '}
                    {booklet.goals.length}件
                  </p>
                </button>

                {/* Mini Page 2 */}
                <button
                  type="button"
                  onClick={() => setActivePage('schedule')}
                  className="text-left p-3 bg-white border border-[#D4CCC0] rounded-xs hover:border-[#2E5A44] transition-colors cursor-pointer flex flex-col justify-between min-h-[168px]"
                >
                  <div>
                    <p className="font-mono text-[10px] text-[#6B655D] mb-1.5">P.02 行程表</p>
                    <ul className="space-y-1 text-[10px] text-[#2F2C28]">
                      {sortedSchedule.slice(0, 4).map((s) => (
                        <li key={s.id} className="flex items-baseline gap-1.5 truncate">
                          <span className="font-mono text-[#2E5A44] shrink-0">
                            {booklet.dayCount > 1 ? `${s.day}日 ` : ''}
                            {s.time}
                          </span>
                          <span className="truncate">{s.title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-[10px] text-[#57524B] pt-2 border-t border-[#EEEAE2]">
                    全{sortedSchedule.length}予定 · 文字メモ {keywordNotes.length}件も印刷
                  </p>
                </button>

                {/* Mini Page 3 */}
                <button
                  type="button"
                  onClick={() => setActivePage('prep')}
                  className="text-left p-3 bg-white border border-[#D4CCC0] rounded-xs hover:border-[#2E5A44] transition-colors cursor-pointer flex flex-col justify-between min-h-[168px]"
                >
                  <div>
                    <p className="font-mono text-[10px] text-[#6B655D] mb-1.5">P.03 準備・まとめ</p>
                    <ul className="space-y-1 text-[10px] text-[#2F2C28]">
                      {packingItems.slice(0, 4).map((p) => (
                        <li key={p.id} className="truncate">
                          □ {p.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-[10px] text-[#57524B] pt-2 border-t border-[#EEEAE2] truncate">
                    持ち物 全{packingItems.length}件 ·{' '}
                    {booklet.enabledModules
                      .map((m) => getTemplateModuleLabel(booklet.templateId, m))
                      .join(' · ')}
                  </p>
                </button>

                {/* Mini Page 4 */}
                <button
                  type="button"
                  onClick={() => setActivePage('backcover')}
                  className="text-left p-3 bg-[#FBF9F4] border border-[#D4CCC0] rounded-xs hover:border-[#2E5A44] transition-colors cursor-pointer flex flex-col justify-between min-h-[168px]"
                >
                  <div>
                    <p className="font-mono text-[10px] text-[#6B655D] mb-1.5">P.04 裏表紙</p>
                    <p className="text-[10px] font-medium text-[#1F1D1B] line-clamp-2">
                      {booklet.returnMemo}
                    </p>
                    <p className="text-[10px] text-[#57524B] mt-1.5 line-clamp-3 leading-relaxed">
                      {booklet.reflectionNote}
                    </p>
                  </div>
                  <p className="text-[10px] text-[#57524B] pt-2 border-t border-[#EEEAE2]">
                    旅の写真＋ひとこと記録
                  </p>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Spread Action Footer */}
        <div className="px-5 sm:px-7 lg:px-9 py-4 bg-[#F4F0E6] border-t border-[#DDD6C9] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#57524B] flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#2E5A44] shrink-0" />
            <span className="truncate">
              表示中の完成見本：<strong className="font-medium text-[#1F1D1B]">{template.name}</strong>
              <span className="hidden sm:inline">（{template.finishFormat}）</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenCompletedExample(template.id)}
              className="px-3.5 py-2 text-xs font-medium text-[#1F4D36] bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm hover:bg-[#DCE9E1] transition-colors cursor-pointer whitespace-nowrap"
            >
              この完成見本をそのまま開いて編集してみる
            </button>
            <button
              type="button"
              onClick={() => onCustomizeTemplate(template.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer whitespace-nowrap"
            >
              この構成で自分のしおりを作る
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 6-Pattern Comparison Guide Table */}
      <div className="paper-sheet border border-[#D8D1C4] rounded-md p-5 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#E2DCD0]">
          <div>
            <p className="text-xs tracking-widest text-[#6B655D]">選び方ガイド</p>
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1D1B] mt-0.5">
              定番5種＋独自1種・仕上がり比較一覧
            </h2>
          </div>
          <p className="text-xs text-[#6B655D]">
            どの型を選んでも、あとから日数やページ構成を自由に追加・変更できます
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm mt-2">
            <thead>
              <tr className="border-b border-[#DDD6C9] text-[11px] text-[#6B655D]">
                <th className="py-2.5 pr-4 font-medium whitespace-nowrap">パターン</th>
                <th className="py-2.5 pr-4 font-medium">おすすめの旅</th>
                <th className="py-2.5 pr-4 font-medium whitespace-nowrap">目安</th>
                <th className="py-2.5 pr-4 font-medium">標準で入るまとめ項目</th>
                <th className="py-2.5 text-right font-medium whitespace-nowrap">見本</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE4D8]">
              {BOOKLET_TEMPLATES.map((tpl) => {
                const isCurrent = tpl.id === selectedId;
                return (
                  <tr
                    key={tpl.id}
                    className={isCurrent ? 'bg-[#F4F0E6]/70' : 'hover:bg-[#F9F6EF]'}
                  >
                    <td className="py-3 pr-4 align-top whitespace-nowrap">
                      <span className="font-mono text-xs text-[#2E5A44] mr-1.5 tabular-nums">
                        {tpl.indexLabel}.
                      </span>
                      <span className="font-serif font-semibold text-[#1F1D1B]">{tpl.name}</span>
                      {tpl.isOriginal && (
                        <span className="ml-2 text-[11px] font-medium text-[#8B5A2B]">
                          · サイト独自
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 align-top text-[#4A453E] min-w-[180px]">
                      {tpl.idealFor}
                    </td>
                    <td className="py-3 pr-4 align-top font-mono text-xs text-[#1F1D1B] tabular-nums whitespace-nowrap">
                      {tpl.defaultDays}日間 · {tpl.sample.schedule.length}予定
                    </td>
                    <td className="py-3 pr-4 align-top text-[#4A453E] min-w-[200px]">
                      {tpl.defaultModules
                        .map((m) => getTemplateModuleLabel(tpl.id, m))
                        .join(' · ')}
                    </td>
                    <td className="py-3 text-right align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(tpl.id);
                          setActivePage('cover');
                          document
                            .getElementById('showcase-spread-top')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className={`text-xs font-medium underline underline-offset-4 cursor-pointer ${
                          isCurrent
                            ? 'text-[#1F1D1B]'
                            : 'text-[#2E5A44] hover:text-[#1D3E2D]'
                        }`}
                      >
                        {isCurrent ? '表示中' : '見本を見る'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
