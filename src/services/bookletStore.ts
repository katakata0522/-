import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { createInitialSeedBundles } from '../data/templates';
import {
  ALL_MODULES,
  type Booklet,
  type BookletBundle,
  type BookletModule,
  type BookletPhotos,
  type KeywordNote,
  type PackingItem,
  type PrintOptions,
  type ScheduleItem,
} from '../types/booklet';
import { BLUEPRINT_LIMITS, clampText } from '../utils/scheduleText';

const LOCAL_STORAGE_KEY = 'tabi_no_shiori_bundles_v2';
const ACTIVE_BOOKLET_STORAGE_KEY = 'tabi_no_shiori_active_id_v2';
const COMPLETED_SCHEDULE_STORAGE_KEY = 'tabi_no_shiori_completed_v1';
const BOOKLET_PHOTOS_STORAGE_KEY = 'tabi_no_shiori_photos_v1';
const TRAVEL_DAY_MODE_STORAGE_KEY = 'tabi_no_shiori_travel_mode_v1';
const PRINT_OPTIONS_STORAGE_KEY = 'tabi_no_shiori_print_options_v1';

const VALID_COVER_PRESETS = new Set<Booklet['coverPreset']>([
  'kamakura',
  'resort',
  'kyoto',
  'onsen',
  'mountain',
  'cafe',
]);

function normalizeCoverPreset(value: unknown): Booklet['coverPreset'] {
  if (typeof value === 'string' && VALID_COVER_PRESETS.has(value as Booklet['coverPreset'])) {
    return value as Booklet['coverPreset'];
  }
  return 'kamakura';
}

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

function normalizeModules(input: unknown): BookletModule[] {
  if (!Array.isArray(input)) return ['rules'];
  const allowed = new Set<string>(ALL_MODULES);
  return Array.from(new Set(input.filter((m): m is BookletModule => typeof m === 'string' && allowed.has(m))));
}

function normalizeBundle(raw: BookletBundle): BookletBundle {
  const b = raw.booklet;
  const coverPreset = normalizeCoverPreset(b.coverPreset);

  return {
    booklet: {
      id: b.id,
      ownerId: b.ownerId ?? 'local',
      templateId: b.templateId ?? 'ensoku',
      title: b.title ?? '旅のしおり',
      subtitle: b.subtitle ?? '',
      destination: b.destination ?? '',
      dateRange: b.dateRange ?? '',
      companions: b.companions ?? '',
      ownerName: b.ownerName ?? '',
      ownerRole: b.ownerRole ?? '',
      coverPreset,
      dayCount: Math.max(1, Math.min(14, Number(b.dayCount ?? 1))),
      enabledModules: normalizeModules(b.enabledModules),
      goals: Array.isArray(b.goals) ? b.goals.map(String) : [],
      rules: Array.isArray(b.rules) ? b.rules.map(String) : [],
      lodgingText: b.lodgingText ?? '',
      rolesText: b.rolesText ?? '',
      budgetText: b.budgetText ?? '',
      emergencyText: b.emergencyText ?? '',
      returnMemo: b.returnMemo ?? '',
      reflectionNote: b.reflectionNote ?? '',
      createdAt: toMillis(b.createdAt),
      updatedAt: toMillis(b.updatedAt),
    },
    scheduleItems: (raw.scheduleItems ?? []).map((s) => ({
      ...s,
      spotBackup: s.spotBackup ?? '',
    })),
    keywordNotes: raw.keywordNotes ?? [],
    packingItems: raw.packingItems ?? [],
  };
}

export function loadLocalBundles(): BookletBundle[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seeds = createInitialSeedBundles('local');
      saveLocalBundles(seeds);
      return seeds;
    }
    const parsed = JSON.parse(raw) as BookletBundle[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seeds = createInitialSeedBundles('local');
      saveLocalBundles(seeds);
      return seeds;
    }
    return parsed.map(normalizeBundle);
  } catch {
    return createInitialSeedBundles('local');
  }
}

export function saveLocalBundles(bundles: BookletBundle[]): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(bundles));
  } catch {
    // Storage quota fallback: state remains in memory
  }
}

export function loadActiveBookletId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_BOOKLET_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveBookletId(bookletId: string): void {
  try {
    if (bookletId) {
      window.localStorage.setItem(ACTIVE_BOOKLET_STORAGE_KEY, bookletId);
    }
  } catch {
    // Ignore storage write errors
  }
}

