import type {
  BookletBundle,
  BookletModule,
  CoverPreset,
  PackingCategory,
  SpotCategory,
  TemplateId,
} from '../types/booklet';
import { MODULE_META } from '../types/booklet';
import { BLUEPRINT_LIMITS, generateEntityId } from '../utils/scheduleText';

export interface TemplateSectionLabels {
  goalsHeading: string;
  lodgingHeading: string;
  rolesHeading: string;
  budgetHeading: string;
  rulesHeading: string;
  emergencyHeading: string;
}

export interface BookletTemplateDefinition {
  id: TemplateId;
  indexLabel: string;
  name: string;
  shortName: string;
  schoolOrigin: string;
  categoryTag: string;
  isOriginal?: boolean;
  tagline: string;
  finishFormat: string;
  summary: string;
  idealFor: string;
  patternStrengths: [string, string, string];
  sectionLabels?: Partial<TemplateSectionLabels>;
  coverPreset: CoverPreset;
  defaultDays: number;
  defaultModules: BookletModule[];
  sample: {
    title: string;
    subtitle: string;
    destination: string;
    dateRange: string;
    companions: string;
    ownerName: string;
    ownerRole: string;
    goals: string[];
    rules: string[];
    lodgingText: string;
    rolesText: string;
    budgetText: string;
    emergencyText: string;
    returnMemo: string;
    reflectionNote: string;
    completedReflectionNote: string;
    schedule: {
      day: number;
      time: string;
      title: string;
      description: string;
      category: SpotCategory;
      spotAddress: string;
      spotAccess: string;
      spotHours: string;
      spotBudget: string;
      spotBackup: string;
      spotUrl: string;
      spotMemo: string;
      keywords: {
        keyword: string;
        category: SpotCategory;
        address: string;
        hours: string;
        budget: string;
        url: string;
        memo: string;
      }[];
    }[];
    packing: { label: string; category: PackingCategory; checked?: boolean }[];
  };
}

