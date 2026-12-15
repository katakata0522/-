import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { getTemplateModuleLabel, getTemplateSectionLabels } from '../data/templates';
import {
  ALL_MODULES,
  PACKING_CATEGORY_LABELS,
  type Booklet,
  type BookletModule,
  type BudgetScope,
  type PackingCategory,
  type PackingItem,
  type PrepUpdatePayload,
} from '../types/booklet';
import {
  BLUEPRINT_LIMITS,
  computeBudgetSummary,
  estimateCompanionCount,
  extractPhoneNumbers,
  formatBudgetLines,
  formatRoleLines,
  normalizeFullWidthNumbers,
  parseBudgetLines,
  parseRoleLines,
  serializeBudgetLines,
  serializeRoleLines,
} from '../utils/scheduleText';
import { AutoResizeTextarea } from './AutoResizeTextarea';

interface PrepViewProps {
  booklet: Booklet;
  packingItems: PackingItem[];
  readOnly?: boolean;
  travelDayMode?: boolean;
  onTogglePacking: (itemId: string) => void;
  onAddPacking: (label: string, category: PackingCategory) => void;
  onUpdatePacking?: (
    itemId: string,
    updates: { label: string; category: PackingCategory }
  ) => void;
  onDeletePacking: (itemId: string) => void;
  onResetPackingChecks?: () => void;
  onUpdatePrep: (updates: PrepUpdatePayload) => void;
  onUpdateModules: (modules: BookletModule[]) => void;
}

const PACKING_CATEGORIES: PackingCategory[] = ['essentials', 'clothes', 'gadgets', 'other'];

const QUICK_PACKING_PRESETS: Array<{ label: string; category: PackingCategory }> = [
  { label: 'モバイルバッテリー', category: 'gadgets' },
  { label: '折りたたみ傘', category: 'other' },
  { label: '充電器・ケーブル', category: 'gadgets' },
  { label: '常備薬・絆創膏', category: 'essentials' },
  { label: 'エコバッグ', category: 'other' },
  { label: '保険証のコピー', category: 'essentials' },
  { label: '羽織もの', category: 'clothes' },
];

