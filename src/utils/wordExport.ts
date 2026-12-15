import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  ImageRun,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  Packer,
} from 'docx';
import {
  getTemplateById,
  getTemplateCoverFieldLabels,
  getTemplateModuleLabel,
  getTemplateSectionLabels,
} from '../data/templates';
import {
  COVER_PRESET_META,
  PACKING_CATEGORY_LABELS,
  SPOT_CATEGORY_LABELS,
  type BookletBundle,
  type BookletPhotos,
  type KeywordNote,
  type PackingCategory,
  type PrintOptions,
  type ScheduleItem,
} from '../types/booklet';
import {
  computeBudgetSummary,
  estimateCompanionCount,
  formatCoverYearHeader,
  parseBudgetLines,
  parseRoleLines,
  sanitizeExternalUrl,
  sortScheduleItems,
  tokenizeScheduleText,
} from './scheduleText';

export interface WordImagePayload {
  data: Uint8Array;
  type: 'jpg' | 'png';
  width: number;
  height: number;
}

export interface WordExportOptions {
  printOptions?: PrintOptions;
  coverImage?: WordImagePayload | null;
  reflectionImage?: WordImagePayload | null;
}

const COLORS = {
  accent: '2E5A44',
  ink: '1F1D1B',
  muted: '57524B',
  softMuted: '736D65',
  border: 'D4CCC0',
  divider: 'E4DDD0',
  creamFill: 'F4F0E6',
  mintFill: 'EEF4F0',
  paperLight: 'FAF8F3',
  link: '2B4C7E',
} as const;

const FONT_BODY = {
  ascii: 'Yu Gothic',
  eastAsia: 'Yu Gothic',
  hAnsi: 'Yu Gothic',
  cs: 'Yu Gothic',
};

const FONT_SERIF = {
  ascii: 'Yu Mincho',
  eastAsia: 'Yu Mincho',
  hAnsi: 'Yu Mincho',
  cs: 'Yu Mincho',
};

// Printable A4 width: 11906 - 2 * 1134 = 9638 DXA -> use 9600 DXA for crisp table grids
const CONTENT_WIDTH_DXA = 9600;

const CELL_PADDING = {
  top: 100,
  bottom: 100,
  left: 140,
  right: 140,
};

const THIN_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
  left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
  right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLORS.divider },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLORS.divider },
};

const PACKING_CATEGORIES: PackingCategory[] = ['essentials', 'clothes', 'gadgets', 'other'];

export function buildSafeDocxFilename(title: string): string {
  const safeBase =
    title
      .trim()
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, ' ')
      .slice(0, 48) || 'tabi-no-shiori';
  return `${safeBase}.docx`;
}

function decodeBase64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function detectImageTypeFromBytes(bytes: Uint8Array): 'jpg' | 'png' | null {
  if (bytes.length < 4) return null;
  // PNG signature: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'png';
  }
  // JPEG signature: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }
  return null;
}

function fitDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return { width: maxWidth, height: maxHeight };
  }
  const scale = Math.min(maxWidth / naturalWidth, maxHeight / naturalHeight, 1);
  return {
    width: Math.max(40, Math.round(naturalWidth * scale)),
    height: Math.max(40, Math.round(naturalHeight * scale)),
  };
}

export function dataUrlToImagePayload(
  dataUrl: string,
  fallbackSize: { width: number; height: number } = { width: 240, height: 320 }
): WordImagePayload | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return null;
  const mimeSubtype = match[1].toLowerCase();
  const base64Body = match[2].trim();
  if (!base64Body) return null;

  try {
    const bytes = decodeBase64ToBytes(base64Body);
    const detected = detectImageTypeFromBytes(bytes);
    const type: 'jpg' | 'png' | null =
      detected ??
      (mimeSubtype === 'png'
        ? 'png'
        : mimeSubtype === 'jpeg' || mimeSubtype === 'jpg'
          ? 'jpg'
          : null);
    if (!type) return null;
    return {
      data: bytes,
      type,
      width: fallbackSize.width,
      height: fallbackSize.height,
    };
  } catch {
    return null;
  }
}