export const BOOKLET_TEMPLATES: BookletTemplateDefinition[] = [
  {
    id: 'ensoku',
    indexLabel: '01',
    name: '遠足・学校行事',
    shortName: '遠足・学校行事',
    schoolOrigin: '小学校・中学校の遠足／校外学習',
    categoryTag: '定番 · 学校行事',
    tagline: '集合・班行動・行動のきまり・持ち物を見開きにわかりやすく整理',
    finishFormat: 'A4・3〜4ページ配布仕上がり',
    summary:
      '学校や子ども会の遠足・校外学習の定番構成。目的・行程表・班分け・行動のきまり・保健／雨天対応まで揃います。',
    idealFor: '遠足、社会科見学・校外学習、子ども会、日帰りグループ散策',
    patternStrengths: [
      '表紙に「行き先・日程・班メンバー」、2ページ目に「目的・もくじ」をゆとりを持って配置',
      '班分け・係分担・行動のきまり・雨天時の代替見学コースまで実際の学校配布に即して整理',
      'Word（.docx）出力すれば、そのまま学校名や学年・クラス欄を書き足して印刷配布できる',
    ],
    sectionLabels: {
      goalsHeading: 'この行事の目的・やりたいこと',
      rolesHeading: '班分け・係分担',
      rulesHeading: '行動のきまり・マナー',
      emergencyHeading: '保健・引率連絡・雨天対応',
    },
    coverPreset: 'kamakura',
    defaultDays: 1,
    defaultModules: ['roles', 'rules', 'budget', 'emergency'],
    sample: {
      title: '鎌倉・江ノ電 校外学習（遠足）のしおり',
      subtitle: '歴史ある街並みと海辺の自然を、班で協力してめぐる一日',
      destination: '神奈川県 鎌倉・長谷・稲村ヶ崎',
      dateRange: '2026年5月16日（土）',
      companions: '1班（たろう・はなこ・けんた・みく）',
      ownerName: '実行委員・たろう',
      ownerRole: 'しおり係',
      goals: [
        '集合時間と交通ルールを守り、班のみんなで声をかけ合って行動する',
        '歴史ある寺社や地元の暮らしについて、自分の目で見て1つ以上発見をメモする',
      ],
      rules: [
        '班行動中は勝手にはぐれず、トイレや寄り道は必ず班長に伝えてから動く',
        '歩きスマホや大声での会話はひかえ、地域の方やほかの参拝客に配慮する',
        'ゴミは必ず各自の袋に入れて持ち帰り、体調が悪いときはすぐ引率に知らせる',
      ],
      lodgingText: '',
      rolesText:
        'たろう: 班長・しおり係\nはなこ: 時計・集合確認係\nけんた: 地図・ルート案内係\nみく: 保健・ゴミ回収係',
      budgetText:
        '江ノ電のりおりくん: 800\n長谷寺 拝観料: 400\nお昼ごはん代: 1600\nお土産・おやつ目安: 1200',
      emergencyText:
        '小雨決行（カッパまたは折りたたみ傘を持参）。\n本降りの場合は長谷寺見学後に鎌倉文学館・屋内休憩所へ切り替え。\nはぐれた場合は「江ノ電 鎌倉駅 西口時計台前」に集合し、引率へ連絡する。',
      returnMemo: '17:00 鎌倉駅 東口ロータリー再集合・点呼（17:20発 JR横須賀線で帰路）',
      reflectionNote: '',
      completedReflectionNote:
        '朝9時台のあじさい路は人も少なく、見晴台から由比ヶ浜の地形までよく観察できた。\n班で時間係と地図係を分担したおかげで一度も迷わず、稲村ヶ崎のお昼も時間どおりに集合完了。歴史の調べ学習でまとめた長谷寺の由来も現地で確認でき、充実した一日になった。',
      schedule: [
        {
          day: 1,
          time: '09:00',
          title: '鎌倉駅 西口集合・朝の点呼〜江ノ電乗車',
          description:
            '西口改札の時計台前で班ごとに点呼。券売機でのりおりくんを購入してから、江ノ電で長谷方面へ出発する。',
          category: 'transit',
          spotAddress: '神奈川県鎌倉市御成町1-15（江ノ電 鎌倉駅）',
          spotAccess: 'JR鎌倉駅 西口すぐ',
          spotHours: '集合 09:00（10分前行動）',
          spotBudget: '800円',
          spotBackup: 'ホームが混雑している場合は1本見送り、班全員が同じ車両に乗る。',
          spotUrl: 'https://www.enoden.co.jp/',
          spotMemo: '切符は紛失しないよう首かけケースまたは財布の決まった場所へ入れる。',
          keywords: [
            {
              keyword: 'のりおりくん',
              category: 'transit',
              address: '江ノ電各駅の券売機・窓口',
              hours: '利用日当日 終日有効',
              budget: '大人 800円 / こども 400円',
              url: 'https://www.enoden.co.jp/tourism/ticket/noriorikun/',
              memo: '江ノ電全線が1日乗り降り自由。長谷寺や周辺施設の割引特典もあるため失くさないよう保管。',
            },
          ],
        },
        {
          day: 1,
          time: '09:45',
          title: '長谷寺 見学・班別スケッチ',
          description:
            '長谷駅から徒歩5分。観音堂を静かに見学したあと、あじさい路と見晴台から由比ヶ浜の地形を観察する。',
          category: 'sightseeing',
          spotAddress: '神奈川県鎌倉市長谷3-11-2',
          spotAccess: '江ノ電 長谷駅から徒歩5分',
          spotHours: '8:00〜16:30（閉山17:00）',
          spotBudget: '拝観料 400円',
          spotBackup: '雨の日は屋根のある観音ミュージアムと写経場まわりを中心に見学する。',
          spotUrl: 'https://www.hasedera.jp/',
          spotMemo: '境内の案内板で鎌倉時代の歴史を確認し、気づいたことを裏表紙にメモしよう。',
          keywords: [
            {
              keyword: 'あじさい路',
              category: 'sightseeing',
              address: '長谷寺 境内 眺望散策路',
              hours: '拝観時間内',
              budget: '開花期の特別入場券 500円',
              url: '',
              memo: '階段が続くため歩きやすいスニーカー必須。すれ違う人に道を譲りながら1列で歩く。',
            },
          ],
        },
        {
          day: 1,
          time: '12:00',
          title: '稲村ヶ崎でお昼ごはん・休憩',
          description:
            '江ノ電で稲村ヶ崎へ移動。海が見える食堂で名物のしらす丼を食べ、午後の行動前にトイレ休憩を済ませる。',
          category: 'food',
          spotAddress: '神奈川県鎌倉市稲村ガ崎1丁目エリア',
          spotAccess: '江ノ電 稲村ヶ崎駅から徒歩4分',
          spotHours: '11:30〜15:00（売り切れ次第終了）',
          spotBudget: '1,400円〜1,800円',
          spotBackup: '満席で30分以上待つ場合は、長谷駅近くの定食屋または公園ベンチへ変更。',
          spotUrl: '',
          spotMemo: 'アレルギーがあるメンバーは注文前に必ず店員さんへ確認する。',
          keywords: [
            {
              keyword: 'しらす丼',
              category: 'food',
              address: '稲村ヶ崎・腰越エリアの食堂',
              hours: '11:30〜14:30目安',
              budget: '1,500円前後',
              url: '',
              memo: '相模湾の名物。生しらすが不漁の日はふっくらした釜揚げしらす丼を選ぶと安心。',
            },
          ],
        },
        {
          day: 1,
          time: '14:15',
          title: '極楽寺〜御霊神社 歴史めぐり',
          description:
            '木造の極楽寺駅から切通しの地形を歩いて御霊神社へ。途中で古民家カフェ付近の路地を観察しながらひと休み。',
          category: 'sightseeing',
          spotAddress: '神奈川県鎌倉市坂ノ下4-9',
          spotAccess: '江ノ電 極楽寺駅から徒歩7分',
          spotHours: '9:00〜17:00',
          spotBudget: '休憩 500円〜800円',
          spotBackup: '雨が強い場合は徒歩区間を短縮し、江ノ電で早めに鎌倉駅方面へ移動。',
          spotUrl: '',
          spotMemo: '踏切付近は狭いため線路内・車道に絶対に出ないこと。撮影マナーも厳守。',
          keywords: [
            {
              keyword: '古民家カフェ',
              category: 'food',
              address: '坂ノ下エリアの路地裏',
              hours: '11:00〜17:00',
              budget: '飲み物・焼き菓子 700円目安',
              url: '',
              memo: '古い日本家屋を活かした坂ノ下エリアの街並み。歩き疲れたら水分補給して休む。',
            },
          ],
        },
        {
          day: 1,
          time: '16:00',
          title: '小町通りでお土産えらび〜再集合',
          description:
            '鎌倉駅に戻ってお土産タイム。予算内で定番の鳩サブレーなどを選び、17:00の点呼に間に合うよう集合場所へ戻る。',
          category: 'shopping',
          spotAddress: '神奈川県鎌倉市小町2丁目周辺',
          spotAccess: 'JR鎌倉駅 東口から徒歩1分',
          spotHours: '10:00〜18:00頃',
          spotBudget: '1,200円目安',
          spotBackup: '混雑時は通りの中ほどまでで引き返し、16:45には駅前に戻る。',
          spotUrl: '',
          spotMemo: '買いすぎに注意して帰りの電車賃・小銭を残しておく。',
          keywords: [
            {
              keyword: '鳩サブレー',
              category: 'shopping',
              address: '鎌倉市小町2-11-19（豊島屋本店）',
              hours: '9:00〜19:00（水曜定休）',
              budget: '4枚入 615円 / 8枚入 1,220円',
              url: '',
              memo: '割れやすいのでリュックの一番上に入れるか、手提げ袋で持ち帰ると安心。',
            },
          ],
        },
      ],
      packing: [
        { label: 'しおり・筆記用具（メモ用ペン）', category: 'essentials', checked: true },
        { label: '交通系ICカード・現金（小銭含む）', category: 'essentials', checked: true },
        { label: '水筒・ハンカチ・ティッシュ', category: 'essentials', checked: true },
        { label: '歩きやすいスニーカー・動きやすい服装', category: 'clothes' },
        { label: '折りたたみ傘またはレインコート', category: 'other' },
        { label: 'ビニール袋（ゴミ・濡れ物用）＆絆創膏', category: 'other' },
      ],
    },
  },
  {
    id: 'company',
    indexLabel: '02',
    name: '社員旅行・合宿',
    shortName: '社員旅行・合宿',
    schoolOrigin: '職場・団体・サークル合宿の王道',
    categoryTag: '定番 · 職場・団体',
    tagline: '幹事挨拶・選択コース・部屋割り・宴会案内まで1冊にまとまる配布型',
    finishFormat: 'A4・4〜5ページ冊子仕上がり',
    summary:
      'Word配布で最も使われる団体旅行の実用構成。集合点呼・選択コース・宿と宴会案内・部屋割り・会費・幹事連絡先を網羅。',
    idealFor: '社員旅行、ゼミ・サークル合宿、部署リトリート、団体親睦旅行',
    patternStrengths: [
      '「幹事からの挨拶・旅のテーマ」から始まり、1日目午後の選択コース別行動や懇親宴会まで迷わず伝わる',
      '「部屋割り・座席・幹事体制」「宿泊先・大浴場・宴会会場案内」「会費目安」が団体向け見出しで整う',
      '個人情報保護に配慮して参加者個人の番号を省いた緊急連絡欄＋そのまま配れるWord出力に対応',
    ],
    sectionLabels: {
      goalsHeading: '幹事からの挨拶・旅のテーマ',
      lodgingHeading: '宿泊先・大浴場・宴会会場案内',
      rolesHeading: '部屋割り・座席・幹事体制',
      budgetHeading: '会費・自己負担の目安',
      rulesHeading: '集合・服装・マナーのご案内',
      emergencyHeading: '幹事連絡先・緊急時メモ',
    },
    coverPreset: 'resort',
    defaultDays: 2,
    defaultModules: ['lodging', 'roles', 'budget', 'rules', 'emergency'],
    sample: {
      title: '伊豆高原・熱海 1泊2日 社員旅行',
      subtitle: '部署をこえて語らい、海と山の温泉でリフレッシュする二日間',
      destination: '静岡県 熱海・伊豆高原',
      dateRange: '2026年10月16日（金）〜10月17日（土）',
      companions: '企画・開発チーム（8名）',
      ownerName: '旅行幹事（佐藤・鈴木）',
      ownerRole: '社員旅行 実行委員',
      goals: [
        '日頃の業務を離れて部署をまたいだ親睦を深め、気持ちよくリフレッシュする',
        '選択コースや2日目の自由行動では無理をせず、各自のペースで伊豆の自然と温泉を楽しむ',
      ],
      rules: [
        '集合時刻の10分前にはロビー・乗車場所へお集まりください（幹事が点呼を行います）',
        '1日目午後の選択コースは、それぞれの班担当の案内に合わせて行動してください',
        '宿の館内移動・懇親宴会は浴衣または動きやすい私服でご参加いただけます',
        '体調不良や途中離脱の際は、無理をせず早めに幹事までご連絡ください',
      ],
      lodgingText:
        '宿名：伊豆高原 展望温泉ホテル 翠嶺\n住所：静岡県伊東市八幡野1200\n電話：0557-53-0123（フロント直通）\nチェックイン：15:30 ／ チェックアウト：10:00\n大浴場：本館6階（15:00〜24:00・翌朝5:30〜9:30）\n懇親宴会：18:30〜20:30 別館2階「大室の間」',
      rolesText:
        '佐藤（総務）: 総合幹事・点呼・宿窓口\n鈴木（企画）: 会計・会費精算・しおり担当\n高橋（開発）: 宴会進行・写真記録係\n1号室（和室4名）: 佐藤・高橋・伊藤・渡辺\n2号室（和室4名）: 鈴木・田中・山本・中村',
      budgetText:
        '参加会費（宿泊・宴会・貸切バス込み）: 15000\n1日目 選択コース実費目安: 3000\n2日目 昼食・カフェ（自由行動）: 2000\nお土産・個人実費目安: 4000',
      emergencyText:
        '総合幹事（佐藤）携帯：090-1234-5678\n宿泊先フロント：0557-53-0123\n最寄り救急病院：伊東市民病院（0557-37-2626）\n※個人情報保護のため、しおり内には参加者個人の携帯番号は掲載していません。連絡は社内チャットまたは幹事携帯へお願いします。',
      returnMemo: '2日目 17:30 東京駅八重洲口 帰着・解散予定（道路状況により前後します）',
      reflectionNote: '',
      completedReflectionNote:
        '1日目午後の選択コースを「城ヶ崎海岸ハイキング組」と「ガラス工芸体験組」に分けたことで、全員が無理なく楽しめたのが大好評だった。\n夜の「大室の間」での懇親宴会も普段あまり話せないメンバー同士で盛り上がり、2日目の大室山リフトからの景色も最高。来年の幹事へ引き継ぐための注意点もこのまま残しておきたい。',
      schedule: [
        {
          day: 1,
          time: '08:30',
          title: '東京駅 八重洲口集合・点呼〜出発',
          description:
            '8:20までに貸切バス乗り場へ集合。総合幹事の点呼後、車内で軽食を配りながら東名高速経由で熱海へ向かう。',
          category: 'transit',
          spotAddress: '東京都千代田区丸の内1丁目（八重洲中央口 団体バス乗降場）',
          spotAccess: 'JR東京駅 八重洲中央口から徒歩4分',
          spotHours: '集合 08:20 / 出発 08:30厳守',
          spotBudget: '会費に含む',
          spotBackup: '電車遅延などで間に合わない場合は、すぐ幹事携帯へ連絡し熱海駅合流に切替。',
          spotUrl: '',
          spotMemo: '途中で海老名SAにて15分間のトイレ休憩を予定しています。',
          keywords: [
            {
              keyword: '貸切バス乗り場',
              category: 'transit',
              address: '東京駅 八重洲中央口 鍛冶橋・団体乗降エリア',
              hours: '8:15から乗車案内開始',
              budget: '会費に含む',
              url: '',
              memo: '「翠嶺ツアー／企画開発チーム」のプレートを持った幹事（佐藤）が目印です。',
            },
          ],
        },
        {
          day: 1,
          time: '11:30',
          title: '熱海エリア到着・団体昼食',
          description:
            '海沿いの和食処で全員そろって名物の海鮮御膳をいただく。食後に午後の選択コース班ごとに移動確認。',
          category: 'food',
          spotAddress: '静岡県熱海市渚町エリア',
          spotAccess: '貸切バスで直行（駐車場あり）',
          spotHours: '11:30〜12:45（団体予約済み）',
          spotBudget: '会費に含む',
          spotBackup: '渋滞で到着が遅れた場合は12:00開始に調整（幹事より店舗へ事前連絡）。',
          spotUrl: '',
          spotMemo: '生ものが苦手な方の別メニュー（焼き魚御膳）は事前申請どおり手配済みです。',
          keywords: [
            {
              keyword: '海鮮御膳',
              category: 'food',
              address: '熱海港そば 和食処（2階座敷貸切）',
              hours: '11:30〜12:45',
              budget: '会費に含む（追加飲料は各自精算）',
              url: '',
              memo: '地魚のお造り・金目鯛の煮付け・あら汁のセット。お茶はテーブルに用意済み。',
            },
          ],
        },
        {
          day: 1,
          time: '13:30',
          title: '選択コース別行動（観光組／体験組）',
          description:
            '事前希望に分かれて選択コースを楽しむ。A班は城ヶ崎海岸の吊り橋散策、B班は伊豆高原のガラス工芸体験へ。',
          category: 'sightseeing',
          spotAddress: '静岡県伊東市富戸・伊豆高原エリア',
          spotAccess: 'バス降車後、各班担当の案内に従う',
          spotHours: '13:30〜15:15（15:15に各拠点から宿へ移動）',
          spotBudget: '体験料・施設費 2,500円〜3,500円目安',
          spotBackup: '雨天時はA班も屋内スポット（伊豆テディベア・ミュージアム／喫茶）へ変更。',
          spotUrl: '',
          spotMemo: 'A班は歩きやすい靴、B班は汚れてもよい服装が安心です。',
          keywords: [
            {
              keyword: '選択コース',
              category: 'sightseeing',
              address: 'A班：城ヶ崎海岸 ／ B班：伊豆高原クラフト工房',
              hours: '13:30〜15:15',
              budget: '各自実費 3,000円前後',
              url: '',
              memo: 'A班担当：高橋（4名）、B班担当：鈴木（4名）。15:15集合でホテルへ合流します。',
            },
          ],
        },
        {
          day: 1,
          time: '15:30',
          title: 'ホテルチェックイン・大浴場〜懇親宴会',
          description:
            'フロントで部屋割りごとに鍵を受け取り、大浴場で旅の疲れを癒やす。18:30より別館2階にて懇親宴会を開催。',
          category: 'memo',
          spotAddress: '伊豆高原 展望温泉ホテル 翠嶺',
          spotAccess: '貸切バスで玄関前到着',
          spotHours: 'チェックイン 15:30 / 宴会 18:30〜20:30',
          spotBudget: '会費に含む（2時間飲み放題付き）',
          spotBackup: '宴会後の二次会は完全自由参加（館内ラウンジ22:00まで営業）。',
          spotUrl: '',
          spotMemo: '18:20までに別館2階「大室の間」へお集まりください。浴衣での参加OKです。',
          keywords: [
            {
              keyword: '懇親宴会',
              category: 'food',
              address: '別館2階「大室の間」（イス・テーブル席）',
              hours: '18:30〜20:30（開場18:15）',
              budget: '会費に含む',
              url: '',
              memo: '冒頭の乾杯あいさつ・チーム対抗クイズ企画あり。お酒を飲まない方向けのノンアル飲料も充実。',
            },
          ],
        },
        {
          day: 2,
          time: '09:30',
          title: 'チェックアウト・伊豆高原 自由行動',
          description:
            '朝食（7:30〜9:00）と入湯税・個人精算を済ませて出発。午前は大室山リフトや周辺カフェでゆったり自由行動。',
          category: 'sightseeing',
          spotAddress: '静岡県伊東市池672-2（大室山登山リフト周辺）',
          spotAccess: 'ホテルから貸切バスで15分',
          spotHours: '09:30〜13:30（昼食は各自自由）',
          spotBudget: 'リフト往復 1,000円＋昼食代',
          spotBackup: '強風でリフト運休の場合は、伊東マリンタウンでの海辺散策とカフェに変更。',
          spotUrl: '',
          spotMemo: '13:45に大室山第1駐車場のバス前へ再集合してください。',
          keywords: [
            {
              keyword: '大室山リフト',
              category: 'sightseeing',
              address: '大室山 登山リフト乗り場',
              hours: '9:00〜16:15（所要片道6分）',
              budget: '大人往復 1,000円',
              url: '',
              memo: '山頂のお鉢めぐり（約20分）からは相模湾と富士山を一望。風が強いので羽織りものがあると安心。',
            },
          ],
        },
        {
          day: 2,
          time: '14:00',
          title: 'お土産購入〜東京駅へ帰着・解散',
          description:
            '帰り道に海沿いのお土産処へ立ち寄り、干物や伊豆銘菓を購入。14:50出発で東京駅八重洲口へ戻る。',
          category: 'shopping',
          spotAddress: '静岡県伊東市湯川571-19（伊東マリンタウン）',
          spotAccess: '国道135号沿い バス専用駐車場',
          spotHours: '滞在 14:00〜14:50',
          spotBudget: '個人実費 2,000円〜4,000円',
          spotBackup: '高速道路の渋滞時は足柄SAまたは海老名SAでトイレ休憩を追加。',
          spotUrl: '',
          spotMemo: '冷蔵の干物は保冷バッグ購入可。バス降車時の忘れ物確認をお忘れなく。',
          keywords: [
            {
              keyword: 'お土産処',
              category: 'shopping',
              address: '伊東マリンタウン バザール棟1F',
              hours: '9:00〜18:00',
              budget: '干物・銘菓 1,000円〜',
              url: '',
              memo: 'アジの干物やぐり茶、伊豆ニューサマーオレンジ菓子が職場・自宅向けのお土産に人気。',
            },
          ],
        },
      ],
      packing: [
        { label: '参加会費（事前集金済みの方は不要）・個人用現金', category: 'essentials', checked: true },
        { label: '健康保険証（またはマイナ保険証）・常備薬', category: 'essentials', checked: true },
        { label: '着替え（1泊分）・動きやすい靴', category: 'clothes' },
        { label: '羽織りもの（大室山・海辺の風対策）', category: 'clothes' },
        { label: 'スマホ充電器・モバイルバッテリー', category: 'gadgets' },
        { label: 'エコバッグ（お土産用）・折りたたみ傘', category: 'other' },
      ],
    },
  },
  {
    id: 'shugaku',
    indexLabel: '03',
    name: '友達・女子旅・カップル旅',
    shortName: '友達・カップル',
    schoolOrigin: '1泊2日〜のプライベート宿泊旅',
    categoryTag: '定番 · 友達・カップル',
    tagline: '行きたいお店・宿・交通予約・割り勘ルールまで1冊でスッキリ共有',
    finishFormat: 'A4・4〜5ページ冊子仕上がり',
    summary:
      '友達同士・女子旅・カップル旅行の実用定番。お互いの希望リスト、カフェ候補、宿・交通予約、役割分担、割り勘予算を整理。',
    idealFor: '1泊2日〜3泊4日の友達旅行、女子旅、カップル旅行、国内周遊',
    patternStrengths: [
      'お互いの「行きたい・食べたい希望」を冒頭に並べ、1日目・2日目をタブで心地よく見通せる',
      '宿泊先・新幹線予約メモ・役割分担・1人あたり＆割り勘予算・雨天候補まで全5項目を完備',
      'URLリンク共有で同行者にそのまま配れ、旅の当日は「当日モード」で次の予定だけを追える',
    ],
    sectionLabels: {
      goalsHeading: 'この旅でやりたいこと・希望リスト',
      lodgingHeading: '宿泊先・交通予約メモ',
      rolesHeading: 'メンバーと役割分担',
      budgetHeading: '旅の予算・割り勘メモ',
      rulesHeading: '旅のルール・精算メモ',
      emergencyHeading: '予約番号・雨天・予備メモ',
    },
    coverPreset: 'kyoto',
    defaultDays: 2,
    defaultModules: ['lodging', 'roles', 'budget', 'rules', 'emergency'],
    sample: {
      title: '京都・嵐山 1泊2日の旅',
      subtitle: '朝の静かな竹林と、川沿いの名物ごはん・喫茶店をめぐる二日間',
      destination: '京都府 嵐山・嵯峨野・河原町',
      dateRange: '2026年10月10日（土）〜10月11日（日）',
      companions: 'たろう・はなこ・けんた',
      ownerName: 'たろう',
      ownerRole: 'しおり・行程係',
      goals: [
        '人混み前の早朝に嵐山の竹林を歩いて、お気に入りの写真を撮る',
        '湯豆腐・抹茶スイーツ・錦市場など、各自の食べたいものを1つずつ叶える',
      ],
      rules: [
        '朝7:15出発のため、1日目の夜ふかしはほどほどにする',
        '共通会計の立替はメモしておき、2日目の喫茶休憩でまとめて割り勘精算する',
      ],
      lodgingText:
        '宿名：嵐山 湯宿 桂川亭（予約済・3名1室）\n住所：京都市右京区嵐山中尾下町\nチェックイン：15:00 / チェックアウト：10:00\n往路新幹線：08:00 東京発 のぞみ（スマートEX登録済）\n備考：夕食は18:30から広間にて',
      rolesText:
        'たろう: しおり・新幹線＆時間管理係\nはなこ: 宿・ランチ予約係\nけんた: カフェ・写真・お土産リサーチ係',
      budgetText:
        '往復新幹線: 27000\n宿泊費（1泊2食）: 18500\n昼食・カフェ: 5500\n拝観料・現地交通: 3000',
      emergencyText:
        '新幹線の予約QR・EXカードは各自のスマホと財布で確認。\n雨天時は2日目午前を京都鉄道博物館またはアーケードのある錦市場・寺町京極散策に変更。',
      returnMemo: '2日目 17:39 京都駅発 のぞみ（17:10 中央改札前で集合・駅弁とお土産購入）',
      reflectionNote: '',
      completedReflectionNote:
        '2日目の朝7時台に歩いた竹林の小径が本当に静かで、早起きして大正解だった。\n1日目の湯豆腐ランチも宿の貸切風呂もスムーズに回れ、役割分担と事前のカフェ候補メモのおかげで現地で迷う時間がほぼゼロ。錦市場で買った出汁巻きとほうじ茶はまた取り寄せたい。',
      schedule: [
        {
          day: 1,
          time: '10:30',
          title: '京都駅から嵯峨嵐山へ移動・荷物預け',
          description:
            'JR嵯峨野線で約17分。荷物を駅のコインロッカーに預けて、まず渡月橋方面へ歩く。',
          category: 'transit',
          spotAddress: '京都市右京区嵯峨天龍寺車道町',
          spotAccess: 'JR京都駅 32・33番ホーム乗車',
          spotHours: '1時間に3〜4本運行',
          spotBudget: '片道 240円',
          spotBackup: 'ロッカーが満杯の場合は駅前の手荷物預かり所（1個700円）を利用。',
          spotUrl: '',
          spotMemo: 'ICカードでそのまま乗車できる。',
          keywords: [
            {
              keyword: '渡月橋',
              category: 'sightseeing',
              address: '京都市右京区嵯峨天龍寺芒ノ馬場町',
              hours: '終日開放',
              budget: '無料',
              url: '',
              memo: '桂川にかかる全長155mの橋。南側の中之島公園のベンチから見る山並みが一番落ち着く。',
            },
          ],
        },
        {
          day: 1,
          time: '12:15',
          title: '天龍寺そばで湯豆腐ランチ',
          description:
            '庭園を見学したあと、予約しておいたお店で湯豆腐ランチをゆっくり味わう。',
          category: 'food',
          spotAddress: '京都市右京区嵯峨天龍寺芒ノ馬場町',
          spotAccess: '嵐電 嵐山駅から徒歩3分',
          spotHours: '11:00〜14:30',
          spotBudget: '2,800円',
          spotBackup: '遅延時は12:00までに店舗へ連絡を入れる。',
          spotUrl: '',
          spotMemo: '予約名「たろう」で3名席を確保済み。',
          keywords: [
            {
              keyword: '湯豆腐ランチ',
              category: 'food',
              address: '天龍寺門前エリア',
              hours: '11:00〜14:30',
              budget: '2,800円（コース）',
              url: '',
              memo: '自家製の胡麻豆腐と湯葉もセット。食後の抹茶わらび餅が名物。',
            },
          ],
        },
        {
          day: 1,
          time: '15:30',
          title: '宿にチェックイン・温泉',
          description:
            '少し早めに宿へ入り、フロントで貸切風呂を予約してから大浴場で旅の疲れを癒やす。18:30から夕食。',
          category: 'memo',
          spotAddress: '嵐山 湯宿 桂川亭',
          spotAccess: '阪急 嵐山駅から徒歩6分',
          spotHours: 'チェックイン 15:00〜',
          spotBudget: '宿泊費に含む',
          spotBackup: '',
          spotUrl: '',
          spotMemo: '貸切風呂の予約はチェックイン時にフロントで申し込む。',
          keywords: [
            {
              keyword: '貸切風呂',
              category: 'memo',
              address: '宿 1階 湯処エリア',
              hours: '15:30〜22:00（1枠45分・先着予約制）',
              budget: '宿泊者無料',
              url: '',
              memo: '16:00〜16:45の枠を取れると、夕食前にちょうどよく温まれる。',
            },
          ],
        },
        {
          day: 2,
          time: '07:20',
          title: '早朝の竹林の小径を散歩',
          description:
            '人混みが来る前の静かな時間に竹林の小径へ。朝露と風の音を感じながら歩く。',
          category: 'sightseeing',
          spotAddress: '京都市右京区嵯峨小倉山田淵山町',
          spotAccess: '宿から徒歩10分',
          spotHours: '24時間通行可能',
          spotBudget: '無料',
          spotBackup: '雨天時は宿のロビーで朝珈琲を飲み、チェックアウト後に室内観光へ。',
          spotUrl: '',
          spotMemo: '朝は冷え込むので上着を羽織って出る。',
          keywords: [
            {
              keyword: '竹林の小径',
              category: 'sightseeing',
              address: '野宮神社〜大河内山荘庭園 約400m',
              hours: '早朝7時台がベスト',
              budget: '無料',
              url: '',
              memo: '木漏れ日が差し込む朝の静けさは格別。歩いたあとは宿に戻って朝ごはん。',
            },
          ],
        },
        {
          day: 2,
          time: '11:00',
          title: '河原町へ移動・錦市場で食べ歩き',
          description:
            'チェックアウト後に阪急電車で京都河原町へ。アーケードのある錦市場で出汁巻きやお漬物を見て回る。',
          category: 'food',
          spotAddress: '京都市中京区錦小路通',
          spotAccess: '阪急 京都河原町駅から徒歩4分',
          spotHours: '10:00〜17:30頃（店舗により異なる）',
          spotBudget: '2,000円前後',
          spotBackup: '混雑している場合は1本南の蛸薬師通の定食屋へ切り替える。',
          spotUrl: '',
          spotMemo: '食べ歩きは各店のイートインスペースで落ち着いて楽しむ。',
          keywords: [
            {
              keyword: '錦市場',
              category: 'shopping',
              address: '富小路〜高倉通にかけて約390m',
              hours: '10:00〜17:00が賑わう時間帯',
              budget: 'お土産・軽食 2,000円目安',
              url: '',
              memo: '屋根付きなので雨の日でも安心。できたての出汁巻き玉子と湯葉コロッケが人気。',
            },
          ],
        },
        {
          day: 2,
          time: '14:30',
          title: '鴨川沿いの喫茶店でひと休み・京都駅へ',
          description:
            '歩き疲れた足を休めながら、鴨川沿いの喫茶店で2日間の写真を交換。16:15には京都駅へ向かう。',
          category: 'food',
          spotAddress: '京都市中京区木屋町通周辺',
          spotAccess: '四条河原町から徒歩5分',
          spotHours: '10:00〜19:00',
          spotBudget: '900円前後',
          spotBackup: '満席の場合は寺町通りの老舗喫茶（候補2）へ移動。',
          spotUrl: '',
          spotMemo: 'ここで3人分の共通会計の精算も済ませておくと駅で慌てない。',
          keywords: [
            {
              keyword: '鴨川沿いの喫茶店',
              category: 'food',
              address: '木屋町〜先斗町エリア',
              hours: '10:00〜18:30',
              budget: '珈琲・ケーキ 950円',
              url: '',
              memo: '窓から川面が見える席が落ち着く。帰りの新幹線前にほっと一息つける場所。',
            },
          ],
        },
      ],
      packing: [
        { label: '新幹線チケット・予約確認メモ', category: 'essentials', checked: true },
        { label: '着替え（1泊分）・スキンケア＆ヘアアイロン', category: 'clothes' },
        { label: '常備薬・絆創膏（靴擦れ対策）', category: 'essentials' },
        { label: '充電器・モバイルバッテリー', category: 'gadgets' },
        { label: '折りたたみ傘・エコバッグ', category: 'other' },
      ],
    },
  },
  {
    id: 'family',
    indexLabel: '04',
    name: '家族・安心お出かけ',
    shortName: '家族・安心旅',
    schoolOrigin: '子連れ・三世代・親孝行向け',
    categoryTag: '定番 · 家族・三世代',
    tagline: '休憩・段差配慮・食事メモ・雨天予備案を丁寧に記した安心しおり',
    finishFormat: 'A4・4ページ大文字見やすい仕上がり',
    summary:
      '休憩・トイレ・段差配慮・アレルギーや食事メモ・宿送迎・雨天代替案を丁寧に整理。紙に印刷して家族にも渡しやすい型。',
    idealFor: '親孝行の温泉旅行、子連れお出かけ、三世代ドライブ・帰省旅',
    patternStrengths: [
      'キャリーサービス・駅前喫茶・エレベーター動線など「疲れない・無理しない工夫」を行程に明記',
      '宿の送迎電話・食事配慮・雨天時の屋内代替案まで整い、当日あわてず柔軟に切り替えられる',
      'そのまま紙印刷・Word出力でき、スマホ操作が苦手な親や祖父母にも気持ちよく渡せる',
    ],
    sectionLabels: {
      goalsHeading: 'この旅で大切にしたいこと',
      lodgingHeading: '宿泊先・送迎・食事配慮メモ',
      rolesHeading: '運転・予約・サポート分担',
      rulesHeading: '無理なく楽しむ約束ごと',
      emergencyHeading: '宿送迎・タクシー・雨天代替案',
    },
    coverPreset: 'onsen',
    defaultDays: 2,
    defaultModules: ['lodging', 'rules', 'emergency'],
    sample: {
      title: '箱根・ゆったり1泊2日 温泉の旅',
      subtitle: '移動を詰めすぎず、景色と温泉をのんびり楽しむ家族旅',
      destination: '神奈川県 箱根湯本・強羅',
      dateRange: '2026年11月7日（土）〜11月8日（日）',
      companions: '父・母・自分',
      ownerName: '案内係',
      ownerRole: '家族旅行幹事',
      goals: [
        '1時間半に1回は座って休める休憩・トイレポイントを入れる',
        '天候や体調に合わせて無理なく予定を調整し、温泉でゆっくり温まる',
      ],
      rules: [
        '歩き疲れたらすぐ近くの喫茶店やロビーで休む',
        'チェックインは早めの15時台を目指して、夕食前にひと風呂浴びる',
      ],
      lodgingText:
        '宿名：強羅温泉 山の湯宿\n住所：神奈川県足柄下郡箱根町強羅\n電話：0460-82-0123（強羅駅到着時に送迎連絡）\nチェックイン：15:00 ／ チェックアウト：10:00\n食事配慮：甲殻類アレルギー（母）は宿へ事前連絡済み・椅子テーブル席希望',
      rolesText: '自分: 切符・宿手配・案内係\n父: 写真係\n母: お土産リクエスト係',
      budgetText:
        'ロマンスカー往復: 4940\n宿泊費（1泊2食）: 22000\n昼食・美術館・お茶: 5500\nキャリーサービス・お土産まとめ [割り勘]: 6000',
      emergencyText:
        '強羅駅からの宿送迎電話：0460-82-0123（到着10分前に連絡）\n箱根登山ハイヤー配車：0460-82-2222\n雨天時は2日目の屋外散策を省き、美術館の屋内展示館＋宿ロビー喫茶に切り替える。',
      returnMemo: '2日目 15:40 箱根湯本駅発 ロマンスカー（15:10に駅前でお土産購入完了）',
      reflectionNote: '',
      completedReflectionNote:
        '紙に印刷して両親に渡したら「字が大きくて見やすい」「次に休む場所がわかって安心」ととても喜ばれた。\n箱根湯本のキャリーサービスで手ぶら移動できたのと、彫刻の森の足湯コーナーで3人並んで温まった時間がいちばんの思い出。',
      schedule: [
        {
          day: 1,
          time: '10:30',
          title: '箱根湯本駅 到着・早めのお昼',
          description:
            'ロマンスカーで到着。荷物をキャリーサービスに預け、段差の少ない蕎麦屋で早めのランチ。',
          category: 'food',
          spotAddress: '神奈川県足柄下郡箱根町湯本',
          spotAccess: '小田急ロマンスカー 箱根湯本駅すぐ（改札エレベーター利用）',
          spotHours: '11:00〜15:00',
          spotBudget: '1,600円前後',
          spotBackup: '階段がつらい場合は駅ビルのエレベーター直結フロアで食事。',
          spotUrl: '',
          spotMemo: '大きな荷物は駅構内のキャリーサービスで宿へ送ると身軽に動ける。',
          keywords: [
            {
              keyword: 'キャリーサービス',
              category: 'memo',
              address: '箱根湯本駅 構内カウンター',
              hours: '受付 12:30まで',
              budget: '1個 1,000円前後',
              url: '',
              memo: '12:30までに預けると15時以降に宿泊先フロントへ届けてくれる便利なサービス。',
            },
          ],
        },
        {
          day: 1,
          time: '13:30',
          title: '箱根登山電車で強羅へ・喫茶休憩',
          description:
            'スイッチバックを楽しみながら強羅駅へ。宿の送迎まで駅前喫茶でひと休みして15時にチェックイン。',
          category: 'transit',
          spotAddress: '箱根登山電車 強羅駅',
          spotAccess: '箱根湯本駅から約40分',
          spotHours: '15〜20分間隔で運行',
          spotBudget: '460円',
          spotBackup: '電車が満席で座れない場合は1本見送って先頭に並ぶ。',
          spotUrl: '',
          spotMemo: '強羅駅に着いたら宿へ送迎の電話（0460-82-0123）を入れる。',
          keywords: [
            {
              keyword: '駅前喫茶',
              category: 'food',
              address: '強羅駅 改札すぐ横',
              hours: '10:00〜17:00',
              budget: '珈琲 600円',
              url: '',
              memo: '椅子席が多く落ち着ける。お手洗いも綺麗で、宿の送迎車が来るまでゆっくり待てる。',
            },
          ],
        },
        {
          day: 2,
          time: '10:30',
          title: '彫刻の森美術館をゆっくり見学',
          description:
            '宿のチェックアウト後、ピカソ館や足湯コーナーを中心にベンチで休みながら散策する。',
          category: 'sightseeing',
          spotAddress: '神奈川県足柄下郡箱根町二ノ平1121',
          spotAccess: '箱根登山電車 彫刻の森駅から徒歩2分',
          spotHours: '9:00〜17:00',
          spotBudget: '入館料 2,000円（シニア割引あり）',
          spotBackup: '雨の日は屋内展示館とカフェを中心に回る。',
          spotUrl: '',
          spotMemo: '園内の足湯用に小さなタオルを1枚持っていくと喜ばれる。',
          keywords: [
            {
              keyword: '足湯コーナー',
              category: 'sightseeing',
              address: '彫刻の森美術館 園内中央付近',
              hours: '開館時間内',
              budget: '無料（タオル販売あり）',
              url: '',
              memo: '歩き疲れた足を一気に温められる人気スポット。屋根があるので小雨でも安心。',
            },
          ],
        },
        {
          day: 2,
          time: '13:30',
          title: '箱根湯本へ戻り・早めのお土産と喫茶休憩',
          description:
            '登山電車で箱根湯本へ下り、温泉まんじゅうを買ったあと駅前の甘味処でロマンスカーの時間までゆったり過ごす。',
          category: 'shopping',
          spotAddress: '神奈川県足柄下郡箱根町湯本駅前通り',
          spotAccess: '彫刻の森駅から箱根登山電車で約35分',
          spotHours: '土産店 9:00〜18:00頃',
          spotBudget: 'お土産・甘味 3,000円前後',
          spotBackup: '荷物が増えたら駅改札前のベンチで1人が見守り、交代で買う。',
          spotUrl: '',
          spotMemo: '15:40発のロマンスカーなので15:15には改札近くへ移動しておくと安心。',
          keywords: [
            {
              keyword: '温泉まんじゅう',
              category: 'shopping',
              address: '箱根湯本駅前 商店街入口付近',
              hours: '9:00〜17:30（売切れ注意）',
              budget: '10個入 1,100円前後',
              url: '',
              memo: '店頭で蒸したてを1個から買える。日持ちする箱入りは実家用にも喜ばれる。',
            },
          ],
        },
      ],
      packing: [
        { label: '保険証・お薬手帳・常備薬', category: 'essentials', checked: true },
        { label: '羽織れる上着（山の上は冷える）', category: 'clothes' },
        { label: '足湯用の小さなタオル・ウェットティッシュ', category: 'other' },
        { label: '折りたたみ傘', category: 'essentials' },
        { label: 'メガネ・スマホ充電器', category: 'gadgets' },
      ],
    },
  },
  {
    id: 'oshikatsu',
    indexLabel: '05',
    name: '推し活・ライブ遠征',
    shortName: '推し活・遠征',
    schoolOrigin: '時間厳守・チェック特化型',
    categoryTag: '定番 · イベント遠征',
    tagline: '物販・開場・規制退場・終電と必須装備を抜け漏れゼロでひとまとめ',
    finishFormat: 'A4・3ページ実用仕上がり',
    summary:
      '物販・開場・開演・終電の分単位タイムテーブルと、絶対に忘れられない推し活装備＆穴場ロッカー・迂回ルートを整理。',
    idealFor: 'ライブ遠征、舞台観劇、聖地巡礼、イベント・フェス参加',
    patternStrengths: [
      '到着・ロッカー・物販・開場・開演・規制退場まで分単位のタイムラインがくっきり並ぶ',
      '穴場ロッカーや混雑回避の篠原口ルートなど「現地で助かる裏メモ」を文字リンクに格納',
      '電子チケット・本人確認書類・ペンライト予備電池・アクスタなど必須装備をチェックリスト化',
    ],
    sectionLabels: {
      goalsHeading: '今回の遠征ミッション',
      lodgingHeading: 'ホテル・荷物預け情報',
      rolesHeading: '連番・グッズ分担',
      budgetHeading: '遠征・グッズ予算メモ',
      rulesHeading: '遠征マイルール・確認事項',
      emergencyHeading: '電子チケット・迂回ルート・緊急メモ',
    },
    coverPreset: 'mountain',
    defaultDays: 1,
    defaultModules: ['lodging', 'budget', 'emergency'],
    sample: {
      title: '横浜アリーナ ライブ遠征のしおり',
      subtitle: '忘れ物ゼロで全力で楽しむ遠征スケジュール',
      destination: '神奈川県 新横浜・横浜アリーナ',
      dateRange: '2026年8月22日（土）',
      companions: 'みさき・ゆい（連番）',
      ownerName: 'みさき',
      ownerRole: '遠征・グッズ係',
      goals: [
        '開場30分前にはロッカー預け・お手洗い・水分補給をすべて済ませる',
        '終電に乗り遅れないようアンコール後の合流地点と迂回動線を決めておく',
      ],
      rules: [
        '電子チケットのログイン状態と顔写真付き本人確認書類は玄関を出る前に必ず再確認する',
      ],
      lodgingText:
        'ホテル名：新横浜駅 北口ビジネスホテル\nチェックイン：15:00〜24:00（朝からの荷物事前預け可）',
      rolesText: 'みさき: チケット管理・時間確認\nゆい: 物販整理券・カフェリサーチ',
      budgetText:
        '往復交通費: 14000\nグッズ・物販予算: 8000\nごはん・カフェ: 2500\nロッカー・雑費: 1000',
      emergencyText:
        '電子チケット表示アプリを事前にログイン・最新バージョン確認。\n終演後は新横浜駅の北口側が大混雑するため、篠原口ルートも頭に入れておく。',
      returnMemo: '21:15 新横浜駅発 新幹線（20:30 会場出口で合流して駅へ移動）',
      reflectionNote: '',
      completedReflectionNote:
        '地下鉄連絡口側の穴場コインロッカーが本当に空いていて感動！早めの14時半にカフェで腹ごしらえを済ませたおかげで、アンコールまで全力で楽しめた。\n終演後の規制退場も余裕を持って21:15の新幹線に乗車完了。次のツアー遠征もこのしおりを複製して使いたい。',
      schedule: [
        {
          day: 1,
          time: '13:00',
          title: '新横浜駅 到着・荷物預け',
          description:
            '新幹線改札を出たらまずコインロッカーへ大きな荷物を預け、ペンライトの電池と電子チケット表示を確認する。',
          category: 'transit',
          spotAddress: '新横浜駅 構内・北口周辺',
          spotAccess: '新幹線 東口改札すぐ',
          spotHours: '始発〜終電',
          spotBudget: 'ロッカー 400円〜600円',
          spotBackup: '駅ロッカーが埋まっていたらホテルのフロントに事前預けを頼む。',
          spotUrl: '',
          spotMemo: '小銭（100円玉）と交通系ICの両方があると安心。',
          keywords: [
            {
              keyword: 'コインロッカー',
              category: 'memo',
              address: 'キュービックプラザ地下・地下鉄連絡通路付近',
              hours: '利用は終電まで',
              budget: '小型400円 / 中型500円',
              url: '',
              memo: '新幹線改札正面はすぐ満杯になるため、地下鉄ブルーライン連絡口付近が穴場。',
            },
          ],
        },
        {
          day: 1,
          time: '14:00',
          title: '会場物販＆早めの腹ごしらえ',
          description:
            'グッズ受け取りのあと、混雑前の15時ごろに駅ビルのカフェで軽食と水分補給を済ませる。',
          category: 'shopping',
          spotAddress: '横浜市港北区新横浜3-10（横浜アリーナ）',
          spotAccess: 'JR新横浜駅 北口から徒歩5分',
          spotHours: '物販 12:00〜開演まで',
          spotBudget: 'グッズ 8,000円目安',
          spotBackup: '雨天時は折りたたみ傘＋グッズを入れる大きめビニール袋を使う。',
          spotUrl: '',
          spotMemo: '入場前にお手洗いを済ませておく。',
          keywords: [
            {
              keyword: '駅ビルのカフェ',
              category: 'food',
              address: 'キュービックプラザ新横浜 3F〜4F',
              hours: '10:00〜21:00',
              budget: '1,200円前後',
              url: '',
              memo: '16時以降はライブ客で満席になるため14:30〜15:00に入るのがコツ。',
            },
          ],
        },
        {
          day: 1,
          time: '17:00',
          title: '開場・18:00 開演',
          description: '入場ゲートを確認して着席。スマホの充電を温存しつつ開演を待つ。',
          category: 'sightseeing',
          spotAddress: '横浜アリーナ メイン入口',
          spotAccess: '待機列は案内表示に従う',
          spotHours: '開場 17:00 / 開演 18:00 / 終演予定 20:15',
          spotBudget: 'チケット購入済み',
          spotBackup: '',
          spotUrl: '',
          spotMemo: '終演後は規制退場になる可能性があるため、帰りの新幹線の時間に注意。',
          keywords: [
            {
              keyword: '入場ゲート',
              category: 'memo',
              address: '横浜アリーナ 正面エントランス',
              hours: '開場 17:00〜（開演20分前には着席目標）',
              budget: 'チケット購入済み',
              url: '',
              memo: '入口前で電子チケットの画面輝度を最大にしておくとスムーズ。本人確認書類もすぐ出せるポケットへ。',
            },
          ],
        },
        {
          day: 1,
          time: '20:30',
          title: '終演・規制退場〜新横浜駅へ移動',
          description:
            '連番の友だちと出口前で合流。北口が混み合っていれば篠原口ルートから新幹線改札へ抜ける。',
          category: 'transit',
          spotAddress: 'JR新横浜駅 新幹線改札口',
          spotAccess: '横浜アリーナから徒歩約7〜10分（混雑時15分目安）',
          spotHours: '21:15発 新幹線に乗車予定',
          spotBudget: '飲み物・軽食 600円',
          spotBackup: '21:15に間に合わなさそうな場合は自由席または1本後の便に即変更。',
          spotUrl: '',
          spotMemo: 'ロッカーから荷物を回収する5分を忘れずに見込んでおく。',
          keywords: [
            {
              keyword: '篠原口ルート',
              category: 'transit',
              address: '新横浜駅 南側（篠原口）',
              hours: '終電まで通行可',
              budget: '無料',
              url: '',
              memo: 'ライブ終演直後は北口ペデストリアンデッキが大混雑するため、駅東側を迂回すると改札までスムーズ。',
            },
          ],
        },
      ],
      packing: [
        { label: 'チケット（電子チケット表示確認済み）', category: 'essentials', checked: true },
        { label: '顔写真付き本人確認書類', category: 'essentials', checked: true },
        { label: 'ペンライト・予備電池', category: 'gadgets' },
        { label: '双眼鏡・モバイルバッテリー（満充電）', category: 'gadgets' },
        { label: 'アクスタ・ぬい・うちわカバー', category: 'other' },
        { label: '飲み物・のど飴・グッズ用トート', category: 'other' },
      ],
    },
  },
  {
    id: 'solo',
    indexLabel: '06',
    name: 'ひとり旅・きまま散策',
    shortName: 'ひとり旅・散策',
    schoolOrigin: '自由研究・小事典スタイル',
    categoryTag: 'サイト独自',
    isOriginal: true,
    tagline: '分刻みに縛られない「ゆる時間」と、自分だけの小さな街ガイド',
    finishFormat: 'A4・2〜3ページ軽快仕上がり',
    summary:
      'このサイト独自のひとり旅スタイル。分刻みに縛られないゆる時間帯と、気になったお店を文字タップで引ける自分用ガイド型。',
    idealFor: 'ひとり週末旅、喫茶店巡り、本屋・街歩き、気分転換の小旅行',
    patternStrengths: [
      '「朝ごろ」「お昼」「午後」「夕方」など柔らかな時間表記で、気分次第の寄り道を許容',
      '気になる珈琲豆・パンの焼き上がり時刻・現金必須メモを文字リンクに閉じ込められる',
      '宿や役割分担を省いた軽やかな構成なので、スマホ片手に自分のペースでめくれる',
    ],
    sectionLabels: {
      goalsHeading: 'この旅でやりたいこと',
      rulesHeading: 'ひとり旅の小さな約束',
    },
    coverPreset: 'cafe',
    defaultDays: 1,
    defaultModules: ['budget', 'rules'],
    sample: {
      title: '軽井沢・ローカル線 ひとり喫茶めぐり',
      subtitle: '文庫本を1冊だけ持って、森の珈琲と本屋を歩く休日',
      destination: '長野・軽井沢・中軽井沢',
      dateRange: '2026年6月20日（土）',
      companions: 'ひとり旅',
      ownerName: 'じぶん',
      ownerRole: '気まま散策',
      goals: [
        '時計を気にしすぎず、居心地のよい場所で長居する',
        '気になった本や焼き菓子を1つ持ち帰る',
      ],
      rules: ['スマホを見る時間を減らして、紙の本と景色を味わう'],
      lodgingText: '',
      rolesText: '',
      budgetText: '往復交通費: 11000\n珈琲・ランチ: 3200\n本・お土産: 2500',
      emergencyText: '',
      returnMemo: '18:10 軽井沢駅発（17:45までに駅ナカで駅弁と珈琲を購入）',
      reflectionNote: '',
      completedReflectionNote:
        '森のロースタリーの窓際席で深煎りブレンドを飲みながら文庫本を半分読み切れたのが至福の時間だった。\n旧軽井沢の独立系書店で思いがけないエッセイ本に出会い、焼きたてのレーズンブレッドを片手に帰りの新幹線で余韻を楽しめた。',
      schedule: [
        {
          day: 1,
          time: '朝ごろ',
          title: 'しなの鉄道で中軽井沢へ',
          description:
            '軽井沢駅からローカル線でひと駅。朝の澄んだ空気の中、ハルニレの遊歩道を歩く。',
          category: 'transit',
          spotAddress: '長野県北佐久郡軽井沢町長倉',
          spotAccess: '軽井沢駅からしなの鉄道で4分',
          spotHours: '1時間に1〜2本',
          spotBudget: '260円',
          spotBackup: '電車の接続が悪い場合は駅前からバスを利用。',
          spotUrl: '',
          spotMemo: 'Suicaが使えない区間があるため、現金で切符を買う。',
          keywords: [
            {
              keyword: 'ハルニレの遊歩道',
              category: 'sightseeing',
              address: '中軽井沢 星野エリア',
              hours: '終日散策可',
              budget: '無料',
              url: '',
              memo: '川沿いの木道が気持ちいい。朝9時台なら人も少なく鳥の声がよく聞こえる。',
            },
          ],
        },
        {
          day: 1,
          time: 'お昼',
          title: '森のロースタリーで珈琲とトースト',
          description:
            '窓際のカウンター席で深煎りブレンドと厚切りトースト。文庫本を読みながら1時間ほど過ごす。',
          category: 'food',
          spotAddress: '中軽井沢エリア',
          spotAccess: '遊歩道から徒歩5分',
          spotHours: '9:00〜18:00',
          spotBudget: '1,300円',
          spotBackup: '',
          spotUrl: '',
          spotMemo: '季節限定のブレンド豆があればお土産に100g挽いてもらう。',
          keywords: [
            {
              keyword: '深煎りブレンド',
              category: 'food',
              address: 'ロースタリー カウンター席',
              hours: '終日注文可',
              budget: '650円',
              url: '',
              memo: 'チョコレートのようなコクがあり、朝の冷えた身体にちょうど良い一杯。',
            },
          ],
        },
        {
          day: 1,
          time: '午後',
          title: '旧軽井沢の独立系書店とベーカリー',
          description:
            'バスで旧軽井沢へ戻り、独立系書店をのぞいたあと名物のレーズンブレッドを買って帰る。',
          category: 'shopping',
          spotAddress: '旧軽井沢銀座通り周辺',
          spotAccess: 'バス停「旧軽井沢」下車すぐ',
          spotHours: '10:00〜17:30',
          spotBudget: '2,000円',
          spotBackup: '',
          spotUrl: '',
          spotMemo: '夕方になるとパンが売り切れやすいので15時前には寄る。',
          keywords: [
            {
              keyword: 'レーズンブレッド',
              category: 'shopping',
              address: '旧軽井沢の老舗ベーカリー',
              hours: '焼き上がり 11:00 / 14:00',
              budget: '780円',
              url: '',
              memo: 'ハーフサイズもあるのでひとり旅でも食べきりやすい。',
            },
          ],
        },
        {
          day: 1,
          time: '夕方',
          title: '立ち寄り湯でひと息・駅ナカでお弁当選び',
          description:
            '帰りの新幹線前に立ち寄り湯で歩き疲れをほどき、軽井沢駅で信州の峠の釜めしを買って帰路へ。',
          category: 'memo',
          spotAddress: '中軽井沢〜軽井沢駅構内',
          spotAccess: '中軽井沢からバスまたは電車で軽井沢駅へ',
          spotHours: '立ち寄り湯 10:00〜21:00',
          spotBudget: '入浴・駅弁 2,500円前後',
          spotBackup: '時間がないときは駅前の珈琲スタンドでテイクアウトだけして乗車。',
          spotUrl: '',
          spotMemo: 'フェイスタオルは受付でレンタル可。湯冷めしないよう上着を出しておく。',
          keywords: [
            {
              keyword: '立ち寄り湯',
              category: 'sightseeing',
              address: '中軽井沢・トンボの湯エリア',
              hours: '10:00〜21:00（最終受付20:15）',
              budget: '大人 1,350円',
              url: '',
              memo: '木立に囲まれた露天風呂が気持ちいい。夕方16時台なら比較的ゆったり入れる。',
            },
          ],
        },
      ],
      packing: [
        { label: '文庫本（1冊）', category: 'other', checked: true },
        { label: '現金（ローカル線・個人店用）', category: 'essentials', checked: true },
        { label: '羽織れるカーディガン', category: 'clothes' },
        { label: 'イヤホン・モバイルバッテリー', category: 'gadgets' },
      ],
    },
  },
];

