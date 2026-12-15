import {
  MODULE_META,
  SPOT_CATEGORY_LABELS,
  type BookletBundle,
  type BudgetScope,
  type KeywordNote,
  type ScheduleItem,
} from '../types/booklet';

export interface TextSegment {
  type: 'text' | 'keyword';
  text: string;
  note?: KeywordNote;
}

export interface BudgetEntry {
  label: string;
  amount: number;
  scope: BudgetScope;
}

export interface BudgetSummary {
  individualTotal: number;
  sharedTotal: number;
  perPersonTotal: number;
  grandTotal: number;
  hasShared: boolean;
  splitCount: number;
}

export interface RoleEntry {
  member: string;
  role: string;
}

export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]{1,128}$/,
  bookletTitleMax: 80,
  bookletSubtitleMax: 120,
  bookletDestinationMax: 80,
  bookletDateRangeMax: 60,
  bookletCompanionsMax: 100,
  bookletOwnerNameMax: 60,
  bookletOwnerRoleMax: 60,
  bookletGoalsMaxItems: 6,
  bookletRulesMaxItems: 12,
  bookletRuleMaxLen: 120,
  lodgingMax: 500,
  rolesMax: 400,
  budgetMax: 500,
  emergencyMax: 500,
  returnMemoMax: 300,
  reflectionMax: 1500,
  dayMin: 1,
  dayMax: 14,
  timeMax: 16,
  itemTitleMax: 80,
  itemDescMax: 500,
  addressMax: 160,
  accessMax: 200,
  hoursMax: 100,
  spotBudgetMax: 60,
  spotBackupMax: 300,
  urlMax: 300,
  memoMax: 1000,
  keywordMax: 60,
  packingLabelMax: 80,
} as const;

export function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidEntityId(id: string): boolean {
  return BLUEPRINT_LIMITS.idPattern.test(id);
}

