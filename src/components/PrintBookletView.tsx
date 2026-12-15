import React from 'react';
import {
  getTemplateById,
  getTemplateCoverFieldLabels,
  getTemplateModuleLabel,
  getTemplateSectionLabels,
} from '../data/templates';
import {
  COVER_PRESET_META,
  PACKING_CATEGORY_LABELS,
  SPOT_CATEGORY_LABELS,
  type BookletBundle,
  type BookletPhotos,
  type PackingCategory,
  type PrintOptions,
} from '../types/booklet';
import {
  computeBudgetSummary,
  estimateCompanionCount,
  hasSpotDetails,
  parseBudgetLines,
  parseRoleLines,
  sortScheduleItems,
  tokenizeScheduleText,
} from '../utils/scheduleText';

interface PrintBookletViewProps {
  bundle: BookletBundle;
  printOptions?: PrintOptions;
  photos?: BookletPhotos;
}

const PACKING_CATEGORIES: PackingCategory[] = ['essentials', 'clothes', 'gadgets', 'other'];

export const PrintBookletView: React.FC<PrintBookletViewProps> = ({
  bundle,
  printOptions = { compact: false, hideCheckedPacking: false },
  photos,
}) => {
  const { booklet, scheduleItems, keywordNotes, packingItems } = bundle;
  const tplMeta = getTemplateById(booklet.templateId);
  const sectionLabels = getTemplateSectionLabels(booklet.templateId);
  const coverFieldLabels = getTemplateCoverFieldLabels(booklet.templateId);
  const coverMeta = COVER_PRESET_META[booklet.coverPreset];
  const coverSrc = photos?.coverDataUrl || coverMeta.imagePath;
  const sortedSchedule = sortScheduleItems(scheduleItems);
  const roleEntries = parseRoleLines(booklet.rolesText);
  const budgetEntries = parseBudgetLines(booklet.budgetText);
  const companionCount = estimateCompanionCount(booklet.companions);
  const budgetSummary = computeBudgetSummary(budgetEntries, companionCount);

  const compact = printOptions.compact;
  const hideCheckedPacking = printOptions.hideCheckedPacking;
  const sectionBreakClass = compact ? 'mt-4' : 'print-page-break';
  const sectionPaddingClass = compact ? 'p-5' : 'p-8';

  const hasModule = (mod: BookletBundle['booklet']['enabledModules'][number]) =>
    booklet.enabledModules.includes(mod);

  const groupedPacking = PACKING_CATEGORIES.map((category) => ({
    category,
    label: PACKING_CATEGORY_LABELS[category],
    items: packingItems
      .filter((p) => p.category === category)
      .sort((a, b) => a.order - b.order),
  })).filter((g) => g.items.length > 0);

  return (
    <div
      className="hidden print:block print-booklet-root text-[#1F1D1B] bg-white"
      data-testid="print-booklet-root"
      data-compact={compact ? 'true' : 'false'}
      data-clean-packing={hideCheckedPacking ? 'true' : 'false'}
    >
      {/* Page 1: Cover (Spacious: Artwork, Title, Subtitle, Destination / Dates / Members) */}
      <section className={`print-page border border-[#D8D1C4] ${sectionPaddingClass} bg-[#FBF9F4]`}>
        <div className="flex items-center justify-between text-xs text-[#6B655D] pb-3 border-b border-[#DFD8CA]">
          <span>{tplMeta.name}</span>
          <span>全{booklet.dayCount}日間</span>
        </div>

        <div className={`grid grid-cols-12 ${compact ? 'gap-6 mt-5' : 'gap-10 mt-10 mb-6'} items-center`}>
          <div className={compact ? 'col-span-4' : 'col-span-5'}>
            <div className="aspect-[3/4] border border-[#D4CCC0] overflow-hidden bg-white">
              <img
                src={coverSrc}
                alt={`${booklet.title} の表紙`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className={compact ? 'col-span-8 space-y-5' : 'col-span-7 space-y-8'}>
            <div>
              <p className="text-xs tracking-widest text-[#6B655D] mb-2">旅のしおり</p>
              <h1
                className={`font-serif ${compact ? 'text-2xl' : 'text-3xl'} font-semibold leading-snug text-[#1F1D1B]`}
              >
                {booklet.title}
              </h1>
              {booklet.subtitle && (
                <p className="text-sm text-[#4A453E] mt-2.5 leading-relaxed">
                  {booklet.templateId === 'ensoku'
                    ? `〜 ${booklet.subtitle} 〜`
                    : booklet.subtitle}
                </p>
              )}
            </div>

            <dl className="grid grid-cols-1 gap-3 py-5 border-y border-[#E2DCD0] text-sm">
              <div className="flex gap-4">
                <dt className="w-24 text-xs text-[#6B655D] shrink-0 pt-0.5">
                  {coverFieldLabels.destination}
                </dt>
                <dd className="font-medium">{booklet.destination || '未設定'}</dd>
              </div>
              <div className="flex gap-4">
                <dt className="w-24 text-xs text-[#6B655D] shrink-0 pt-0.5">
                  {coverFieldLabels.dateRange}
                </dt>
                <dd className="font-medium">{booklet.dateRange || '未設定'}</dd>
              </div>
              <div className="flex gap-4">
                <dt className="w-24 text-xs text-[#6B655D] shrink-0 pt-0.5">
                  {coverFieldLabels.companions}
                </dt>
                <dd className="font-medium">{booklet.companions || 'ひとり旅'}</dd>
              </div>
              {(booklet.ownerName.trim() ||
                booklet.templateId === 'ensoku' ||
                booklet.templateId === 'company') && (
                <div className="flex gap-4">
                  <dt className="w-24 text-xs text-[#6B655D] shrink-0 pt-0.5">
                    {coverFieldLabels.ownerName}
                  </dt>
                  <dd className="font-medium">
                    {booklet.ownerName.trim() ||
                      (booklet.templateId === 'company' ? '幹事一同' : '（未記入）')}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </section>

      {/* Page 2: Opening Page — この旅でやりたいこと & もくじ */}
      <section
        className={`print-page ${sectionBreakClass} border border-[#D8D1C4] ${sectionPaddingClass} bg-white`}
      >
        <div
          className={`pb-3 border-b border-[#CFC7B9] ${compact ? 'mb-4' : 'mb-7'} flex items-baseline justify-between`}
        >
          <div>
            <p className="font-mono text-xs tracking-widest text-[#6B655D]">はじめに</p>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold mt-0.5">
              {sectionLabels.goalsHeading}・もくじ
            </h2>
          </div>
          <span className="text-xs text-[#6B655D]">{booklet.title}</span>
        </div>

        <div className={`grid grid-cols-12 ${compact ? 'gap-5' : 'gap-8'} items-start`}>
          <div className="col-span-6">
            <h3 className="font-serif text-base font-semibold border-b border-[#DFD8CA] pb-1.5 mb-3">
              {sectionLabels.goalsHeading}
            </h3>
            {booklet.goals.length > 0 ? (
              <ol className="space-y-2.5 text-sm leading-relaxed">
                {booklet.goals.map((goal, idx) => (
                  <li key={`${idx}-${goal}`} className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#2E5A44] shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>{goal}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-[#736D65]">（未記入）</p>
            )}
          </div>

          <div className="col-span-6">
            <h3 className="font-serif text-base font-semibold border-b border-[#DFD8CA] pb-1.5 mb-3">
              もくじ
            </h3>
            <ul className="divide-y divide-[#EAE4D9] text-sm">
              <li className="py-2.5 first:pt-0">
                <p className="font-serif font-medium text-[#1F1D1B]">01. 行程表とスポット情報</p>
                <p className="text-xs text-[#6B655D] mt-0.5">
                  予定 {sortedSchedule.length}件 · 文字メモ {keywordNotes.length}件
                </p>
              </li>
              <li className="py-2.5">
                <p className="font-serif font-medium text-[#1F1D1B]">02. 持ち物・準備まとめ</p>
                <p className="text-xs text-[#6B655D] mt-0.5">
                  持ち物 {packingItems.length}点
                  {booklet.enabledModules.length > 0 &&
                    ` · ${booklet.enabledModules.map((m) => getTemplateModuleLabel(booklet.templateId, m)).join(' · ')}`}
                </p>
              </li>
              <li className="py-2.5 last:pb-0">
                <p className="font-serif font-medium text-[#1F1D1B]">03. ふりかえり・裏表紙</p>
                <p className="text-xs text-[#6B655D] mt-0.5">
                  帰りの確認と旅のひとこと記録
                </p>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Page 2+: Full Schedule Across All Days + Spot & Keyword Reference */}
      <section
        className={`print-page ${sectionBreakClass} border border-[#D8D1C4] ${sectionPaddingClass} bg-white`}
      >
        <div
          className={`pb-3 border-b border-[#CFC7B9] ${compact ? 'mb-4' : 'mb-6'} flex items-baseline justify-between`}
        >
          <div>
            <p className="font-mono text-xs tracking-widest text-[#6B655D]">01. スケジュール表</p>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold mt-0.5">
              行程表とスポット情報
            </h2>
          </div>
          <span className="text-xs text-[#6B655D]">{booklet.title}</span>
        </div>

        <div className={compact ? 'space-y-5' : 'space-y-8'}>
          {Array.from({ length: booklet.dayCount }, (_, idx) => idx + 1).map((dayNum) => {
            const items = sortedSchedule.filter((s) => s.day === dayNum);
            return (
              <div key={dayNum} className="space-y-2.5">
                <h3 className="font-serif text-lg font-semibold text-[#1F4D36] border-b border-[#DFD8CA] pb-1">
                  {dayNum}日目
                </h3>
                {items.length === 0 ? (
                  <p className="text-xs text-[#736D65] py-2">予定は未登録です。</p>
                ) : (
                  <div className="divide-y divide-[#E4DDD0] border-b border-[#CFC7B9]">
                    {items.map((item) => {
                      const segments = tokenizeScheduleText(item.description, item.id, keywordNotes);
                      const itemKeywords = keywordNotes.filter(
                        (k) => k.scheduleItemId === item.id
                      );
                      const hasDetails = hasSpotDetails(item);

                      return (
                        <article
                          key={item.id}
                          className={`${compact ? 'py-2.5' : 'py-3.5'} print-avoid-break`}
                        >
                          <div className="grid grid-cols-[76px_1fr] gap-4">
                            <div>
                              <p className="font-mono text-sm font-semibold tabular-nums">
                                {item.time || '--:--'}
                              </p>
                              <p className="text-[11px] text-[#6B655D] mt-0.5">
                                {SPOT_CATEGORY_LABELS[item.category]}
                              </p>
                            </div>
                            <div className="space-y-1.5">
                              <h4 className="font-serif text-base font-semibold text-[#1F1D1B]">
                                {item.title}
                              </h4>

                              {item.description && (
                                <p className="text-sm text-[#3F3B36] leading-relaxed">
                                  {segments.map((seg, i) =>
                                    seg.type === 'keyword' ? (
                                      <span
                                        key={`${item.id}-pkw-${i}`}
                                        className="border-b border-dashed border-[#2E5A44] text-[#1F4D36] font-medium px-0.5"
                                      >
                                        {seg.text}
                                      </span>
                                    ) : (
                                      <React.Fragment key={`${item.id}-ptx-${i}`}>
                                        {seg.text}
                                      </React.Fragment>
                                    )
                                  )}
                                </p>
                              )}

                              {hasDetails && (
                                <div className="bg-[#F9F7F2] border border-[#E6E0D5] px-3 py-2 text-xs text-[#3F3B36] space-y-1">
                                  {item.spotAddress && (
                                    <p>
                                      <span className="text-[#6B655D]">場所：</span>
                                      {item.spotAddress}
                                    </p>
                                  )}
                                  {item.spotAccess && (
                                    <p>
                                      <span className="text-[#6B655D]">アクセス：</span>
                                      {item.spotAccess}
                                    </p>
                                  )}
                                  {(item.spotHours || item.spotBudget) && (
                                    <p className="flex flex-wrap gap-x-4 gap-y-0.5">
                                      {item.spotHours && (
                                        <span>
                                          <span className="text-[#6B655D]">時間：</span>
                                          {item.spotHours}
                                        </span>
                                      )}
                                      {item.spotBudget && (
                                        <span>
                                          <span className="text-[#6B655D]">予算：</span>
                                          {item.spotBudget}
                                        </span>
                                      )}
                                    </p>
                                  )}
                                  {item.spotBackup && (
                                    <p>
                                      <span className="text-[#2B4C7E] font-medium">
                                        雨天・予備：
                                      </span>
                                      {item.spotBackup}
                                    </p>
                                  )}
                                  {item.spotMemo && (
                                    <p className="whitespace-pre-wrap">
                                      <span className="text-[#6B655D]">メモ：</span>
                                      {item.spotMemo}
                                    </p>
                                  )}
                                </div>
                              )}

                              {itemKeywords.length > 0 && (
                                <div className="space-y-1 pt-0.5">
                                  {itemKeywords.map((kw) => (
                                    <div
                                      key={kw.id}
                                      className="text-xs text-[#2F2C28] pl-2.5 border-l-2 border-[#2E5A44]"
                                    >
                                      <span className="font-semibold text-[#1F4D36]">
                                        {kw.keyword}
                                      </span>
                                      {[kw.address, kw.hours, kw.budget].filter(Boolean).length >
                                        0 && (
                                        <span className="text-[#6B655D] ml-2">
                                          （{[kw.address, kw.hours, kw.budget]
                                            .filter(Boolean)
                                            .join(' / ')}
                                          ）
                                        </span>
                                      )}
                                      {kw.memo && (
                                        <p className="text-[#3F3B36] mt-0.5 whitespace-pre-wrap">
                                          {kw.memo}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Page 3: Packing & Prep Summary */}
      <section
        className={`print-page ${sectionBreakClass} border border-[#D8D1C4] ${sectionPaddingClass} bg-white`}
      >
        <div
          className={`pb-3 border-b border-[#CFC7B9] ${compact ? 'mb-4' : 'mb-6'} flex items-baseline justify-between`}
        >
          <div>
            <p className="font-mono text-xs tracking-widest text-[#6B655D]">02. 持ち物と準備</p>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold mt-0.5">
              持ち物リスト・旅のまとめ
            </h2>
          </div>
          <span className="text-xs text-[#6B655D]">{booklet.title}</span>
        </div>

        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-6 space-y-5">
            <div>
              <h3 className="font-serif text-base font-semibold border-b border-[#DFD8CA] pb-1.5 mb-3">
                持ち物リスト
              </h3>
              {groupedPacking.length === 0 ? (
                <p className="text-xs text-[#736D65]">登録なし</p>
              ) : (
                <div className="space-y-3.5">
                  {groupedPacking.map((group) => (
                    <div key={group.category} className="print-avoid-break">
                      <p className="text-xs font-medium text-[#6B655D] mb-1">{group.label}</p>
                      <ul className="space-y-1 text-sm">
                        {group.items.map((item) => {
                          const showChecked = !hideCheckedPacking && item.checked;
                          return (
                            <li key={item.id} className="flex items-center gap-2">
                              <span className="inline-block w-3.5 h-3.5 border border-[#57524B] text-[10px] leading-3 text-center shrink-0">
                                {showChecked ? '✓' : ''}
                              </span>
                              <span className={showChecked ? 'line-through text-[#736D65]' : ''}>
                                {item.label}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {hasModule('rules') && booklet.rules.length > 0 && (
              <div className="print-avoid-break pt-4 border-t border-[#DFD8CA]">
                <h3 className="font-serif text-base font-semibold mb-2">
                  {sectionLabels.rulesHeading}
                </h3>
                <ol className="space-y-1.5 text-sm">
                  {booklet.rules.map((rule, idx) => (
                    <li key={`${rule}-${idx}`} className="flex items-baseline gap-2">
                      <span className="font-mono text-xs text-[#2E5A44]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          <div className="col-span-6 space-y-4">
            {hasModule('lodging') && (
              <div className="print-avoid-break pb-3.5 border-b border-[#DFD8CA]">
                <h3 className="font-serif text-base font-semibold mb-1.5">
                  {sectionLabels.lodgingHeading}
                </h3>
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#2F2C28]">
                  {booklet.lodgingText.trim() || '（未記入）'}
                </p>
              </div>
            )}

            {hasModule('roles') && (
              <div className="print-avoid-break pb-3.5 border-b border-[#DFD8CA]">
                <h3 className="font-serif text-base font-semibold mb-1.5">
                  {sectionLabels.rolesHeading}
                </h3>
                {roleEntries.length > 0 ? (
                  <ul className="space-y-1 text-sm">
                    {roleEntries.map((entry, idx) => (
                      <li key={`${entry.member}-${idx}`} className="flex justify-between gap-3">
                        <span className="font-medium shrink-0">{entry.member}</span>
                        <span className="text-[#4A453E] text-right break-words">
                          {entry.role || '役割未設定'}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#736D65]">（未記入）</p>
                )}
              </div>
            )}

            {hasModule('budget') && (
              <div className="print-avoid-break pb-3.5 border-b border-[#DFD8CA]">
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <h3 className="font-serif text-base font-semibold">
                    {sectionLabels.budgetHeading}
                  </h3>
                  <span className="font-mono text-sm font-semibold text-[#2E5A44]">
                    1人あたり ¥{budgetSummary.perPersonTotal.toLocaleString('ja-JP')}
                  </span>
                </div>
                {budgetEntries.length > 0 ? (
                  <ul className="space-y-1 text-sm">
                    {budgetEntries.map((entry, idx) => (
                      <li key={`${entry.label}-${idx}`} className="flex justify-between gap-2">
                        <span>
                          {entry.label}
                          {entry.scope === 'shared' ? '（割り勘）' : ''}
                        </span>
                        <span className="font-mono tabular-nums">
                          ¥{entry.amount.toLocaleString('ja-JP')}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#736D65]">（未記入）</p>
                )}
              </div>
            )}

            {hasModule('emergency') && (
              <div className="print-avoid-break">
                <h3 className="font-serif text-base font-semibold mb-1.5">
                  {sectionLabels.emergencyHeading}
                </h3>
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#2F2C28]">
                  {booklet.emergencyText.trim() || '（未記入）'}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Page 4: Back Cover & Travel Reflection */}
      <section
        className={`print-page ${sectionBreakClass} border border-[#D8D1C4] ${sectionPaddingClass} bg-[#FBF9F4]`}
      >
        <div
          className={`pb-3 border-b border-[#CFC7B9] ${compact ? 'mb-4' : 'mb-6'} flex items-baseline justify-between`}
        >
          <div>
            <p className="font-mono text-xs tracking-widest text-[#6B655D]">
              03. 裏表紙・ふりかえり
            </p>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold mt-0.5">
              帰りの確認と旅の記録
            </h2>
          </div>
          <span className="text-xs text-[#6B655D]">{booklet.title}</span>
        </div>

        <div className={compact ? 'space-y-4' : 'space-y-6'}>
          <div className="pb-4 border-b border-[#DFD8CA]">
            <h3 className="text-xs font-medium text-[#6B655D] mb-1.5">
              帰りの電車・お土産・忘れ物メモ
            </h3>
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#1F1D1B]">
              {booklet.returnMemo.trim() || '（未記入）'}
            </p>
          </div>

          {photos?.reflectionDataUrl && (
            <div className="print-avoid-break">
              <img
                src={photos.reflectionDataUrl}
                alt="旅の思い出の写真"
                className="w-full max-h-[240px] object-cover border border-[#D8D1C4]"
              />
            </div>
          )}

          <div>
            <h3 className="font-serif text-base font-semibold mb-2">
              旅のふりかえり・ひとこと記録
            </h3>
            {booklet.reflectionNote.trim() ? (
              <p className="text-sm leading-8 whitespace-pre-wrap text-[#1F1D1B]">
                {booklet.reflectionNote}
              </p>
            ) : (
              <div
                className={`paper-ruled ${compact ? 'min-h-[120px]' : 'min-h-[220px]'} border border-[#E2DCD0] p-4 text-xs text-[#8B8376]`}
              >
                いちばん印象に残った場所・おいしかったもの・次の旅に活かしたいこと
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#DFD8CA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B655D]">
            <span>
              {booklet.title}（{tplMeta.name}）
            </span>
            <span>
              {coverFieldLabels.ownerName}：{booklet.ownerName || '未記入'}
              {booklet.ownerRole ? `（${booklet.ownerRole}）` : ''}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