export function getTemplateById(id: TemplateId): BookletTemplateDefinition {
  return BOOKLET_TEMPLATES.find((t) => t.id === id) ?? BOOKLET_TEMPLATES[0];
}

export function getTemplateSectionLabels(id: TemplateId): TemplateSectionLabels {
  const tpl = getTemplateById(id);
  const overrides = tpl.sectionLabels ?? {};
  return {
    goalsHeading: overrides.goalsHeading ?? 'この旅でやりたいこと',
    lodgingHeading: overrides.lodgingHeading ?? MODULE_META.lodging.label,
    rolesHeading: overrides.rolesHeading ?? MODULE_META.roles.label,
    budgetHeading: overrides.budgetHeading ?? MODULE_META.budget.label,
    rulesHeading: overrides.rulesHeading ?? MODULE_META.rules.label,
    emergencyHeading: overrides.emergencyHeading ?? MODULE_META.emergency.label,
  };
}

export function getTemplateModuleLabel(id: TemplateId, mod: BookletModule): string {
  const labels = getTemplateSectionLabels(id);
  switch (mod) {
    case 'lodging':
      return labels.lodgingHeading;
    case 'roles':
      return labels.rolesHeading;
    case 'budget':
      return labels.budgetHeading;
    case 'rules':
      return labels.rulesHeading;
    case 'emergency':
      return labels.emergencyHeading;
  }
}

