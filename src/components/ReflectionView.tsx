import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, FileText, Printer, Trash2 } from 'lucide-react';
import { getTemplateById, getTemplateCoverFieldLabels } from '../data/templates';
import type { Booklet, PrintOptions, ReflectionUpdatePayload } from '../types/booklet';
import { BLUEPRINT_LIMITS } from '../utils/scheduleText';
import { resizeImageFileToDataUrl } from '../utils/shareCodec';
import { AutoResizeTextarea } from './AutoResizeTextarea';

interface ReflectionViewProps {
  booklet: Booklet;
  scheduleCount: number;
  keywordCount: number;
  packingCheckedCount: number;
  packingTotalCount: number;
  readOnly?: boolean;
  travelDayMode?: boolean;
  customReflectionPhoto?: string;
  onSetReflectionPhoto?: (dataUrl: string | undefined) => void;
  printOptions?: PrintOptions;
  onChangePrintOptions?: (next: PrintOptions) => void;
  onExportWord?: () => Promise<void>;
  wordExporting?: boolean;
  onUpdateReflection: (updates: ReflectionUpdatePayload) => void;
}

const REFLECTION_PROMPTS = [
  'いちばん印象に残った場所：',
  'おいしかったもの：',
  '次の旅に活かしたいこと：',
];

