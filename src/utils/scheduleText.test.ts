import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  BOOKLET_TEMPLATES,
  buildTemplateShowcaseBundle,
  createBookletFromTemplate,
  duplicateBookletBundle,
  getTemplateCoverFieldLabels,
  getTemplateSectionLabels,
} from '../data/templates';
import {
  BLUEPRINT_LIMITS,
  buildGoogleMapsUrl,
  canMoveScheduleItem,
  computeBudgetSummary,
  estimateCompanionCount,
  extractKeywordSuggestions,
  extractPhoneNumbers,
  filterScheduleItems,
  formatBookletShareText,
  formatBudgetLines,
  formatCoverYearHeader,
  formatMinutesToTime,
  formatRoleLines,
  generateEntityId,
  hasSpotDetails,
  isValidEntityId,
  normalizeFullWidthNumbers,
  parseBudgetLines,
  parseRoleLines,
  parseTimeToMinutes,
  reorderDayScheduleItems,
  sanitizeExternalUrl,
  serializeBudgetLines,
  serializeRoleLines,
  shiftScheduleTimes,
  sortScheduleItems,
  suggestNextScheduleTime,
  sumBudgetYen,
  tokenizeScheduleText,
  validateScheduleForm,
} from './scheduleText';
import {
  decodeShareBookletFromHash,
  encodeShareBookletToHash,
  parseImportedBookletJson,
  serializeBookletJson,
} from './shareCodec';
import {
  buildSafeDocxFilename,
  dataUrlToImagePayload,
  generateBookletDocxBytes,
} from './wordExport';
import type { KeywordNote, ScheduleItem } from '../types/booklet';

const baseNote = (overrides: Partial<KeywordNote>): KeywordNote => ({
  id: 'note-1',
  ownerId: 'local',
  bookletId: 'b-1',
  scheduleItemId: 'item-1',
  keyword: 'のりおりくん',
  category: 'transit',
  address: '鎌倉駅',
  hours: '終日',
  budget: '800円',
  url: '',
  memo: '江ノ電1日乗車券',
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
});

const baseItem = (overrides: Partial<ScheduleItem>): ScheduleItem => ({
  id: 'item-1',
  ownerId: 'local',
  bookletId: 'b-1',
  day: 1,
  time: '09:15',
  title: '鎌倉駅 集合',
  description: '',
  category: 'transit',
  order: 0,
  spotAddress: '',
  spotAccess: '',
  spotHours: '',
  spotBudget: '',
  spotBackup: '',
  spotUrl: '',
  spotMemo: '',
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
});

test('tokenizeScheduleText splits clickable keywords inside schedule text', () => {
  const notes = [
    baseNote({ id: 'n1', keyword: 'のりおりくん', scheduleItemId: 'item-1' }),
    baseNote({ id: 'n2', keyword: '江ノ電', scheduleItemId: 'global' }),
  ];

  const segments = tokenizeScheduleText(
    '江ノ電の改札横でのりおりくんを購入してから出発。',
    'item-1',
    notes
  );

  assert.equal(segments.length, 4);
  assert.equal(segments[0].type, 'keyword');
  assert.equal(segments[0].text, '江ノ電');
  assert.equal(segments[2].type, 'keyword');
  assert.equal(segments[2].text, 'のりおりくん');
  assert.equal(segments[2].note?.id, 'n1');
});

test('tokenizeScheduleText prioritizes longer overlapping keywords', () => {
  const notes = [
    baseNote({ id: 'short', keyword: '長谷', scheduleItemId: 'item-1' }),
    baseNote({ id: 'long', keyword: '長谷寺のあじさい路', scheduleItemId: 'item-1' }),
  ];

  const segments = tokenizeScheduleText('長谷寺のあじさい路をゆっくり歩く', 'item-1', notes);
  assert.equal(segments[0].type, 'keyword');
  assert.equal(segments[0].note?.id, 'long');
});

