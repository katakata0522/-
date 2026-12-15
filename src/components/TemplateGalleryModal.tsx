import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import {
  BOOKLET_TEMPLATES,
  getTemplateById,
  getTemplateCoverFieldLabels,
  getTemplateModuleLabel,
} from '../data/templates';
import { useDialogBehavior } from '../hooks/useDialogBehavior';
import {
  ALL_MODULES,
  COVER_PRESET_META,
  type BookletModule,
  type CreateFromTemplatePayload,
  type TemplateId,
} from '../types/booklet';
import { BLUEPRINT_LIMITS } from '../utils/scheduleText';
import { TemplateCoverSheet } from './TemplateCoverSheet';

type WizardStep = 1 | 2;

interface TemplateGalleryModalProps {
  open: boolean;
  initialTemplateId?: TemplateId;
  onClose: () => void;
  onCreateFromTemplate: (payload: CreateFromTemplatePayload) => void;
  onOpenShowcase?: (templateId: TemplateId) => void;
}

export const TemplateGalleryModal: React.FC<TemplateGalleryModalProps> = ({
  open,
  initialTemplateId = 'ensoku',
  onClose,
  onCreateFromTemplate,
  onOpenShowcase,
}) => {
  const [step, setStep] = useState<WizardStep>(1);
  const [selectedId, setSelectedId] = useState<TemplateId>(initialTemplateId);
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [enabledModules, setEnabledModules] = useState<BookletModule[]>(
    getTemplateById(initialTemplateId).defaultModules
  );
  const [startBlank, setStartBlank] = useState(false);
  const [showAdvancedModules, setShowAdvancedModules] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const selectedTemplate = getTemplateById(selectedId);
  const fieldLabels = getTemplateCoverFieldLabels(selectedId);

  useDialogBehavior(open, onClose, dialogRef);

  // Reset wizard state cleanly whenever opened
  useEffect(() => {
    if (!open) return;
    const defaultTpl = getTemplateById(initialTemplateId);
    setStep(1);
    setSelectedId(defaultTpl.id);
    setTitle('');
    setDestination('');
    setDateRange('');
    setOwnerName('');
    setEnabledModules([...defaultTpl.defaultModules]);
    setStartBlank(false);
    setShowAdvancedModules(false);
  }, [open, initialTemplateId]);

  const handleSelectTemplate = (id: TemplateId) => {
    setSelectedId(id);
    const tpl = getTemplateById(id);
    setEnabledModules([...tpl.defaultModules]);
  };

  if (!open) return null;

  const toggleModule = (mod: BookletModule) => {
    setEnabledModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 2) return;
    const trimmedDest = destination.trim();
    const resolvedTitle = title.trim()
      ? title.trim()
      : startBlank
        ? trimmedDest
          ? `${trimmedDest}のしおり`
          : '新しい旅のしおり'
        : selectedTemplate.sample.title;
    onCreateFromTemplate({
      templateId: selectedTemplate.id,
      title: resolvedTitle,
      destination: trimmedDest || (startBlank ? '' : selectedTemplate.sample.destination),
      dateRange: dateRange.trim() || (startBlank ? '' : selectedTemplate.sample.dateRange),
      ownerName: ownerName.trim() || (startBlank ? '' : selectedTemplate.sample.ownerName),
      enabledModules,
      startBlank,
    });
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="新しくしおりをつくる"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-testid="new-booklet-wizard"
        className="w-full max-w-3xl max-h-[90vh] paper-sheet border border-[#D4CCC0] rounded-md shadow-2xl overflow-hidden flex flex-col focus:outline-none"
      >
        {/* Compact Header with Clear 1/2 -> 2/2 Step Progression */}
        <div className="px-5 sm:px-7 py-4 bg-[#F4F0E6] border-b border-[#DDD6C9] flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#6B655D]">
              <span className="font-mono font-semibold text-[#2E5A44] tabular-nums">
                {step} / 2
              </span>
              <span aria-hidden="true">·</span>
              <span>{step === 1 ? '型を選ぶ' : '基本情報を入力'}</span>
            </div>
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1D1B] mt-0.5">
              {step === 1 ? 'どんな旅のしおりにしますか？' : 'タイトルと日程を決める'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="p-2 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Page 1 of 2: Clean 3x2 Visual Template Picker (Zero Overwhelming Scroll) */}
        {step === 1 && (
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-7 sm:py-5 bg-[#FBF9F4]">
            <div
              className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4"
              role="radiogroup"
              aria-label="しおりの型を選択"
            >
              {BOOKLET_TEMPLATES.map((tpl) => {
                const active = tpl.id === selectedId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleSelectTemplate(tpl.id)}
                    onDoubleClick={() => {
                      handleSelectTemplate(tpl.id);
                      setStep(2);
                    }}
                    className={`group text-left p-2 sm:p-2.5 rounded-sm border transition-all cursor-pointer flex flex-col gap-2 ${
                      active
                        ? 'bg-white border-[#2E5A44] ring-1 ring-[#2E5A44] shadow-xs'
                        : 'bg-[#F6F3EB] border-[#DFD8CA] hover:border-[#B6AD9E] hover:bg-[#FBF9F4]'
                    }`}
                  >
                    <div className="w-full max-w-[165px] mx-auto">
                      <TemplateCoverSheet templateId={tpl.id} size="card" />
                    </div>

                    <div className="min-w-0 px-0.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <p className="font-serif text-xs sm:text-sm font-semibold text-[#1F1D1B] truncate">
                          {tpl.shortName}
                        </p>
                        {active ? (
                          <span
                            aria-hidden="true"
                            className="w-4 h-4 rounded-full bg-[#2E5A44] text-white flex items-center justify-center shrink-0"
                          >
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        ) : tpl.isOriginal ? (
                          <span className="text-[10px] font-medium text-[#8B5A2B] whitespace-nowrap shrink-0">
                            独自
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-[#6B655D] mt-0.5 truncate">
                        {tpl.defaultDays === 1
                          ? '日帰り目安'
                          : `${tpl.defaultDays - 1}泊${tpl.defaultDays}日目安`}{' '}
                        · 予定{tpl.sample.schedule.length}件入り
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Page 2 of 2: Clean Focused Setup Form */}
        {step === 2 && (
          <form
            id="template-create-form"
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto p-5 sm:p-7 bg-[#FBF9F4] space-y-6"
          >
            {/* Selected Template Compact Summary Strip */}
            <div className="flex items-center justify-between gap-3 p-3 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 aspect-[4/3] rounded-xs overflow-hidden border border-[#D4CCC0] bg-white shrink-0">
                  <img
                    src={COVER_PRESET_META[selectedTemplate.coverPreset].imagePath}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-serif text-sm font-semibold text-[#1F1D1B] truncate">
                    {selectedTemplate.name}
                  </p>
                  <p className="text-xs text-[#6B655D] truncate">
                    {selectedTemplate.categoryTag} · 目安{selectedTemplate.defaultDays}日間
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs font-medium text-[#2E5A44] hover:text-[#1D3E2D] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                型を変える
              </button>
            </div>

            {/* Clean Essential Inputs (all optional — editable anytime on cover) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tpl-title" className="block text-xs text-[#57524B] mb-1.5">
                  しおりのタイトル
                </label>
                <input
                  id="tpl-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.bookletTitleMax}
                  placeholder={
                    startBlank
                      ? destination.trim()
                        ? `${destination.trim()}のしおり`
                        : '新しい旅のしおり'
                      : selectedTemplate.sample.title
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                />
              </div>

              <div>
                <label htmlFor="tpl-dest" className="block text-xs text-[#57524B] mb-1.5">
                  {fieldLabels.destination}
                </label>
                <input
                  id="tpl-dest"
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.bookletDestinationMax}
                  placeholder={selectedTemplate.sample.destination}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                />
              </div>

              <div>
                <label htmlFor="tpl-date" className="block text-xs text-[#57524B] mb-1.5">
                  {fieldLabels.dateRange}
                </label>
                <input
                  id="tpl-date"
                  type="text"
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.bookletDateRangeMax}
                  placeholder={selectedTemplate.sample.dateRange}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                />
              </div>

              <div>
                <label htmlFor="tpl-owner" className="block text-xs text-[#57524B] mb-1.5">
                  {fieldLabels.ownerName}（任意）
                </label>
                <input
                  id="tpl-owner"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.bookletOwnerNameMax}
                  placeholder={fieldLabels.ownerPlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                />
              </div>
            </div>

            {/* Clean Sample vs Blank Toggle */}
            <div className="pt-2 border-t border-[#E6E0D5] flex flex-wrap items-center gap-5 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#1F1D1B]">
                <input
                  type="radio"
                  name="template-fill-mode"
                  checked={!startBlank}
                  onChange={() => setStartBlank(false)}
                  className="accent-[#2E5A44]"
                />
                <span>サンプル入りで始める</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#1F1D1B]">
                <input
                  type="radio"
                  name="template-fill-mode"
                  checked={startBlank}
                  onChange={() => setStartBlank(true)}
                  className="accent-[#2E5A44]"
                />
                <span>白紙から始める</span>
              </label>
            </div>

            {/* Optional Advanced Disclosure: Module Toggles (collapsed by default) */}
            <div className="pt-1">
              <button
                type="button"
                aria-expanded={showAdvancedModules}
                onClick={() => setShowAdvancedModules((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>含める項目を細かく調整する（任意）</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showAdvancedModules ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showAdvancedModules && (
                <div className="mt-3 p-3.5 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm flex flex-wrap gap-3">
                  {ALL_MODULES.map((mod) => {
                    const checked = enabledModules.includes(mod);
                    return (
                      <label
                        key={mod}
                        className="inline-flex items-center gap-1.5 text-xs text-[#1F1D1B] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleModule(mod)}
                          className="accent-[#2E5A44]"
                        />
                        <span>{getTemplateModuleLabel(selectedTemplate.id, mod)}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </form>
        )}

        {/* Calm Paged Footer */}
        <div className="px-5 sm:px-7 py-3.5 bg-[#F4F0E6] border-t border-[#DDD6C9] flex items-center justify-between gap-3 shrink-0">
          {step === 1 ? (
            <>
              <div>
                {onOpenShowcase ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenShowcase(selectedTemplate.id);
                    }}
                    className="text-xs text-[#57524B] hover:text-[#2E5A44] underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    完成見本を見てみる
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-xs text-[#57524B] hover:text-[#1F1D1B] cursor-pointer"
                  >
                    キャンセル
                  </button>
                )}
              </div>

              <button
                key="wizard-next-btn"
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer whitespace-nowrap"
              >
                次へ進む
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                key="wizard-back-btn"
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm text-[#57524B] hover:text-[#1F1D1B] cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                前に戻る
              </button>

              <button
                key="wizard-submit-btn"
                type="submit"
                form="template-create-form"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                しおりを作る
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
