import {
  ALL_MODULES,
  type BookletBundle,
  type BookletModule,
  type CoverPreset,
  type KeywordNote,
  type PackingCategory,
  type PackingItem,
  type ScheduleItem,
  type SpotCategory,
  type TemplateId,
} from '../types/booklet';
import { BLUEPRINT_LIMITS, clampText, generateEntityId } from './scheduleText';

const VALID_TEMPLATES = new Set<TemplateId>([
  'ensoku',
  'company',
  'shugaku',
  'family',
  'oshikatsu',
  'solo',
]);
const VALID_COVERS = new Set<CoverPreset>([
  'kamakura',
  'resort',
  'kyoto',
  'onsen',
  'mountain',
  'cafe',
]);
const VALID_SPOT_CATEGORIES = new Set<SpotCategory>([
  'sightseeing',
  'food',
  'transit',
  'shopping',
  'memo',
]);
const VALID_PACKING_CATEGORIES = new Set<PackingCategory>([
  'essentials',
  'clothes',
  'gadgets',
  'other',
]);
const VALID_MODULES = new Set<BookletModule>(ALL_MODULES);

const SHARE_HASH_PREFIX = '#share=';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const base64 = padded + '='.repeat(padLen);
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(base64, 'base64').toString('utf8');
}

function normalizeImportedBundle(raw: unknown, ownerId: string): BookletBundle | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawBooklet = obj.booklet as Record<string, unknown> | undefined;
  if (!rawBooklet || typeof rawBooklet !== 'object') return null;

  const now = Date.now();
  const newBookletId = generateEntityId('booklet');

  const templateId = VALID_TEMPLATES.has(rawBooklet.templateId as TemplateId)
    ? (rawBooklet.templateId as TemplateId)
    : 'ensoku';
  const coverPreset = VALID_COVERS.has(rawBooklet.coverPreset as CoverPreset)
    ? (rawBooklet.coverPreset as CoverPreset)
    : 'kamakura';
  const dayCount = Math.max(
    BLUEPRINT_LIMITS.dayMin,
    Math.min(BLUEPRINT_LIMITS.dayMax, Math.round(Number(rawBooklet.dayCount ?? 1)) || 1)
  );
  const enabledModules = Array.isArray(rawBooklet.enabledModules)
    ? Array.from(
        new Set(
          rawBooklet.enabledModules.filter(
            (m): m is BookletModule => typeof m === 'string' && VALID_MODULES.has(m as BookletModule)
          )
        )
      )
    : (['rules'] as BookletModule[]);

  const goals = Array.isArray(rawBooklet.goals)
    ? rawBooklet.goals
        .map((g) => clampText(String(g ?? ''), BLUEPRINT_LIMITS.bookletRuleMaxLen))
        .filter(Boolean)
        .slice(0, BLUEPRINT_LIMITS.bookletGoalsMaxItems)
    : [];

  const rules = Array.isArray(rawBooklet.rules)
    ? rawBooklet.rules
        .map((r) => clampText(String(r ?? ''), BLUEPRINT_LIMITS.bookletRuleMaxLen))
        .filter(Boolean)
        .slice(0, BLUEPRINT_LIMITS.bookletRulesMaxItems)
    : [];

  const scheduleIdMap = new Map<string, string>();
  const rawSchedules = Array.isArray(obj.scheduleItems) ? obj.scheduleItems : [];
  const scheduleItems: ScheduleItem[] = [];

  for (let i = 0; i < Math.min(rawSchedules.length, 150); i += 1) {
    const s = rawSchedules[i] as Record<string, unknown>;
    if (!s || typeof s !== 'object') continue;
    const oldId = typeof s.id === 'string' ? s.id : `old-${i}`;
    const newId = generateEntityId('spot');
    scheduleIdMap.set(oldId, newId);
    scheduleItems.push({
      id: newId,
      ownerId,
      bookletId: newBookletId,
      day: Math.max(1, Math.min(dayCount, Math.round(Number(s.day ?? 1)) || 1)),
      time: clampText(String(s.time ?? ''), BLUEPRINT_LIMITS.timeMax),
      title: clampText(String(s.title ?? ''), BLUEPRINT_LIMITS.itemTitleMax) || '予定',
      description: clampText(String(s.description ?? ''), BLUEPRINT_LIMITS.itemDescMax),
      category: VALID_SPOT_CATEGORIES.has(s.category as SpotCategory)
        ? (s.category as SpotCategory)
        : 'sightseeing',
      order: Number.isFinite(Number(s.order)) ? Math.max(0, Math.round(Number(s.order))) : i,
      spotAddress: clampText(String(s.spotAddress ?? ''), BLUEPRINT_LIMITS.addressMax),
      spotAccess: clampText(String(s.spotAccess ?? ''), BLUEPRINT_LIMITS.accessMax),
      spotHours: clampText(String(s.spotHours ?? ''), BLUEPRINT_LIMITS.hoursMax),
      spotBudget: clampText(String(s.spotBudget ?? ''), BLUEPRINT_LIMITS.spotBudgetMax),
      spotBackup: clampText(String(s.spotBackup ?? ''), BLUEPRINT_LIMITS.spotBackupMax),
      spotUrl: clampText(String(s.spotUrl ?? ''), BLUEPRINT_LIMITS.urlMax),
      spotMemo: clampText(String(s.spotMemo ?? ''), BLUEPRINT_LIMITS.memoMax),
      createdAt: now,
      updatedAt: now,
    });
  }

  const rawKeywords = Array.isArray(obj.keywordNotes) ? obj.keywordNotes : [];
  const keywordNotes: KeywordNote[] = [];
  for (let i = 0; i < Math.min(rawKeywords.length, 150); i += 1) {
    const k = rawKeywords[i] as Record<string, unknown>;
    if (!k || typeof k !== 'object') continue;
    const keyword = clampText(String(k.keyword ?? ''), BLUEPRINT_LIMITS.keywordMax);
    if (!keyword) continue;
    const oldScheduleId = typeof k.scheduleItemId === 'string' ? k.scheduleItemId : 'global';
    const mappedScheduleId =
      oldScheduleId === 'global' ? 'global' : (scheduleIdMap.get(oldScheduleId) ?? 'global');
    keywordNotes.push({
      id: generateEntityId('kw'),
      ownerId,
      bookletId: newBookletId,
      scheduleItemId: mappedScheduleId,
      keyword,
      category: VALID_SPOT_CATEGORIES.has(k.category as SpotCategory)
        ? (k.category as SpotCategory)
        : 'memo',
      address: clampText(String(k.address ?? ''), BLUEPRINT_LIMITS.addressMax),
      hours: clampText(String(k.hours ?? ''), BLUEPRINT_LIMITS.hoursMax),
      budget: clampText(String(k.budget ?? ''), BLUEPRINT_LIMITS.spotBudgetMax),
      url: clampText(String(k.url ?? ''), BLUEPRINT_LIMITS.urlMax),
      memo: clampText(String(k.memo ?? ''), BLUEPRINT_LIMITS.memoMax),
      createdAt: now,
      updatedAt: now,
    });
  }

  const rawPacking = Array.isArray(obj.packingItems) ? obj.packingItems : [];
  const packingItems: PackingItem[] = [];
  for (let i = 0; i < Math.min(rawPacking.length, 150); i += 1) {
    const p = rawPacking[i] as Record<string, unknown>;
    if (!p || typeof p !== 'object') continue;
    const label = clampText(String(p.label ?? ''), BLUEPRINT_LIMITS.packingLabelMax);
    if (!label) continue;
    packingItems.push({
      id: generateEntityId('pack'),
      ownerId,
      bookletId: newBookletId,
      label,
      category: VALID_PACKING_CATEGORIES.has(p.category as PackingCategory)
        ? (p.category as PackingCategory)
        : 'essentials',
      checked: Boolean(p.checked),
      order: Number.isFinite(Number(p.order)) ? Math.max(0, Math.round(Number(p.order))) : i,
      createdAt: now,
      updatedAt: now,
    });
  }

  return {
    booklet: {
      id: newBookletId,
      ownerId,
      templateId,
      title: clampText(String(rawBooklet.title ?? ''), BLUEPRINT_LIMITS.bookletTitleMax) || '読み込んだしおり',
      subtitle: clampText(String(rawBooklet.subtitle ?? ''), BLUEPRINT_LIMITS.bookletSubtitleMax),
      destination: clampText(
        String(rawBooklet.destination ?? ''),
        BLUEPRINT_LIMITS.bookletDestinationMax
      ),
      dateRange: clampText(
        String(rawBooklet.dateRange ?? ''),
        BLUEPRINT_LIMITS.bookletDateRangeMax
      ),
      companions: clampText(
        String(rawBooklet.companions ?? ''),
        BLUEPRINT_LIMITS.bookletCompanionsMax
      ),
      ownerName: clampText(
        String(rawBooklet.ownerName ?? ''),
        BLUEPRINT_LIMITS.bookletOwnerNameMax
      ),
      ownerRole: clampText(
        String(rawBooklet.ownerRole ?? ''),
        BLUEPRINT_LIMITS.bookletOwnerRoleMax
      ),
      coverPreset,
      dayCount,
      enabledModules,
      goals,
      rules,
      lodgingText: clampText(String(rawBooklet.lodgingText ?? ''), BLUEPRINT_LIMITS.lodgingMax),
      rolesText: clampText(String(rawBooklet.rolesText ?? ''), BLUEPRINT_LIMITS.rolesMax),
      budgetText: clampText(String(rawBooklet.budgetText ?? ''), BLUEPRINT_LIMITS.budgetMax),
      emergencyText: clampText(
        String(rawBooklet.emergencyText ?? ''),
        BLUEPRINT_LIMITS.emergencyMax
      ),
      returnMemo: clampText(String(rawBooklet.returnMemo ?? ''), BLUEPRINT_LIMITS.returnMemoMax),
      reflectionNote: clampText(
        String(rawBooklet.reflectionNote ?? ''),
        BLUEPRINT_LIMITS.reflectionMax
      ),
      createdAt: now,
      updatedAt: now,
    },
    scheduleItems,
    keywordNotes,
    packingItems,
  };
}