test('sortScheduleItems orders by day, then time (including full-width Japanese digits), then order', () => {
  const sorted = sortScheduleItems([
    baseItem({ id: 'c', day: 2, time: '08:00', order: 0 }),
    baseItem({ id: 'b', day: 1, time: '12:30', order: 0 }),
    baseItem({ id: 'fw', day: 1, time: '０８：４５', order: 3 }),
    baseItem({ id: 'a', day: 1, time: '09:00', order: 1 }),
    baseItem({ id: 'd', day: 1, time: 'お昼ごろ', order: 2 }),
  ]);

  assert.deepEqual(
    sorted.map((s) => s.id),
    ['fw', 'a', 'b', 'd', 'c']
  );
  assert.equal(normalizeFullWidthNumbers('０８：４５'), '08:45');
  assert.equal(parseTimeToMinutes('09:15'), 555);
  assert.equal(parseTimeToMinutes('０９：１５'), 555);
  assert.equal(parseTimeToMinutes('お昼ごろ'), Number.MAX_SAFE_INTEGER);
});

test('budget and role line parsers support per_person vs shared scopes and compute accurate split totals', () => {
  const entries = [
    { label: '新幹線往復', amount: 14000, scope: 'per_person' as const },
    { label: 'レンタカー', amount: 12000, scope: 'shared' as const },
  ];
  assert.equal(
    serializeBudgetLines(entries),
    '新幹線往復: 14000\nレンタカー [割り勘]: 12000'
  );
  const rawBudget = formatBudgetLines(entries);
  const parsedBudget = parseBudgetLines(rawBudget);
  assert.equal(parsedBudget.length, 2);
  assert.equal(parsedBudget[0].scope, 'per_person');
  assert.equal(parsedBudget[1].scope, 'shared');
  assert.equal(sumBudgetYen(parsedBudget), 26000);

  // For 3 people: 14,000 per person + 12,000 / 3 = 18,000 per person; grand total = 14,000*3 + 12,000 = 54,000
  const summary3 = computeBudgetSummary(parsedBudget, 3);
  assert.equal(summary3.individualTotal, 14000);
  assert.equal(summary3.sharedTotal, 12000);
  assert.equal(summary3.hasShared, true);
  assert.equal(summary3.perPersonTotal, 18000);
  assert.equal(summary3.grandTotal, 54000);

  // Kyoto sample: all untagged entries default to per_person, so 3 people does NOT falsely divide by 3
  const kyoto = createBookletFromTemplate('shugaku', { ownerId: 'local' });
  const kyotoBudget = parseBudgetLines(kyoto.booklet.budgetText);
  const kyotoSummary = computeBudgetSummary(kyotoBudget, 3);
  assert.equal(kyotoSummary.perPersonTotal, 54000);
  assert.equal(kyotoSummary.sharedTotal, 0);

  const fullWidthParsed = parseBudgetLines('新幹線: １４０００\nお土産: ３２００');
  assert.equal(sumBudgetYen(fullWidthParsed), 17200);

  const roleEntries = [
    { member: 'たろう', role: 'しおり・行程係' },
    { member: 'はなこ', role: 'ごはん調査係' },
  ];
  assert.equal(
    serializeRoleLines(roleEntries),
    'たろう: しおり・行程係\nはなこ: ごはん調査係'
  );
  const rawRoles = formatRoleLines(roleEntries);
  const parsedRoles = parseRoleLines(rawRoles);
  assert.equal(parsedRoles[0].member, 'たろう');
  assert.equal(parsedRoles[1].role, 'ごはん調査係');
});