async function resolveBrowserImagePayload(
  sourceUrl: string,
  maxWidth: number,
  maxHeight: number
): Promise<WordImagePayload | null> {
  if (!sourceUrl || typeof window === 'undefined') return null;

  try {
    // Load via HTMLImageElement to measure aspect ratio & transcode unsupported formats (e.g. WebP) to JPEG
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = sourceUrl;
    });

    const dims = fitDimensions(img.naturalWidth, img.naturalHeight, maxWidth, maxHeight);

    // If dataUrl is already compact PNG/JPEG, decode directly without re-encoding
    if (sourceUrl.startsWith('data:image/') && img.naturalWidth <= 900 && img.naturalHeight <= 900) {
      const direct = dataUrlToImagePayload(sourceUrl, dims);
      if (direct && direct.data.length <= 260_000) return direct;
    }

    // Direct fetch only if already compact and print-sized
    if (!sourceUrl.startsWith('data:') && img.naturalWidth <= 900 && img.naturalHeight <= 900) {
      try {
        const res = await fetch(sourceUrl);
        if (res.ok) {
          const buf = new Uint8Array(await res.arrayBuffer());
          const detected = detectImageTypeFromBytes(buf);
          if (detected && buf.length <= 260_000) {
            return {
              data: buf,
              type: detected,
              width: dims.width,
              height: dims.height,
            };
          }
        }
      } catch {
        // Fall through to canvas transcoding below
      }
    }

    // Canvas resize/transcode: crisp 300-DPI-ready max 800px JPEG keeps .docx lightweight for sharing
    const canvas = document.createElement('canvas');
    const targetScale = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight, 1));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * targetScale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * targetScale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.86);
    return dataUrlToImagePayload(jpegDataUrl, dims);
  } catch {
    return null;
  }
}

function makeSectionHeading(chapterNo: string, title: string, startOnNewPage: boolean): Paragraph {
  return new Paragraph({
    pageBreakBefore: startOnNewPage,
    spacing: { before: startOnNewPage ? 0 : 280, after: 180 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 12, color: COLORS.accent, space: 4 },
    },
    children: [
      new TextRun({
        text: `${chapterNo}  `,
        font: FONT_BODY,
        size: 20,
        bold: true,
        color: COLORS.accent,
      }),
      new TextRun({
        text: title,
        font: FONT_SERIF,
        size: 28,
        bold: true,
        color: COLORS.ink,
      }),
    ],
  });
}

function makeSubHeading(title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 220, after: 100 },
    border: {
      left: { style: BorderStyle.SINGLE, size: 18, color: COLORS.accent, space: 8 },
    },
    children: [
      new TextRun({
        text: title,
        font: FONT_SERIF,
        size: 23,
        bold: true,
        color: COLORS.ink,
      }),
    ],
  });
}

function makeMultilineBox(text: string, emptyFallbackLines = 3): Table {
  const cleaned = text.trim();
  const paragraphs: Paragraph[] = cleaned
    ? cleaned.split('\n').map(
        (line) =>
          new Paragraph({
            spacing: { before: 20, after: 40, line: 300 },
            children: [
              new TextRun({
                text: line || ' ',
                font: FONT_BODY,
                size: 19,
                color: COLORS.ink,
              }),
            ],
          })
      )
    : Array.from({ length: emptyFallbackLines }, () =>
        new Paragraph({
          spacing: { before: 120, after: 120 },
          border: {
            bottom: { style: BorderStyle.DOTTED, size: 6, color: COLORS.border, space: 2 },
          },
          children: [new TextRun({ text: ' ', size: 19 })],
        })
      );

  return new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    columnWidths: [CONTENT_WIDTH_DXA],
    layout: TableLayoutType.FIXED,
    borders: THIN_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
            margins: { top: 120, bottom: 120, left: 180, right: 180 },
            shading: { fill: COLORS.paperLight, type: ShadingType.CLEAR, color: 'auto' },
            children: paragraphs,
          }),
        ],
      }),
    ],
  });
}

