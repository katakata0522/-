import React, { useRef, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useDialogBehavior } from '../hooks/useDialogBehavior';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogBehavior(showGuide, () => setShowGuide(false), dialogRef);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 text-xs font-medium text-[#2E5A44] hover:text-[#1D3E2D] cursor-pointer whitespace-nowrap'
            : 'w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#1F4D36] bg-[#EEF4F0] border border-[#C6DBC9] rounded-sm hover:bg-[#DCE9E1] transition-colors cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        ホーム画面に追加（オフライン対応）
      </button>
    );
  }

  // Always offer iOS/browser guidance in drawer (not in compact ribbon unless iOS)
  if (!isIOS && compact) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 text-xs font-medium text-[#57524B] hover:text-[#1F1D1B] cursor-pointer whitespace-nowrap'
            : 'w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#2F2C28] bg-white border border-[#D4CCC0] rounded-sm hover:border-[#2E5A44] hover:text-[#2E5A44] transition-colors cursor-pointer'
        }
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ホーム画面に追加する方法（圏外対策）
      </button>

      {showGuide && (
        <div
          className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ホーム画面に追加する方法"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div
            ref={dialogRef}
            className="w-full max-w-sm bg-[#FBF9F4] border border-[#D4CCC0] rounded-md p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#DFD8CA] pb-3">
              <h3 className="font-serif text-base font-semibold text-[#1F1D1B]">
                ホーム画面に追加（オフライン対応）
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="案内を閉じる"
                className="p-1 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#3F3B36] leading-relaxed space-y-2.5">
              <p>
                ホーム画面に追加しておくと、山間部や地下鉄・地下ライブ会場など電波が届きにくい場所でも保存済みのしおりを開けます。
              </p>
              {isIOS ? (
                <ol className="list-decimal list-inside space-y-1.5 bg-white border border-[#E6E0D5] p-3 rounded-sm">
                  <li>
                    Safari 下部の<strong>共有ボタン（□に↑）</strong>をタップします。
                  </li>
                  <li>
                    下へスクロールして<strong>「ホーム画面に追加」</strong>を選びます。
                  </li>
                  <li>
                    右上の<strong>「追加」</strong>を押して完了です。
                  </li>
                </ol>
              ) : (
                <ol className="list-decimal list-inside space-y-1.5 bg-white border border-[#E6E0D5] p-3 rounded-sm">
                  <li>ブラウザのメニュー（⋮ または共有アイコン）を開きます。</li>
                  <li>
                    <strong>「アプリをインストール」</strong>または
                    <strong>「ホーム画面に追加」</strong>を選びます。
                  </li>
                </ol>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 text-xs font-medium bg-[#1F1D1B] text-[#FBF9F4] rounded-sm hover:bg-[#35322E] cursor-pointer"
            >
              閉じる
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-sm bg-[#8B5A2B] px-3.5 py-2 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>オフライン表示中 — 保存済みのしおりを閲覧・編集できます</span>
    </div>
  );
};