test('shiftScheduleTimes shifts HH:MM times cleanly while preserving flexible labels and other days', () => {
  assert.equal(formatMinutesToTime(555), '09:15');
  assert.equal(formatMinutesToTime(-10), '00:00');
  assert.equal(formatMinutesToTime(1500), '25:00');
  assert.equal(formatMinutesToTime(2000), '29:59');

  const items = [
    baseItem({ id: 'a', day: 1, time: '09:15', order: 0 }),
    baseItem({ id: 'b', day: 1, time: '11:45', order: 1 }),
    baseItem({ id: 'flex', day: 1, time: 'お昼ごろ', order: 2 }),
    baseItem({ id: 'day2', day: 2, time: '10:00', order: 0 }),
  ];

  const shiftedAll = shiftScheduleTimes(items, 1, 30);
  assert.equal(shiftedAll.find((i) => i.id === 'a')?.time, '09:45');
  assert.equal(shiftedAll.find((i) => i.id === 'b')?.time, '12:15');
  assert.equal(shiftedAll.find((i) => i.id === 'flex')?.time, 'お昼ごろ');
  assert.equal(shiftedAll.find((i) => i.id === 'day2')?.time, '10:00');

  // Shift only from item 'b' onward
  const shiftedFromB = shiftScheduleTimes(items, 1, -15, 'b');
  assert.equal(shiftedFromB.find((i) => i.id === 'a')?.time, '09:15');
  assert.equal(shiftedFromB.find((i) => i.id === 'b')?.time, '11:30');
});

test('JSON backup export/import and shareable URL hash round-trip faithfully', () => {
  const original = createBookletFromTemplate('ensoku', { ownerId: 'local' });
  const json = serializeBookletJson(original);
  const restored = parseImportedBookletJson(json, 'user-abc');
  assert.ok(restored !== null);
  assert.notEqual(restored.booklet.id, original.booklet.id);
  assert.equal(restored.booklet.ownerId, 'user-abc');
  assert.equal(restored.booklet.title, original.booklet.title);
  assert.equal(restored.scheduleItems.length, original.scheduleItems.length);
  assert.equal(restored.keywordNotes.length, original.keywordNotes.length);
  assert.equal(restored.packingItems.length, original.packingItems.length);

  // Shareable hash round-trip
  const hash = encodeShareBookletToHash(original);
  assert.ok(hash.startsWith('#share='));
  const decoded = decodeShareBookletFromHash(hash);
  assert.ok(decoded !== null);
  assert.equal(decoded?.booklet.title, original.booklet.title);
  assert.equal(decoded?.scheduleItems.length, original.scheduleItems.length);
  assert.equal(decoded?.keywordNotes.length, original.keywordNotes.length);
  assert.equal(decoded?.packingItems.length, original.packingItems.length);
  assert.equal(decodeShareBookletFromHash('#share=invalid!!!'), null);
});

test('sanitizeExternalUrl, ID validation, and form validation enforce safety', () => {
  assert.equal(sanitizeExternalUrl('https://example.com/spot'), 'https://example.com/spot');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(isValidEntityId(generateEntityId('booklet')), true);
  assert.equal(isValidEntityId('invalid id'), false);
  assert.equal(validateScheduleForm({ time: '10:00', title: '', description: '' }).valid, false);
  assert.equal(hasSpotDetails(baseItem({ spotBackup: '雨の日は美術館へ' })), true);
});

