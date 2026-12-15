import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  FileText,
  FileUp,
  LayoutTemplate,
  Link2,
  LogIn,
  LogOut,
  Printer,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { getTemplateById } from '../data/templates';
import { useDialogBehavior } from '../hooks/useDialogBehavior';
import type { BookletBundle, PrintOptions } from '../types/booklet';
import { PWAInstallButton } from './PWAInstallButton';

interface BookletShelfDrawerProps {
  open: boolean;
  bundles: BookletBundle[];
  activeBookletId: string;
  user: User | null;
  authBusy: boolean;
  syncMessage: string | null;
  hasLocalToImport: boolean;
  printOptions: PrintOptions;
  onChangePrintOptions: (next: PrintOptions) => void;
  onClose: () => void;
  onSelectBooklet: (bookletId: string) => void;
  onOpenTemplates: () => void;
  onDuplicateBooklet: (bookletId: string) => void;
  onDeleteBooklet: (bookletId: string) => void;
  onCopyShareText: () => Promise<boolean>;
  onCopyShareLink: () => Promise<boolean>;
  onExportWord: () => Promise<void>;
  wordExporting?: boolean;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
  onImportLocal: () => void;
}

export const BookletShelfDrawer: React.FC<BookletShelfDrawerProps> = ({
  open,
  bundles,
  activeBookletId,
  user,
  authBusy,
  syncMessage,
  hasLocalToImport,
  printOptions,
  onChangePrintOptions,
  onClose,
  onSelectBooklet,
  onOpenTemplates,
  onDuplicateBooklet,
  onDeleteBooklet,
  onCopyShareText,
  onCopyShareLink,
  onExportWord,
  wordExporting = false,
  onExportJson,
  onImportJson,
  onSignIn,
  onSignOut,
  onImportLocal,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedMode, setCopiedMode] = useState<'text' | 'link' | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  useDialogBehavior(open, onClose, drawerRef);

  useEffect(() => {
    if (open) {
      setConfirmDeleteId(null);
      setCopiedMode(null);
      setImportError(null);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const flashCopied = (kind: 'text' | 'link') => {
    setCopiedMode(kind);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedMode((cur) => (cur === kind ? null : cur));
    }, 2200);
  };

  const handleCopyShare = async () => {
    const ok = await onCopyShareText();
    if (ok) flashCopied('text');
  };

  const handleCopyLink = async () => {
    const ok = await onCopyShareLink();
    if (ok) flashCopied('link');
  };

  const handleJsonFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      await onImportJson(file);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'JSONファイルの読み込みに失敗しました。');
    }
  };

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="しおり一覧と管理"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={drawerRef}
        tabIndex={-1}
        className="w-full max-w-md bg-[#FBF9F4] h-full overflow-y-auto border-l border-[#D8D1C4] p-6 flex flex-col justify-between shadow-xl focus:outline-none"
      >
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-[#DFD8CA] mb-5">
            <h2 className="font-serif text-xl font-semibold text-[#1F1D1B]">しおりの本棚</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="しおりの本棚を閉じる"
              className="p-1.5 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTemplates();
            }}
            className="w-full mb-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer"
          >
            <LayoutTemplate className="w-4 h-4" />
            テンプレートから新しくつくる
          </button>

          {/* Booklet List */}
          <div className="space-y-2.5">
            <p className="text-xs text-[#6B655D] mb-2">
              保存済みのしおり（{bundles.length}冊）
            </p>
            {bundles.map((bundle) => {
              const isCurrent = bundle.booklet.id === activeBookletId;
              const isConfirming = confirmDeleteId === bundle.booklet.id;
              const template = getTemplateById(bundle.booklet.templateId);
              return (
                <div
                  key={bundle.booklet.id}
                  className={`p-3.5 rounded-sm border transition-colors ${
                    isCurrent
                      ? 'bg-[#F0F5F1] border-[#2E5A44]'
                      : 'bg-white border-[#DFD8CA] hover:border-[#B8AFA0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBooklet(bundle.booklet.id);
                        onClose();
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <p className="text-[11px] text-[#2E5A44] font-medium">{template.name}</p>
                      <p className="font-serif text-base font-semibold text-[#1F1D1B] truncate mt-0.5">
                        {bundle.booklet.title}
                      </p>
                      <p className="text-xs text-[#6B655D] mt-0.5">
                        {bundle.booklet.dateRange || '日程未設定'} · 予定{' '}
                        <span className="font-mono tabular-nums">
                          {bundle.scheduleItems.length}
                        </span>{' '}
                        件
                      </p>
                    </button>

                    <div className="shrink-0 flex items-center gap-1">
                      {!isConfirming && (
                        <button
                          type="button"
                          onClick={() => {
                            onDuplicateBooklet(bundle.booklet.id);
                            onClose();
                          }}
                          aria-label={`しおり「${bundle.booklet.title}」を複製`}
                          title="複製"
                          className="p-1 text-[#8B8376] hover:text-[#2E5A44] cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      )}
                      {bundles.length > 1 && (
                        <>
                          {isConfirming ? (
                            <div className="flex items-center gap-1.5 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteBooklet(bundle.booklet.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="text-[#B84A27] font-medium underline cursor-pointer"
                              >
                                削除
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[#6B655D] cursor-pointer"
                              >
                                戻す
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(bundle.booklet.id)}
                              aria-label={`しおり「${bundle.booklet.title}」を削除`}
                              title="削除"
                              className="p-1 text-[#9A9389] hover:text-[#B84A27] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Utility: Print + Share + JSON Backup + PWA Install + Firebase Cloud Sync */}
        <div className="mt-8 pt-5 border-t border-[#DFD8CA] space-y-3">
          {/* Print Options & Action */}
          <div className="p-3 bg-[#F7F4EC] border border-[#E2DCD0] rounded-sm space-y-2">
            <div className="space-y-1.5 text-xs text-[#4A453E]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printOptions.compact}
                  onChange={(e) =>
                    onChangePrintOptions({ ...printOptions, compact: e.target.checked })
                  }
                  className="accent-[#2E5A44]"
                />
                <span>コンパクト出力（改ページを詰める）</span>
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
                <span>持ち物チェックを外して出力</span>
              </label>
            </div>
            <button
              type="button"
              disabled={wordExporting}
              onClick={() => void onExportWord()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#2B4C7E] bg-[#F2F5FA] border border-[#C8D6E8] rounded-sm hover:bg-[#E4ECF6] hover:border-[#2B4C7E] transition-colors cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-4 h-4" />
              {wordExporting ? 'Wordファイルを作成中…' : 'Word（.docx）で保存（編集・配布用）'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                setTimeout(() => window.print(), 150);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#2F2C28] bg-white border border-[#D4CCC0] rounded-sm hover:border-[#1F1D1B] transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              このしおりを印刷 / PDF保存（全章まとめ）
            </button>
          </div>

          {/* Share Link & Text */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#1F4D36] bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm hover:bg-[#DCE9E1] transition-colors cursor-pointer"
            >
              {copiedMode === 'link' ? (
                <>
                  <Check className="w-4 h-4 text-[#2E5A44]" />
                  閲覧用リンクをコピーしました
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4" />
                  閲覧用リンクをコピー（そのまま開けるURL）
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyShare}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#2F2C28] bg-white border border-[#D4CCC0] rounded-sm hover:border-[#2E5A44] hover:text-[#2E5A44] transition-colors cursor-pointer"
            >
              {copiedMode === 'text' ? (
                <>
                  <Check className="w-4 h-4 text-[#2E5A44]" />
                  テキストをコピーしました
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  テキスト形式でコピー（LINE等に貼付）
                </>
              )}
            </button>
          </div>

          {/* JSON Backup / Restore */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#2F2C28] bg-white border border-[#D4CCC0] rounded-sm hover:border-[#1F1D1B] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              JSONで保存
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleJsonFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#2F2C28] bg-white border border-[#D4CCC0] rounded-sm hover:border-[#1F1D1B] transition-colors cursor-pointer"
            >
              <FileUp className="w-3.5 h-3.5" />
              JSONから読込
            </button>
          </div>
          {importError && (
            <p role="alert" className="text-xs text-[#B84A27] bg-[#FDF2EE] px-3 py-2 rounded-sm">
              {importError}
            </p>
          )}

          {/* PWA Install Button */}
          <PWAInstallButton />

          {/* Firebase Cloud Sync */}
          <div className="p-4 bg-[#F4F0E6] border border-[#DDD6C9] rounded-sm space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#1F1D1B]">
              <Cloud className="w-4 h-4 text-[#2E5A44]" />
              <span>クラウド保存（Googleアカウント）</span>
            </div>

            {user ? (
              <>
                <p className="text-xs text-[#57524B] leading-relaxed">
                  {user.displayName || user.email} としてログイン中。しおりの変更はクラウドに自動保存されます。
                </p>
                {syncMessage && <p className="text-xs text-[#2E5A44]">{syncMessage}</p>}
                <div className="flex flex-wrap gap-2">
                  {hasLocalToImport && (
                    <button
                      type="button"
                      onClick={onImportLocal}
                      disabled={authBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      ブラウザのしおりを取込む
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSignOut}
                    disabled={authBusy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#4A453E] bg-white border border-[#D4CCC0] rounded-sm hover:border-[#1F1D1B] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    ログアウト
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-[#57524B] leading-relaxed">
                  現在はブラウザ内に保存されています。Googleログインすると別の端末からもしおりを開けます。
                </p>
                {syncMessage && <p className="text-xs text-[#B84A27]">{syncMessage}</p>}
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={authBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1F1D1B] text-white rounded-sm hover:bg-[#35322E] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {authBusy ? 'ログイン中…' : 'Googleでログインして同期'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