export function serializeBookletJson(bundle: BookletBundle): string {
  return JSON.stringify(
    {
      format: 'tabi-no-shiori-v1',
      exportedAt: new Date().toISOString(),
      ...bundle,
    },
    null,
    2
  );
}

export function parseImportedBookletJson(
  rawJson: string,
  ownerId: string
): BookletBundle | null {
  try {
    const parsed = JSON.parse(rawJson);
    return normalizeImportedBundle(parsed, ownerId);
  } catch {
    return null;
  }
}

export function encodeShareBookletToHash(bundle: BookletBundle): string {
  // Compact payload omitting transient timestamps/ownerIds for shorter share URLs
  const compact = {
    booklet: {
      templateId: bundle.booklet.templateId,
      title: bundle.booklet.title,
      subtitle: bundle.booklet.subtitle,
      destination: bundle.booklet.destination,
      dateRange: bundle.booklet.dateRange,
      companions: bundle.booklet.companions,
      ownerName: bundle.booklet.ownerName,
      ownerRole: bundle.booklet.ownerRole,
      coverPreset: bundle.booklet.coverPreset,
      dayCount: bundle.booklet.dayCount,
      enabledModules: bundle.booklet.enabledModules,
      goals: bundle.booklet.goals,
      rules: bundle.booklet.rules,
      lodgingText: bundle.booklet.lodgingText,
      rolesText: bundle.booklet.rolesText,
      budgetText: bundle.booklet.budgetText,
      emergencyText: bundle.booklet.emergencyText,
      returnMemo: bundle.booklet.returnMemo,
      reflectionNote: bundle.booklet.reflectionNote,
    },
    scheduleItems: bundle.scheduleItems.map((s) => ({
      id: s.id,
      day: s.day,
      time: s.time,
      title: s.title,
      description: s.description,
      category: s.category,
      order: s.order,
      spotAddress: s.spotAddress,
      spotAccess: s.spotAccess,
      spotHours: s.spotHours,
      spotBudget: s.spotBudget,
      spotBackup: s.spotBackup,
      spotUrl: s.spotUrl,
      spotMemo: s.spotMemo,
    })),
    keywordNotes: bundle.keywordNotes.map((k) => ({
      scheduleItemId: k.scheduleItemId,
      keyword: k.keyword,
      category: k.category,
      address: k.address,
      hours: k.hours,
      budget: k.budget,
      url: k.url,
      memo: k.memo,
    })),
    packingItems: bundle.packingItems.map((p) => ({
      label: p.label,
      category: p.category,
      checked: false,
      order: p.order,
    })),
  };

  return `${SHARE_HASH_PREFIX}${toBase64Url(JSON.stringify(compact))}`;
}

export function decodeShareBookletFromHash(hash: string): BookletBundle | null {
  if (!hash || !hash.startsWith(SHARE_HASH_PREFIX)) return null;
  const payload = hash.slice(SHARE_HASH_PREFIX.length).trim();
  if (!payload) return null;
  try {
    const json = fromBase64Url(payload);
    return normalizeImportedBundle(JSON.parse(json), 'shared');
  } catch {
    return null;
  }
}

export async function resizeImageFileToDataUrl(
  file: File,
  maxDimension = 900,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました。'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('対応していない画像形式です。'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('画像処理に失敗しました。'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