export interface TemplateCoverFieldLabels {
  destination: string;
  destinationPlaceholder: string;
  dateRange: string;
  dateRangePlaceholder: string;
  companions: string;
  companionsPlaceholder: string;
  ownerName: string;
  ownerPlaceholder: string;
  reflectionPlaceholder: string;
}

export function getTemplateCoverFieldLabels(id: TemplateId): TemplateCoverFieldLabels {
  switch (id) {
    case 'ensoku':
      return {
        destination: '行き先',
        destinationPlaceholder: '場所を入力',
        dateRange: '日程',
        dateRangePlaceholder: '日程を入力',
        companions: '年・組・班',
        companionsPlaceholder: '例：5年2組 1班（4名）',
        ownerName: '名前',
        ownerPlaceholder: '例：実行委員・たろう',
        reflectionPlaceholder:
          '例：班のみんなと声をかけ合って行動できた。現地で見つけたこと・印象に残ったことを書き残せます。',
      };
    case 'company':
      return {
        destination: '行き先',
        destinationPlaceholder: '場所を入力',
        dateRange: '日程',
        dateRangePlaceholder: '日程を入力',
        companions: '参加部署',
        companionsPlaceholder: '例：企画・開発チーム（8名）',
        ownerName: '作成（幹事）',
        ownerPlaceholder: '例：旅行幹事（佐藤・鈴木）',
        reflectionPlaceholder:
          '例：普段あまり話せないメンバーとも温泉や宴会で交流できた。次回の幹事への引き継ぎメモも残せます。',
      };
    case 'oshikatsu':
      return {
        destination: '会場',
        destinationPlaceholder: '会場名・エリアを入力',
        dateRange: '開催日',
        dateRangePlaceholder: '開催日を入力',
        companions: '同行',
        companionsPlaceholder: '例：みさき・ゆい（連番）',
        ownerName: '作成者',
        ownerPlaceholder: '例：みさき',
        reflectionPlaceholder:
          '例：アンコールの演出が最高だった！終演後の駅混雑も早めに動いて余裕で間に合った。',
      };
    case 'family':
      return {
        destination: '行き先',
        destinationPlaceholder: '場所を入力',
        dateRange: '日程',
        dateRangePlaceholder: '日程を入力',
        companions: 'メンバー',
        companionsPlaceholder: '例：父・母・自分',
        ownerName: '作成者',
        ownerPlaceholder: '例：家族幹事',
        reflectionPlaceholder:
          '例：みんな無理なく楽しめて、旅館の温泉と夕食が良い思い出になった。また季節を変えて訪れたい。',
      };
    case 'solo':
      return {
        destination: '行き先',
        destinationPlaceholder: '場所を入力',
        dateRange: '日程',
        dateRangePlaceholder: '日程を入力',
        companions: '旅のスタイル',
        companionsPlaceholder: '例：ひとり旅',
        ownerName: '作成者',
        ownerPlaceholder: '例：ゆうき',
        reflectionPlaceholder:
          '例：予定を詰め込みすぎず、気になっていた喫茶店でゆっくり過ごせたのが贅沢だった。',
      };
    case 'shugaku':
    default:
      return {
        destination: '行き先',
        destinationPlaceholder: '場所を入力',
        dateRange: '日程',
        dateRangePlaceholder: '日程を入力',
        companions: 'メンバー',
        companionsPlaceholder: '例：たろう・はなこ・けんた',
        ownerName: '作成者',
        ownerPlaceholder: '例：はなこ',
        reflectionPlaceholder:
          '例：朝の静かな景色と気になっていたお店が最高だった。次は別の季節にも来てみたい。',
      };
  }
}