export function loadCompletedScheduleIds(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(COMPLETED_SCHEDULE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (Array.isArray(v)) {
        clean[k] = v.filter((id): id is string => typeof id === 'string');
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveCompletedScheduleIds(map: Record<string, string[]>): void {
  try {
    window.localStorage.setItem(COMPLETED_SCHEDULE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage write errors
  }
}

export function loadBookletPhotos(): Record<string, BookletPhotos> {
  try {
    const raw = window.localStorage.getItem(BOOKLET_PHOTOS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, BookletPhotos>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveBookletPhotos(map: Record<string, BookletPhotos>): boolean {
  try {
    window.localStorage.setItem(BOOKLET_PHOTOS_STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function loadTravelDayMode(): boolean {
  try {
    return window.localStorage.getItem(TRAVEL_DAY_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveTravelDayMode(enabled: boolean): void {
  try {
    window.localStorage.setItem(TRAVEL_DAY_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage write errors
  }
}

export function loadPrintOptions(): PrintOptions {
  try {
    const raw = window.localStorage.getItem(PRINT_OPTIONS_STORAGE_KEY);
    if (!raw) return { compact: false, hideCheckedPacking: true };
    const parsed = JSON.parse(raw) as Partial<PrintOptions>;
    return {
      compact: Boolean(parsed.compact),
      hideCheckedPacking:
        parsed.hideCheckedPacking === undefined ? true : Boolean(parsed.hideCheckedPacking),
    };
  } catch {
    return { compact: false, hideCheckedPacking: true };
  }
}

export function savePrintOptions(options: PrintOptions): void {
  try {
    window.localStorage.setItem(PRINT_OPTIONS_STORAGE_KEY, JSON.stringify(options));
  } catch {
    // Ignore storage write errors
  }
}

export function getSavedLocalBundlesCount(): number {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function sanitizeBookletPayload(booklet: Booklet, uid: string) {
  return {
    ownerId: uid,
    templateId: booklet.templateId,
    title: clampText(booklet.title, BLUEPRINT_LIMITS.bookletTitleMax) || '無題のしおり',
    subtitle: clampText(booklet.subtitle, BLUEPRINT_LIMITS.bookletSubtitleMax),
    destination: clampText(booklet.destination, BLUEPRINT_LIMITS.bookletDestinationMax),
    dateRange: clampText(booklet.dateRange, BLUEPRINT_LIMITS.bookletDateRangeMax),
    companions: clampText(booklet.companions, BLUEPRINT_LIMITS.bookletCompanionsMax),
    ownerName: clampText(booklet.ownerName, BLUEPRINT_LIMITS.bookletOwnerNameMax),
    ownerRole: clampText(booklet.ownerRole, BLUEPRINT_LIMITS.bookletOwnerRoleMax),
    coverPreset: booklet.coverPreset,
    dayCount: Math.max(
      BLUEPRINT_LIMITS.dayMin,
      Math.min(BLUEPRINT_LIMITS.dayMax, Math.round(booklet.dayCount))
    ),
    enabledModules: normalizeModules(booklet.enabledModules).slice(0, 8),
    goals: booklet.goals
      .map((g) => clampText(g, BLUEPRINT_LIMITS.bookletRuleMaxLen))
      .filter((g) => g.length > 0)
      .slice(0, BLUEPRINT_LIMITS.bookletGoalsMaxItems),
    rules: booklet.rules
      .map((r) => clampText(r, BLUEPRINT_LIMITS.bookletRuleMaxLen))
      .filter((r) => r.length > 0)
      .slice(0, BLUEPRINT_LIMITS.bookletRulesMaxItems),
    lodgingText: clampText(booklet.lodgingText, BLUEPRINT_LIMITS.lodgingMax),
    rolesText: clampText(booklet.rolesText, BLUEPRINT_LIMITS.rolesMax),
    budgetText: clampText(booklet.budgetText, BLUEPRINT_LIMITS.budgetMax),
    emergencyText: clampText(booklet.emergencyText, BLUEPRINT_LIMITS.emergencyMax),
    returnMemo: clampText(booklet.returnMemo, BLUEPRINT_LIMITS.returnMemoMax),
    reflectionNote: clampText(booklet.reflectionNote, BLUEPRINT_LIMITS.reflectionMax),
  };
}

function sanitizeSchedulePayload(item: ScheduleItem, uid: string) {
  return {
    ownerId: uid,
    bookletId: item.bookletId,
    day: Math.max(BLUEPRINT_LIMITS.dayMin, Math.min(BLUEPRINT_LIMITS.dayMax, Math.round(item.day))),
    time: clampText(item.time, BLUEPRINT_LIMITS.timeMax),
    title: clampText(item.title, BLUEPRINT_LIMITS.itemTitleMax) || '予定',
    description: clampText(item.description, BLUEPRINT_LIMITS.itemDescMax),
    category: item.category,
    order: Math.max(0, Math.min(1000, Math.round(item.order))),
    spotAddress: clampText(item.spotAddress, BLUEPRINT_LIMITS.addressMax),
    spotAccess: clampText(item.spotAccess, BLUEPRINT_LIMITS.accessMax),
    spotHours: clampText(item.spotHours, BLUEPRINT_LIMITS.hoursMax),
    spotBudget: clampText(item.spotBudget, BLUEPRINT_LIMITS.spotBudgetMax),
    spotBackup: clampText(item.spotBackup, BLUEPRINT_LIMITS.spotBackupMax),
    spotUrl: clampText(item.spotUrl, BLUEPRINT_LIMITS.urlMax),
    spotMemo: clampText(item.spotMemo, BLUEPRINT_LIMITS.memoMax),
  };
}

function sanitizeKeywordPayload(note: KeywordNote, uid: string) {
  return {
    ownerId: uid,
    bookletId: note.bookletId,
    scheduleItemId: note.scheduleItemId,
    keyword: clampText(note.keyword, BLUEPRINT_LIMITS.keywordMax) || 'メモ',
    category: note.category,
    address: clampText(note.address, BLUEPRINT_LIMITS.addressMax),
    hours: clampText(note.hours, BLUEPRINT_LIMITS.hoursMax),
    budget: clampText(note.budget, BLUEPRINT_LIMITS.spotBudgetMax),
    url: clampText(note.url, BLUEPRINT_LIMITS.urlMax),
    memo: clampText(note.memo, BLUEPRINT_LIMITS.memoMax),
  };
}

function sanitizePackingPayload(item: PackingItem, uid: string) {
  return {
    ownerId: uid,
    bookletId: item.bookletId,
    label: clampText(item.label, BLUEPRINT_LIMITS.packingLabelMax) || '持ち物',
    category: item.category,
    checked: Boolean(item.checked),
    order: Math.max(0, Math.min(500, Math.round(item.order))),
  };
}

export async function fetchUserBooklets(uid: string): Promise<Booklet[]> {
  const path = 'booklets';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const coverPreset = normalizeCoverPreset(data.coverPreset);
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          templateId: (data.templateId ?? 'ensoku') as Booklet['templateId'],
          title: String(data.title ?? ''),
          subtitle: String(data.subtitle ?? ''),
          destination: String(data.destination ?? ''),
          dateRange: String(data.dateRange ?? ''),
          companions: String(data.companions ?? ''),
          ownerName: String(data.ownerName ?? ''),
          ownerRole: String(data.ownerRole ?? ''),
          coverPreset,
          dayCount: Number(data.dayCount ?? 1),
          enabledModules: normalizeModules(data.enabledModules),
          goals: Array.isArray(data.goals) ? data.goals.map(String) : [],
          rules: Array.isArray(data.rules) ? data.rules.map(String) : [],
          lodgingText: String(data.lodgingText ?? ''),
          rolesText: String(data.rolesText ?? ''),
          budgetText: String(data.budgetText ?? ''),
          emergencyText: String(data.emergencyText ?? ''),
          returnMemo: String(data.returnMemo ?? ''),
          reflectionNote: String(data.reflectionNote ?? ''),
          createdAt: toMillis(data.createdAt),
          updatedAt: toMillis(data.updatedAt),
        } as Booklet;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchBookletDetails(uid: string, booklet: Booklet): Promise<BookletBundle> {
  const basePath = `booklets/${booklet.id}`;

  const [scheduleItems, keywordNotes, packingItems] = await Promise.all([
    (async (): Promise<ScheduleItem[]> => {
      const path = `${basePath}/scheduleItems`;
      try {
        const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
        const snap = await getDocs(q);
        return snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            bookletId: booklet.id,
            day: Number(data.day ?? 1),
            time: String(data.time ?? ''),
            title: String(data.title ?? ''),
            description: String(data.description ?? ''),
            category: (data.category ?? 'sightseeing') as ScheduleItem['category'],
            order: Number(data.order ?? 0),
            spotAddress: String(data.spotAddress ?? ''),
            spotAccess: String(data.spotAccess ?? ''),
            spotHours: String(data.spotHours ?? ''),
            spotBudget: String(data.spotBudget ?? ''),
            spotBackup: String(data.spotBackup ?? ''),
            spotUrl: String(data.spotUrl ?? ''),
            spotMemo: String(data.spotMemo ?? ''),
            createdAt: toMillis(data.createdAt),
            updatedAt: toMillis(data.updatedAt),
          };
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    })(),
    (async (): Promise<KeywordNote[]> => {
      const path = `${basePath}/keywordNotes`;
      try {
        const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
        const snap = await getDocs(q);
        return snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            bookletId: booklet.id,
            scheduleItemId: String(data.scheduleItemId ?? 'global'),
            keyword: String(data.keyword ?? ''),
            category: (data.category ?? 'memo') as KeywordNote['category'],
            address: String(data.address ?? ''),
            hours: String(data.hours ?? ''),
            budget: String(data.budget ?? ''),
            url: String(data.url ?? ''),
            memo: String(data.memo ?? ''),
            createdAt: toMillis(data.createdAt),
            updatedAt: toMillis(data.updatedAt),
          };
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    })(),
    (async (): Promise<PackingItem[]> => {
      const path = `${basePath}/packingItems`;
      try {
        const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId ?? uid),
              bookletId: booklet.id,
              label: String(data.label ?? ''),
              category: (data.category ?? 'essentials') as PackingItem['category'],
              checked: Boolean(data.checked),
              order: Number(data.order ?? 0),
              createdAt: toMillis(data.createdAt),
              updatedAt: toMillis(data.updatedAt),
            };
          })
          .sort((a, b) => a.order - b.order);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    })(),
  ]);

  return {
    booklet,
    scheduleItems,
    keywordNotes,
    packingItems,
  };
}

export async function createCloudBooklet(uid: string, booklet: Booklet): Promise<void> {
  const path = `booklets/${booklet.id}`;
  try {
    await setDoc(doc(db, 'booklets', booklet.id), {
      ...sanitizeBookletPayload(booklet, uid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function importBundleToCloud(uid: string, bundle: BookletBundle): Promise<void> {
  await createCloudBooklet(uid, bundle.booklet);

  const path = `booklets/${bundle.booklet.id}`;
  try {
    type BatchWriteOp = {
      ref: ReturnType<typeof doc>;
      data: Record<string, unknown>;
    };
    const ops: BatchWriteOp[] = [];

    for (const item of bundle.scheduleItems.slice(0, 150)) {
      ops.push({
        ref: doc(db, 'booklets', bundle.booklet.id, 'scheduleItems', item.id),
        data: {
          ...sanitizeSchedulePayload({ ...item, bookletId: bundle.booklet.id }, uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
    for (const note of bundle.keywordNotes.slice(0, 150)) {
      ops.push({
        ref: doc(db, 'booklets', bundle.booklet.id, 'keywordNotes', note.id),
        data: {
          ...sanitizeKeywordPayload({ ...note, bookletId: bundle.booklet.id }, uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
    for (const item of bundle.packingItems.slice(0, 150)) {
      ops.push({
        ref: doc(db, 'booklets', bundle.booklet.id, 'packingItems', item.id),
        data: {
          ...sanitizePackingPayload({ ...item, bookletId: bundle.booklet.id }, uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    const BATCH_LIMIT = 400;
    for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + BATCH_LIMIT)) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudBooklet(
  uid: string,
  booklet: Booklet,
  action: 'cover' | 'dayCount' | 'modules' | 'prep' | 'reflection'
): Promise<void> {
  const path = `booklets/${booklet.id}`;
  const clean = sanitizeBookletPayload(booklet, uid);

  const payload =
    action === 'dayCount'
      ? { dayCount: clean.dayCount, updatedAt: serverTimestamp() }
      : action === 'modules'
        ? { enabledModules: clean.enabledModules, updatedAt: serverTimestamp() }
        : action === 'prep'
          ? {
              rules: clean.rules,
              lodgingText: clean.lodgingText,
              rolesText: clean.rolesText,
              budgetText: clean.budgetText,
              emergencyText: clean.emergencyText,
              updatedAt: serverTimestamp(),
            }
          : action === 'reflection'
            ? {
                returnMemo: clean.returnMemo,
                reflectionNote: clean.reflectionNote,
                updatedAt: serverTimestamp(),
              }
            : {
                title: clean.title,
                subtitle: clean.subtitle,
                destination: clean.destination,
                dateRange: clean.dateRange,
                companions: clean.companions,
                ownerName: clean.ownerName,
                ownerRole: clean.ownerRole,
                coverPreset: clean.coverPreset,
                goals: clean.goals,
                updatedAt: serverTimestamp(),
              };

  try {
    await updateDoc(doc(db, 'booklets', booklet.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudBooklet(uid: string, bundle: BookletBundle): Promise<void> {
  const bookletId = bundle.booklet.id;
  const path = `booklets/${bookletId}`;
  try {
    const refs = [
      ...bundle.scheduleItems.map((s) => doc(db, 'booklets', bookletId, 'scheduleItems', s.id)),
      ...bundle.keywordNotes.map((k) => doc(db, 'booklets', bookletId, 'keywordNotes', k.id)),
      ...bundle.packingItems.map((p) => doc(db, 'booklets', bookletId, 'packingItems', p.id)),
    ];
    const BATCH_LIMIT = 400;
    for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + BATCH_LIMIT)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, 'booklets', bookletId));
    void uid;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudScheduleItem(uid: string, item: ScheduleItem): Promise<void> {
  const path = `booklets/${item.bookletId}/scheduleItems/${item.id}`;
  try {
    await setDoc(doc(db, 'booklets', item.bookletId, 'scheduleItems', item.id), {
      ...sanitizeSchedulePayload(item, uid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudScheduleItem(uid: string, item: ScheduleItem): Promise<void> {
  const path = `booklets/${item.bookletId}/scheduleItems/${item.id}`;
  const clean = sanitizeSchedulePayload(item, uid);
  try {
    await updateDoc(doc(db, 'booklets', item.bookletId, 'scheduleItems', item.id), {
      day: clean.day,
      time: clean.time,
      title: clean.title,
      description: clean.description,
      category: clean.category,
      order: clean.order,
      spotAddress: clean.spotAddress,
      spotAccess: clean.spotAccess,
      spotHours: clean.spotHours,
      spotBudget: clean.spotBudget,
      spotBackup: clean.spotBackup,
      spotUrl: clean.spotUrl,
      spotMemo: clean.spotMemo,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudScheduleItem(bookletId: string, itemId: string): Promise<void> {
  const path = `booklets/${bookletId}/scheduleItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'booklets', bookletId, 'scheduleItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudKeywordNote(uid: string, note: KeywordNote): Promise<void> {
  const path = `booklets/${note.bookletId}/keywordNotes/${note.id}`;
  try {
    await setDoc(doc(db, 'booklets', note.bookletId, 'keywordNotes', note.id), {
      ...sanitizeKeywordPayload(note, uid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudKeywordNote(uid: string, note: KeywordNote): Promise<void> {
  const path = `booklets/${note.bookletId}/keywordNotes/${note.id}`;
  const clean = sanitizeKeywordPayload(note, uid);
  try {
    await updateDoc(doc(db, 'booklets', note.bookletId, 'keywordNotes', note.id), {
      keyword: clean.keyword,
      category: clean.category,
      address: clean.address,
      hours: clean.hours,
      budget: clean.budget,
      url: clean.url,
      memo: clean.memo,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudKeywordNote(bookletId: string, noteId: string): Promise<void> {
  const path = `booklets/${bookletId}/keywordNotes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'booklets', bookletId, 'keywordNotes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudPackingItem(uid: string, item: PackingItem): Promise<void> {
  const path = `booklets/${item.bookletId}/packingItems/${item.id}`;
  try {
    await setDoc(doc(db, 'booklets', item.bookletId, 'packingItems', item.id), {
      ...sanitizePackingPayload(item, uid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCloudPackingItem(
  bookletId: string,
  itemId: string,
  checked: boolean
): Promise<void> {
  const path = `booklets/${bookletId}/packingItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'booklets', bookletId, 'packingItems', itemId), {
      checked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudPackingItem(uid: string, item: PackingItem): Promise<void> {
  const path = `booklets/${item.bookletId}/packingItems/${item.id}`;
  const clean = sanitizePackingPayload(item, uid);
  try {
    await updateDoc(doc(db, 'booklets', item.bookletId, 'packingItems', item.id), {
      label: clean.label,
      category: clean.category,
      order: clean.order,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetCloudPackingChecks(
  bookletId: string,
  itemIds: string[]
): Promise<void> {
  if (itemIds.length === 0) return;
  const path = `booklets/${bookletId}/packingItems`;
  try {
    const BATCH_LIMIT = 400;
    for (let i = 0; i < itemIds.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db);
      for (const id of itemIds.slice(i, i + BATCH_LIMIT)) {
        batch.update(doc(db, 'booklets', bookletId, 'packingItems', id), {
          checked: false,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudPackingItem(bookletId: string, itemId: string): Promise<void> {
  const path = `booklets/${bookletId}/packingItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'booklets', bookletId, 'packingItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