export function generateEntityId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'doc';
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${safePrefix}_${stamp}_${rand}`;
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildGoogleMapsUrl(query: string): string | null {
  const trimmed = query.trim();
  if (!trimmed) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

export function normalizeFullWidthNumbers(input: string): string {
  return input
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/：/g, ':')
    .replace(/[－ー―‐]/g, '-');
}

export function extractPhoneNumbers(text: string): string[] {
  if (!text.trim()) return [];
  const normalized = normalizeFullWidthNumbers(text);
  const matches = normalized.match(/\b0\d{1,4}-\d{1,4}-\d{3,4}\b/g);
  if (!matches) return [];
  return Array.from(new Set(matches));
}

export function parseTimeToMinutes(timeStr: string): number {
  const normalized = normalizeFullWidthNumbers(timeStr).trim();
  const match = normalized.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || hours > 29 || minutes > 59) {
    return Number.MAX_SAFE_INTEGER;
  }
  return hours * 60 + minutes;
}

export function sortScheduleItems(items: ScheduleItem[]): ScheduleItem[] {
  return [...items].sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    const timeDiff = parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time);
    if (timeDiff !== 0) return timeDiff;
    return a.order - b.order;
  });
}

export function canMoveScheduleItem(
  sortedDayItems: ScheduleItem[],
  index: number,
  direction: 'up' | 'down'
): boolean {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= sortedDayItems.length) return false;
  return (
    parseTimeToMinutes(sortedDayItems[index].time) ===
    parseTimeToMinutes(sortedDayItems[targetIndex].time)
  );
}

export function reorderDayScheduleItems(
  allItems: ScheduleItem[],
  day: number,
  itemId: string,
  direction: 'up' | 'down'
): ScheduleItem[] {
  const daySorted = sortScheduleItems(allItems.filter((i) => i.day === day));
  const index = daySorted.findIndex((i) => i.id === itemId);
  if (index === -1 || !canMoveScheduleItem(daySorted, index, direction)) {
    return allItems;
  }

  const swapIndex = direction === 'up' ? index - 1 : index + 1;
  const nextDayOrder = [...daySorted];
  const temp = nextDayOrder[index];
  nextDayOrder[index] = nextDayOrder[swapIndex];
  nextDayOrder[swapIndex] = temp;

  const orderMap = new Map<string, number>();
  nextDayOrder.forEach((item, idx) => {
    orderMap.set(item.id, idx);
  });

  const now = Date.now();
  return allItems.map((item) => {
    const nextOrder = orderMap.get(item.id);
    if (nextOrder === undefined) return item;
    if (item.order === nextOrder) return item;
    return { ...item, order: nextOrder, updatedAt: now };
  });
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(29 * 60 + 59, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Shifts HH:MM schedule items on the given day by deltaMinutes.
 * Leaves flexible labels (e.g. "朝ごろ", "お昼") unchanged.
 * If fromItemId is provided, shifts only that item and subsequent sorted items on that day.
 */
export function shiftScheduleTimes(
  allItems: ScheduleItem[],
  day: number,
  deltaMinutes: number,
  fromItemId?: string
): ScheduleItem[] {
  if (!deltaMinutes) return allItems;
  const daySorted = sortScheduleItems(allItems.filter((i) => i.day === day));
  const startIndex = fromItemId ? daySorted.findIndex((i) => i.id === fromItemId) : 0;
  if (startIndex === -1) return allItems;

  const targetIds = new Set(daySorted.slice(startIndex).map((i) => i.id));
  const now = Date.now();
  let changed = false;

  const next = allItems.map((item) => {
    if (!targetIds.has(item.id)) return item;
    const mins = parseTimeToMinutes(item.time);
    if (mins === Number.MAX_SAFE_INTEGER) return item;
    const shifted = formatMinutesToTime(mins + deltaMinutes);
    if (shifted === item.time) return item;
    changed = true;
    return { ...item, time: shifted, updatedAt: now };
  });

  return changed ? next : allItems;
}

/**
 * Suggests a sensible next HH:MM time for a new schedule item on a day
 * (latest timed item + 60 minutes, clamped to 23:30, or '09:00' if none).
 */
export function suggestNextScheduleTime(dayItems: ScheduleItem[]): string {
  const timedMinutes = dayItems
    .map((item) => parseTimeToMinutes(item.time))
    .filter((m) => m !== Number.MAX_SAFE_INTEGER);
  if (timedMinutes.length === 0) return '09:00';
  const latest = Math.max(...timedMinutes);
  return formatMinutesToTime(Math.min(latest + 60, 23 * 60 + 30));
}

/**
 * Filters schedule items by category and free-text query across title, description,
 * spot metadata, and attached keyword notes.
 */
export function filterScheduleItems(
  items: ScheduleItem[],
  keywordNotes: KeywordNote[],
  query: string,
  category: ScheduleItem['category'] | 'all'
): ScheduleItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;

    const itemNotes = keywordNotes.filter(
      (n) => n.scheduleItemId === item.id || n.scheduleItemId === 'global'
    );
    const haystack = [
      item.time,
      item.title,
      item.description,
      item.spotAddress,
      item.spotAccess,
      item.spotHours,
      item.spotBudget,
      item.spotBackup,
      item.spotMemo,
      ...itemNotes.flatMap((n) => [n.keyword, n.address, n.memo, n.budget]),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

export function tokenizeScheduleText(
  text: string,
  scheduleItemId: string,
  allNotes: KeywordNote[]
): TextSegment[] {
  if (!text) return [];

  const relevant = allNotes
    .filter(
      (n) =>
        n.keyword.trim().length > 0 &&
        (n.scheduleItemId === scheduleItemId || n.scheduleItemId === 'global')
    )
    .sort((a, b) => b.keyword.length - a.keyword.length);

  if (relevant.length === 0) {
    return [{ type: 'text', text }];
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    let bestIndex = -1;
    let bestNote: KeywordNote | null = null;

    for (const note of relevant) {
      const idx = text.indexOf(note.keyword, cursor);
      if (idx === -1) continue;
      if (
        bestIndex === -1 ||
        idx < bestIndex ||
        (idx === bestIndex && note.keyword.length > (bestNote?.keyword.length ?? 0))
      ) {
        bestIndex = idx;
        bestNote = note;
      }
    }

    if (bestIndex === -1 || !bestNote) {
      segments.push({ type: 'text', text: text.slice(cursor) });
      break;
    }

    if (bestIndex > cursor) {
      segments.push({ type: 'text', text: text.slice(cursor, bestIndex) });
    }

    segments.push({
      type: 'keyword',
      text: bestNote.keyword,
      note: bestNote,
    });

    cursor = bestIndex + bestNote.keyword.length;
  }

  return segments;
}

export function extractKeywordSuggestions(
  description: string,
  existingKeywords: string[]
): string[] {
  if (!description.trim()) return [];
  const existingSet = new Set(existingKeywords.map((k) => k.trim()));
  const chunks = description
    .split(/[。、・,，\s「」『』（）()]+/)
    .flatMap((part) => part.split(/(?:してから|したあと|ながら|まで|から|では|には|への|で|に|を|へ|と|が|は)/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 16 && description.includes(s))
    .filter((s) => !/^(ある|いる|する|なる|行く|歩く|見る|食べる|買う|預け|戻っ|出発|到着|移動|休憩|確認|利用)$/.test(s))
    .filter((s) => !existingSet.has(s));

  return Array.from(new Set(chunks)).slice(0, 8);
}

export function hasSpotDetails(item: ScheduleItem): boolean {
  return Boolean(
    item.spotAddress.trim() ||
      item.spotAccess.trim() ||
      item.spotHours.trim() ||
      item.spotBudget.trim() ||
      item.spotBackup.trim() ||
      item.spotUrl.trim() ||
      item.spotMemo.trim()
  );
}

export function parseBudgetLines(budgetText: string): BudgetEntry[] {
  if (!budgetText.trim()) return [];
  const entries: BudgetEntry[] = [];
  for (const rawLine of budgetText.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const sepIndex = line.lastIndexOf(':');
    if (sepIndex === -1) {
      entries.push({ label: line, amount: 0, scope: 'per_person' });
      continue;
    }
    const rawLabel = line.slice(0, sepIndex).trim();
    const sharedTag = /\s*\[(割り勘|全員|共有)\]\s*$/;
    const perPersonTag = /\s*\[(1人|1人分|各自)\]\s*$/;
    const scope: BudgetScope = sharedTag.test(rawLabel) ? 'shared' : 'per_person';
    const label = rawLabel.replace(sharedTag, '').replace(perPersonTag, '').trim();
    const numeric = Number(
      normalizeFullWidthNumbers(line.slice(sepIndex + 1)).replace(/[^\d]/g, '')
    );
    if (label) {
      entries.push({
        label,
        amount: Number.isFinite(numeric) ? numeric : 0,
        scope,
      });
    }
  }
  return entries;
}

export function serializeBudgetLines(entries: BudgetEntry[]): string {
  return entries
    .map((e) => {
      const cleanLabel = e.label.replace(/[:\n]/g, ' ').replace(/\s*\[(割り勘|全員|共有|1人|1人分|各自)\]\s*$/, '').trim();
      const suffix = e.scope === 'shared' ? ' [割り勘]' : '';
      return `${cleanLabel}${suffix}: ${Math.max(0, Math.round(e.amount))}`;
    })
    .filter((line) => !line.startsWith(':'))
    .join('\n');
}

export function formatBudgetLines(entries: BudgetEntry[]): string {
  return serializeBudgetLines(entries).slice(0, BLUEPRINT_LIMITS.budgetMax);
}

export function sumBudgetYen(entries: BudgetEntry[]): number {
  return entries.reduce((sum, e) => sum + (Number.isFinite(e.amount) ? e.amount : 0), 0);
}

export function computeBudgetSummary(entries: BudgetEntry[], splitCount: number): BudgetSummary {
  const safeCount = Math.max(1, Math.min(12, Math.round(splitCount || 1)));
  let individualTotal = 0;
  let sharedTotal = 0;
  let hasShared = false;

  for (const entry of entries) {
    const amt = Number.isFinite(entry.amount) ? Math.max(0, entry.amount) : 0;
    if (entry.scope === 'shared') {
      sharedTotal += amt;
      hasShared = true;
    } else {
      individualTotal += amt;
    }
  }

  const sharedPerPerson = hasShared ? Math.ceil(sharedTotal / safeCount) : 0;
  const perPersonTotal = individualTotal + sharedPerPerson;
  const grandTotal = individualTotal * safeCount + sharedTotal;

  return {
    individualTotal,
    sharedTotal,
    perPersonTotal,
    grandTotal,
    hasShared,
    splitCount: safeCount,
  };
}

export function estimateCompanionCount(companions: string): number {
  const trimmed = companions.trim();
  if (!trimmed || /ひとり|一人|ソロ/.test(trimmed)) return 1;
  const numMatch = normalizeFullWidthNumbers(trimmed).match(/(\d+)\s*[人名]/);
  if (numMatch) {
    return Math.max(1, Math.min(12, Number(numMatch[1])));
  }
  const parts = trimmed.split(/[・、,，／/&＆と]+/).map((p) => p.trim()).filter(Boolean);
  return Math.max(1, Math.min(12, parts.length));
}

export function parseRoleLines(rolesText: string): RoleEntry[] {
  if (!rolesText.trim()) return [];
  const entries: RoleEntry[] = [];
  for (const rawLine of rolesText.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const sepIndex = line.indexOf(':');
    if (sepIndex === -1) {
      entries.push({ member: line, role: '' });
      continue;
    }
    const member = line.slice(0, sepIndex).trim();
    const role = line.slice(sepIndex + 1).trim();
    if (member) {
      entries.push({ member, role });
    }
  }
  return entries;
}

export function serializeRoleLines(entries: RoleEntry[]): string {
  return entries
    .map((e) => {
      const m = e.member.replace(/[:\n]/g, ' ').trim();
      const r = e.role.replace(/\n/g, ' ').trim();
      return r ? `${m}: ${r}` : m;
    })
    .filter(Boolean)
    .join('\n');
}

export function formatRoleLines(entries: RoleEntry[]): string {
  return serializeRoleLines(entries).slice(0, BLUEPRINT_LIMITS.rolesMax);
}

export function validateScheduleForm(input: {
  time: string;
  title: string;
  description: string;
}): { valid: boolean; error?: string } {
  const title = input.title.trim();
  if (!title) {
    return { valid: false, error: '予定・場所のタイトルを入力してください。' };
  }
  if (title.length > BLUEPRINT_LIMITS.itemTitleMax) {
    return {
      valid: false,
      error: `タイトルは${BLUEPRINT_LIMITS.itemTitleMax}文字以内で入力してください。`,
    };
  }
  if (input.time.trim().length > BLUEPRINT_LIMITS.timeMax) {
    return { valid: false, error: '時刻の形式が長すぎます。' };
  }
  if (input.description.trim().length > BLUEPRINT_LIMITS.itemDescMax) {
    return {
      valid: false,
      error: `行程メモは${BLUEPRINT_LIMITS.itemDescMax}文字以内で入力してください。`,
    };
  }
  return { valid: true };
}

export function formatCoverYearHeader(
  templateId: 'ensoku' | 'company',
  dateRange: string
): string {
  const normalized = normalizeFullWidthNumbers(dateRange);
  if (templateId === 'ensoku') {
    const reiwaMatch = normalized.match(/令和\s*(\d{1,2})\s*年/);
    if (reiwaMatch) {
      return `令和${Number(reiwaMatch[1])}年度 · 校外学習のしおり`;
    }
    const yearMatch = normalized.match(/(20\d{2})/);
    if (yearMatch) {
      const reiwaYear = Number(yearMatch[1]) - 2018;
      if (reiwaYear >= 1) {
        return `令和${reiwaYear}年度 · 校外学習のしおり`;
      }
    }
    return '校外学習のしおり';
  }

  const yearMatch = normalized.match(/(20\d{2})/);
  if (yearMatch) {
    return `${yearMatch[1]}年度 社員旅行のしおり`;
  }
  return '社員旅行のしおり';
}

export interface BookletShareTextLabels {
  destination?: string;
  dateRange?: string;
  companions?: string;
  ownerName?: string;
  goalsHeading?: string;
  lodgingHeading?: string;
  rolesHeading?: string;
  budgetHeading?: string;
  rulesHeading?: string;
  emergencyHeading?: string;
}

export function formatBookletShareText(
  bundle: BookletBundle,
  labels?: BookletShareTextLabels
): string {
  const { booklet, scheduleItems, keywordNotes, packingItems } = bundle;
  const lines: string[] = [];

  const destLabel = labels?.destination ?? '行き先';
  const dateLabel = labels?.dateRange ?? '日程';
  const companionsLabel = labels?.companions ?? 'メンバー';
  const ownerLabel = labels?.ownerName ?? '作成者';
  const goalsHeading = labels?.goalsHeading ?? 'この旅でやりたいこと';
  const lodgingHeading = labels?.lodgingHeading ?? MODULE_META.lodging.label;
  const rolesHeading = labels?.rolesHeading ?? MODULE_META.roles.label;
  const budgetHeading = labels?.budgetHeading ?? MODULE_META.budget.label;
  const rulesHeading = labels?.rulesHeading ?? MODULE_META.rules.label;
  const emergencyHeading = labels?.emergencyHeading ?? MODULE_META.emergency.label;

  lines.push(`【${booklet.title}】`);
  if (booklet.subtitle) lines.push(booklet.subtitle);
  if (booklet.dateRange) lines.push(`${dateLabel}：${booklet.dateRange}`);
  if (booklet.destination) lines.push(`${destLabel}：${booklet.destination}`);
  if (booklet.companions) lines.push(`${companionsLabel}：${booklet.companions}`);
  if (booklet.ownerName.trim()) {
    lines.push(
      `${ownerLabel}：${booklet.ownerName.trim()}${booklet.ownerRole ? `（${booklet.ownerRole}）` : ''}`
    );
  }

  if (booklet.goals.length > 0) {
    lines.push('', `■ ${goalsHeading}`);
    booklet.goals.forEach((g, idx) => lines.push(`${idx + 1}. ${g}`));
  }

  const sorted = sortScheduleItems(scheduleItems);
  for (let day = 1; day <= booklet.dayCount; day += 1) {
    const items = sorted.filter((i) => i.day === day);
    if (items.length === 0) continue;
    lines.push('', `■ 行程表（${day}日目）`);
    for (const item of items) {
      const cat = SPOT_CATEGORY_LABELS[item.category];
      lines.push(`${item.time || '--:--'}  ${item.title}［${cat}］`);
      if (item.description) lines.push(`  ${item.description}`);
      if (item.spotAddress) lines.push(`  場所：${item.spotAddress}`);
      if (item.spotHours) lines.push(`  時間：${item.spotHours}`);
      if (item.spotBudget) lines.push(`  予算：${item.spotBudget}`);
      if (item.spotBackup) lines.push(`  予備：${item.spotBackup}`);
      if (item.spotMemo) lines.push(`  メモ：${item.spotMemo}`);
      const itemNotes = keywordNotes.filter((k) => k.scheduleItemId === item.id);
      for (const note of itemNotes) {
        const parts = [note.address, note.hours, note.budget, note.memo].filter(Boolean);
        lines.push(`  ・${note.keyword}：${parts.join(' / ')}`);
      }
    }
  }

  if (packingItems.length > 0) {
    lines.push('', '■ 持ち物リスト');
    for (const item of packingItems) {
      lines.push(`${item.checked ? '[x]' : '[ ]'} ${item.label}`);
    }
  }

  if (booklet.enabledModules.includes('lodging') && booklet.lodgingText.trim()) {
    lines.push('', `■ ${lodgingHeading}`, booklet.lodgingText.trim());
  }
  if (booklet.enabledModules.includes('roles') && booklet.rolesText.trim()) {
    lines.push('', `■ ${rolesHeading}`, booklet.rolesText.trim());
  }
  if (booklet.enabledModules.includes('budget') && booklet.budgetText.trim()) {
    const budgetEntries = parseBudgetLines(booklet.budgetText);
    const companionCount = estimateCompanionCount(booklet.companions);
    const summary = computeBudgetSummary(budgetEntries, companionCount);
    lines.push(
      '',
      `■ ${budgetHeading}（1人あたり 約¥${summary.perPersonTotal.toLocaleString('ja-JP')}${
        summary.hasShared && companionCount > 1
          ? ` / 割り勘分 ¥${summary.sharedTotal.toLocaleString('ja-JP')}÷${companionCount}人`
          : ''
      }）`
    );
    for (const entry of budgetEntries) {
      const scopeTag = entry.scope === 'shared' ? '［割り勘］' : '';
      lines.push(`・${entry.label}${scopeTag}：¥${entry.amount.toLocaleString('ja-JP')}`);
    }
  }
  if (booklet.enabledModules.includes('rules') && booklet.rules.length > 0) {
    lines.push('', `■ ${rulesHeading}`);
    booklet.rules.forEach((r, idx) => lines.push(`${idx + 1}. ${r}`));
  }
  if (booklet.enabledModules.includes('emergency') && booklet.emergencyText.trim()) {
    lines.push('', `■ ${emergencyHeading}`, booklet.emergencyText.trim());
  }
  if (booklet.returnMemo.trim()) {
    lines.push('', '■ 帰りの確認', booklet.returnMemo.trim());
  }

  return lines.join('\n');
}