export function createBookletFromTemplate(
  templateId: TemplateId,
  options?: {
    ownerId?: string;
    bookletId?: string;
    title?: string;
    destination?: string;
    dateRange?: string;
    ownerName?: string;
    enabledModules?: BookletModule[];
    startBlank?: boolean;
  }
): BookletBundle {
  const tpl = getTemplateById(templateId);
  const now = Date.now();
  const ownerId = options?.ownerId ?? 'local';
  const bookletId = options?.bookletId ?? generateEntityId('booklet');
  const startBlank = Boolean(options?.startBlank);
  const customOwnerName = options?.ownerName?.trim();

  const booklet = {
    id: bookletId,
    ownerId,
    templateId: tpl.id,
    title: options?.title?.trim() || tpl.sample.title,
    subtitle: startBlank ? '' : tpl.sample.subtitle,
    destination: options?.destination?.trim() || (startBlank ? '' : tpl.sample.destination),
    dateRange: options?.dateRange?.trim() || (startBlank ? '' : tpl.sample.dateRange),
    companions: startBlank ? '' : tpl.sample.companions,
    ownerName: customOwnerName || (startBlank ? '' : tpl.sample.ownerName),
    ownerRole: customOwnerName ? '' : startBlank ? '' : tpl.sample.ownerRole,
    coverPreset: tpl.coverPreset,
    dayCount: tpl.defaultDays,
    enabledModules: options?.enabledModules ?? [...tpl.defaultModules],
    goals: startBlank ? [] : [...tpl.sample.goals],
    rules: startBlank ? [] : [...tpl.sample.rules],
    lodgingText: startBlank ? '' : tpl.sample.lodgingText,
    rolesText: startBlank ? '' : tpl.sample.rolesText,
    budgetText: startBlank ? '' : tpl.sample.budgetText,
    emergencyText: startBlank ? '' : tpl.sample.emergencyText,
    returnMemo: startBlank ? '' : tpl.sample.returnMemo,
    reflectionNote: startBlank ? '' : tpl.sample.reflectionNote,
    createdAt: now,
    updatedAt: now,
  };

  if (startBlank) {
    return {
      booklet,
      scheduleItems: [],
      keywordNotes: [],
      packingItems: tpl.sample.packing.map((p, idx) => ({
        id: generateEntityId('pack'),
        ownerId,
        bookletId,
        label: p.label,
        category: p.category,
        checked: false,
        order: idx,
        createdAt: now,
        updatedAt: now,
      })),
    };
  }

  const scheduleItems: BookletBundle['scheduleItems'] = [];
  const keywordNotes: BookletBundle['keywordNotes'] = [];

  tpl.sample.schedule.forEach((row, idx) => {
    const itemId = generateEntityId('spot');
    scheduleItems.push({
      id: itemId,
      ownerId,
      bookletId,
      day: row.day,
      time: row.time,
      title: row.title,
      description: row.description,
      category: row.category,
      order: idx,
      spotAddress: row.spotAddress,
      spotAccess: row.spotAccess,
      spotHours: row.spotHours,
      spotBudget: row.spotBudget,
      spotBackup: row.spotBackup,
      spotUrl: row.spotUrl,
      spotMemo: row.spotMemo,
      createdAt: now,
      updatedAt: now,
    });

    row.keywords.forEach((kw) => {
      keywordNotes.push({
        id: generateEntityId('kw'),
        ownerId,
        bookletId,
        scheduleItemId: itemId,
        keyword: kw.keyword,
        category: kw.category,
        address: kw.address,
        hours: kw.hours,
        budget: kw.budget,
        url: kw.url,
        memo: kw.memo,
        createdAt: now,
        updatedAt: now,
      });
    });
  });

  const packingItems = tpl.sample.packing.map((p, idx) => ({
    id: generateEntityId('pack'),
    ownerId,
    bookletId,
    label: p.label,
    category: p.category,
    checked: Boolean(p.checked),
    order: idx,
    createdAt: now,
    updatedAt: now,
  }));

  return {
    booklet,
    scheduleItems,
    keywordNotes,
    packingItems,
  };
}