test('all booklet templates satisfy keyword matching, day bounds, URL safety, and blueprint limits', () => {
  for (const tpl of BOOKLET_TEMPLATES) {
    const bundle = createBookletFromTemplate(tpl.id, { ownerId: 'local' });
    assert.ok(
      bundle.booklet.title.length > 0 &&
        bundle.booklet.title.length <= BLUEPRINT_LIMITS.bookletTitleMax
    );
    assert.ok(
      bundle.booklet.dayCount >= BLUEPRINT_LIMITS.dayMin &&
        bundle.booklet.dayCount <= BLUEPRINT_LIMITS.dayMax
    );
    assert.ok(bundle.booklet.goals.length <= BLUEPRINT_LIMITS.bookletGoalsMaxItems);
    assert.ok(bundle.booklet.rules.length <= BLUEPRINT_LIMITS.bookletRulesMaxItems);
    assert.ok(bundle.booklet.lodgingText.length <= BLUEPRINT_LIMITS.lodgingMax);
    assert.ok(bundle.booklet.rolesText.length <= BLUEPRINT_LIMITS.rolesMax);
    assert.ok(bundle.booklet.budgetText.length <= BLUEPRINT_LIMITS.budgetMax);
    assert.ok(bundle.booklet.emergencyText.length <= BLUEPRINT_LIMITS.emergencyMax);
    assert.ok(bundle.booklet.returnMemo.length <= BLUEPRINT_LIMITS.returnMemoMax);

    for (const item of bundle.scheduleItems) {
      assert.ok(
        item.day >= 1 && item.day <= bundle.booklet.dayCount,
        `${tpl.id} schedule item day out of bounds: ${item.title}`
      );
      if (item.spotUrl) {
        assert.ok(sanitizeExternalUrl(item.spotUrl), `${tpl.id} invalid spotUrl on ${item.title}`);
      }
      const itemKeywords = bundle.keywordNotes.filter((k) => k.scheduleItemId === item.id);
      for (const kw of itemKeywords) {
        assert.ok(
          item.description.includes(kw.keyword),
          `${tpl.id}: keyword "${kw.keyword}" missing from description of "${item.title}"`
        );
        if (kw.url) {
          assert.ok(sanitizeExternalUrl(kw.url), `${tpl.id} invalid keyword url on ${kw.keyword}`);
        }
      }
    }

    const blankBundle = createBookletFromTemplate(tpl.id, {
      ownerId: 'local',
      startBlank: true,
    });
    assert.equal(blankBundle.scheduleItems.length, 0);
    assert.equal(blankBundle.keywordNotes.length, 0);
    assert.equal(blankBundle.booklet.ownerName, '');
    assert.equal(blankBundle.booklet.ownerRole, '');
  }
});

test('buildGoogleMapsUrl and extractPhoneNumbers handle addresses and full-width Japanese phone numbers', () => {
  assert.equal(buildGoogleMapsUrl('  '), null);
  assert.equal(
    buildGoogleMapsUrl('神奈川県鎌倉市小町1-1-1'),
    'https://www.google.com/maps/search/?api=1&query=%E7%A5%9E%E5%A5%88%E5%B7%9D%E7%9C%8C%E9%8E%8C%E5%80%89%E5%B8%82%E5%B0%8F%E7%94%BA1-1-1'
  );

  const phones = extractPhoneNumbers(
    '宿の連絡先：０４６０－８２－１２３４ / 緊急：090-1234-5678（重複 0460-82-1234）'
  );
  assert.deepEqual(phones, ['0460-82-1234', '090-1234-5678']);
});

test('canMoveScheduleItem and reorderDayScheduleItems swap same-time or flexible items only', () => {
  const items = [
    baseItem({ id: 'fixed', day: 1, time: '09:00', order: 0 }),
    baseItem({ id: 'flex1', day: 1, time: '朝ごろ', order: 1 }),
    baseItem({ id: 'flex2', day: 1, time: 'お昼', order: 2 }),
    baseItem({ id: 'day2', day: 2, time: '朝ごろ', order: 0 }),
  ];

  const day1Initial = sortScheduleItems(items.filter((s) => s.day === 1));
  assert.equal(canMoveScheduleItem(day1Initial, 1, 'up'), false);
  assert.equal(canMoveScheduleItem(day1Initial, 1, 'down'), true);
  assert.equal(canMoveScheduleItem(day1Initial, 2, 'up'), true);
  assert.equal(canMoveScheduleItem(day1Initial, 2, 'down'), false);

  const swapped = reorderDayScheduleItems(items, 1, 'flex2', 'up');
  const day1Sorted = sortScheduleItems(swapped).filter((s) => s.day === 1);
  assert.deepEqual(
    day1Sorted.map((s) => s.id),
    ['fixed', 'flex2', 'flex1']
  );
});

test('extractKeywordSuggestions suggests candidate phrases and excludes existing ones', () => {
  const candidates = extractKeywordSuggestions(
    '「長谷寺」のあじさい路を歩いてから、由比ヶ浜で休憩する。',
    ['長谷寺']
  );
  assert.ok(!candidates.includes('長谷寺'));
  assert.ok(candidates.length > 0);
});

