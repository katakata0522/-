import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileText,
  HelpCircle,
  MapPin,
  Pencil,
  X,
} from 'lucide-react';
import { useDialogBehavior } from '../hooks/useDialogBehavior';

type HelpTab = 'guide' | 'faq';

interface HelpGuideModalProps {
  open: boolean;
  onClose: () => void;
  onOpenShowcase: () => void;
  onOpenTemplates: () => void;
}

const GUIDE_STEPS = [
  {
    number: '01',
    icon: Pencil,
    title: '表紙や行程を、紙のまま直接書き換える',
    description:
      'タイトル・日程・メンバー・やりたいことは、画面上の文字をクリックするだけでそのまま書き換えられます。入力した内容は自動で保存されます。',
  },
  {
    number: '02',
    icon: MapPin,
    title: '行程表の言葉に「スポット情報・文字メモ」をひもづける',
    description:
      '予定のタイトルや点線の付いた言葉（文字メモ）を押すと、住所・地図リンク・電話番号・集合メモをその場で開けます。',
  },
  {
    number: '03',
    icon: BookOpen,
    title: '旅の当日は「当日」モードでスッキリ見返す',
    description:
      '右上の切替を「当日」にすると編集ボタンが消え、紙のしおりを読むように予定や持ち物を確認・チェックできます。',
  },
  {
    number: '04',
    icon: FileText,
    title: 'Word（.docx）・印刷・共有リンクで配る',
    description:
      '右上の「共有・出力」から、Wordファイル（.docx）での書き出し、A4見開き印刷・PDF保存、閲覧用リンクのコピーができます。',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: '書いた内容は自動で保存されますか？',
    a: 'はい。入力内容はブラウザに自動で保存されるため、ページを閉じても続きから開けます。Googleアカウントでログインすると、スマホや別のパソコンからも同じしおりを同期できます。',
  },
  {
    q: 'Word（.docx）や紙で配ることはできますか？',
    a: 'はい。画面右上の「共有・出力」から「Word（.docx）で保存」を選ぶと、学校や職場でそのまま編集・配布できるWordファイルが出力されます。「印刷 / PDF保存」からA4印刷にも対応しています。',
  },
  {
    q: '「編集」モードと「当日」モードの違いは何ですか？',
    a: '「編集」は表紙や行程表、持ち物を書き込んだり並べ替えたりするためのモードです。「当日」に切り替えると入力欄や追加ボタンが非表示になり、外出先で誤操作せず静かに見返せます。',
  },
  {
    q: 'テンプレートの項目（宿泊・予算・きまり等）は途中で変えられますか？',
    a: 'はい。表紙ページ下部の「もくじ」にある「項目を調整」から、宿泊・班分け・予算・きまり・緊急連絡先の表示／非表示をいつでも切り替えられます。',
  },
  {
    q: '家族や友達、クラスのメンバーと共有できますか？',
    a: '「共有・出力」から「閲覧用リンクをコピー」を押すと、URLだけでしおりの中身を共有できます。LINEやメールにそのまま貼れる「テキスト形式でコピー」も用意しています。',
  },
  {
    q: '6種類のテンプレートの違いはどこで見られますか？',
    a: '上部メニューの「完成見本」から、遠足・社員旅行・友達・家族・推し活・ひとり旅の全6パターンの完成形をページをめくりながら確認できます。',
  },
] as const;

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({
  open,
  onClose,
  onOpenShowcase,
  onOpenTemplates,
}) => {
  const [tab, setTab] = useState<HelpTab>('guide');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogBehavior(open, onClose, dialogRef);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="使い方・よくある質問"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-testid="help-guide-modal"
        className="w-full max-w-2xl max-h-[88vh] paper-sheet border border-[#D4CCC0] rounded-md shadow-2xl overflow-hidden flex flex-col focus:outline-none"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#F4F0E6] border-b border-[#DDD6C9] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-4 h-4 text-[#2E5A44] shrink-0" />
            <h2 className="font-serif text-lg font-semibold text-[#1F1D1B]">
              使い方・よくある質問
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ヘルプを閉じる"
            className="p-1.5 text-[#6B655D] hover:text-[#1F1D1B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clean 2-Tab Switcher */}
        <div className="px-5 sm:px-6 pt-3 bg-[#FBF9F4] border-b border-[#E6E0D5] flex items-center gap-6 shrink-0">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'guide'}
            onClick={() => setTab('guide')}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'guide'
                ? 'text-[#1F1D1B] border-[#2E5A44]'
                : 'text-[#6B655D] border-transparent hover:text-[#1F1D1B]'
            }`}
          >
            できること・使い方
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'faq'}
            onClick={() => setTab('faq')}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'faq'
                ? 'text-[#1F1D1B] border-[#2E5A44]'
                : 'text-[#6B655D] border-transparent hover:text-[#1F1D1B]'
            }`}
          >
            よくある質問（Q&A）
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 bg-[#FBF9F4]">
          {tab === 'guide' ? (
            <div className="space-y-4">
              <p className="text-sm text-[#4A453E] leading-relaxed">
                学校のしおりのようなわかりやすさで、遠足・社員旅行・家族旅行・ひとり旅まで、予定と持ち物を1冊にまとめられます。
              </p>

              <ol className="divide-y divide-[#EAE4D9] border-t border-b border-[#EAE4D9]">
                {GUIDE_STEPS.map((step) => {
                  const Icon = step.icon;
                  return (
                    <li key={step.number} className="py-4 flex items-start gap-3.5">
                      <span className="font-mono text-xs font-semibold text-[#2E5A44] tabular-nums mt-0.5 shrink-0">
                        {step.number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Icon className="w-3.5 h-3.5 text-[#6B655D] shrink-0" />
                          <h3 className="font-serif text-sm sm:text-base font-semibold text-[#1F1D1B]">
                            {step.title}
                          </h3>
                        </div>
                        <p className="text-xs sm:text-sm text-[#57524B] mt-1 leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="divide-y divide-[#EAE4D9] border-t border-b border-[#EAE4D9]">
              {FAQ_ITEMS.map((item, idx) => {
                const expanded = openFaqIdx === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpenFaqIdx(expanded ? null : idx)}
                      className="w-full py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer group"
                    >
                      <span className="text-sm font-medium text-[#1F1D1B] group-hover:text-[#2E5A44] transition-colors">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#8A8277] shrink-0 transition-transform ${
                          expanded ? 'rotate-180 text-[#2E5A44]' : ''
                        }`}
                      />
                    </button>
                    {expanded && (
                      <p className="pb-4 pr-6 text-xs sm:text-sm text-[#4A453E] leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quiet Footer Actions */}
        <div className="px-5 sm:px-6 py-3.5 bg-[#F4F0E6] border-t border-[#DDD6C9] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenShowcase();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E5A44] hover:text-[#1D3E2D] underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            全6種の完成見本を見てみる
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTemplates();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1F1D1B] text-[#FBF9F4] rounded-sm hover:bg-[#35322E] transition-colors cursor-pointer whitespace-nowrap"
          >
            新しくしおりを作る
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