function buildScheduleDetailParagraphs(
  item: ScheduleItem,
  itemKeywords: KeywordNote[]
): Paragraph[] {
  const paragraphs: Paragraph[] = [];

  // Title line
  paragraphs.push(
    new Paragraph({
      spacing: { before: 20, after: 60 },
      children: [
        new TextRun({
          text: item.title,
          font: FONT_SERIF,
          size: 22,
          bold: true,
          color: COLORS.ink,
        }),
      ],
    })
  );

  // Description with keyword emphasis
  if (item.description.trim()) {
    const segments = tokenizeScheduleText(item.description.trim(), item.id, itemKeywords);
    paragraphs.push(
      new Paragraph({
        spacing: { before: 20, after: 80, line: 280 },
        children: segments.map((seg) =>
          seg.type === 'keyword'
            ? new TextRun({
                text: seg.text,
                font: FONT_BODY,
                size: 19,
                bold: true,
                color: COLORS.accent,
                underline: { color: COLORS.accent },
              })
            : new TextRun({
                text: seg.text,
                font: FONT_BODY,
                size: 19,
                color: COLORS.ink,
              })
        ),
      })
    );
  }

  // Spot metadata rows (compact key-value lines)
  const metaPairs: Array<[string, string]> = [
    ['場所', item.spotAddress.trim()],
    ['アクセス', item.spotAccess.trim()],
    ['営業時間・目安', item.spotHours.trim()],
    ['予算目安', item.spotBudget.trim()],
    ['雨天・予備案', item.spotBackup.trim()],
    ['メモ', item.spotMemo.trim()],
  ].filter((pair): pair is [string, string] => Boolean(pair[1]));

  for (const [label, value] of metaPairs) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 15, after: 25, line: 260 },
        children: [
          new TextRun({
            text: `・${label}：`,
            font: FONT_BODY,
            size: 17,
            bold: true,
            color: COLORS.muted,
          }),
          new TextRun({
            text: value,
            font: FONT_BODY,
            size: 17,
            color: COLORS.ink,
          }),
        ],
      })
    );
  }

  // Safe external URL
  const safeSpotUrl = sanitizeExternalUrl(item.spotUrl);
  if (safeSpotUrl) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 15, after: 35 },
        children: [
          new TextRun({
            text: '・参考URL：',
            font: FONT_BODY,
            size: 17,
            bold: true,
            color: COLORS.muted,
          }),
          new ExternalHyperlink({
            link: safeSpotUrl,
            children: [
              new TextRun({
                text: safeSpotUrl,
                font: FONT_BODY,
                size: 16,
                color: COLORS.link,
                underline: { color: COLORS.link },
              }),
            ],
          }),
        ],
      })
    );
  }

  // Inline keyword notes reference list
  for (const note of itemKeywords) {
    const parts: string[] = [];
    if (note.address.trim()) parts.push(`場所：${note.address.trim()}`);
    if (note.hours.trim()) parts.push(`時間：${note.hours.trim()}`);
    if (note.budget.trim()) parts.push(`予算：${note.budget.trim()}`);
    if (note.memo.trim()) parts.push(note.memo.trim());

    const safeNoteUrl = sanitizeExternalUrl(note.url);
    const noteChildren: Array<TextRun | ExternalHyperlink> = [
      new TextRun({
        text: `▸【${note.keyword}】`,
        font: FONT_BODY,
        size: 17,
        bold: true,
        color: COLORS.accent,
      }),
      new TextRun({
        text: parts.length > 0 ? ` ${parts.join(' ／ ')}` : ' メモ登録済み',
        font: FONT_BODY,
        size: 17,
        color: COLORS.muted,
      }),
    ];

    if (safeNoteUrl) {
      noteChildren.push(
        new TextRun({ text: ' （', font: FONT_BODY, size: 16, color: COLORS.muted }),
        new ExternalHyperlink({
          link: safeNoteUrl,
          children: [
            new TextRun({
              text: safeNoteUrl,
              font: FONT_BODY,
              size: 16,
              color: COLORS.link,
              underline: { color: COLORS.link },
            }),
          ],
        }),
        new TextRun({ text: '）', font: FONT_BODY, size: 16, color: COLORS.muted })
      );
    }

    paragraphs.push(
      new Paragraph({
        spacing: { before: 40, after: 30, line: 260 },
        indent: { left: 160 },
        shading: { fill: COLORS.mintFill, type: ShadingType.CLEAR, color: 'auto' },
        children: noteChildren,
      })
    );
  }

  return paragraphs;
}