test('estimateCompanionCount parses Japanese companion labels accurately', () => {
  assert.equal(estimateCompanionCount('ひとり'), 1);
  assert.equal(estimateCompanionCount('4人グループ'), 4);
  assert.equal(estimateCompanionCount('親子3人（母・私・弟）'), 3);
  assert.equal(estimateCompanionCount('２名'), 2);
  assert.equal(estimateCompanionCount(''), 1);
});

test('formatBookletShareText produces readable plain text with cover, schedule, details, and prep', () => {
  const bundle = createBookletFromTemplate('ensoku', { ownerId: 'local' });
  const text = formatBookletShareText(bundle);
  assert.ok(text.includes(bundle.booklet.title));
  assert.ok(text.includes('■ この旅でやりたいこと'));
  assert.ok(text.includes('■ 行程表（1日目）'));
  assert.ok(text.includes('■ 持ち物リスト'));
  assert.ok(text.includes('■ 旅の予算メモ'));
  assert.ok(text.includes('1人あたり'));
});

test('duplicateBookletBundle remaps all IDs, preserves keyword links, resets packing checks, and obeys title limit', () => {
  const source = createBookletFromTemplate('shugaku', {
    ownerId: 'local',
    title: 'あ'.repeat(BLUEPRINT_LIMITS.bookletTitleMax),
  });
  source.packingItems[0].checked = true;

  const copy = duplicateBookletBundle(source, 'user-2');
  assert.notEqual(copy.booklet.id, source.booklet.id);
  assert.equal(copy.booklet.ownerId, 'user-2');
  assert.ok(copy.booklet.title.endsWith('（コピー）'));
  assert.ok(copy.booklet.title.length <= BLUEPRINT_LIMITS.bookletTitleMax);
  assert.equal(copy.scheduleItems.length, source.scheduleItems.length);
  assert.equal(copy.keywordNotes.length, source.keywordNotes.length);
  assert.ok(copy.packingItems.every((p) => p.checked === false));

  const newScheduleIds = new Set(copy.scheduleItems.map((s) => s.id));
  for (const kw of copy.keywordNotes) {
    assert.ok(
      kw.scheduleItemId === 'global' || newScheduleIds.has(kw.scheduleItemId),
      `Copied keyword note ${kw.keyword} should point to a new schedule item ID`
    );
  }
});

test('buildTemplateShowcaseBundle produces complete finished examples for all 6 templates (5 standard + 1 site original)', () => {
  assert.equal(BOOKLET_TEMPLATES.length, 6);
  const standardTemplates = BOOKLET_TEMPLATES.filter((t) => !t.isOriginal);
  const originalTemplates = BOOKLET_TEMPLATES.filter((t) => t.isOriginal);
  assert.equal(standardTemplates.length, 5);
  assert.equal(originalTemplates.length, 1);
  assert.equal(originalTemplates[0].id, 'solo');
  assert.ok(BOOKLET_TEMPLATES.some((t) => t.id === 'company'));

  for (const tpl of BOOKLET_TEMPLATES) {
    assert.ok(tpl.shortName.length > 0);
    assert.ok(tpl.categoryTag.length > 0);
    assert.ok(tpl.tagline.length > 0);
    assert.ok(tpl.finishFormat.length > 0);
    assert.equal(tpl.patternStrengths.length, 3);
    const labels = getTemplateSectionLabels(tpl.id);
    assert.ok(labels.goalsHeading.length > 0);
    assert.ok(labels.rulesHeading.length > 0);
    assert.ok(labels.rolesHeading.length > 0);
    assert.ok(tpl.sample.completedReflectionNote.trim().length > 40);

    const showcase = buildTemplateShowcaseBundle(tpl.id);
    assert.equal(showcase.booklet.id, `showcase_${tpl.id}`);
    assert.equal(showcase.booklet.reflectionNote, tpl.sample.completedReflectionNote);
    assert.ok(
      showcase.scheduleItems.length >= 4,
      `${tpl.id} should have at least 4 schedule items`
    );
    assert.ok(
      showcase.keywordNotes.length >= showcase.scheduleItems.length,
      `${tpl.id} should have at least 1 interactive keyword note per schedule item`
    );
    assert.ok(
      showcase.booklet.ownerName.length > 0 && showcase.booklet.ownerName !== 'なまえ',
      `${tpl.id} should have a realistic sample ownerName`
    );
    assert.ok(
      parseBudgetLines(showcase.booklet.budgetText).length >= 3,
      `${tpl.id} should have realistic budget entries ready when budget module is enabled`
    );
    assert.ok(showcase.packingItems.some((p) => p.checked));

    // Every schedule item should have at least 1 matching clickable keyword note
    for (const item of showcase.scheduleItems) {
      assert.ok(
        showcase.keywordNotes.some((kw) => kw.scheduleItemId === item.id),
        `${tpl.id}: schedule item "${item.title}" should have an interactive keyword note`
      );
    }

    // Every day from 1..dayCount must have at least 1 scheduled item
    for (let d = 1; d <= showcase.booklet.dayCount; d++) {
      assert.ok(
        showcase.scheduleItems.some((s) => s.day === d),
        `${tpl.id} day ${d} should have at least one schedule item`
      );
    }

    // Creating a normal user booklet leaves reflectionNote clean for the user's own trip
    const normal = createBookletFromTemplate(tpl.id, { ownerId: 'local' });
    assert.equal(normal.booklet.reflectionNote, '');
  }
});

