import React from 'react';
import { COVER_PRESET_META, type CoverPreset, type TemplateId } from '../types/booklet';
import { getTemplateById } from '../data/templates';
import { formatCoverYearHeader } from '../utils/scheduleText';

export interface CoverSheetLiveData {
  title?: string;
  subtitle?: string;
  destination?: string;
  dateRange?: string;
  companions?: string;
  ownerName?: string;
  dayCount?: number;
  coverPreset?: CoverPreset;
  customCoverPhoto?: string;
}

interface TemplateCoverSheetProps {
  templateId: TemplateId;
  liveData?: CoverSheetLiveData;
  /** 'card' = compact miniature sheet inside grids; 'preview' = full A4 cover preview on CoverView/Showcase */
  size?: 'card' | 'preview';
  className?: string;
}

/**
 * Renders authentic Japanese travel booklet / Word-style covers grounded in real-world usage:
 * 1. ensoku    — School handout Word cover: header, title, slogan, artwork frame, date/place, 班・名前 entry box
 * 2. company   — Formal corporate Word cover: navy header bar (Japanese), title, subtitle, photo, 日程/行き先/参加, 作成者
 * 3. shugaku   — Modern magazine / zine cover: large photo frame, bold serif title, subtitle, minimal date & members
 * 4. family    — High-legibility 3-generation family cover: warm double border, large type, clear 日程/行き先/メンバー
 * 5. oshikatsu — Live expedition ticket-stub cover: ticket header, tour title, date, photo, perforated stub with 会場/同行 & barcode
 * 6. solo      — Site-original artisanal washi bunko booklet cover
 */