export const ReflectionView: React.FC<ReflectionViewProps> = ({
  booklet,
  scheduleCount,
  keywordCount,
  packingCheckedCount,
  packingTotalCount,
  readOnly = false,
  travelDayMode = false,
  customReflectionPhoto,
  onSetReflectionPhoto,
  printOptions = { compact: false, hideCheckedPacking: false },
  onChangePrintOptions,
  onExportWord,
  wordExporting = false,
  onUpdateReflection,
}) => {
  const isReadOnlyView = readOnly || travelDayMode;
  const [returnMemo, setReturnMemo] = useState(booklet.returnMemo);
  const [reflectionNote, setReflectionNote] = useState(booklet.reflectionNote);
  const [savedArea, setSavedArea] = useState<'return' | 'reflection' | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const latestRef = useRef({
    returnMemo,
    reflectionNote,
    savedReturn: booklet.returnMemo,
    savedReflection: booklet.reflectionNote,
    readOnly,
    onUpdateReflection,
  });

  latestRef.current = {
    returnMemo,
    reflectionNote,
    savedReturn: booklet.returnMemo,
    savedReflection: booklet.reflectionNote,
    readOnly,
    onUpdateReflection,
  };

  useEffect(() => {
    setReturnMemo(booklet.returnMemo);
  }, [booklet.id, booklet.returnMemo]);

  useEffect(() => {
    setReflectionNote(booklet.reflectionNote);
  }, [booklet.id, booklet.reflectionNote]);

  useEffect(() => {
    setSavedArea(null);
    setPhotoError(null);
  }, [booklet.id]);

  // Flush any unsaved drafts automatically on unmount (e.g. chapter switch)
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      const cur = latestRef.current;
      if (cur.readOnly) return;
      const nextReturn = cur.returnMemo.trim().slice(0, BLUEPRINT_LIMITS.returnMemoMax);
      const nextReflection = cur.reflectionNote.trim().slice(0, BLUEPRINT_LIMITS.reflectionMax);
      if (
        nextReturn !== cur.savedReturn.trim() ||
        nextReflection !== cur.savedReflection.trim()
      ) {
        cur.onUpdateReflection({
          returnMemo: nextReturn,
          reflectionNote: nextReflection,
        });
      }
    };
  }, []);

  const flashSaved = (area: 'return' | 'reflection') => {
    setSavedArea(area);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setSavedArea((curr) => (curr === area ? null : curr));
    }, 2200);
  };

  const template = getTemplateById(booklet.templateId);
  const coverFieldLabels = getTemplateCoverFieldLabels(booklet.templateId);
  const returnDirty = returnMemo.trim() !== booklet.returnMemo.trim();
  const reflectionDirty = reflectionNote.trim() !== booklet.reflectionNote.trim();

  // Debounced auto-save for returnMemo (1s after typing stops)
  useEffect(() => {
    if (readOnly || !returnDirty) return;
    const id = window.setTimeout(() => {
      const cur = latestRef.current;
      const nextReturn = cur.returnMemo.trim().slice(0, BLUEPRINT_LIMITS.returnMemoMax);
      if (nextReturn !== cur.savedReturn.trim()) {
        cur.onUpdateReflection({
          returnMemo: nextReturn,
          reflectionNote: cur.savedReflection,
        });
        flashSaved('return');
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [returnMemo, returnDirty, readOnly]);

  // Debounced auto-save for reflectionNote (1s after typing stops)
  useEffect(() => {
    if (readOnly || !reflectionDirty) return;
    const id = window.setTimeout(() => {
      const cur = latestRef.current;
      const nextReflection = cur.reflectionNote.trim().slice(0, BLUEPRINT_LIMITS.reflectionMax);
      if (nextReflection !== cur.savedReflection.trim()) {
        cur.onUpdateReflection({
          returnMemo: cur.savedReturn,
          reflectionNote: nextReflection,
        });
        flashSaved('reflection');
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [reflectionNote, reflectionDirty, readOnly]);

  const commitReturnNow = () => {
    if (readOnly) return;
    const nextReturn = returnMemo.trim().slice(0, BLUEPRINT_LIMITS.returnMemoMax);
    if (nextReturn === booklet.returnMemo.trim()) return;
    onUpdateReflection({
      returnMemo: nextReturn,
      reflectionNote: booklet.reflectionNote,
    });
    flashSaved('return');
  };

  const commitReflectionNow = () => {
    if (readOnly) return;
    const nextReflection = reflectionNote.trim().slice(0, BLUEPRINT_LIMITS.reflectionMax);
    if (nextReflection === booklet.reflectionNote.trim()) return;
    onUpdateReflection({
      returnMemo: booklet.returnMemo,
      reflectionNote: nextReflection,
    });
    flashSaved('reflection');
  };

  const handleInsertPrompt = (prompt: string) => {
    if (readOnly) return;
    setReflectionNote((prev) => {
      const next = prev.trim() ? `${prev.trimEnd()}\n${prompt}` : prompt;
      return next.slice(0, BLUEPRINT_LIMITS.reflectionMax);
    });
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onSetReflectionPhoto) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 960, 0.8);
      onSetReflectionPhoto(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : '写真の読み込みに失敗しました。');
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <section
      aria-label="ふりかえりと裏表紙"
      className="paper-sheet border border-[#D8D1C4] rounded-md overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Page: Return Check & Back-Cover Colophon */}
        <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 bg-[#F7F4EC] lg:border-r lg:border-[#DFD8CA] flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="pb-4 border-b border-[#DFD8CA]">
              <p className="font-mono text-xs tracking-widest text-[#6B655D]">
                03. 裏表紙・帰りの確認
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1D1B] mt-1">
                帰りの便と最終確認
              </h1>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="back-return-memo" className="text-xs font-medium text-[#57524B]">
                  帰りの電車・お土産・忘れ物メモ
                </label>
                {!isReadOnlyView && (
                  <span className="no-print text-xs text-[#736D65]">
                    {savedArea === 'return' ? (
                      <span className="inline-flex items-center gap-1 text-[#2E5A44]">
                        <Check className="w-3.5 h-3.5" />
                        自動保存しました
                      </span>
                    ) : returnDirty ? (
                      <span className="text-[#8B5A2B]">入力中…（自動保存）</span>
                    ) : (
                      '自動保存済み'
                    )}
                  </span>
                )}
              </div>
              {isReadOnlyView ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1F1D1B] bg-white border border-[#E6E0D5] rounded-sm px-3.5 py-2.5">
                  {returnMemo.trim() || '（未記入）'}
                </p>
              ) : (
                <AutoResizeTextarea
                  id="back-return-memo"
                  minRows={3}
                  value={returnMemo}
                  onChange={(e) => setReturnMemo(e.target.value)}
                  onBlur={commitReturnNow}
                  maxLength={BLUEPRINT_LIMITS.returnMemoMax}
                  placeholder="帰りの便の時刻、駅で買うお土産、ホテルに忘れ物がないかチェックなど"
                  className="no-print w-full px-3.5 py-2.5 text-sm leading-relaxed bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                />
              )}
              <div className="hidden print:block whitespace-pre-wrap text-sm leading-relaxed text-[#1F1D1B] py-1">
                {returnMemo.trim() || '（未記入）'}
              </div>
            </div>
          </div>

          {/* School-Booklet Back Cover Colophon */}
          <div className="pt-6 border-t border-[#DFD8CA] space-y-4">
            <div className="space-y-1.5 text-xs text-[#57524B]">
              <p className="tracking-widest text-[11px] text-[#736D65]">しおりの奥付</p>
              <p className="font-serif text-base font-semibold text-[#1F1D1B]">{booklet.title}</p>
              <dl className="grid grid-cols-2 gap-y-1.5 gap-x-3 pt-2 text-xs">
                <div>
                  <dt className="text-[#736D65]">テンプレート</dt>
                  <dd className="text-[#2F2C28] font-medium">{template.name}</dd>
                </div>
                <div>
                  <dt className="text-[#736D65]">{coverFieldLabels.ownerName}</dt>
                  <dd className="text-[#2F2C28] font-medium">
                    {booklet.ownerName || '未記入'}
                    {booklet.ownerRole ? `（${booklet.ownerRole}）` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#736D65]">{coverFieldLabels.destination}</dt>
                  <dd className="text-[#2F2C28]">{booklet.destination || '未設定'}</dd>
                </div>
                <div>
                  <dt className="text-[#736D65]">{coverFieldLabels.dateRange}</dt>
                  <dd className="text-[#2F2C28]">{booklet.dateRange || '未設定'}</dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 border-t border-[#E6E0D5] text-xs text-[#6B655D] font-mono tabular-nums">
              <span>行程 {scheduleCount}件</span>
              <span>文字メモ {keywordCount}件</span>
              <span>
                持ち物 {packingCheckedCount}/{packingTotalCount}
              </span>
            </div>

            {onChangePrintOptions && (
              <div className="no-print space-y-1.5 pt-2 text-xs text-[#4A453E]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={printOptions.compact}
                    onChange={(e) =>
                      onChangePrintOptions({ ...printOptions, compact: e.target.checked })
                    }
                    className="accent-[#2E5A44]"
                  />
                    <span>コンパクト出力（改ページを詰めて紙を節約）</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={printOptions.hideCheckedPacking}
                    onChange={(e) =>
                      onChangePrintOptions({
                        ...printOptions,
                        hideCheckedPacking: e.target.checked,
                      })
                    }
                    className="accent-[#2E5A44]"
                  />
                  <span>持ち物チェックを外した状態で出力</span>
                </label>
              </div>
            )}

            <div className="no-print space-y-2">
              {onExportWord && (
                <button
                  type="button"
                  disabled={wordExporting}
                  onClick={() => void onExportWord()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#2B4C7E] bg-[#F2F5FA] border border-[#C8D6E8] rounded-sm hover:bg-[#E4ECF6] hover:border-[#2B4C7E] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileText className="w-4 h-4" />
                  {wordExporting ? 'Wordファイルを作成中…' : 'Word（.docx）で保存（編集・配布用）'}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#1F1D1B] bg-white border border-[#D4CCC0] rounded-sm hover:border-[#1F1D1B] transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                このしおりを印刷 / PDF保存
              </button>
            </div>
          </div>
        </div>

        {/* Right Page: Travel Reflection & Memories */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4 flex-1 flex flex-col">
            <div className="pb-4 border-b border-[#DFD8CA]">
              <p className="text-xs tracking-widest text-[#6B655D]">旅のきろく</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1D1B] mt-1">
                旅のふりかえり・ひとこと記録
              </h2>
              <p className="text-xs sm:text-sm text-[#57524B] mt-2 leading-relaxed">
                帰りの電車や旅のあとで、印象に残った景色・ごはん・次に行きたい場所を自由に書き残せます。
              </p>
            </div>

            {/* Optional Memory Photo */}
            {(customReflectionPhoto || (!isReadOnlyView && onSetReflectionPhoto)) && (
              <div className="space-y-2">
                {customReflectionPhoto ? (
                  <div className="relative bg-[#F7F4EC] border border-[#DDD6C9] p-2.5 rounded-sm">
                    <img
                      src={customReflectionPhoto}
                      alt="旅の思い出の写真"
                      className="w-full max-h-[280px] object-cover rounded-xs"
                    />
                    {!isReadOnlyView && onSetReflectionPhoto && (
                      <div className="no-print flex items-center justify-between gap-2 pt-2 text-[11px] text-[#6B655D]">
                        <span>この端末のブラウザに保存されています</span>
                        <button
                          type="button"
                          onClick={() => onSetReflectionPhoto(undefined)}
                          className="inline-flex items-center gap-1 text-[#736D65] hover:text-[#B84A27] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          写真を外す
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  !isReadOnlyView &&
                  onSetReflectionPhoto && (
                    <div className="no-print flex flex-wrap items-center gap-2">
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoSelect}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={photoBusy}
                        onClick={() => photoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2E5A44] bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm hover:bg-[#DCE9E1] cursor-pointer disabled:opacity-50"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {photoBusy ? '読み込み中…' : '旅の1枚を貼る（写真）'}
                      </button>
                      <span className="text-[11px] text-[#736D65]">
                        印刷時にも裏表紙にそのまま入ります
                      </span>
                    </div>
                  )
                )}
                {photoError && (
                  <p role="alert" className="text-xs text-[#B84A27]">
                    {photoError}
                  </p>
                )}
              </div>
            )}

            {!isReadOnlyView && (
              <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#6B655D]">
                <span>書き出しを挿入：</span>
                {REFLECTION_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleInsertPrompt(prompt)}
                    className="text-[#2B4C7E] underline decoration-[#2B4C7E]/50 underline-offset-4 hover:text-[#1D3557] cursor-pointer"
                  >
                    {prompt.replace('：', '')}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 flex flex-col">
              <label htmlFor="reflection-note" className="sr-only">
                旅のふりかえりメモ
              </label>
              {isReadOnlyView ? (
                <p className="whitespace-pre-wrap text-sm sm:text-base leading-8 text-[#1F1D1B] bg-white border border-[#E6E0D5] rounded-sm px-4 py-3.5 min-h-[200px]">
                  {reflectionNote.trim() || '（未記入）'}
                </p>
              ) : (
                <AutoResizeTextarea
                  id="reflection-note"
                  minRows={8}
                  value={reflectionNote}
                  onChange={(e) => setReflectionNote(e.target.value)}
                  onBlur={commitReflectionNow}
                  maxLength={BLUEPRINT_LIMITS.reflectionMax}
                  placeholder={coverFieldLabels.reflectionPlaceholder}
                  className="no-print min-h-[220px] w-full px-4 py-3.5 text-sm sm:text-base leading-8 bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                />
              )}
              <div className="hidden print:block whitespace-pre-wrap text-sm leading-8 text-[#1F1D1B] py-1 min-h-[180px]">
                {reflectionNote.trim() || '（未記入）'}
              </div>
            </div>

            {!isReadOnlyView && (
              <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="font-mono text-xs text-[#736D65] tabular-nums">
                  {reflectionNote.length} / {BLUEPRINT_LIMITS.reflectionMax}文字
                </span>
                <span className="text-xs text-[#736D65]">
                  {savedArea === 'reflection' ? (
                    <span className="inline-flex items-center gap-1 text-[#2E5A44] font-medium">
                      <Check className="w-3.5 h-3.5" />
                      自動保存しました
                    </span>
                  ) : reflectionDirty ? (
                    <span className="text-[#8B5A2B]">入力中…（自動保存）</span>
                  ) : (
                    '自動保存済み'
                  )}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
