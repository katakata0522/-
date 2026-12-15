import React from 'react';
import { ArrowRight } from 'lucide-react';
import { BOOKLET_TEMPLATES } from '../data/templates';
import type { TemplateId } from '../types/booklet';
import { TemplateCoverSheet } from './TemplateCoverSheet';

const TEMPLATE_STYLE_HINTS: Record<TemplateId, string> = {
  ensoku: '学校配布Word風 · スローガン・年組班/名前欄',
  company: '社内配布Word風 · 日程・参加部署・幹事表記',
  shugaku: '旅マガジン風 · 写真中心・日付とメンバー',
  family: '大きめ文字の安心表紙 · 日程・行き先・メンバー',
  oshikatsu: 'ライブチケット風 · 開催日・会場・同行者',
  solo: 'サイト独自 · 和紙文庫スタイル',
};

interface HomePickerViewProps {
  activeBookletTitle?: string;
  activeBookletCount: number;
  hasReturnedBefore: boolean;
  onPickTemplate: (templateId: TemplateId) => void;
  onResumeActive: () => void;
}

export const HomePickerView: React.FC<HomePickerViewProps> = ({
  activeBookletTitle,
  activeBookletCount,
  hasReturnedBefore,
  onPickTemplate,
  onResumeActive,
}) => {
  return (
    <section
      data-testid="home-picker-view"
      aria-label="旅のしおりを選ぶ"
      className="w-full space-y-7 sm:space-y-9"
    >
      {/* Calm Editorial Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-[#D8D1C4]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1D1B] tracking-tight">
            どんな旅のしおりにしますか？
          </h1>
          <p className="text-sm text-[#57524B] mt-1.5">
            表紙の雰囲気から選ぶと、そのまま書き換えて使えます。
          </p>
        </div>

        {hasReturnedBefore && activeBookletTitle && (
          <button
            type="button"
            onClick={onResumeActive}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E5A44] hover:text-[#1D3E2D] underline underline-offset-4 self-start sm:self-auto max-w-full cursor-pointer"
          >
            <span className="truncate">
              編集中のしおりを開く（{activeBookletTitle}
              {activeBookletCount > 1 ? ` ほか` : ''}）
            </span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}
      </div>

      {/* 6 Authentic A4 Booklet / Word Cover Sheets (3x2 on desktop, 2x3 on tablet, 1-col crisp sheet on mobile) */}
      <div className="max-w-[320px] sm:max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8 sm:gap-x-8 sm:gap-y-8">
        {BOOKLET_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onPickTemplate(tpl.id)}
            className="group text-left flex flex-col gap-3 cursor-pointer focus:outline-none"
          >
            {/* Tactile Paper Sheet Elevation on Hover */}
            <div className="w-full rounded-[2px] shadow-sm group-hover:shadow-md group-hover:-translate-y-1 group-focus-visible:ring-2 group-focus-visible:ring-[#2E5A44] transition-all duration-200">
              <TemplateCoverSheet templateId={tpl.id} size="card" />
            </div>

            {/* Quiet Clean Caption Below Sheet */}
            <div className="px-0.5 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-serif text-sm sm:text-base font-semibold text-[#1F1D1B] group-hover:text-[#2E5A44] transition-colors truncate">
                  {tpl.shortName}
                </p>
                {tpl.isOriginal && (
                  <span className="text-[11px] font-medium text-[#8B5A2B] whitespace-nowrap shrink-0">
                    サイト独自
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6B655D] mt-0.5 truncate">
                {TEMPLATE_STYLE_HINTS[tpl.id]}
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