export const TemplateCoverSheet: React.FC<TemplateCoverSheetProps> = ({
  templateId,
  liveData,
  size = 'card',
  className = '',
}) => {
  const tpl = getTemplateById(templateId);
  const title = liveData?.title?.trim() || tpl.sample.title;
  const subtitle = liveData?.subtitle?.trim() ?? tpl.sample.subtitle;
  const destination = liveData?.destination?.trim() || tpl.sample.destination;
  const dateRange = liveData?.dateRange?.trim() || tpl.sample.dateRange;
  const companions = liveData?.companions?.trim() || tpl.sample.companions;
  const ownerName = liveData?.ownerName?.trim() || tpl.sample.ownerName;
  const dayCount = liveData?.dayCount ?? tpl.defaultDays;
  const preset = liveData?.coverPreset ?? tpl.coverPreset;
  const imgSrc = liveData?.customCoverPhoto || COVER_PRESET_META[preset].imagePath;

  const isPreview = size === 'preview';
  const sheetAspect = isPreview ? 'aspect-[210/297]' : 'aspect-[3/4]';

  // 1. 遠足・学校行事 — Real Japanese School Word Handout Cover
  // Essential real-world items: 行事名・スローガン・日程/場所・イラスト枠・所属(年組班)/名前欄
  if (templateId === 'ensoku') {
    return (
      <div
        data-testid={`cover-sheet-${templateId}`}
        className={`relative ${sheetAspect} w-full bg-[#FCFBF8] text-[#1F2421] select-none overflow-hidden flex flex-col ${
          isPreview ? 'p-4 sm:p-5 shadow-sm border border-[#D4CCC0]' : 'p-2 border border-[#D8D1C4]'
        } ${className}`}
      >
        {/* Classic Japanese school Word double-line page border */}
        <div
          className={`flex-1 flex flex-col justify-between border border-[#2C3E34] ${
            isPreview ? 'p-1.5' : 'p-[3px]'
          }`}
        >
          <div
            className={`flex-1 flex flex-col justify-between border border-[#2C3E34]/45 ${
              isPreview ? 'px-5 py-4' : 'px-2 py-1.5'
            }`}
          >
            {/* Year / Event Type Header */}
            <div className="text-center border-b border-[#2C3E34]/25 pb-0.5">
              <p
                className={`tracking-[0.14em] text-[#2E5A44] font-medium truncate ${
                  isPreview ? 'text-[11px]' : 'text-[7px]'
                }`}
              >
                {formatCoverYearHeader('ensoku', dateRange)}
              </p>
            </div>

            {/* Event Title + Slogan + Illustration Inset + Date/Destination */}
            <div className={`my-auto py-0.5 text-center ${isPreview ? 'space-y-1.5' : 'space-y-1'}`}>
              <p
                className={`font-serif font-bold text-[#1B221E] leading-snug line-clamp-2 ${
                  isPreview ? 'text-lg sm:text-xl' : 'text-[10px] sm:text-[11px]'
                }`}
              >
                {title}
              </p>

              {subtitle && (
                <p
                  className={`text-[#3E4C44] leading-snug line-clamp-2 ${
                    isPreview ? 'text-[11px] px-1' : 'text-[6.5px] leading-tight'
                  }`}
                >
                  〜 {subtitle} 〜
                </p>
              )}

              <div
                className={`mx-auto overflow-hidden border border-[#C9C2B5] bg-[#F4F0E6] ${
                  isPreview ? 'w-36 aspect-[16/10] rounded-xs my-1' : 'w-[54%] aspect-[16/9] rounded-[1px]'
                }`}
              >
                <img
                  src={imgSrc}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div
                className={`text-[#4A4E4B] space-y-0.5 ${
                  isPreview ? 'text-[11px]' : 'text-[7px] leading-tight'
                }`}
              >
                <p className="truncate font-medium">{dateRange}</p>
                <p className="truncate text-[#6B655D]">{destination}</p>
              </div>
            </div>

            {/* Authentic School 年・組・班 / 名前 Entry Box */}
            <div
              className={`border border-[#2C3E34]/65 bg-white ${
                isPreview ? 'text-[11px]' : 'text-[6.5px]'
              }`}
            >
              <div className="grid grid-cols-12 border-b border-[#2C3E34]/40">
                <span
                  className={`col-span-4 bg-[#F1F4F1] px-1 text-[#2C3E34] font-medium border-r border-[#2C3E34]/40 text-center whitespace-nowrap ${
                    isPreview ? 'py-1' : 'py-0.5'
                  }`}
                >
                  年・組・班
                </span>
                <span
                  className={`col-span-8 px-1.5 text-[#1F2421] truncate ${
                    isPreview ? 'py-1' : 'py-0.5'
                  }`}
                >
                  {companions}
                </span>
              </div>
              <div className="grid grid-cols-12">
                <span
                  className={`col-span-4 bg-[#F1F4F1] px-1 text-[#2C3E34] font-medium border-r border-[#2C3E34]/40 text-center whitespace-nowrap ${
                    isPreview ? 'py-1' : 'py-0.5'
                  }`}
                >
                  名前
                </span>
                <span
                  className={`col-span-8 px-1.5 text-[#5A635E] truncate ${
                    isPreview ? 'py-1' : 'py-0.5'
                  }`}
                >
                  {ownerName || '　　　　　　　　'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. 社員旅行・合宿 — Formal Japanese Corporate Word Cover
  // Essential real-world items: 年度・ご案内・タイトル・サブタイトル・日程/行き先/参加部署・作成(幹事)
  if (templateId === 'company') {
    return (
      <div
        data-testid={`cover-sheet-${templateId}`}
        className={`relative ${sheetAspect} w-full bg-[#FDFCFA] text-[#1C2430] select-none overflow-hidden flex flex-col ${
          isPreview ? 'shadow-sm border border-[#CFD4DC]' : 'border border-[#D4D8DF]'
        } ${className}`}
      >
        {/* Formal Navy Header Band (pure Japanese corporate styling) */}
        <div
          className={`bg-[#233347] text-[#F7F9FC] flex items-center justify-between ${
            isPreview ? 'px-6 py-3' : 'px-3 py-1.5'
          }`}
        >
          <span
            className={`tracking-[0.16em] font-medium ${
              isPreview ? 'text-[11px]' : 'text-[7.5px]'
            }`}
          >
            {formatCoverYearHeader('company', dateRange)}
          </span>
          <span
            className={`opacity-85 tabular-nums ${
              isPreview ? 'text-[10px]' : 'text-[7px]'
            }`}
          >
            全{dayCount}日間
          </span>
        </div>

        {/* Structured Corporate Document Body */}
        <div
          className={`flex-1 flex flex-col justify-between ${
            isPreview ? 'px-6 py-5' : 'px-2.5 py-1.5'
          }`}
        >
          <div>
            <div className={`border-b-2 border-[#233347] ${isPreview ? 'pb-2 mb-2.5' : 'pb-1 mb-1.5'}`}>
              <p
                className={`font-serif font-bold text-[#1A2533] leading-snug line-clamp-2 ${
                  isPreview ? 'text-xl sm:text-2xl' : 'text-[10px] sm:text-[11px]'
                }`}
              >
                {title}
              </p>
              {subtitle && (
                <p
                  className={`text-[#526071] line-clamp-2 ${
                    isPreview ? 'text-xs mt-1' : 'text-[6.5px] leading-tight mt-0.5'
                  }`}
                >
                  {subtitle}
                </p>
              )}
            </div>

            {/* Clean Landscape Photo Strip */}
            <div
              className={`w-full overflow-hidden border border-[#D8DEE6] bg-[#EFF2F6] ${
                isPreview ? 'aspect-[16/8] rounded-xs' : 'aspect-[16/7] rounded-[1px]'
              }`}
            >
              <img
                src={imgSrc}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Standard Corporate Word Overview Table + Organizer Credit */}
          <div className={isPreview ? 'space-y-1.5' : 'space-y-1'}>
            <div
              className={`border-t border-b border-[#C5CDD8] divide-y divide-[#E1E6EE] ${
                isPreview ? 'text-[11px]' : 'text-[6.5px] leading-tight'
              }`}
            >
              <div className={`grid grid-cols-12 ${isPreview ? 'py-1' : 'py-0.5'}`}>
                <span className="col-span-4 text-[#526071] font-medium whitespace-nowrap">日程</span>
                <span className="col-span-8 text-[#1C2430] truncate">{dateRange}</span>
              </div>
              <div className={`grid grid-cols-12 ${isPreview ? 'py-1' : 'py-0.5'}`}>
                <span className="col-span-4 text-[#526071] font-medium whitespace-nowrap">行き先</span>
                <span className="col-span-8 text-[#1C2430] truncate">{destination}</span>
              </div>
              <div className={`grid grid-cols-12 ${isPreview ? 'py-1' : 'py-0.5'}`}>
                <span className="col-span-4 text-[#526071] font-medium whitespace-nowrap">参加部署</span>
                <span className="col-span-8 text-[#1C2430] truncate">{companions}</span>
              </div>
            </div>
            <p
              className={`text-right text-[#667385] truncate ${
                isPreview ? 'text-[10px]' : 'text-[6.5px]'
              }`}
            >
              作成：{ownerName || '幹事一同'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3. 友達・カップル — Modern Editorial Magazine / Travel Book Cover
  // Essential real-world items: さりげない日付・大きな写真・行き先＋日数タイトル・サブタイトル・メンバー名
  if (templateId === 'shugaku') {
    return (
      <div
        data-testid={`cover-sheet-${templateId}`}
        className={`relative ${sheetAspect} w-full bg-[#FFFFFF] text-[#1F1D1B] select-none overflow-hidden flex flex-col justify-between ${
          isPreview
            ? 'p-6 sm:p-7 shadow-sm border border-[#DDD7CD]'
            : 'p-2.5 border border-[#DDD7CD]'
        } ${className}`}
      >
        {/* Magazine-Style Subtle Top Issue Line */}
        <div className="flex items-baseline justify-between gap-2 border-b border-[#1F1D1B]/15 pb-1.5">
          <span
            className={`font-mono tracking-[0.16em] text-[#6B655D] uppercase whitespace-nowrap shrink-0 ${
              isPreview ? 'text-[10px]' : 'text-[7px]'
            }`}
          >
            TRAVEL BOOK
          </span>
          <span
            className={`text-[#6B655D] truncate ${
              isPreview ? 'text-[10px]' : 'text-[7px]'
            }`}
          >
            {destination}
          </span>
        </div>

        {/* Featured Editorial Photo + Title & Subtitle */}
        <div className="my-auto py-1.5 space-y-2.5">
          <div
            className={`w-full aspect-[4/3] overflow-hidden bg-[#F5F2EB] ${
              isPreview ? 'rounded-xs' : 'rounded-[1px]'
            }`}
          >
            <img
              src={imgSrc}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="space-y-1">
            <p
              className={`font-serif font-semibold tracking-tight text-[#1F1D1B] leading-snug line-clamp-2 ${
                isPreview ? 'text-xl sm:text-2xl' : 'text-[11px] sm:text-xs'
              }`}
            >
              {title}
            </p>
            {subtitle && (
              <p
                className={`text-[#6B655D] line-clamp-2 ${
                  isPreview ? 'text-xs leading-relaxed' : 'text-[7px] leading-tight'
                }`}
              >
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Clean Minimal Date & Members Footer */}
        <div
          className={`pt-2 border-t border-[#1F1D1B]/15 flex items-baseline justify-between gap-2 text-[#57524B] ${
            isPreview ? 'text-[11px]' : 'text-[7px]'
          }`}
        >
          <span className="truncate font-medium">{dateRange}</span>
          <span className="truncate text-[#8A8277]">{companions}</span>
        </div>
      </div>
    );
  }

  // 4. 家族・安心旅 — Warm High-Legibility 3-Generation Family Cover
  // Essential real-world items: 大きめで読みやすいタイトル・写真・自然な日本語で大きく見やすい「日程・行き先・メンバー」
  if (templateId === 'family') {
    return (
      <div
        data-testid={`cover-sheet-${templateId}`}
        className={`relative ${sheetAspect} w-full bg-[#FCF8EF] text-[#2A221B] select-none overflow-hidden flex flex-col ${
          isPreview ? 'p-4 sm:p-5 shadow-sm border border-[#DFD2BE]' : 'p-2 border border-[#DFD2BE]'
        } ${className}`}
      >
        <div
          className={`flex-1 rounded-sm border border-[#B88454]/60 flex flex-col justify-between ${
            isPreview ? 'px-5 py-5' : 'px-2.5 py-2'
          }`}
        >
          <div className="text-center">
            <p
              className={`text-[#8F5B2E] tracking-[0.16em] font-medium ${
                isPreview ? 'text-xs' : 'text-[7.5px]'
              }`}
            >
              家族の旅のしおり
            </p>
            <p
              className={`font-serif font-bold text-[#2A221B] leading-snug mt-1 line-clamp-2 ${
                isPreview ? 'text-xl sm:text-2xl' : 'text-[11.5px] sm:text-xs'
              }`}
            >
              {title}
            </p>
          </div>

          <div
            className={`my-1.5 w-full overflow-hidden rounded-xs border border-[#DFD2BE] bg-[#F5EDE0] ${
              isPreview ? 'aspect-[16/9]' : 'aspect-[16/8]'
            }`}
          >
            <img
              src={imgSrc}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          {/* High-Contrast Large-Print Overview Box for Grandparents & Kids */}
          <div
            className={`bg-[#F5EFE2] border border-[#E2D5C0] rounded-xs space-y-1 ${
              isPreview ? 'p-3.5 text-xs' : 'p-1.5 text-[7.5px] leading-tight'
            }`}
          >
            <div className="flex items-baseline gap-2">
              <span className="text-[#8F5B2E] font-semibold shrink-0">日程</span>
              <span className="truncate font-medium text-[#2A221B]">{dateRange}</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[#8F5B2E] font-semibold shrink-0">行き先</span>
              <span className="truncate text-[#3D332B]">{destination}</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[#8F5B2E] font-semibold shrink-0">メンバー</span>
              <span className="truncate text-[#3D332B]">{companions}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 5. 推し活・遠征 — Real-World Live Ticket / Expedition Pass Cover
  // Essential real-world items: ライブ・ツアー名 / 開催日 / 会場 / 同行者 / チケット風ミシン目＆バーコード
  if (templateId === 'oshikatsu') {
    return (
      <div
        data-testid={`cover-sheet-${templateId}`}
        className={`relative ${sheetAspect} w-full bg-[#FAF9F6] text-[#1F1D1B] select-none overflow-hidden flex flex-col ${
          isPreview ? 'shadow-sm border border-[#CFC8BC]' : 'border border-[#CFC8BC]'
        } ${className}`}
      >
        {/* High-Contrast Ticket Header Band */}
        <div
          className={`bg-[#1F1D1B] text-[#FBF9F4] flex items-center justify-between ${
            isPreview ? 'px-5 py-3' : 'px-2.5 py-1.5'
          }`}
        >
          <span
            className={`font-mono tracking-[0.18em] font-semibold ${
              isPreview ? 'text-[10px]' : 'text-[7px]'
            }`}
          >
            LIVE TICKET · 遠征しおり
          </span>
          <span
            className={`font-mono text-[#D6C3A5] tabular-nums ${
              isPreview ? 'text-[10px]' : 'text-[7px]'
            }`}
          >
            DAY {dayCount}
          </span>
        </div>

        <div
          className={`flex-1 flex flex-col justify-between ${
            isPreview ? 'px-5 py-4' : 'px-2.5 py-2'
          }`}
        >
          <div>
            <p
              className={`font-serif font-bold text-[#1F1D1B] leading-snug line-clamp-2 ${
                isPreview ? 'text-xl sm:text-2xl' : 'text-[11px] sm:text-xs'
              }`}
            >
              {title}
            </p>
            <p
              className={`font-mono text-[#2E5A44] font-medium mt-0.5 truncate ${
                isPreview ? 'text-xs' : 'text-[7.5px]'
              }`}
            >
              {dateRange}
            </p>
          </div>

          <div
            className={`my-1.5 w-full overflow-hidden border border-[#D4CCC0] bg-[#EFECE5] ${
              isPreview ? 'aspect-[16/8] rounded-xs' : 'aspect-[16/8] rounded-[1px]'
            }`}
          >
            <img
              src={imgSrc}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          {/* Perforated Ticket-Stub Footer: 会場・同行 + Subtle Barcode Motif */}
          <div
            className={`pt-2 border-t border-dashed border-[#B9B0A2] space-y-1 ${
              isPreview ? 'text-[11px]' : 'text-[7.5px] leading-tight'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[#6B655D] font-medium shrink-0">会場</span>
              <span className="font-medium text-[#1F1D1B] truncate">{destination}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[#6B655D] font-medium shrink-0">同行</span>
              <span className="text-[#4A453E] truncate">{companions}</span>
            </div>

            {/* Subtle Ticket Barcode Strip */}
            <div
              aria-hidden="true"
              className={`flex items-center justify-between gap-[2px] opacity-35 pt-1 ${
                isPreview ? 'h-4' : 'h-2.5'
              }`}
            >
              {[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 1, 2, 1, 1, 2].map(
                (w, i) => (
                  <span
                    key={i}
                    className="h-full bg-[#1F1D1B]"
                    style={{ width: `${w * (isPreview ? 2 : 1.2)}px` }}
                  />
                )
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 6. ひとり旅・散策（サイト独自） — Artisanal Washi Bunko Booklet Cover
  return (
    <div
      data-testid={`cover-sheet-${templateId}`}
      className={`relative ${sheetAspect} w-full bg-[#F5F1E8] text-[#1F1D1B] select-none overflow-hidden flex flex-col justify-between ${
        isPreview
          ? 'p-5 sm:p-6 shadow-sm border border-[#D4CCC0]'
          : 'p-2 border border-[#D4CCC0]'
      } ${className}`}
    >
      <div className="flex items-center justify-between text-[#8B5A2B]">
        <span className={isPreview ? 'text-[10px] tracking-widest' : 'text-[7px] tracking-wider'}>
          旅のしおり · 文庫
        </span>
        <span
          className={`font-mono tabular-nums text-[#6B655D] ${
            isPreview ? 'text-[10px]' : 'text-[7px]'
          }`}
        >
          全{dayCount}日
        </span>
      </div>

      {/* Signature Framed Watercolor Art */}
      <div
        className={`w-full aspect-[4/3] mx-auto bg-[#FBF9F4] border border-[#D4CCC0] overflow-hidden shadow-2xs ${
          isPreview ? 'p-1.5 my-3' : 'p-[3px] my-1.5'
        }`}
      >
        <img
          src={imgSrc}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>

      <div className="space-y-1 text-center">
        <p
          className={`font-serif font-semibold text-[#1F1D1B] leading-snug line-clamp-2 ${
            isPreview ? 'text-lg sm:text-xl' : 'text-[10.5px] sm:text-xs'
          }`}
        >
          {title}
        </p>
        <p
          className={`text-[#6B655D] truncate ${
            isPreview ? 'text-xs' : 'text-[7.5px]'
          }`}
        >
          {dateRange} · {destination}
        </p>
      </div>
    </div>
  );
};