/** Minimal ZIP entry extractor using Node's built-in zlib (supports stored & deflated entries) */
function extractZipEntryUtf8(zipBytes: Uint8Array, targetPath: string): string | null {
  const buf = Buffer.from(zipBytes);
  // Find End of Central Directory (EOCD) signature 0x06054b50 from end
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return null;

  const centralDirSize = buf.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = buf.readUInt32LE(eocdOffset + 16);
  let cursor = centralDirOffset;

  while (cursor < centralDirOffset + centralDirSize) {
    if (buf.readUInt32LE(cursor) !== 0x02014b50) break;
    const compressionMethod = buf.readUInt16LE(cursor + 10);
    const compressedSize = buf.readUInt32LE(cursor + 20);
    const fileNameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const localHeaderOffset = buf.readUInt32LE(cursor + 42);
    const fileName = buf.toString('utf8', cursor + 46, cursor + 46 + fileNameLen);

    if (fileName === targetPath) {
      const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const slice = buf.subarray(dataStart, dataStart + compressedSize);
      if (compressionMethod === 0) return slice.toString('utf8');
      if (compressionMethod === 8) return zlib.inflateRawSync(slice).toString('utf8');
      return null;
    }

    cursor += 46 + fileNameLen + extraLen + commentLen;
  }
  return null;
}