export function buildBookletWordDocument(
  bundle: BookletBundle,
  options: WordExportOptions = {}
): Document {
  const { booklet, scheduleItems, keywordNotes, packingItems } = bundle;
  const printOptions: PrintOptions = options.printOptions ?? {
    compact: false,
    hideCheckedPacking: false,
  };
  const template = getTemplateById(booklet.templateId);
  const sectionLabels = getTemplateSectionLabels(booklet.templateId);
  const coverFieldLabels = getTemplateCoverFieldLabels(booklet.templateId);
  const sortedSchedule = sortScheduleItems(scheduleItems);
  const children: Array<Paragraph | Table> = [];

  // =========================================================================
  // PAGE 1: COVER PAGE (Spacious: Title, Subtitle, Artwork, Destination / Dates / Members)
  // =========================================================================
  const coverBannerText =
    booklet.templateId === 'ensoku' || booklet.templateId === 'company'
      ? `${formatCoverYearHeader(booklet.templateId, booklet.dateRange)}  ／  全${booklet.dayCount}日間`
      : `${template.name}  ／  全${booklet.dayCount}日間`;

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 240, after: 180 },
      children: [
        new TextRun({
          text: coverBannerText,
          font: FONT_BODY,
          size: 19,
          color: COLORS.softMuted,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 140 },
      children: [
        new TextRun({
          text: booklet.title,
          font: FONT_SERIF,
          size: 52,
          bold: true,
          color: COLORS.ink,
        }),
      ],
    })
  );

  if (booklet.subtitle.trim()) {
    const formattedSubtitle =
      booklet.templateId === 'ensoku'
        ? `〜 ${booklet.subtitle.trim()} 〜`
        : booklet.subtitle.trim();
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 320, line: 300 },
        children: [
          new TextRun({
            text: formattedSubtitle,
            font: FONT_BODY,
            size: 22,
            color: COLORS.muted,
          }),
        ],
      })
    );
  }

  // Cover Artwork (embedded image if available)
  if (options.coverImage) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 360 },
        children: [
          new ImageRun({
            data: options.coverImage.data,
            type: options.coverImage.type,
            transformation: {
              width: options.coverImage.width,
              height: options.coverImage.height,
            },
          }),
        ],
      })
    );
  }

  // Spacious Cover Metadata Table aligned with real-world template labels
  const metaRows: Array<[string, string]> = [
    [coverFieldLabels.destination, booklet.destination || '未設定'],
    [coverFieldLabels.dateRange, booklet.dateRange || '未設定'],
    [coverFieldLabels.companions, booklet.companions || 'ひとり旅'],
    ...(booklet.ownerName.trim() || booklet.templateId === 'ensoku' || booklet.templateId === 'company'
      ? [
          [
            coverFieldLabels.ownerName,
            booklet.ownerName.trim() || (booklet.templateId === 'company' ? '幹事一同' : '　　　　　　'),
          ] as [string, string],
        ]
      : []),
  ];

  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      columnWidths: [2200, 7400],
      layout: TableLayoutType.FIXED,
      borders: THIN_BORDERS,
      rows: metaRows.map(
        ([label, value]) =>
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 2200, type: WidthType.DXA },
                margins: { top: 140, bottom: 140, left: 160, right: 160 },
                shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
                verticalAlign: VerticalAlign.CENTER,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: label,
                        font: FONT_BODY,
                        size: 20,
                        bold: true,
                        color: COLORS.muted,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 7400, type: WidthType.DXA },
                margins: { top: 140, bottom: 140, left: 180, right: 160 },
                verticalAlign: VerticalAlign.CENTER,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: value,
                        font: FONT_BODY,
                        size: 21,
                        color: COLORS.ink,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
      ),
    })
  );

  // =========================================================================
  // PAGE 2: OPENING PAGE — この旅でやりたいこと & もくじ
  // =========================================================================
  children.push(
    makeSectionHeading('はじめに', `${sectionLabels.goalsHeading}・もくじ`, !printOptions.compact)
  );

  // Goals / Template-specific opening section
  children.push(makeSubHeading(sectionLabels.goalsHeading));
  if (booklet.goals.length > 0) {
    booklet.goals.forEach((goal, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 60, line: 300 },
          indent: { left: 180 },
          children: [
            new TextRun({
              text: `${String(idx + 1).padStart(2, '0')}.  `,
              font: FONT_BODY,
              size: 20,
              bold: true,
              color: COLORS.accent,
            }),
            new TextRun({
              text: goal,
              font: FONT_BODY,
              size: 21,
              color: COLORS.ink,
            }),
          ],
        })
      );
    });
  } else {
    children.push(
      new Paragraph({
        spacing: { before: 60, after: 100 },
        indent: { left: 180 },
        children: [
          new TextRun({
            text: '（この旅の目的や、現地でやってみたいことを自由に書き込めます）',
            font: FONT_BODY,
            size: 19,
            color: COLORS.softMuted,
          }),
        ],
      })
    );
  }

  // Table of Contents Summary
  const activeModulesText = booklet.enabledModules
    .map((m) => getTemplateModuleLabel(booklet.templateId, m))
    .join('・');
  children.push(makeSubHeading('もくじ'));
  const tocLines = [
    `01. 行程表とスポット情報（予定 ${scheduleItems.length}件・文字メモ ${keywordNotes.length}件）`,
    `02. 持ち物・準備まとめ（持ち物 ${packingItems.length}点${activeModulesText ? `・${activeModulesText}` : ''}）`,
    '03. 帰りの確認・ふりかえり・裏表紙',
  ];
  for (const tocLine of tocLines) {
    children.push(
      new Paragraph({
        spacing: { before: 50, after: 50, line: 280 },
        indent: { left: 180 },
        children: [
          new TextRun({
            text: tocLine,
            font: FONT_BODY,
            size: 20,
            color: COLORS.muted,
          }),
        ],
      })
    );
  }

  // =========================================================================
  // CHAPTER 01: SCHEDULE & SPOT DETAILS
  // =========================================================================
  children.push(makeSectionHeading('01.', '行程表とスポット情報', !printOptions.compact));

  if (sortedSchedule.length === 0) {
    children.push(
      new Paragraph({
        spacing: { before: 80, after: 120 },
        children: [
          new TextRun({
            text: '（まだ予定が登録されていません）',
            font: FONT_BODY,
            size: 19,
            color: COLORS.softMuted,
          }),
        ],
      })
    );
  } else {
    for (let day = 1; day <= booklet.dayCount; day += 1) {
      const dayItems = sortedSchedule.filter((i) => i.day === day);
      if (dayItems.length === 0) continue;

      if (day > 1 && !printOptions.compact) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }

      children.push(
        new Paragraph({
          spacing: { before: day === 1 ? 80 : 180, after: 100 },
          shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
          border: {
            left: { style: BorderStyle.SINGLE, size: 24, color: COLORS.accent, space: 10 },
          },
          children: [
            new TextRun({
              text: ` ${day}日目`,
              font: FONT_SERIF,
              size: 24,
              bold: true,
              color: COLORS.ink,
            }),
            new TextRun({
              text: `  （全${dayItems.length}件）`,
              font: FONT_BODY,
              size: 18,
              color: COLORS.softMuted,
            }),
          ],
        })
      );

      const headerRow = new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 1900, type: WidthType.DXA },
            margins: CELL_PADDING,
            shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: '時刻・種別',
                    font: FONT_BODY,
                    size: 18,
                    bold: true,
                    color: COLORS.muted,
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 7700, type: WidthType.DXA },
            margins: CELL_PADDING,
            shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: '予定・スポット詳細・文字メモ',
                    font: FONT_BODY,
                    size: 18,
                    bold: true,
                    color: COLORS.muted,
                  }),
                ],
              }),
            ],
          }),
        ],
      });

      const bodyRows = dayItems.map((item) => {
        const itemKeywords = keywordNotes.filter((n) => n.scheduleItemId === item.id);
        return new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 1900, type: WidthType.DXA },
              margins: CELL_PADDING,
              verticalAlign: VerticalAlign.TOP,
              children: [
                new Paragraph({
                  spacing: { before: 20, after: 40 },
                  children: [
                    new TextRun({
                      text: item.time || '--:--',
                      font: FONT_BODY,
                      size: 21,
                      bold: true,
                      color: COLORS.ink,
                    }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: `［${SPOT_CATEGORY_LABELS[item.category]}］`,
                      font: FONT_BODY,
                      size: 16,
                      color: COLORS.accent,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 7700, type: WidthType.DXA },
              margins: CELL_PADDING,
              verticalAlign: VerticalAlign.TOP,
              children: buildScheduleDetailParagraphs(item, itemKeywords),
            }),
          ],
        });
      });

      children.push(
        new Table({
          width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
          columnWidths: [1900, 7700],
          layout: TableLayoutType.FIXED,
          borders: THIN_BORDERS,
          rows: [headerRow, ...bodyRows],
        })
      );
    }
  }

  // =========================================================================
  // CHAPTER 02: PACKING LIST & PREP MODULES
  // =========================================================================
  children.push(makeSectionHeading('02.', '持ち物・準備まとめ', !printOptions.compact));

  // Packing checklist grouped into 2-column category table
  children.push(makeSubHeading('持ち物チェックリスト'));
  if (packingItems.length === 0) {
    children.push(
      new Paragraph({
        spacing: { before: 40, after: 120 },
        children: [
          new TextRun({
            text: '（持ち物はまだ登録されていません）',
            font: FONT_BODY,
            size: 18,
            color: COLORS.softMuted,
          }),
        ],
      })
    );
  } else {
    const activeGroups = PACKING_CATEGORIES.map((category) => ({
      category,
      label: PACKING_CATEGORY_LABELS[category],
      items: packingItems
        .filter((p) => p.category === category)
        .sort((a, b) => a.order - b.order),
    })).filter((g) => g.items.length > 0);

    const packingRows: TableRow[] = [];
    for (let i = 0; i < activeGroups.length; i += 2) {
      const leftGroup = activeGroups[i];
      const rightGroup = activeGroups[i + 1];

      const buildGroupCell = (group?: (typeof activeGroups)[number]) =>
        new TableCell({
          width: { size: 4800, type: WidthType.DXA },
          margins: CELL_PADDING,
          verticalAlign: VerticalAlign.TOP,
          children: group
            ? [
                new Paragraph({
                  spacing: { before: 20, after: 80 },
                  border: {
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.divider, space: 2 },
                  },
                  children: [
                    new TextRun({
                      text: group.label,
                      font: FONT_BODY,
                      size: 19,
                      bold: true,
                      color: COLORS.accent,
                    }),
                  ],
                }),
                ...group.items.map((p) => {
                  const showChecked = p.checked && !printOptions.hideCheckedPacking;
                  return new Paragraph({
                    spacing: { before: 20, after: 35, line: 260 },
                    children: [
                      new TextRun({
                        text: showChecked ? '☑ ' : '☐ ',
                        font: FONT_BODY,
                        size: 19,
                        color: showChecked ? COLORS.accent : COLORS.ink,
                      }),
                      new TextRun({
                        text: p.label,
                        font: FONT_BODY,
                        size: 19,
                        color: showChecked ? COLORS.softMuted : COLORS.ink,
                        strike: showChecked,
                      }),
                    ],
                  });
                }),
              ]
            : [new Paragraph({ children: [new TextRun({ text: '' })] })],
        });

      packingRows.push(
        new TableRow({
          cantSplit: true,
          children: [buildGroupCell(leftGroup), buildGroupCell(rightGroup)],
        })
      );
    }

    children.push(
      new Table({
        width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
        columnWidths: [4800, 4800],
        layout: TableLayoutType.FIXED,
        borders: THIN_BORDERS,
        rows: packingRows,
      })
    );
  }

  // Lodging module
  if (booklet.enabledModules.includes('lodging') && booklet.lodgingText.trim()) {
    children.push(makeSubHeading(sectionLabels.lodgingHeading));
    children.push(makeMultilineBox(booklet.lodgingText));
  }

  // Roles module
  if (booklet.enabledModules.includes('roles') && booklet.rolesText.trim()) {
    children.push(makeSubHeading(sectionLabels.rolesHeading));
    const roleEntries = parseRoleLines(booklet.rolesText);
    if (roleEntries.length > 0) {
      children.push(
        new Table({
          width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
          columnWidths: [3000, 6600],
          layout: TableLayoutType.FIXED,
          borders: THIN_BORDERS,
          rows: [
            new TableRow({
              tableHeader: true,
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 3000, type: WidthType.DXA },
                  margins: CELL_PADDING,
                  shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: '項目・メンバー',
                          font: FONT_BODY,
                          size: 18,
                          bold: true,
                          color: COLORS.muted,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 6600, type: WidthType.DXA },
                  margins: CELL_PADDING,
                  shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: '内容・担当',
                          font: FONT_BODY,
                          size: 18,
                          bold: true,
                          color: COLORS.muted,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            ...roleEntries.map(
              (entry) =>
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      width: { size: 3000, type: WidthType.DXA },
                      margins: CELL_PADDING,
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: entry.member,
                              font: FONT_BODY,
                              size: 19,
                              bold: true,
                              color: COLORS.ink,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      width: { size: 6600, type: WidthType.DXA },
                      margins: CELL_PADDING,
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: entry.role || '—',
                              font: FONT_BODY,
                              size: 19,
                              color: COLORS.ink,
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                })
            ),
          ],
        })
      );
    }
  }

  // Budget module
  if (booklet.enabledModules.includes('budget') && booklet.budgetText.trim()) {
    const budgetEntries = parseBudgetLines(booklet.budgetText);
    if (budgetEntries.length > 0) {
      const splitCount = estimateCompanionCount(booklet.companions);
      const summary = computeBudgetSummary(budgetEntries, splitCount);
      children.push(makeSubHeading(sectionLabels.budgetHeading));

      const budgetRows: TableRow[] = [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 4800, type: WidthType.DXA },
              margins: CELL_PADDING,
              shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: '項目',
                      font: FONT_BODY,
                      size: 18,
                      bold: true,
                      color: COLORS.muted,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 2000, type: WidthType.DXA },
              margins: CELL_PADDING,
              shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: '区分',
                      font: FONT_BODY,
                      size: 18,
                      bold: true,
                      color: COLORS.muted,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 2800, type: WidthType.DXA },
              margins: CELL_PADDING,
              shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: '金額目安',
                      font: FONT_BODY,
                      size: 18,
                      bold: true,
                      color: COLORS.muted,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        ...budgetEntries.map(
          (entry) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 4800, type: WidthType.DXA },
                  margins: CELL_PADDING,
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: entry.label,
                          font: FONT_BODY,
                          size: 19,
                          color: COLORS.ink,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 2000, type: WidthType.DXA },
                  margins: CELL_PADDING,
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [
                        new TextRun({
                          text: entry.scope === 'shared' ? '割り勘' : '1人分',
                          font: FONT_BODY,
                          size: 17,
                          color: entry.scope === 'shared' ? COLORS.accent : COLORS.muted,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 2800, type: WidthType.DXA },
                  margins: CELL_PADDING,
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      children: [
                        new TextRun({
                          text: `¥${entry.amount.toLocaleString('ja-JP')}`,
                          font: FONT_BODY,
                          size: 19,
                          color: COLORS.ink,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            })
        ),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              columnSpan: 2,
              width: { size: 6800, type: WidthType.DXA },
              margins: CELL_PADDING,
              shading: { fill: COLORS.mintFill, type: ShadingType.CLEAR, color: 'auto' },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text:
                        summary.hasShared && splitCount > 1
                          ? `1人あたり合計（割り勘分 ¥${summary.sharedTotal.toLocaleString('ja-JP')} ÷ ${splitCount}人 を含む）`
                          : '1人あたり合計目安',
                      font: FONT_BODY,
                      size: 19,
                      bold: true,
                      color: COLORS.accent,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 2800, type: WidthType.DXA },
              margins: CELL_PADDING,
              shading: { fill: COLORS.mintFill, type: ShadingType.CLEAR, color: 'auto' },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: `¥${summary.perPersonTotal.toLocaleString('ja-JP')}`,
                      font: FONT_BODY,
                      size: 21,
                      bold: true,
                      color: COLORS.accent,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ];

      if (summary.hasShared && splitCount > 1) {
        budgetRows.push(
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                columnSpan: 2,
                width: { size: 6800, type: WidthType.DXA },
                margins: CELL_PADDING,
                shading: { fill: COLORS.paperLight, type: ShadingType.CLEAR, color: 'auto' },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `全員合計（${splitCount}人分）`,
                        font: FONT_BODY,
                        size: 18,
                        color: COLORS.muted,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 2800, type: WidthType.DXA },
                margins: CELL_PADDING,
                shading: { fill: COLORS.paperLight, type: ShadingType.CLEAR, color: 'auto' },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: `¥${summary.grandTotal.toLocaleString('ja-JP')}`,
                        font: FONT_BODY,
                        size: 19,
                        bold: true,
                        color: COLORS.ink,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
        );
      }

      children.push(
        new Table({
          width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
          columnWidths: [4800, 2000, 2800],
          layout: TableLayoutType.FIXED,
          borders: THIN_BORDERS,
          rows: budgetRows,
        })
      );
    }
  }

  // Rules module
  if (booklet.enabledModules.includes('rules') && booklet.rules.length > 0) {
    children.push(makeSubHeading(sectionLabels.rulesHeading));
    booklet.rules.forEach((rule, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: 40, after: 40, line: 280 },
          indent: { left: 180 },
          children: [
            new TextRun({
              text: `${idx + 1}.  `,
              font: FONT_BODY,
              size: 19,
              bold: true,
              color: COLORS.accent,
            }),
            new TextRun({
              text: rule,
              font: FONT_BODY,
              size: 19,
              color: COLORS.ink,
            }),
          ],
        })
      );
    });
  }

  // Emergency / Reservations / Rain Backup module
  if (booklet.enabledModules.includes('emergency') && booklet.emergencyText.trim()) {
    children.push(makeSubHeading(sectionLabels.emergencyHeading));
    children.push(makeMultilineBox(booklet.emergencyText));
  }

  // =========================================================================
  // CHAPTER 03: RETURN CHECK, REFLECTION & BACK COVER COLOPHON
  // =========================================================================
  children.push(makeSectionHeading('03.', '帰りの確認・ふりかえり・裏表紙', !printOptions.compact));

  children.push(makeSubHeading('帰りの電車・お土産・忘れ物メモ'));
  children.push(makeMultilineBox(booklet.returnMemo, 3));

  if (options.reflectionImage) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 120 },
        children: [
          new ImageRun({
            data: options.reflectionImage.data,
            type: options.reflectionImage.type,
            transformation: {
              width: options.reflectionImage.width,
              height: options.reflectionImage.height,
            },
          }),
        ],
      })
    );
  }

  children.push(makeSubHeading('旅のふりかえり・ひとこと記録'));
  children.push(makeMultilineBox(booklet.reflectionNote, 6));

  // Back-cover colophon
  children.push(makeSubHeading('しおりの奥付'));
  const colophonRows: Array<[string, string]> = [
    ['タイトル', booklet.title],
    ['スタイル', template.name],
    [
      `${coverFieldLabels.destination}・${coverFieldLabels.dateRange}`,
      `${booklet.destination || '未設定'} ／ ${booklet.dateRange || '未設定'}`,
    ],
    [coverFieldLabels.companions, booklet.companions || 'ひとり旅'],
    ...(booklet.ownerName || booklet.ownerRole
      ? [
          [
            coverFieldLabels.ownerName,
            `${booklet.ownerName || '未記入'}${booklet.ownerRole ? `（${booklet.ownerRole}）` : ''}`,
          ] as [string, string],
        ]
      : []),
    [
      '収録内容',
      `行程 ${scheduleItems.length}件 ／ 文字メモ ${keywordNotes.length}件 ／ 持ち物 ${packingItems.length}点`,
    ],
  ];
  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      columnWidths: [2400, 7200],
      layout: TableLayoutType.FIXED,
      borders: THIN_BORDERS,
      rows: colophonRows.map(
        ([label, value]) =>
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 2400, type: WidthType.DXA },
                margins: CELL_PADDING,
                shading: { fill: COLORS.creamFill, type: ShadingType.CLEAR, color: 'auto' },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: label,
                        font: FONT_BODY,
                        size: 18,
                        bold: true,
                        color: COLORS.muted,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 7200, type: WidthType.DXA },
                margins: CELL_PADDING,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: value,
                        font: FONT_BODY,
                        size: 18,
                        color: COLORS.ink,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
      ),
    })
  );

  return new Document({
    title: booklet.title,
    subject: `${booklet.destination} 旅のしおり`,
    creator: booklet.ownerName || '旅のしおり',
    description: booklet.subtitle || `${booklet.title} の旅のしおり`,
    styles: {
      default: {
        document: {
          run: {
            font: FONT_BODY,
            size: 20,
            color: COLORS.ink,
          },
          paragraph: {
            spacing: { line: 280 },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            size: {
              width: 11906,
              height: 16838,
            },
            margin: {
              top: 1134,
              bottom: 1134,
              left: 1134,
              right: 1134,
            },
          },
        },
        headers: {
          first: new Header({ children: [] }),
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: {
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.divider, space: 4 },
                },
                children: [
                  new TextRun({
                    text: `旅のしおり  ｜  ${booklet.title}`,
                    font: FONT_BODY,
                    size: 16,
                    color: COLORS.softMuted,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          first: new Footer({ children: [] }),
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: '- ',
                    font: FONT_BODY,
                    size: 16,
                    color: COLORS.softMuted,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: FONT_BODY,
                    size: 16,
                    color: COLORS.softMuted,
                  }),
                  new TextRun({
                    text: ' / ',
                    font: FONT_BODY,
                    size: 16,
                    color: COLORS.softMuted,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: FONT_BODY,
                    size: 16,
                    color: COLORS.softMuted,
                  }),
                  new TextRun({
                    text: ' -',
                    font: FONT_BODY,
                    size: 16,
                    color: COLORS.softMuted,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
}

export async function generateBookletDocxBytes(
  bundle: BookletBundle,
  options: WordExportOptions = {}
): Promise<Uint8Array> {
  const doc = buildBookletWordDocument(bundle, options);
  const buffer = await Packer.toArrayBuffer(doc);
  return new Uint8Array(buffer);
}

export async function exportBookletToWord(
  bundle: BookletBundle,
  printOptions?: PrintOptions,
  photos?: BookletPhotos
): Promise<{ blob: Blob; filename: string }> {
  const coverSrc =
    photos?.coverDataUrl || COVER_PRESET_META[bundle.booklet.coverPreset]?.imagePath || '';
  const reflectionSrc = photos?.reflectionDataUrl || '';

  const [coverImage, reflectionImage] = await Promise.all([
    coverSrc ? resolveBrowserImagePayload(coverSrc, 250, 330) : Promise.resolve(null),
    reflectionSrc ? resolveBrowserImagePayload(reflectionSrc, 420, 260) : Promise.resolve(null),
  ]);

  const doc = buildBookletWordDocument(bundle, {
    printOptions,
    coverImage,
    reflectionImage,
  });

  const blob = await Packer.toBlob(doc);
  return {
    blob,
    filename: buildSafeDocxFilename(bundle.booklet.title),
  };
}
