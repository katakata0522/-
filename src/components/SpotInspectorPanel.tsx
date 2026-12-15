import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  Check,
  Clock,
  ExternalLink,
  Link2,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Train,
  Trash2,
  Umbrella,
  Wallet,
  X,
} from 'lucide-react';
import {
  SPOT_CATEGORY_LABELS,
  type ActiveInspector,
  type KeywordNote,
  type KeywordNotePayload,
  type ScheduleItem,
  type ScheduleSpotUpdatePayload,
  type SpotCategory,
} from '../types/booklet';
import {
  BLUEPRINT_LIMITS,
  buildGoogleMapsUrl,
  extractKeywordSuggestions,
  extractPhoneNumbers,
  hasSpotDetails,
  sanitizeExternalUrl,
} from '../utils/scheduleText';

interface SpotInspectorPanelProps {
  dayCount: number;
  inspector: ActiveInspector;
  scheduleItem: ScheduleItem | null;
  keywordNote: KeywordNote | null;
  relatedKeywords: KeywordNote[];
  readOnly?: boolean;
  prefillKeywordRequest?: { scheduleItemId: string; phrase: string; nonce: number } | null;
  onDirtyChange?: (dirty: boolean) => void;
  onCloseMobile?: () => void;
  onSelectScheduleItem: (itemId: string) => void;
  onSelectKeywordNote: (noteId: string, scheduleItemId: string) => void;
  onUpdateScheduleSpot: (itemId: string, updates: ScheduleSpotUpdatePayload) => void;
  onCreateKeywordNote: (scheduleItemId: string, payload: KeywordNotePayload) => void;
  onUpdateKeywordNote: (noteId: string, payload: KeywordNotePayload) => void;
  onDeleteKeywordNote: (noteId: string) => void;
}

const CATEGORIES: SpotCategory[] = ['sightseeing', 'food', 'transit', 'shopping', 'memo'];

