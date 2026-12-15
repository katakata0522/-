export type TemplateId = 'ensoku' | 'company' | 'shugaku' | 'family' | 'oshikatsu' | 'solo';

export type CoverPreset = 'kamakura' | 'resort' | 'kyoto' | 'onsen' | 'mountain' | 'cafe';

export type BookletModule = 'lodging' | 'roles' | 'budget' | 'rules' | 'emergency';

export type SpotCategory = 'sightseeing' | 'food' | 'transit' | 'shopping' | 'memo';

export type PackingCategory = 'essentials' | 'clothes' | 'gadgets' | 'other';

export type BookletChapter = 'home' | 'cover' | 'schedule' | 'prep' | 'reflection' | 'showcase';

export interface Booklet {
  id: string;
  ownerId: string;
  templateId: TemplateId;
  title: string;
  subtitle: string;
  destination: string;
  dateRange: string;
  companions: string;
  ownerName: string;
  ownerRole: string;
  coverPreset: CoverPreset;
  dayCount: number;
  enabledModules: BookletModule[];
  goals: string[];
  rules: string[];
  lodgingText: string;
  rolesText: string;
  budgetText: string;
  emergencyText: string;
  returnMemo: string;
  reflectionNote: string;
  createdAt: number;
  updatedAt: number;
}

export interface ScheduleItem {
  id: string;
  ownerId: string;
  bookletId: string;
  day: number;
  time: string;
  title: string;
  description: string;
  category: SpotCategory;
  order: number;
  spotAddress: string;
  spotAccess: string;
  spotHours: string;
  spotBudget: string;
  spotBackup: string;
  spotUrl: string;
  spotMemo: string;
  createdAt: number;
  updatedAt: number;
}

export interface KeywordNote {
  id: string;
  ownerId: string;
  bookletId: string;
  scheduleItemId: string;
  keyword: string;
  category: SpotCategory;
  address: string;
  hours: string;
  budget: string;
  url: string;
  memo: string;
  createdAt: number;
  updatedAt: number;
}

export interface PackingItem {
  id: string;
  ownerId: string;
  bookletId: string;
  label: string;
  category: PackingCategory;
  checked: boolean;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface BookletBundle {
  booklet: Booklet;
  scheduleItems: ScheduleItem[];
  keywordNotes: KeywordNote[];
  packingItems: PackingItem[];
}

export type ActiveInspector =
  | { type: 'schedule'; itemId: string }
  | { type: 'keyword'; noteId: string; scheduleItemId: string }
  | null;

export type CoverUpdatePayload = Pick<
  Booklet,
  | 'title'
  | 'subtitle'
  | 'destination'
  | 'dateRange'
  | 'companions'
  | 'ownerName'
  | 'ownerRole'
  | 'coverPreset'
  | 'goals'
>;

export type PrepUpdatePayload = Pick<
  Booklet,
  'rules' | 'lodgingText' | 'rolesText' | 'budgetText' | 'emergencyText'
>;

export type ReflectionUpdatePayload = Pick<Booklet, 'returnMemo' | 'reflectionNote'>;

export type ScheduleSpotUpdatePayload = Pick<
  ScheduleItem,
  | 'day'
  | 'time'
  | 'title'
  | 'description'
  | 'category'
  | 'spotAddress'
  | 'spotAccess'
  | 'spotHours'
  | 'spotBudget'
  | 'spotBackup'
  | 'spotUrl'
  | 'spotMemo'
>;

export interface KeywordNotePayload {
  keyword: string;
  category: SpotCategory;
  address: string;
  hours: string;
  budget: string;
  url: string;
  memo: string;
}

export interface CreateFromTemplatePayload {
  templateId: TemplateId;
  title: string;
  destination: string;
  dateRange: string;
  ownerName: string;
  enabledModules: BookletModule[];
  startBlank: boolean;
}

export type BudgetScope = 'per_person' | 'shared';

export interface PrintOptions {
  compact: boolean;
  hideCheckedPacking: boolean;
}

export interface BookletPhotos {
  coverDataUrl?: string;
  reflectionDataUrl?: string;
}

export const SPOT_CATEGORY_LABELS: Record<SpotCategory, string> = {
  sightseeing: '観光',
  food: 'ごはん',
  transit: '移動',
  shopping: 'お土産',
  memo: 'メモ',
};

export const PACKING_CATEGORY_LABELS: Record<PackingCategory, string> = {
  essentials: '必需品',
  clothes: '衣類・日用品',
  gadgets: 'デジタル・カメラ',
  other: 'その他',
};

export const MODULE_META: Record<
  BookletModule,
  { label: string; description: string }
> = {
  lodging: {
    label: '宿泊先情報',
    description: 'ホテル・旅館の住所やチェックイン時刻',
  },
  roles: {
    label: 'メンバーと役割分担',
    description: '計画・予約・会計・運転などメンバーごとの役割',
  },
  budget: {
    label: '旅の予算メモ',
    description: '交通費・ごはん・お土産の予算と合計',
  },
  rules: {
    label: '旅のルール',
    description: 'この旅で大切にしたい約束ごとや楽しみ方',
  },
  emergency: {
    label: '緊急・予約・雨天メモ',
    description: '集合場所、予約番号、雨天時の代替対応',
  },
};

export const ALL_MODULES: BookletModule[] = [
  'lodging',
  'roles',
  'budget',
  'rules',
  'emergency',
];

export const COVER_PRESET_META: Record<
  CoverPreset,
  { label: string; imagePath: string; caption: string }
> = {
  kamakura: {
    label: '海辺の電車',
    imagePath: '/src/assets/images/cover_kamakura_enoden_1797100088524.jpg',
    caption: '江ノ電とあじさいの海沿い風景',
  },
  resort: {
    label: '高原の鉄道',
    imagePath: '/src/assets/images/cover_mountain_train_1797100088956.jpg',
    caption: '渓谷と高原を走る鉄道と石橋の風景',
  },
  kyoto: {
    label: '川辺と竹林',
    imagePath: '/src/assets/images/cover_kyoto_arashiyama_1797100087786.jpg',
    caption: '朝の光が差し込む木橋と竹林',
  },
  onsen: {
    label: '温泉と夕暮れ',
    imagePath: '/src/assets/images/cover_onsen_dusk_1797134677610.jpg',
    caption: '湯けむりと灯りのある山の温泉宿',
  },
  mountain: {
    label: '夕暮れの遠征',
    imagePath: '/src/assets/images/cover_yokohama_twilight_1797168325810.jpg',
    caption: '夕暮れの港街と新幹線・ライブ会場へ向かう並木道',
  },
  cafe: {
    label: '街角カフェ',
    imagePath: '/src/assets/images/cover_cafe_walk_1797134676002.jpg',
    caption: '古本と珈琲のある静かな路地',
  },
};