test('wordExport builds valid .docx archives with Japanese content, template-specific headings, options, and safe filenames', async () => {
  assert.equal(buildSafeDocxFilename('鎌倉 / 遠足: 2026?'), '鎌倉 _ 遠足_ 2026_.docx');
  assert.equal(buildSafeDocxFilename('   '), 'tabi-no-shiori.docx');

  // 1x1 transparent PNG data URL
  const tinyPngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  const decodedImg = dataUrlToImagePayload(tinyPngDataUrl, { width: 120, height: 160 });
  assert.ok(decodedImg !== null);
  assert.equal(decodedImg?.type, 'png');
  assert.equal(decodedImg?.width, 120);
  assert.equal(dataUrlToImagePayload('not-a-data-url'), null);
  assert.equal(dataUrlToImagePayload('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), null);

  // Full 2-day showcase booklet (Kyoto) with checked packing items, roles, lodging, budget, rules, reflection
  const kyoto = buildTemplateShowcaseBundle('shugaku');
  const bytes = await generateBookletDocxBytes(kyoto, {
    printOptions: { compact: false, hideCheckedPacking: false },
    coverImage: decodedImg,
  });

  // Verify OOXML ZIP magic header: PK\x03\x04
  assert.ok(bytes.length > 4000, `Expected .docx > 4KB, got ${bytes.length}`);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const documentXml = extractZipEntryUtf8(bytes, 'word/document.xml');
  assert.ok(documentXml !== null, 'word/document.xml must exist inside generated .docx');
  assert.ok(documentXml.includes(kyoto.booklet.title), 'Document XML must include booklet title');
  assert.ok(documentXml.includes('はじめに'), 'Document XML must include dedicated Opening Page');
  assert.ok(documentXml.includes('この旅でやりたいこと'), 'Document XML must use natural Japanese heading');
  assert.ok(!documentXml.includes('この旅のめあて'), 'Document XML must not use legacy めあて wording');
  assert.ok(!documentXml.includes('おこづかい'), 'Document XML must not use legacy おこづかい wording');
  assert.ok(documentXml.includes('01.'), 'Document XML must include Chapter 01');
  assert.ok(documentXml.includes('02.'), 'Document XML must include Chapter 02');
  assert.ok(documentXml.includes('03.'), 'Document XML must include Chapter 03');
  assert.ok(documentXml.includes(kyoto.scheduleItems[0].title), 'Document XML must include schedule item title');
  assert.ok(documentXml.includes(kyoto.keywordNotes[0].keyword), 'Document XML must include keyword note');
  assert.ok(documentXml.includes('☑ '), 'Default export should preserve checked packing items');

  // Verify hideCheckedPacking & compact options
  const cleanBytes = await generateBookletDocxBytes(kyoto, {
    printOptions: { compact: true, hideCheckedPacking: true },
  });
  const cleanXml = extractZipEntryUtf8(cleanBytes, 'word/document.xml');
  assert.ok(cleanXml !== null);
  assert.ok(!cleanXml.includes('☑ '), 'hideCheckedPacking=true should export all unchecked boxes');
  assert.ok(cleanXml.includes('☐ '), 'Packing checklist should include ☐ checkboxes');

  // Verify newly added company trip template uses real-world Japanese corporate retreat headings in Word export
  const company = buildTemplateShowcaseBundle('company');
  const companyBytes = await generateBookletDocxBytes(company, {
    printOptions: { compact: false, hideCheckedPacking: false },
  });
  const companyXml = extractZipEntryUtf8(companyBytes, 'word/document.xml');
  assert.ok(companyXml !== null, 'company .docx must include word/document.xml');
  assert.ok(companyXml.includes('幹事からの挨拶・旅のテーマ'));
  assert.ok(companyXml.includes('宿泊先・大浴場・宴会会場案内'));
  assert.ok(companyXml.includes('部屋割り・座席・幹事体制'));
  assert.ok(companyXml.includes('幹事連絡先・緊急時メモ'));
});

test('suggestNextScheduleTime and filterScheduleItems support smart schedule entry and instant search', () => {
  assert.equal(suggestNextScheduleTime([]), '09:00');
  assert.equal(
    suggestNextScheduleTime([baseItem({ time: '朝ごろ' })]),
    '09:00'
  );
  assert.equal(
    suggestNextScheduleTime([
      baseItem({ id: 'a', time: '09:15' }),
      baseItem({ id: 'b', time: '14:30' }),
      baseItem({ id: 'c', time: '夕方' }),
    ]),
    '15:30'
  );
  assert.equal(
    suggestNextScheduleTime([baseItem({ id: 'late', time: '23:10' })]),
    '23:30'
  );

  const items = [
    baseItem({
      id: 'i1',
      title: '鎌倉駅 集合',
      category: 'transit',
      description: '改札横でのりおりくんを購入',
      spotBackup: '雨ならタクシー',
    }),
    baseItem({
      id: 'i2',
      title: 'しらす丼ランチ',
      category: 'food',
      spotAddress: '長谷通り',
    }),
  ];
  const notes = [
    baseNote({ id: 'k1', scheduleItemId: 'i1', keyword: 'のりおりくん', memo: '券売機で買える' }),
  ];

  assert.equal(filterScheduleItems(items, notes, '', 'all').length, 2);
  assert.equal(filterScheduleItems(items, notes, '', 'food').length, 1);
  assert.equal(filterScheduleItems(items, notes, '券売機', 'all')[0]?.id, 'i1');
  assert.equal(filterScheduleItems(items, notes, 'タクシー', 'all')[0]?.id, 'i1');
  assert.equal(filterScheduleItems(items, notes, '長谷', 'food')[0]?.id, 'i2');
  assert.equal(filterScheduleItems(items, notes, '長谷', 'transit').length, 0);
});

test('cross-screen consistency: dynamic fiscal years, custom ownerRole clearing, template share text, and Word colophon', async () => {
  // 1. Dynamic Reiwa / Gregorian year derivation
  assert.equal(
    formatCoverYearHeader('ensoku', '2026年5月15日（金）'),
    '令和8年度 · 校外学習のしおり'
  );
  assert.equal(
    formatCoverYearHeader('ensoku', '2027年5月14日（金）'),
    '令和9年度 · 校外学習のしおり'
  );
  assert.equal(
    formatCoverYearHeader('ensoku', '令和10年6月1日'),
    '令和10年度 · 校外学習のしおり'
  );
  assert.equal(formatCoverYearHeader('ensoku', '5月15日（金）'), '校外学習のしおり');
  assert.equal(
    formatCoverYearHeader('company', '２０２８年10月12日〜13日'),
    '2028年度 社員旅行のしおり'
  );
  assert.equal(formatCoverYearHeader('company', '10月16日〜17日'), '社員旅行のしおり');

  // 2. Custom ownerName clears stale sample ownerRole
  const customCompany = createBookletFromTemplate('company', {
    ownerId: 'local',
    dateRange: '2027年11月5日（金）〜11月6日（土）',
    ownerName: '総務部・山田',
  });
  assert.equal(customCompany.booklet.ownerName, '総務部・山田');
  assert.equal(customCompany.booklet.ownerRole, '');

  // 3. Template-aware share text uses real-world template labels & headings
  const companyCoverLabels = getTemplateCoverFieldLabels('company');
  const companySectionLabels = getTemplateSectionLabels('company');
  const shareText = formatBookletShareText(customCompany, {
    destination: companyCoverLabels.destination,
    dateRange: companyCoverLabels.dateRange,
    companions: companyCoverLabels.companions,
    ownerName: companyCoverLabels.ownerName,
    goalsHeading: companySectionLabels.goalsHeading,
    lodgingHeading: companySectionLabels.lodgingHeading,
    rolesHeading: companySectionLabels.rolesHeading,
    budgetHeading: companySectionLabels.budgetHeading,
    rulesHeading: companySectionLabels.rulesHeading,
    emergencyHeading: companySectionLabels.emergencyHeading,
  });
  assert.ok(shareText.includes('参加部署：'));
  assert.ok(shareText.includes('作成（幹事）：総務部・山田'));
  assert.ok(!shareText.includes('社員旅行 実行委員'));
  assert.ok(shareText.includes('■ 幹事からの挨拶・旅のテーマ'));
  assert.ok(shareText.includes('■ 宿泊先・大浴場・宴会会場案内'));

  // 4. Word export aligns cover fiscal year, ensoku slogan, and colophon labels
  const companyBytes = await generateBookletDocxBytes(customCompany);
  const companyXml = extractZipEntryUtf8(companyBytes, 'word/document.xml');
  assert.ok(companyXml !== null);
  assert.ok(companyXml.includes('2027年度 社員旅行のしおり'));
  assert.ok(companyXml.includes('作成（幹事）'));
  assert.ok(companyXml.includes('総務部・山田'));
  assert.ok(!companyXml.includes('社員旅行 実行委員'));

  const ensoku2027 = createBookletFromTemplate('ensoku', {
    ownerId: 'local',
    dateRange: '2027年5月14日（金）',
  });
  const ensokuBytes = await generateBookletDocxBytes(ensoku2027);
  const ensokuXml = extractZipEntryUtf8(ensokuBytes, 'word/document.xml');
  assert.ok(ensokuXml !== null);
  assert.ok(ensokuXml.includes('令和9年度 · 校外学習のしおり'));
  assert.ok(ensokuXml.includes(`〜 ${ensoku2027.booklet.subtitle} 〜`));
});