export const SpotInspectorPanel: React.FC<SpotInspectorPanelProps> = ({
  dayCount,
  inspector,
  scheduleItem,
  keywordNote,
  relatedKeywords,
  readOnly = false,
  prefillKeywordRequest,
  onDirtyChange,
  onCloseMobile,
  onSelectScheduleItem,
  onSelectKeywordNote,
  onUpdateScheduleSpot,
  onCreateKeywordNote,
  onUpdateKeywordNote,
  onDeleteKeywordNote,
}) => {
  const [mode, setMode] = useState<'view' | 'editSpot' | 'editKeyword' | 'addKeyword'>('view');
  const [formError, setFormError] = useState<string | null>(null);

  // Spot edit state
  const [day, setDay] = useState(1);
  const [time, setTime] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SpotCategory>('sightseeing');
  const [spotAddress, setSpotAddress] = useState('');
  const [spotAccess, setSpotAccess] = useState('');
  const [spotHours, setSpotHours] = useState('');
  const [spotBudget, setSpotBudget] = useState('');
  const [spotBackup, setSpotBackup] = useState('');
  const [spotUrl, setSpotUrl] = useState('');
  const [spotMemo, setSpotMemo] = useState('');

  // Keyword edit / add state
  const [kwWord, setKwWord] = useState('');
  const [kwCategory, setKwCategory] = useState<SpotCategory>('memo');
  const [kwAddress, setKwAddress] = useState('');
  const [kwHours, setKwHours] = useState('');
  const [kwBudget, setKwBudget] = useState('');
  const [kwUrl, setKwUrl] = useState('');
  const [kwMemo, setKwMemo] = useState('');

  const keywordSuggestions = useMemo(() => {
    if (!scheduleItem?.description) return [];
    return extractKeywordSuggestions(
      scheduleItem.description,
      relatedKeywords.map((k) => k.keyword)
    );
  }, [scheduleItem?.description, relatedKeywords]);

  // Reset edit mode whenever inspected target changes or readOnly turns on
  useEffect(() => {
    setMode('view');
    setFormError(null);
  }, [inspector?.type, inspector?.type === 'schedule' ? inspector.itemId : inspector?.noteId, readOnly]);

  // Open pre-filled keyword form when user selects text in a schedule description
  useEffect(() => {
    if (readOnly || !prefillKeywordRequest || !scheduleItem) return;
    if (prefillKeywordRequest.scheduleItemId !== scheduleItem.id) return;
    setKwWord(prefillKeywordRequest.phrase.slice(0, BLUEPRINT_LIMITS.keywordMax));
    setKwCategory('memo');
    setKwAddress('');
    setKwHours('');
    setKwBudget('');
    setKwUrl('');
    setKwMemo('');
    setFormError(null);
    setMode('addKeyword');
  }, [prefillKeywordRequest?.nonce, prefillKeywordRequest?.scheduleItemId, prefillKeywordRequest?.phrase, scheduleItem?.id, readOnly]);

  useEffect(() => {
    onDirtyChange?.(mode !== 'view');
    return () => {
      onDirtyChange?.(false);
    };
  }, [mode, onDirtyChange]);

  const startEditSpot = () => {
    if (!scheduleItem) return;
    setDay(scheduleItem.day);
    setTime(scheduleItem.time);
    setTitle(scheduleItem.title);
    setDescription(scheduleItem.description);
    setCategory(scheduleItem.category);
    setSpotAddress(scheduleItem.spotAddress);
    setSpotAccess(scheduleItem.spotAccess);
    setSpotHours(scheduleItem.spotHours);
    setSpotBudget(scheduleItem.spotBudget);
    setSpotBackup(scheduleItem.spotBackup);
    setSpotUrl(scheduleItem.spotUrl);
    setSpotMemo(scheduleItem.spotMemo);
    setFormError(null);
    setMode('editSpot');
  };

  const startAddKeyword = () => {
    setKwWord('');
    setKwCategory('memo');
    setKwAddress('');
    setKwHours('');
    setKwBudget('');
    setKwUrl('');
    setKwMemo('');
    setFormError(null);
    setMode('addKeyword');
  };

  const startEditKeyword = () => {
    if (!keywordNote) return;
    setKwWord(keywordNote.keyword);
    setKwCategory(keywordNote.category);
    setKwAddress(keywordNote.address);
    setKwHours(keywordNote.hours);
    setKwBudget(keywordNote.budget);
    setKwUrl(keywordNote.url);
    setKwMemo(keywordNote.memo);
    setFormError(null);
    setMode('editKeyword');
  };

  const handleSaveSpot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleItem) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('場所・予定のタイトルを入力してください。');
      return;
    }
    if (spotUrl.trim() && !sanitizeExternalUrl(spotUrl)) {
      setFormError('URLは https:// または http:// から始まる形式で入力してください。');
      return;
    }
    onUpdateScheduleSpot(scheduleItem.id, {
      day: Math.max(1, Math.min(dayCount, day)),
      time: time.trim().slice(0, BLUEPRINT_LIMITS.timeMax),
      title: trimmedTitle.slice(0, BLUEPRINT_LIMITS.itemTitleMax),
      description: description.trim().slice(0, BLUEPRINT_LIMITS.itemDescMax),
      category,
      spotAddress: spotAddress.trim().slice(0, BLUEPRINT_LIMITS.addressMax),
      spotAccess: spotAccess.trim().slice(0, BLUEPRINT_LIMITS.accessMax),
      spotHours: spotHours.trim().slice(0, BLUEPRINT_LIMITS.hoursMax),
      spotBudget: spotBudget.trim().slice(0, BLUEPRINT_LIMITS.spotBudgetMax),
      spotBackup: spotBackup.trim().slice(0, BLUEPRINT_LIMITS.spotBackupMax),
      spotUrl: spotUrl.trim().slice(0, BLUEPRINT_LIMITS.urlMax),
      spotMemo: spotMemo.trim().slice(0, BLUEPRINT_LIMITS.memoMax),
    });
    setMode('view');
    setFormError(null);
  };

  const handleSaveKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedWord = kwWord.trim();
    if (!trimmedWord) {
      setFormError('行程表の中でタップできるようにする言葉を入力してください。');
      return;
    }
    if (kwUrl.trim() && !sanitizeExternalUrl(kwUrl)) {
      setFormError('URLは https:// または http:// から始まる形式で入力してください。');
      return;
    }
    const payload = {
      keyword: trimmedWord.slice(0, BLUEPRINT_LIMITS.keywordMax),
      category: kwCategory,
      address: kwAddress.trim().slice(0, BLUEPRINT_LIMITS.addressMax),
      hours: kwHours.trim().slice(0, BLUEPRINT_LIMITS.hoursMax),
      budget: kwBudget.trim().slice(0, BLUEPRINT_LIMITS.spotBudgetMax),
      url: kwUrl.trim().slice(0, BLUEPRINT_LIMITS.urlMax),
      memo: kwMemo.trim().slice(0, BLUEPRINT_LIMITS.memoMax),
    };

    if (mode === 'addKeyword' && scheduleItem) {
      onCreateKeywordNote(scheduleItem.id, payload);
    } else if (mode === 'editKeyword' && keywordNote) {
      onUpdateKeywordNote(keywordNote.id, payload);
    }
    setMode('view');
    setFormError(null);
  };

  if (!inspector || (!scheduleItem && !keywordNote)) {
    return (
      <div className="h-full flex flex-col justify-center items-center text-center p-8 text-[#6B655D]">
        <BookMarked className="w-8 h-8 text-[#9A9389] mb-3" strokeWidth={1.5} />
        <p className="font-serif text-base text-[#2F2C28] mb-2">
          行程表の文字を押すと、ここに情報が開きます
        </p>
        <p className="text-xs leading-relaxed max-w-xs">
          予定のタイトルや、点線のついた言葉をタップすると、自分で設定した場所メモ・営業時間・予算などを確認・編集できます。
        </p>
      </div>
    );
  }

  // Render Add / Edit Keyword Form
  if (mode === 'addKeyword' || mode === 'editKeyword') {
    const isAdd = mode === 'addKeyword';
    return (
      <form onSubmit={handleSaveKeyword} className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2DCD0] pb-3">
          <div>
            <p className="text-xs text-[#6B655D]">文字メモの設定</p>
            <h2 className="font-serif text-lg font-semibold text-[#1F1D1B]">
              {isAdd ? '文字メモを追加' : '文字メモを編集'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setMode('view')}
            aria-label="編集をキャンセル"
            className="p-1.5 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <p role="alert" className="text-xs text-[#B84A27] bg-[#FDF2EE] px-3 py-2 rounded-sm">
            {formError}
          </p>
        )}

        <div>
          <label htmlFor="kw-word" className="block text-xs font-medium text-[#57524B] mb-1">
            行程表の中で押せるようにする言葉
          </label>
          <input
            id="kw-word"
            type="text"
            value={kwWord}
            onChange={(e) => setKwWord(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.keywordMax}
            placeholder="例：のりおりくん、あじさい路、海辺のベンチ"
            className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
          />
          {scheduleItem && (
            <div className="text-[11px] text-[#736D65] mt-1.5 leading-relaxed space-y-2">
              {scheduleItem.description ? (
                <>
                  <p>
                    行程メモ：「{scheduleItem.description}」
                    <br />
                    この文章に含まれる言葉を入力すると、点線が付いて押せるようになります。
                  </p>
                  {isAdd && keywordSuggestions.length > 0 && (
                    <div>
                      <p className="text-[11px] text-[#57524B] mb-1">文章から候補を選ぶ：</p>
                      <div className="flex flex-wrap gap-1.5">
                        {keywordSuggestions.map((phrase) => (
                          <button
                            key={phrase}
                            type="button"
                            onClick={() => setKwWord(phrase)}
                            className="px-2 py-0.5 text-[11px] text-[#1F4D36] bg-[#EEF4F0] hover:bg-[#DCE9E1] border border-[#C6DBC9] rounded-sm cursor-pointer transition-colors"
                          >
                            {phrase}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {kwWord.trim().length > 0 &&
                    !scheduleItem.description.includes(kwWord.trim()) && (
                      <p className="text-[#8B5A2B]">
                        ※ 行程メモ内に同じ言葉が見つからないため、下の文字メモ一覧から開く形になります。
                      </p>
                    )}
                </>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-[#8B5A2B]">
                    行程メモ（説明文）がまだ空です。文章を入れると、文章中の言葉に点線が付いて押せるようになります。
                  </p>
                  <button
                    type="button"
                    onClick={startEditSpot}
                    className="text-xs font-medium text-[#2E5A44] underline underline-offset-4 hover:text-[#1D3E2D] cursor-pointer"
                  >
                    行程メモを先に編集する
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="kw-cat" className="block text-xs font-medium text-[#57524B] mb-1">
              分類
            </label>
            <select
              id="kw-cat"
              value={kwCategory}
              onChange={(e) => setKwCategory(e.target.value as SpotCategory)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {SPOT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="kw-budget" className="block text-xs font-medium text-[#57524B] mb-1">
              料金・予算
            </label>
            <input
              id="kw-budget"
              type="text"
              value={kwBudget}
              onChange={(e) => setKwBudget(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.spotBudgetMax}
              placeholder="例：800円"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="kw-address" className="block text-xs font-medium text-[#57524B] mb-1">
            場所・住所
          </label>
          <input
            id="kw-address"
            type="text"
            value={kwAddress}
            onChange={(e) => setKwAddress(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.addressMax}
            placeholder="例：鎌倉駅の券売機"
            className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
          />
        </div>

        <div>
          <label htmlFor="kw-hours" className="block text-xs font-medium text-[#57524B] mb-1">
            営業時間・目安時間
          </label>
          <input
            id="kw-hours"
            type="text"
            value={kwHours}
            onChange={(e) => setKwHours(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.hoursMax}
            placeholder="例：9:00〜17:00"
            className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
          />
        </div>

        <div>
          <label htmlFor="kw-url" className="block text-xs font-medium text-[#57524B] mb-1">
            参考URL（任意）
          </label>
          <input
            id="kw-url"
            type="url"
            value={kwUrl}
            onChange={(e) => setKwUrl(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.urlMax}
            placeholder="https://..."
            className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
          />
        </div>

        <div>
          <label htmlFor="kw-memo" className="block text-xs font-medium text-[#57524B] mb-1">
            メモ・詳細情報
          </label>
          <textarea
            id="kw-memo"
            rows={4}
            value={kwMemo}
            onChange={(e) => setKwMemo(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.memoMax}
            placeholder="この言葉を押したときに表示したいメモを自由に書けます"
            className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setMode('view')}
            className="px-3.5 py-2 text-sm text-[#57524B] hover:text-[#1F1D1B] cursor-pointer"
          >
            キャンセル
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            保存
          </button>
        </div>
      </form>
    );
  }

  // Render Edit Spot Form
  if (mode === 'editSpot' && scheduleItem) {
    return (
      <form onSubmit={handleSaveSpot} className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2DCD0] pb-3">
          <div>
            <p className="text-xs text-[#6B655D]">スポット・予定の編集</p>
            <h2 className="font-serif text-lg font-semibold text-[#1F1D1B]">情報を編集</h2>
          </div>
          <button
            type="button"
            onClick={() => setMode('view')}
            aria-label="編集をキャンセル"
            className="p-1.5 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <p role="alert" className="text-xs text-[#B84A27] bg-[#FDF2EE] px-3 py-2 rounded-sm">
            {formError}
          </p>
        )}

        <div className={`grid gap-3 ${dayCount > 1 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {dayCount > 1 && (
            <div>
              <label htmlFor="spot-day" className="block text-xs font-medium text-[#57524B] mb-1">
                日程
              </label>
              <select
                id="spot-day"
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
              >
                {Array.from({ length: dayCount }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}日目
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="spot-time" className="block text-xs font-medium text-[#57524B] mb-1">
              時刻
            </label>
            <input
              id="spot-time"
              type="text"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.timeMax}
              placeholder="09:45"
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
            />
          </div>
          <div>
            <label htmlFor="spot-cat" className="block text-xs font-medium text-[#57524B] mb-1">
              分類
            </label>
            <select
              id="spot-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as SpotCategory)}
              className="w-full px-2.5 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {SPOT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="spot-title" className="block text-xs font-medium text-[#57524B] mb-1">
            予定・場所の名前
          </label>
          <input
            id="spot-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.itemTitleMax}
            className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
          />
        </div>

        <div>
          <label htmlFor="spot-desc" className="block text-xs font-medium text-[#57524B] mb-1">
            行程表に表示する文章
          </label>
          <textarea
            id="spot-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.itemDescMax}
            className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
          />
        </div>

        <div className="pt-2 border-t border-[#E6E0D5] space-y-3">
          <p className="text-xs font-medium text-[#2E5A44]">タップ時に表示されるスポット詳細</p>

          <div>
            <label htmlFor="spot-address" className="block text-xs font-medium text-[#57524B] mb-1">
              住所・場所
            </label>
            <input
              id="spot-address"
              type="text"
              value={spotAddress}
              onChange={(e) => setSpotAddress(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.addressMax}
              placeholder="神奈川県鎌倉市長谷3-11-2"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
            />
          </div>

          <div>
            <label htmlFor="spot-access" className="block text-xs font-medium text-[#57524B] mb-1">
              アクセス・行き方
            </label>
            <input
              id="spot-access"
              type="text"
              value={spotAccess}
              onChange={(e) => setSpotAccess(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.accessMax}
              placeholder="江ノ電 長谷駅から徒歩5分"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="spot-hours" className="block text-xs font-medium text-[#57524B] mb-1">
                営業時間
              </label>
              <input
                id="spot-hours"
                type="text"
                value={spotHours}
                onChange={(e) => setSpotHours(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.hoursMax}
                placeholder="8:00〜16:30"
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
              />
            </div>
            <div>
              <label htmlFor="spot-budget" className="block text-xs font-medium text-[#57524B] mb-1">
                予算・料金
              </label>
              <input
                id="spot-budget"
                type="text"
                value={spotBudget}
                onChange={(e) => setSpotBudget(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.spotBudgetMax}
                placeholder="拝観料 400円"
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="spot-backup" className="block text-xs font-medium text-[#57524B] mb-1">
              雨天・混雑時の予備メモ（任意）
            </label>
            <input
              id="spot-backup"
              type="text"
              value={spotBackup}
              onChange={(e) => setSpotBackup(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.spotBackupMax}
              placeholder="雨のときは近くのカフェや屋内施設へ変更"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
            />
          </div>

          <div>
            <label htmlFor="spot-url" className="block text-xs font-medium text-[#57524B] mb-1">
              参考URL（任意）
            </label>
            <input
              id="spot-url"
              type="url"
              value={spotUrl}
              onChange={(e) => setSpotUrl(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.urlMax}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
            />
          </div>

          <div>
            <label htmlFor="spot-memo" className="block text-xs font-medium text-[#57524B] mb-1">
              しおりメモ・注意点
            </label>
            <textarea
              id="spot-memo"
              rows={4}
              value={spotMemo}
              onChange={(e) => setSpotMemo(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.memoMax}
              placeholder="見どころや予約番号、持ち物の注意点などを自由に記入"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4CCC0] rounded-sm focus:outline-none focus:border-[#2E5A44]"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setMode('view')}
            className="px-3.5 py-2 text-sm text-[#57524B] hover:text-[#1F1D1B] cursor-pointer"
          >
            キャンセル
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            保存
          </button>
        </div>
      </form>
    );
  }

  // Render Keyword Note View
  if (inspector.type === 'keyword' && keywordNote) {
    const safeUrl = sanitizeExternalUrl(keywordNote.url);
    const kwMapUrl = buildGoogleMapsUrl(keywordNote.address);
    const kwPhones = extractPhoneNumbers(`${keywordNote.address} ${keywordNote.memo}`);
    return (
      <div className="space-y-5" data-testid="inspector-keyword-view">
        <div className="flex items-start justify-between gap-3 border-b border-[#DFD8CA] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#2E5A44] mb-1.5">
              <span>文字メモ</span>
              <span aria-hidden="true">·</span>
              <span>{SPOT_CATEGORY_LABELS[keywordNote.category]}</span>
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#1F1D1B]">
              {keywordNote.keyword}
            </h2>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="スポット情報を閉じる"
              className="lg:hidden p-1.5 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {scheduleItem && (
          <button
            type="button"
            onClick={() => onSelectScheduleItem(scheduleItem.id)}
            className="inline-flex items-center gap-1.5 text-xs text-[#57524B] hover:text-[#2E5A44] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>
              {scheduleItem.time} {scheduleItem.title} の情報にもどる
            </span>
          </button>
        )}

        <dl className="space-y-3.5 text-sm">
          {keywordNote.address && (
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <dt className="text-xs text-[#6B655D]">場所</dt>
                <dd className="text-[#1F1D1B] mt-0.5">{keywordNote.address}</dd>
                {kwMapUrl && (
                  <a
                    href={kwMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="no-print inline-flex items-center gap-1 text-xs text-[#2B4C7E] hover:text-[#1D3559] underline underline-offset-2 mt-1"
                  >
                    <Navigation className="w-3 h-3" />
                    地図で開く
                  </a>
                )}
              </div>
            </div>
          )}
          {keywordNote.hours && (
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-[#6B655D]">時間・目安</dt>
                <dd className="text-[#1F1D1B] mt-0.5">{keywordNote.hours}</dd>
              </div>
            </div>
          )}
          {keywordNote.budget && (
            <div className="flex items-start gap-2.5">
              <Wallet className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-[#6B655D]">料金・予算</dt>
                <dd className="text-[#1F1D1B] mt-0.5">{keywordNote.budget}</dd>
              </div>
            </div>
          )}
          {safeUrl && (
            <div className="flex items-start gap-2.5">
              <ExternalLink className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <dt className="text-xs text-[#6B655D]">参考リンク</dt>
                <dd className="mt-0.5">
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#2B4C7E] underline underline-offset-2 hover:text-[#1D3559] break-all"
                  >
                    {safeUrl}
                  </a>
                </dd>
              </div>
            </div>
          )}
        </dl>

        {keywordNote.memo && (
          <div className="pt-4 border-t border-[#E6E0D5]">
            <p className="text-xs text-[#6B655D] mb-1.5">メモ</p>
            <p className="text-sm text-[#292522] leading-relaxed whitespace-pre-wrap">
              {keywordNote.memo}
            </p>
          </div>
        )}

        {kwPhones.length > 0 && (
          <div className="no-print flex flex-wrap gap-2">
            {kwPhones.map((phone) => (
              <a
                key={phone}
                href={`tel:${phone}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono text-[#2E5A44] bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm hover:bg-[#DCE9E1] transition-colors"
              >
                <Phone className="w-3 h-3" />
                {phone} に発信
              </a>
            ))}
          </div>
        )}

        {!readOnly && (
          <div className="no-print pt-4 border-t border-[#E6E0D5] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={startEditKeyword}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1F1D1B] text-white rounded-sm hover:bg-[#35322E] transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              情報を編集
            </button>
            <button
              type="button"
              onClick={() => onDeleteKeywordNote(keywordNote.id)}
              aria-label={`文字メモ「${keywordNote.keyword}」を削除`}
              className="inline-flex items-center gap-1 text-xs text-[#736D65] hover:text-[#B84A27] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              メモを削除
            </button>
          </div>
        )}
      </div>
    );
  }

  // Render Schedule Item Spot Info View
  if (!scheduleItem) return null;
  const safeSpotUrl = sanitizeExternalUrl(scheduleItem.spotUrl);
  const spotMapUrl = buildGoogleMapsUrl(scheduleItem.spotAddress);
  const spotPhones = extractPhoneNumbers(
    `${scheduleItem.spotAddress} ${scheduleItem.spotBackup} ${scheduleItem.spotMemo}`
  );
  const detailsPresent = hasSpotDetails(scheduleItem);

  return (
    <div className="space-y-5" data-testid="inspector-spot-view">
      <div className="flex items-start justify-between gap-3 border-b border-[#DFD8CA] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#6B655D] mb-1.5">
            <span className="font-mono tabular-nums">
              {scheduleItem.day}日目 {scheduleItem.time || '時刻未定'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{SPOT_CATEGORY_LABELS[scheduleItem.category]}</span>
          </div>
          <h2 className="font-serif text-2xl font-semibold text-[#1F1D1B] leading-snug">
            {scheduleItem.title}
          </h2>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="スポット情報を閉じる"
            className="lg:hidden p-1.5 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {detailsPresent ? (
        <>
          <dl className="space-y-3.5 text-sm">
            {scheduleItem.spotAddress && (
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <dt className="text-xs text-[#6B655D]">場所・住所</dt>
                  <dd className="text-[#1F1D1B] mt-0.5">{scheduleItem.spotAddress}</dd>
                  {spotMapUrl && (
                    <a
                      href={spotMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="no-print inline-flex items-center gap-1 text-xs text-[#2B4C7E] hover:text-[#1D3559] underline underline-offset-2 mt-1"
                    >
                      <Navigation className="w-3 h-3" />
                      地図で開く
                    </a>
                  )}
                </div>
              </div>
            )}
            {scheduleItem.spotAccess && (
              <div className="flex items-start gap-2.5">
                <Train className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#6B655D]">アクセス</dt>
                  <dd className="text-[#1F1D1B] mt-0.5">{scheduleItem.spotAccess}</dd>
                </div>
              </div>
            )}
            {scheduleItem.spotHours && (
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#6B655D]">営業時間・目安</dt>
                  <dd className="text-[#1F1D1B] mt-0.5">{scheduleItem.spotHours}</dd>
                </div>
              </div>
            )}
            {scheduleItem.spotBudget && (
              <div className="flex items-start gap-2.5">
                <Wallet className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#6B655D]">予算・料金</dt>
                  <dd className="text-[#1F1D1B] mt-0.5">{scheduleItem.spotBudget}</dd>
                </div>
              </div>
            )}
            {scheduleItem.spotBackup && (
              <div className="flex items-start gap-2.5">
                <Umbrella className="w-4 h-4 text-[#2B4C7E] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#6B655D]">雨天・予備メモ</dt>
                  <dd className="text-[#1F1D1B] mt-0.5">{scheduleItem.spotBackup}</dd>
                </div>
              </div>
            )}
            {safeSpotUrl && (
              <div className="flex items-start gap-2.5">
                <ExternalLink className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <dt className="text-xs text-[#6B655D]">参考リンク</dt>
                  <dd className="mt-0.5">
                    <a
                      href={safeSpotUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2B4C7E] underline underline-offset-2 hover:text-[#1D3559] break-all"
                    >
                      {safeSpotUrl}
                    </a>
                  </dd>
                </div>
              </div>
            )}
          </dl>

          {scheduleItem.spotMemo && (
            <div className="pt-4 border-t border-[#E6E0D5]">
              <p className="text-xs text-[#6B655D] mb-1.5">しおりメモ</p>
              <p className="text-sm text-[#292522] leading-relaxed whitespace-pre-wrap">
                {scheduleItem.spotMemo}
              </p>
            </div>
          )}

          {spotPhones.length > 0 && (
            <div className="no-print flex flex-wrap gap-2">
              {spotPhones.map((phone) => (
                <a
                  key={phone}
                  href={`tel:${phone}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono text-[#2E5A44] bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm hover:bg-[#DCE9E1] transition-colors"
                >
                  <Phone className="w-3 h-3" />
                  {phone} に発信
                </a>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="py-6 px-4 bg-[#F4F0E6] border border-dashed border-[#D4CCC0] rounded-sm text-center">
          <p className="text-sm text-[#4A453E] mb-3">
            このスポットの詳しい情報はまだ設定されていません。
          </p>
          {!readOnly && (
            <button
              type="button"
              onClick={startEditSpot}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              スポット情報を設定する
            </button>
          )}
        </div>
      )}

      {/* Linked Keywords inside this schedule row */}
      <div className="pt-4 border-t border-[#E6E0D5]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#57524B]">
            <Link2 className="w-3.5 h-3.5 text-[#2E5A44]" />
            <span>文章内の文字メモ</span>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={startAddKeyword}
              className="no-print inline-flex items-center gap-1 text-xs font-medium text-[#2E5A44] hover:text-[#1D3D2D] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              文字メモを追加
            </button>
          )}
        </div>

        {relatedKeywords.length === 0 ? (
          <p className="text-xs text-[#736D65] leading-relaxed">
            行程の文章に出てくる言葉（切符名・料理名・見どころなど）に専用メモを紐づけると、行程表から直接タップして開けます。
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {relatedKeywords.map((note) => (
              <button
                key={note.id}
                type="button"
                onClick={() => onSelectKeywordNote(note.id, scheduleItem.id)}
                className="px-2.5 py-1.5 text-xs font-medium text-[#1F4D36] bg-[#EEF4F0] hover:bg-[#DCE9E1] border border-[#C6DBC9] rounded-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                {note.keyword}
              </button>
            ))}
          </div>
        )}
      </div>

      {!readOnly && (
        <div className="no-print pt-3 border-t border-[#E6E0D5] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={startEditSpot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1F1D1B] text-white rounded-sm hover:bg-[#35322E] transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            このスポット情報を編集
          </button>
        </div>
      )}
    </div>
  );
};