export const PrepView: React.FC<PrepViewProps> = ({
  booklet,
  packingItems,
  readOnly = false,
  travelDayMode = false,
  onTogglePacking,
  onAddPacking,
  onUpdatePacking,
  onDeletePacking,
  onResetPackingChecks,
  onUpdatePrep,
  onUpdateModules,
}) => {
  const isEditable = !readOnly && !travelDayMode;
  const sectionLabels = getTemplateSectionLabels(booklet.templateId);

  const [newPackingLabel, setNewPackingLabel] = useState('');
  const [newPackingCategory, setNewPackingCategory] = useState<PackingCategory>('essentials');
  const [showUncheckedOnly, setShowUncheckedOnly] = useState(false);
  const [editingPackingId, setEditingPackingId] = useState<string | null>(null);
  const [editPackingLabel, setEditPackingLabel] = useState('');
  const [editPackingCategory, setEditPackingCategory] = useState<PackingCategory>('essentials');

  const [newRule, setNewRule] = useState('');
  const [showModuleConfig, setShowModuleConfig] = useState(false);

  const [lodgingDraft, setLodgingDraft] = useState(booklet.lodgingText);
  const [emergencyDraft, setEmergencyDraft] = useState(booklet.emergencyText);
  const [savedNotice, setSavedNotice] = useState<'lodging' | 'emergency' | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const latestRef = useRef({
    lodgingDraft,
    emergencyDraft,
    savedLodging: booklet.lodgingText,
    savedEmergency: booklet.emergencyText,
    rules: booklet.rules,
    rolesText: booklet.rolesText,
    budgetText: booklet.budgetText,
    readOnly,
    onUpdatePrep,
  });

  latestRef.current = {
    lodgingDraft,
    emergencyDraft,
    savedLodging: booklet.lodgingText,
    savedEmergency: booklet.emergencyText,
    rules: booklet.rules,
    rolesText: booklet.rolesText,
    budgetText: booklet.budgetText,
    readOnly,
    onUpdatePrep,
  };

  const [newMember, setNewMember] = useState('');
  const [newRole, setNewRole] = useState('');
  const [roleError, setRoleError] = useState<string | null>(null);

  const [newBudgetLabel, setNewBudgetLabel] = useState('');
  const [newBudgetAmount, setNewBudgetAmount] = useState('');
  const [newBudgetScope, setNewBudgetScope] = useState<BudgetScope>('per_person');
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [editingBudgetIdx, setEditingBudgetIdx] = useState<number | null>(null);
  const [editBudgetLabel, setEditBudgetLabel] = useState('');
  const [editBudgetAmount, setEditBudgetAmount] = useState('');
  const [editBudgetScope, setEditBudgetScope] = useState<BudgetScope>('per_person');
  const [splitCount, setSplitCount] = useState<number>(() =>
    estimateCompanionCount(booklet.companions)
  );

  useEffect(() => {
    setLodgingDraft(booklet.lodgingText);
  }, [booklet.id, booklet.lodgingText]);

  useEffect(() => {
    setEmergencyDraft(booklet.emergencyText);
  }, [booklet.id, booklet.emergencyText]);

  useEffect(() => {
    setSavedNotice(null);
    setEditingBudgetIdx(null);
    setEditingPackingId(null);
    setBudgetError(null);
    setSplitCount(estimateCompanionCount(booklet.companions));
  }, [booklet.id, booklet.companions]);

  useEffect(() => {
    if (!isEditable) {
      setShowModuleConfig(false);
      setEditingBudgetIdx(null);
      setEditingPackingId(null);
    }
  }, [isEditable]);

  // Flush any unsaved lodging/emergency drafts automatically on unmount (e.g. chapter switch)
  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      const cur = latestRef.current;
      if (cur.readOnly) return;
      const nextLodging = cur.lodgingDraft.trim().slice(0, BLUEPRINT_LIMITS.lodgingMax);
      const nextEmergency = cur.emergencyDraft.trim().slice(0, BLUEPRINT_LIMITS.emergencyMax);
      if (
        nextLodging !== cur.savedLodging.trim() ||
        nextEmergency !== cur.savedEmergency.trim()
      ) {
        cur.onUpdatePrep({
          rules: cur.rules,
          lodgingText: nextLodging,
          rolesText: cur.rolesText,
          budgetText: cur.budgetText,
          emergencyText: nextEmergency,
        });
      }
    };
  }, []);

  const flashSaved = (area: 'lodging' | 'emergency') => {
    setSavedNotice(area);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSavedNotice((curr) => (curr === area ? null : curr));
    }, 2200);
  };

  const lodgingDirty = lodgingDraft.trim() !== booklet.lodgingText.trim();
  const emergencyDirty = emergencyDraft.trim() !== booklet.emergencyText.trim();

  // Debounced auto-save for lodging memo (>= 1s to respect Firestore write budgets)
  useEffect(() => {
    if (readOnly || !lodgingDirty) return;
    const id = window.setTimeout(() => {
      const cur = latestRef.current;
      const nextLodging = cur.lodgingDraft.trim().slice(0, BLUEPRINT_LIMITS.lodgingMax);
      if (nextLodging === cur.savedLodging.trim()) return;
      cur.onUpdatePrep({
        rules: cur.rules,
        lodgingText: nextLodging,
        rolesText: cur.rolesText,
        budgetText: cur.budgetText,
        emergencyText: cur.savedEmergency,
      });
      flashSaved('lodging');
    }, 1000);
    return () => window.clearTimeout(id);
  }, [lodgingDraft, lodgingDirty, readOnly]);

  // Debounced auto-save for emergency memo (>= 1s to respect Firestore write budgets)
  useEffect(() => {
    if (readOnly || !emergencyDirty) return;
    const id = window.setTimeout(() => {
      const cur = latestRef.current;
      const nextEmergency = cur.emergencyDraft.trim().slice(0, BLUEPRINT_LIMITS.emergencyMax);
      if (nextEmergency === cur.savedEmergency.trim()) return;
      cur.onUpdatePrep({
        rules: cur.rules,
        lodgingText: cur.savedLodging,
        rolesText: cur.rolesText,
        budgetText: cur.budgetText,
        emergencyText: nextEmergency,
      });
      flashSaved('emergency');
    }, 1000);
    return () => window.clearTimeout(id);
  }, [emergencyDraft, emergencyDirty, readOnly]);

  const lodgingPhones = useMemo(() => extractPhoneNumbers(lodgingDraft), [lodgingDraft]);
  const emergencyPhones = useMemo(() => extractPhoneNumbers(emergencyDraft), [emergencyDraft]);

  const checkedCount = packingItems.filter((p) => p.checked).length;
  const totalCount = packingItems.length;
  const remainingCount = totalCount - checkedCount;
  const progressPct = totalCount === 0 ? 0 : Math.round((checkedCount / totalCount) * 100);

  const visiblePackingItems = useMemo(
    () => (showUncheckedOnly ? packingItems.filter((p) => !p.checked) : packingItems),
    [packingItems, showUncheckedOnly]
  );

  const groupedPacking = useMemo(() => {
    return PACKING_CATEGORIES.map((category) => ({
      category,
      label: PACKING_CATEGORY_LABELS[category],
      items: visiblePackingItems
        .filter((p) => p.category === category)
        .sort((a, b) => a.order - b.order),
    })).filter((g) => g.items.length > 0);
  }, [visiblePackingItems]);

  const remainingQuickPresets = useMemo(() => {
    const existingText = packingItems.map((p) => p.label).join(' ');
    return QUICK_PACKING_PRESETS.filter(
      (preset) => !existingText.includes(preset.label.split('・')[0])
    );
  }, [packingItems]);

  const roleEntries = useMemo(() => parseRoleLines(booklet.rolesText), [booklet.rolesText]);
  const budgetEntries = useMemo(() => parseBudgetLines(booklet.budgetText), [booklet.budgetText]);
  const budgetSummary = useMemo(
    () => computeBudgetSummary(budgetEntries, splitCount),
    [budgetEntries, splitCount]
  );

  const hasModule = (mod: BookletModule) => booklet.enabledModules.includes(mod);

  const toggleModule = (mod: BookletModule) => {
    const next = hasModule(mod)
      ? booklet.enabledModules.filter((m) => m !== mod)
      : [...booklet.enabledModules, mod];
    onUpdateModules(next);
  };

  const commitPrep = (partial: Partial<PrepUpdatePayload>) => {
    if (readOnly) return;
    onUpdatePrep({
      rules: partial.rules ?? booklet.rules,
      lodgingText: partial.lodgingText ?? booklet.lodgingText,
      rolesText: partial.rolesText ?? booklet.rolesText,
      budgetText: partial.budgetText ?? booklet.budgetText,
      emergencyText: partial.emergencyText ?? booklet.emergencyText,
    });
  };

  const handleAddPackingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPackingLabel.trim().slice(0, BLUEPRINT_LIMITS.packingLabelMax);
    if (!trimmed) return;
    onAddPacking(trimmed, newPackingCategory);
    setNewPackingLabel('');
  };

  const startEditPacking = (item: PackingItem) => {
    setEditingPackingId(item.id);
    setEditPackingLabel(item.label);
    setEditPackingCategory(item.category);
  };

  const handleSavePackingEdit = (itemId: string) => {
    const trimmed = editPackingLabel.trim().slice(0, BLUEPRINT_LIMITS.packingLabelMax);
    if (!trimmed || !onUpdatePacking) return;
    onUpdatePacking(itemId, { label: trimmed, category: editPackingCategory });
    setEditingPackingId(null);
  };

  const handleAddRuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newRule.trim().slice(0, BLUEPRINT_LIMITS.bookletRuleMaxLen);
    if (!trimmed || booklet.rules.length >= BLUEPRINT_LIMITS.bookletRulesMaxItems) return;
    commitPrep({ rules: [...booklet.rules, trimmed] });
    setNewRule('');
  };

  const handleRemoveRule = (index: number) => {
    commitPrep({ rules: booklet.rules.filter((_, i) => i !== index) });
  };

  const commitLodgingIfDirty = () => {
    if (readOnly) return;
    const nextLodging = lodgingDraft.trim().slice(0, BLUEPRINT_LIMITS.lodgingMax);
    if (nextLodging === booklet.lodgingText.trim()) return;
    commitPrep({ lodgingText: nextLodging });
    flashSaved('lodging');
  };

  const commitEmergencyIfDirty = () => {
    if (readOnly) return;
    const nextEmergency = emergencyDraft.trim().slice(0, BLUEPRINT_LIMITS.emergencyMax);
    if (nextEmergency === booklet.emergencyText.trim()) return;
    commitPrep({ emergencyText: nextEmergency });
    flashSaved('emergency');
  };

  const handleAddRoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const member = newMember.trim();
    const role = newRole.trim();
    if (!member) return;
    const nextEntries = [...roleEntries, { member, role }];
    if (serializeRoleLines(nextEntries).length > BLUEPRINT_LIMITS.rolesMax) {
      setRoleError('役割分担の文字数上限に達しています。不要な項目を削除してから追加してください。');
      return;
    }
    setRoleError(null);
    commitPrep({ rolesText: formatRoleLines(nextEntries) });
    setNewMember('');
    setNewRole('');
  };

  const handleRemoveRole = (index: number) => {
    setRoleError(null);
    const next = formatRoleLines(roleEntries.filter((_, i) => i !== index));
    commitPrep({ rolesText: next });
  };

  const handleAddBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newBudgetLabel.trim();
    const cleanedDigits = normalizeFullWidthNumbers(newBudgetAmount).replace(/[^\d]/g, '');
    const amount = cleanedDigits ? Number(cleanedDigits) : 0;
    if (!label) return;
    const nextEntries = [
      ...budgetEntries,
      {
        label,
        amount: Number.isFinite(amount) ? Math.max(0, amount) : 0,
        scope: newBudgetScope,
      },
    ];
    if (serializeBudgetLines(nextEntries).length > BLUEPRINT_LIMITS.budgetMax) {
      setBudgetError('予算メモの文字数上限に達しています。不要な項目を削除してから追加してください。');
      return;
    }
    setBudgetError(null);
    commitPrep({ budgetText: formatBudgetLines(nextEntries) });
    setNewBudgetLabel('');
    setNewBudgetAmount('');
  };

  const startEditBudget = (index: number) => {
    const entry = budgetEntries[index];
    if (!entry) return;
    setBudgetError(null);
    setEditingBudgetIdx(index);
    setEditBudgetLabel(entry.label);
    setEditBudgetAmount(String(entry.amount));
    setEditBudgetScope(entry.scope);
  };

  const handleSaveBudgetEdit = (index: number) => {
    const label = editBudgetLabel.trim();
    if (!label) {
      setBudgetError('項目名を入力してください。');
      return;
    }
    const cleanedDigits = normalizeFullWidthNumbers(editBudgetAmount).replace(/[^\d]/g, '');
    const amount = cleanedDigits ? Number(cleanedDigits) : 0;
    const nextEntries = budgetEntries.map((entry, idx) =>
      idx === index
        ? {
            label,
            amount: Number.isFinite(amount) ? Math.max(0, amount) : 0,
            scope: editBudgetScope,
          }
        : entry
    );
    if (serializeBudgetLines(nextEntries).length > BLUEPRINT_LIMITS.budgetMax) {
      setBudgetError('予算メモの文字数上限に達しています。項目名を短くしてください。');
      return;
    }
    setBudgetError(null);
    commitPrep({ budgetText: formatBudgetLines(nextEntries) });
    setEditingBudgetIdx(null);
  };

  const handleRemoveBudget = (index: number) => {
    setBudgetError(null);
    if (editingBudgetIdx === index) {
      setEditingBudgetIdx(null);
    }
    const next = formatBudgetLines(budgetEntries.filter((_, i) => i !== index));
    commitPrep({ budgetText: next });
  };

  const hasAnyRightModule =
    hasModule('lodging') || hasModule('roles') || hasModule('budget') || hasModule('emergency');

  return (
    <section
      aria-label="持ち物と準備・まとめ"
      className="paper-sheet border border-[#D8D1C4] rounded-md overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Page: Packing Checklist + Optional Trip Rules */}
        <div className="lg:col-span-6 p-5 sm:p-8 lg:p-10 lg:border-r lg:border-[#DFD8CA] space-y-8">
          {/* Packing Section */}
          <div>
            <div className="flex items-end justify-between gap-4 pb-4 border-b border-[#DFD8CA]">
              <div>
                <p className="font-mono text-xs tracking-widest text-[#6B655D]">02. 持ち物と準備</p>
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1D1B] mt-1">
                  持ち物リスト
                </h1>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono tabular-nums text-lg font-semibold text-[#2E5A44]">
                  {checkedCount} / {totalCount}
                </p>
                <div className="flex items-center justify-end gap-2 mt-0.5">
                  <p className="text-[11px] text-[#6B655D]">準備完了</p>
                  {checkedCount > 0 && !readOnly && onResetPackingChecks && (
                    <button
                      type="button"
                      onClick={onResetPackingChecks}
                      className="no-print inline-flex items-center gap-0.5 text-[11px] text-[#736D65] hover:text-[#1F1D1B] underline underline-offset-2 cursor-pointer"
                    >
                      <RotateCcw className="w-2.5 h-2.5" />
                      全解除
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="h-1 bg-[#EAE4D9] w-full mt-3 mb-3 overflow-hidden">
              <div
                className="h-full bg-[#2E5A44] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {checkedCount > 0 && remainingCount > 0 && (
              <div className="no-print flex items-center justify-between gap-2 mb-4 text-xs">
                <span className="text-[#57524B]">
                  あと <strong className="font-mono tabular-nums text-[#2E5A44]">{remainingCount}</strong> 点で準備完了
                </span>
                <button
                  type="button"
                  onClick={() => setShowUncheckedOnly((v) => !v)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-xs border transition-colors cursor-pointer whitespace-nowrap ${
                    showUncheckedOnly
                      ? 'bg-[#2E5A44] text-white border-[#2E5A44]'
                      : 'bg-[#F7F4EC] text-[#4A453E] border-[#D8D1C4] hover:border-[#2E5A44]'
                  }`}
                >
                  {showUncheckedOnly ? 'すべて表示に戻す' : `未準備のみ表示（${remainingCount}点）`}
                </button>
              </div>
            )}

            {isEditable && (
              <div className="no-print mb-6 space-y-2.5">
                <form
                  onSubmit={handleAddPackingSubmit}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    value={newPackingLabel}
                    onChange={(e) => setNewPackingLabel(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.packingLabelMax}
                    placeholder="持ち物を追加（例：折りたたみ傘）"
                    aria-label="新しい持ち物"
                    className="w-full sm:flex-1 min-w-0 px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                  />
                  <div className="flex gap-2 sm:contents">
                    <select
                      aria-label="持ち物の分類"
                      value={newPackingCategory}
                      onChange={(e) => setNewPackingCategory(e.target.value as PackingCategory)}
                      className="flex-1 sm:flex-none px-2.5 py-2 text-xs bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                    >
                      {PACKING_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {PACKING_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1 px-4 py-2 text-xs font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      追加
                    </button>
                  </div>
                </form>

                {remainingQuickPresets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B655D]">
                    <span className="shrink-0">定番を追加：</span>
                    {remainingQuickPresets.slice(0, 5).map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onAddPacking(preset.label, preset.category)}
                        className="px-2 py-0.5 text-[11px] text-[#2F2C28] bg-[#F4F0E6] border border-[#DDD6C9] rounded-xs hover:border-[#2E5A44] hover:text-[#2E5A44] transition-colors cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {groupedPacking.length === 0 ? (
              <div className="text-sm text-[#736D65] py-6 border-y border-dashed border-[#DFD8CA] text-center space-y-2">
                <p>
                  {showUncheckedOnly && totalCount > 0
                    ? 'すべての持ち物が準備完了になりました！'
                    : `持ち物がまだ登録されていません。${isEditable ? '上の欄から追加できます。' : ''}`}
                </p>
                {showUncheckedOnly && (
                  <button
                    type="button"
                    onClick={() => setShowUncheckedOnly(false)}
                    className="text-xs font-medium text-[#2E5A44] underline underline-offset-4 cursor-pointer"
                  >
                    すべての持ち物を表示
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {groupedPacking.map((group) => (
                  <div key={group.category}>
                    <h2 className="text-xs font-medium tracking-wider text-[#6B655D] pb-1.5 border-b border-[#EAE4D9] mb-2">
                      {group.label}
                    </h2>
                    <ul className="divide-y divide-[#F0EBE1]">
                      {group.items.map((item) => {
                        const isEditingItem = isEditable && editingPackingId === item.id;
                        return (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2.5 py-2 group"
                          >
                            {isEditingItem ? (
                              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full">
                                <input
                                  type="text"
                                  value={editPackingLabel}
                                  onChange={(e) => setEditPackingLabel(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSavePackingEdit(item.id);
                                    } else if (e.key === 'Escape') {
                                      setEditingPackingId(null);
                                    }
                                  }}
                                  maxLength={BLUEPRINT_LIMITS.packingLabelMax}
                                  aria-label="持ち物名を編集"
                                  className="flex-1 min-w-[120px] px-2.5 py-1 text-sm bg-white border border-[#2E5A44] rounded-sm focus:outline-none"
                                />
                                <select
                                  aria-label="持ち物の分類を編集"
                                  value={editPackingCategory}
                                  onChange={(e) =>
                                    setEditPackingCategory(e.target.value as PackingCategory)
                                  }
                                  className="px-2 py-1 text-xs bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                                >
                                  {PACKING_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {PACKING_CATEGORY_LABELS[cat]}
                                    </option>
                                  ))}
                                </select>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleSavePackingEdit(item.id)}
                                    aria-label="持ち物の変更を保存"
                                    className="p-1.5 text-white bg-[#2E5A44] hover:bg-[#234735] rounded-sm cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPackingId(null)}
                                    aria-label="持ち物の編集をキャンセル"
                                    className="p-1.5 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={item.checked}
                                    disabled={readOnly}
                                    onChange={() => onTogglePacking(item.id)}
                                    className="w-4 h-4 accent-[#2E5A44] rounded-none shrink-0 cursor-pointer disabled:cursor-default"
                                  />
                                  <span
                                    className={`text-sm leading-snug ${
                                      item.checked
                                        ? 'line-through text-[#9A9389]'
                                        : 'text-[#1F1D1B]'
                                    }`}
                                  >
                                    {item.label}
                                  </span>
                                </label>
                                {isEditable && (
                                  <div className="no-print flex items-center gap-0.5 shrink-0">
                                    {onUpdatePacking && (
                                      <button
                                        type="button"
                                        onClick={() => startEditPacking(item)}
                                        aria-label={`${item.label}を編集`}
                                        className="p-1 text-[#A7A095] hover:text-[#2E5A44] transition-colors cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => onDeletePacking(item.id)}
                                      aria-label={`${item.label}を削除`}
                                      className="p-1 text-[#A7A095] hover:text-[#B84A27] transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Optional Trip Rules on Left Page */}
          {hasModule('rules') && (
            <div className="pt-6 border-t border-[#DFD8CA]">
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <h2 className="font-serif text-lg font-semibold text-[#1F1D1B]">
                  {sectionLabels.rulesHeading}
                </h2>
                <span className="font-mono text-xs text-[#736D65] tabular-nums">
                  {booklet.rules.length} / {BLUEPRINT_LIMITS.bookletRulesMaxItems}
                </span>
              </div>

              {booklet.rules.length > 0 ? (
                <ol className="space-y-2 mb-4">
                  {booklet.rules.map((rule, idx) => (
                    <li
                      key={`${rule}-${idx}`}
                      className="flex items-start justify-between gap-3 py-1.5 border-b border-[#EFEAE0]"
                    >
                      <div className="flex items-baseline gap-2.5 text-sm text-[#2F2C28]">
                        <span className="font-mono text-xs text-[#2E5A44] tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="leading-relaxed">{rule}</span>
                      </div>
                      {isEditable && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRule(idx)}
                          aria-label={`ルール「${rule}」を削除`}
                          className="no-print p-1 text-[#A7A095] hover:text-[#B84A27] shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-[#736D65] mb-3">
                  この旅で大切にしたいきまりや楽しみ方を書き留めます。
                </p>
              )}

              {isEditable && booklet.rules.length < BLUEPRINT_LIMITS.bookletRulesMaxItems && (
                <form onSubmit={handleAddRuleSubmit} className="no-print flex gap-2">
                  <input
                    type="text"
                    value={newRule}
                    onChange={(e) => setNewRule(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.bookletRuleMaxLen}
                    placeholder="旅のルールを追加…"
                    aria-label="新しい旅のルール"
                    className="flex-1 px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 text-xs font-medium bg-[#1F1D1B] text-[#FBF9F4] rounded-sm hover:bg-[#35322E] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    追加
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Right Page: Structured Optional Modules */}
        <div className="lg:col-span-6 p-5 sm:p-8 lg:p-10 bg-[#F9F6EF] flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DFD8CA]">
              <div>
                <p className="text-xs tracking-widest text-[#6B655D]">旅のしおり・まとめ</p>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1D1B] mt-1">
                  旅のまとめ・事前メモ
                </h2>
              </div>
              {isEditable && (
                <button
                  type="button"
                  onClick={() => setShowModuleConfig((v) => !v)}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2F2C28] bg-white border border-[#D4CCC0] rounded-sm hover:border-[#1F1D1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  項目のON/OFF
                </button>
              )}
            </div>

            {isEditable && showModuleConfig && (
              <div className="no-print mt-4 p-4 bg-white border border-[#D4CCC0] rounded-sm space-y-2">
                <p className="text-xs font-medium text-[#1F1D1B]">
                  このしおりに表示する準備項目
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {ALL_MODULES.map((mod) => {
                    const active = hasModule(mod);
                    return (
                      <label
                        key={mod}
                        className="flex items-start gap-2.5 p-2 border border-[#EAE4D9] rounded-sm hover:border-[#C5BCB0] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleModule(mod)}
                          className="mt-0.5 w-3.5 h-3.5 accent-[#2E5A44] shrink-0 cursor-pointer"
                        />
                        <span className="text-xs text-[#2F2C28] leading-snug">
                          {getTemplateModuleLabel(booklet.templateId, mod)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {!hasAnyRightModule ? (
              <div className="mt-8 p-6 bg-[#FBF9F4] border border-dashed border-[#D4CCC0] rounded-sm text-center space-y-2">
                <p className="font-serif text-base text-[#1F1D1B]">
                  追加のまとめ項目は現在オフになっています
                </p>
                <p className="text-xs text-[#6B655D] leading-relaxed">
                  宿泊先情報・役割分担・旅の予算・緊急メモが必要なときは、右上の「項目のON/OFF」からいつでも追加できます。
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#DFD8CA]">
                {/* Lodging Module */}
                {hasModule('lodging') && (
                  <div className="py-6 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="prep-lodging"
                        className="font-serif text-base font-semibold text-[#1F1D1B]"
                      >
                        {sectionLabels.lodgingHeading}
                      </label>
                      {isEditable && (
                        <span className="no-print text-xs text-[#736D65]">
                          {savedNotice === 'lodging' ? (
                            <span className="inline-flex items-center gap-1 text-[#2E5A44]">
                              <Check className="w-3.5 h-3.5" />
                              自動保存しました
                            </span>
                          ) : lodgingDirty ? (
                            <span className="text-[#8B5A2B]">入力中…（自動保存）</span>
                          ) : (
                            '自動保存済み'
                          )}
                        </span>
                      )}
                    </div>
                    {!isEditable ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1F1D1B] bg-white border border-[#E6E0D5] rounded-sm px-3.5 py-2.5">
                        {lodgingDraft.trim() || '（未記入）'}
                      </p>
                    ) : (
                      <AutoResizeTextarea
                        id="prep-lodging"
                        minRows={3}
                        value={lodgingDraft}
                        onChange={(e) => setLodgingDraft(e.target.value)}
                        onBlur={commitLodgingIfDirty}
                        maxLength={BLUEPRINT_LIMITS.lodgingMax}
                        placeholder="ホテル・旅館名、住所、チェックイン／アウト時刻、予約番号など"
                        className="no-print w-full px-3 py-2.5 text-sm leading-relaxed bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                      />
                    )}
                    {lodgingPhones.length > 0 && (
                      <div className="no-print flex flex-wrap gap-2">
                        {lodgingPhones.map((phone) => (
                          <a
                            key={phone}
                            href={`tel:${phone}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono text-[#2E5A44] bg-white border border-[#C8C0B2] rounded-sm hover:border-[#2E5A44] transition-colors"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            {phone} に電話
                          </a>
                        ))}
                      </div>
                    )}
                    <div className="hidden print:block whitespace-pre-wrap text-sm leading-relaxed text-[#1F1D1B] py-1">
                      {lodgingDraft.trim() || '（未記入）'}
                    </div>
                  </div>
                )}

                {/* Roles Module */}
                {hasModule('roles') && (
                  <div className="py-6 space-y-3">
                    <h3 className="font-serif text-base font-semibold text-[#1F1D1B]">
                      {sectionLabels.rolesHeading}
                    </h3>

                    {roleEntries.length > 0 ? (
                      <ul className="border-t border-[#EAE4D9] divide-y divide-[#EAE4D9] bg-white">
                        {roleEntries.map((entry, idx) => (
                          <li
                            key={`${entry.member}-${idx}`}
                            className="flex items-start justify-between gap-3 px-3 py-2 text-sm"
                          >
                            <div className="flex items-baseline gap-3 min-w-0 flex-1">
                              <span className="font-medium text-[#1F1D1B] shrink-0">
                                {entry.member}
                              </span>
                              <span className="text-[#57524B] break-words leading-snug">
                                {entry.role || '役割未設定'}
                              </span>
                            </div>
                            {isEditable && (
                              <button
                                type="button"
                                onClick={() => handleRemoveRole(idx)}
                                aria-label={`${entry.member}の担当を削除`}
                                className="no-print p-1 text-[#A7A095] hover:text-[#B84A27] shrink-0 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#736D65]">
                        計画・予約・会計・運転など、メンバーごとの役割を整理できます。
                      </p>
                    )}

                    {roleError && (
                      <p
                        role="alert"
                        className="text-xs text-[#B84A27] bg-[#FDF2EE] px-3 py-1.5 rounded-sm"
                      >
                        {roleError}
                      </p>
                    )}

                    {isEditable && (
                      <form
                        onSubmit={handleAddRoleSubmit}
                        className="no-print grid grid-cols-1 sm:grid-cols-12 gap-2"
                      >
                        <input
                          type="text"
                          value={newMember}
                          onChange={(e) => setNewMember(e.target.value)}
                          placeholder="名前"
                          aria-label="メンバーの名前"
                          className="sm:col-span-4 px-3 py-1.5 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                        />
                        <input
                          type="text"
                          value={newRole}
                          onChange={(e) => setNewRole(e.target.value)}
                          placeholder="役割・担当（例：会計・予約）"
                          aria-label="担当・役割"
                          className="sm:col-span-6 px-3 py-1.5 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                        />
                        <button
                          type="submit"
                          className="sm:col-span-2 px-3 py-1.5 text-xs font-medium bg-[#1F1D1B] text-[#FBF9F4] rounded-sm hover:bg-[#35322E] whitespace-nowrap cursor-pointer"
                        >
                          追加
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* Budget Module */}
                {hasModule('budget') && (
                  <div className="py-6 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-serif text-base font-semibold text-[#1F1D1B]">
                        {sectionLabels.budgetHeading}
                      </h3>
                      <div className="text-right">
                        <p
                          data-testid="budget-per-person-total"
                          className="font-mono tabular-nums text-base font-semibold text-[#2E5A44]"
                        >
                          1人あたり ¥{budgetSummary.perPersonTotal.toLocaleString('ja-JP')}
                        </p>
                        {splitCount > 1 && budgetSummary.grandTotal > 0 && (
                          <p className="font-mono tabular-nums text-[11px] text-[#57524B]">
                            {splitCount}人合計 ¥{budgetSummary.grandTotal.toLocaleString('ja-JP')}
                            {budgetSummary.sharedTotal > 0
                              ? `（うち割り勘 ¥${budgetSummary.sharedTotal.toLocaleString('ja-JP')}）`
                              : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    {budgetEntries.length > 0 && (
                      <div className="no-print flex flex-wrap items-center justify-between gap-2 text-xs text-[#57524B]">
                        <span className="text-[11px] text-[#736D65]">
                          「1人分」はそのまま、「割り勘」は人数で割って1人あたりを計算します
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <label htmlFor="prep-budget-split">人数</label>
                          <select
                            id="prep-budget-split"
                            aria-label="割り勘人数"
                            value={splitCount}
                            onChange={(e) => setSplitCount(Number(e.target.value))}
                            className="px-2 py-1 text-xs font-mono bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                          >
                            {Array.from(
                              new Set([
                                1,
                                2,
                                3,
                                4,
                                5,
                                6,
                                7,
                                8,
                                9,
                                10,
                                12,
                                15,
                                20,
                                25,
                                30,
                                40,
                                splitCount,
                              ])
                            )
                              .sort((a, b) => a - b)
                              .map((count) => (
                                <option key={count} value={count}>
                                  {count}人
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {budgetEntries.length > 0 ? (
                      <ul className="border-y border-[#DFD8CA] divide-y divide-[#EFEAE0] bg-white">
                        {budgetEntries.map((entry, idx) => {
                          const isEditingRow = isEditable && editingBudgetIdx === idx;
                          return (
                            <li key={`${entry.label}-${idx}`} className="px-3 py-2 text-sm">
                              {isEditingRow ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    value={editBudgetLabel}
                                    onChange={(e) => setEditBudgetLabel(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSaveBudgetEdit(idx);
                                      } else if (e.key === 'Escape') {
                                        setEditingBudgetIdx(null);
                                      }
                                    }}
                                    aria-label="予算項目名を編集"
                                    className="flex-1 min-w-[110px] px-2 py-1 text-xs bg-white border border-[#2E5A44] rounded-sm focus:outline-none"
                                  />
                                  <select
                                    value={editBudgetScope}
                                    onChange={(e) =>
                                      setEditBudgetScope(e.target.value as BudgetScope)
                                    }
                                    aria-label="予算の区分を編集"
                                    className="px-2 py-1 text-xs bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                                  >
                                    <option value="per_person">1人分</option>
                                    <option value="shared">割り勘（全員）</option>
                                  </select>
                                  <input
                                    type="number"
                                    min={0}
                                    step={100}
                                    value={editBudgetAmount}
                                    onChange={(e) => setEditBudgetAmount(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSaveBudgetEdit(idx);
                                      } else if (e.key === 'Escape') {
                                        setEditingBudgetIdx(null);
                                      }
                                    }}
                                    aria-label="予算金額を編集"
                                    className="w-24 px-2 py-1 text-xs font-mono tabular-nums bg-white border border-[#2E5A44] rounded-sm focus:outline-none"
                                  />
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleSaveBudgetEdit(idx)}
                                      aria-label="予算の変更を保存"
                                      className="p-1.5 text-white bg-[#2E5A44] hover:bg-[#234735] rounded-sm cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingBudgetIdx(null)}
                                      aria-label="予算の編集をキャンセル"
                                      className="p-1.5 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-[#1F1D1B] truncate print:whitespace-normal">
                                      {entry.label}
                                    </span>
                                    <span
                                      className={`text-[10px] px-1.5 py-0.5 rounded-xs shrink-0 ${
                                        entry.scope === 'shared'
                                          ? 'bg-[#EEF4F0] text-[#1F4D36] border border-[#C6DBC9]'
                                          : 'bg-[#F4F0E6] text-[#6B655D]'
                                      }`}
                                    >
                                      {entry.scope === 'shared' ? '割り勘' : '1人分'}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="font-mono tabular-nums text-[#2F2C28]">
                                      ¥{entry.amount.toLocaleString('ja-JP')}
                                    </span>
                                    {isEditable && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => startEditBudget(idx)}
                                          aria-label={`予算項目「${entry.label}」を編集`}
                                          className="no-print p-1 text-[#8B8376] hover:text-[#2E5A44] cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveBudget(idx)}
                                          aria-label={`予算項目「${entry.label}」を削除`}
                                          className="no-print p-1 text-[#A7A095] hover:text-[#B84A27] cursor-pointer"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#736D65]">
                        交通費・ごはん・レンタカーなどの予算を入れると1人あたりの目安を自動計算します。
                      </p>
                    )}

                    {budgetError && (
                      <p
                        role="alert"
                        className="text-xs text-[#B84A27] bg-[#FDF2EE] px-3 py-1.5 rounded-sm"
                      >
                        {budgetError}
                      </p>
                    )}

                    {isEditable && (
                      <form
                        onSubmit={handleAddBudgetSubmit}
                        className="no-print flex flex-col sm:flex-row gap-2"
                      >
                        <input
                          type="text"
                          value={newBudgetLabel}
                          onChange={(e) => setNewBudgetLabel(e.target.value)}
                          placeholder="項目（例：レンタカー）"
                          aria-label="予算の項目"
                          className="w-full sm:flex-1 min-w-0 px-3 py-1.5 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                        />
                        <div className="flex gap-2 sm:contents">
                          <select
                            aria-label="予算の区分"
                            value={newBudgetScope}
                            onChange={(e) => setNewBudgetScope(e.target.value as BudgetScope)}
                            className="px-2 py-1.5 text-xs bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                          >
                            <option value="per_person">1人分</option>
                            <option value="shared">割り勘</option>
                          </select>
                          <input
                            type="number"
                            min={0}
                            step={100}
                            value={newBudgetAmount}
                            onChange={(e) => setNewBudgetAmount(e.target.value)}
                            placeholder="金額（円）"
                            aria-label="予算の金額"
                            className="flex-1 sm:w-28 sm:flex-none px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                          />
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 text-xs font-medium bg-[#1F1D1B] text-[#FBF9F4] rounded-sm hover:bg-[#35322E] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            追加
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {/* Emergency / Reservation / Rainy-Day Module */}
                {hasModule('emergency') && (
                  <div className="py-6 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="prep-emergency"
                        className="font-serif text-base font-semibold text-[#1F1D1B]"
                      >
                        {sectionLabels.emergencyHeading}
                      </label>
                      {isEditable && (
                        <span className="no-print text-xs text-[#736D65]">
                          {savedNotice === 'emergency' ? (
                            <span className="inline-flex items-center gap-1 text-[#2E5A44]">
                              <Check className="w-3.5 h-3.5" />
                              自動保存しました
                            </span>
                          ) : emergencyDirty ? (
                            <span className="text-[#8B5A2B]">入力中…（自動保存）</span>
                          ) : (
                            '自動保存済み'
                          )}
                        </span>
                      )}
                    </div>
                    {!isEditable ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1F1D1B] bg-white border border-[#E6E0D5] rounded-sm px-3.5 py-2.5">
                        {emergencyDraft.trim() || '（未記入）'}
                      </p>
                    ) : (
                      <AutoResizeTextarea
                        id="prep-emergency"
                        minRows={3}
                        value={emergencyDraft}
                        onChange={(e) => setEmergencyDraft(e.target.value)}
                        onBlur={commitEmergencyIfDirty}
                        maxLength={BLUEPRINT_LIMITS.emergencyMax}
                        placeholder="集合場所、はぐれた時の連絡先、予約番号、雨天時の代替スポットなど"
                        className="no-print w-full px-3 py-2.5 text-sm leading-relaxed bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
                      />
                    )}
                    {emergencyPhones.length > 0 && (
                      <div className="no-print flex flex-wrap gap-2">
                        {emergencyPhones.map((phone) => (
                          <a
                            key={phone}
                            href={`tel:${phone}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono text-[#2E5A44] bg-white border border-[#C8C0B2] rounded-sm hover:border-[#2E5A44] transition-colors"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            {phone} に電話
                          </a>
                        ))}
                      </div>
                    )}
                    <div className="hidden print:block whitespace-pre-wrap text-sm leading-relaxed text-[#1F1D1B] py-1">
                      {emergencyDraft.trim() || '（未記入）'}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