export function duplicateBookletBundle(
  source: BookletBundle,
  ownerId = source.booklet.ownerId
): BookletBundle {
  const now = Date.now();
  const newBookletId = generateEntityId('booklet');
  const suffix = '（コピー）';
  const baseTitle = source.booklet.title.replace(/（コピー）$/, '').trim() || '旅のしおり';
  const nextTitle = `${baseTitle.slice(0, BLUEPRINT_LIMITS.bookletTitleMax - suffix.length)}${suffix}`;

  const scheduleIdMap = new Map<string, string>();
  const scheduleItems = source.scheduleItems.map((item) => {
    const newId = generateEntityId('spot');
    scheduleIdMap.set(item.id, newId);
    return {
      ...item,
      id: newId,
      ownerId,
      bookletId: newBookletId,
      createdAt: now,
      updatedAt: now,
    };
  });

  const keywordNotes = source.keywordNotes.map((note) => ({
    ...note,
    id: generateEntityId('kw'),
    ownerId,
    bookletId: newBookletId,
    scheduleItemId:
      note.scheduleItemId === 'global'
        ? 'global'
        : (scheduleIdMap.get(note.scheduleItemId) ?? 'global'),
    createdAt: now,
    updatedAt: now,
  }));

  const packingItems = source.packingItems.map((item) => ({
    ...item,
    id: generateEntityId('pack'),
    ownerId,
    bookletId: newBookletId,
    checked: false,
    createdAt: now,
    updatedAt: now,
  }));

  return {
    booklet: {
      ...source.booklet,
      id: newBookletId,
      ownerId,
      title: nextTitle,
      reflectionNote: '',
      createdAt: now,
      updatedAt: now,
    },
    scheduleItems,
    keywordNotes,
    packingItems,
  };
}

export function buildTemplateShowcaseBundle(templateId: TemplateId): BookletBundle {
  const tpl = getTemplateById(templateId);
  const bookletId = `showcase_${tpl.id}`;
  const bundle = createBookletFromTemplate(tpl.id, {
    ownerId: 'showcase',
    bookletId,
  });

  return {
    ...bundle,
    booklet: {
      ...bundle.booklet,
      reflectionNote: tpl.sample.completedReflectionNote,
    },
    packingItems: bundle.packingItems.map((item, idx) => ({
      ...item,
      checked: item.checked || idx < Math.ceil(bundle.packingItems.length * 0.6),
    })),
  };
}

export function createInitialSeedBundles(ownerId = 'local'): BookletBundle[] {
  return [
    createBookletFromTemplate('ensoku', { ownerId, bookletId: 'seed_ensoku_kamakura' }),
    createBookletFromTemplate('company', { ownerId, bookletId: 'seed_company_izu' }),
    createBookletFromTemplate('shugaku', { ownerId, bookletId: 'seed_shugaku_kyoto' }),
  ];
}
