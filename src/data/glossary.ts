export type GlossaryCategory = 'ziwei' | 'western' | 'general';

export interface GlossaryTerm {
  id: string;
  term: string;
  english?: string;
  category: GlossaryCategory;
  shortDef: string;
  detail: string;
  example?: string;
  relatedIds?: string[];
}

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  // =========================================================================
  // 紫微斗數名詞小學堂
  // =========================================================================
  {
    id: 'feiru',
    term: '飛入（宮干飛化）',
    english: 'Flying Mutagens',
    category: 'ziwei',
    shortDef: '某宮位的天干把「祿、權、科、忌」四股能量投射到另一個宮位，用來觀察兩個生活領域如何彼此牽動。',
    detail:
      '紫微斗數的十二個宮位，每個宮位角落都有一個天干（例如甲、乙、丙…），稱為「宮干」。每個天干都有固定的四化星對應規則，會把化祿、化權、化科、化忌分別帶往那些星曜所在的宮位——這個「從 A 宮出發、影響到 B 宮」的連結就稱為「飛入」。它並不是神秘的魔法，而是一種觀察「A 領域的狀態如何牽動 B 領域」的線索。',
    example:
      '例如「官祿宮（事業）化祿飛入財帛宮」，常被解讀為工作投入與專業表現容易直接轉化為資源回饋；若「夫妻宮化忌飛入福德宮」，則提醒感情中的在意與牽掛容易直接影響內在心情與精神餘裕。',
    relatedIds: ['zihua', 'sihua', 'gonggan'],
  },
  {
    id: 'zihua',
    term: '自化（自化本宮）',
    english: 'Self-Transformation',
    category: 'ziwei',
    shortDef: '某宮位的天干所引動的四化星，正好就坐在自己這個宮位裡面，代表能量直接在該領域內部發酵或消長。',
    detail:
      '當某個宮位的天干觸發化祿、化權、化科或化忌時，如果對應的那顆星曜就在本宮之內，就稱為「自化本宮」。相較於「飛入他宮」是把力量導向別的生活面向，「自化」更像是在原宮位內部的自我調節、波動或反覆消化：自化祿往往灑脫隨緣，自化權偏好自主掌握，自化科重體面梳理，自化忌則容易在該領域內部自我較勁或覺得留不住。',
    example:
      '例如財帛宮自化祿，常帶有「有錢時願意大方分享、不愛過度算計，但也較容易隨性花掉」的流動感。',
    relatedIds: ['feiru', 'sihua'],
  },
  {
    id: 'gonggan',
    term: '宮干支（天干與地支）',
    english: 'Palace Stem & Branch',
    category: 'ziwei',
    shortDef: '每個宮位右下角的兩個字（如「甲午」），前者是宮干（決定飛化），後者是固定的宮位地支座標。',
    detail:
      '紫微方盤的十二格各自固定對應十二地支（子、丑、寅、卯…），就像地圖上的經緯格；而前面的天干（甲、乙、丙…）則依每個人的出生年干推算出來，用來決定該宮位「宮干飛化」的方向以及大限的天干。',
    relatedIds: ['feiru', 'daxian'],
  },
  {
    id: 'sanfang',
    term: '三方四正',
    english: 'Three Directions & Four Sides',
    category: 'ziwei',
    shortDef: '看任何一個宮位時，不能只看單格，必須連同正對面（對宮）與左右夾角 120° 的兩個「三合宮」一起綜合觀察。',
    detail:
      '在紫微斗數裡，每一個宮位都不是孤島。以你點選的「本宮」為中心，加上正對面的「遷移／對宮」，以及距離四格的兩個「三合宮」，合稱「三方四正」。點選任一宮位時，畫面中亮起的金色三角形與對角連線，正是幫你一次看清這個生活面向背後的整體支撐與牽動。',
    example:
      '觀察「命宮」時，三方四正會連動「遷移宮（外在舞台）」、「財帛宮（資源態度）」與「官祿宮（事業投入）」，合起來才是完整的自我立體輪廓。',
    relatedIds: ['konggong', 'shengong'],
  },
  {
    id: 'sihua',
    term: '生年四化（祿・權・科・忌）',
    english: 'Natal Four Transformations',
    category: 'ziwei',
    shortDef: '依出生年天干賦予四顆特定星曜的能量狀態標記，像為命盤點亮四盞重點聚光燈。',
    detail:
      '「四化」不是獨立的星曜，而是加在星曜上的四種能量質地：「化祿」像春風舒展、情意與資源順流；「化權」像掌舵聚焦、主導力與責任感增強；「化科」像澄明整理、帶來聲譽、理解力與緩衝；「化忌」則是高度收束與在意，指向人生最反覆琢磨、也最容易磨出深度的功課。',
    example:
      '看到「化忌」不必驚慌——它更常代表你對某件事特別上心、標準很高，或是人生要花較多時間轉化的核心議題。',
    relatedIds: ['feiru', 'zihua'],
  },
  {
    id: 'miaowang',
    term: '廟旺落陷（星曜亮度）',
    english: 'Star Brightness',
    category: 'ziwei',
    shortDef: '標記星曜在某個地支宮位「發揮起來順不順手」的狀態，從最舒展的「廟」到最內收的「陷」共分七級。',
    detail:
      '紫微斗數會依星曜落入的地支環境標上「廟、旺、得、利、平、不、陷」七種亮度。你可以把它想像成植物種在不同氣候裡：在「廟、旺」時，星曜優點較容易自然舒展、大方展現；在「不、陷」時，並非單純不好，而是能量比較曲折、內斂，需要多透過後天歷練與自我覺察來調整發揮方式。',
    example:
      '例如太陽星在「午宮（正午）」為廟旺，光芒最顯；在「子宮（深夜）」為落陷，並非沒有熱忱，而是更容易把光熱默默付出在幕後或內心。',
    relatedIds: ['sanfang'],
  },
  {
    id: 'konggong',
    term: '空宮（無主星）',
    english: 'Empty Palace',
    category: 'ziwei',
    shortDef: '該宮位沒有十四主星落入，代表可塑性高、容易隨環境調整，解盤時通常會「借對宮主星」來參照。',
    detail:
      '十四顆主星分布在十二個宮位中，只要有兩顆主星同宮（雙星組合），就會必然出現沒有主星的「空宮」。空宮絕對不代表「沒有運氣或沒有緣分」，反而象徵該領域少了固定框架、彈性更大；傳統三合規則會把正對面宮位的主星借過來作為底色參考，並同時觀察本宮內的輔星與吉煞。',
    relatedIds: ['sanfang'],
  },
  {
    id: 'shengong',
    term: '身宮',
    english: 'Body Palace',
    category: 'ziwei',
    shortDef: '與命宮並列的重要座標，常反映一個人在人生中後段（約三十歲以後）越來越看重的重心與後天行為慣性。',
    detail:
      '如果「命宮」代表你與生俱來的性格底色，「身宮」就像你在社會歷練後逐漸養成的重心與落腳處。身宮一定會疊在命宮、夫妻、財帛、遷移、官祿或福德六個宮位之一。例如身宮落在福德宮的人，隨著年紀增長往往越來越在意心靈品質與生活餘裕；落在官祿宮則常把自我價值與專業志業緊密相連。',
    relatedIds: ['sanfang', 'daxian'],
  },
  {
    id: 'daxian',
    term: '大限與流年／流月／流日',
    english: 'Decadal & Annual Horoscopes',
    category: 'ziwei',
    shortDef: '紫微的時間運限階層：大限管十年階段主題，流年看當年氣象，流月與流日則細看月度與當日節奏。',
    detail:
      '「本命盤」是你的先天基本結構，但人生會隨時間推進而展開不同章節。「大限」每十年移動一宮，定義這十年的主要舞台與氛圍；「流年」則隨每年地支轉動，點亮當年度特別活躍的宮位與四化；更細的「流月」「流日」則適合作為日常自我觀察的時間濾鏡。',
    relatedIds: ['gonggan', 'sihua'],
  },
  {
    id: 'wuxingju',
    term: '五行局（水二局～火六局）',
    english: 'Five Elements Class',
    category: 'ziwei',
    shortDef: '由命宮干支推算出的基礎常數，決定紫微星起始位置以及第一大限從幾歲開始起運。',
    detail:
      '五行局分為水二局、木三局、金四局、土五局、火六局。它最直接的功用是排盤計算基準：例如「土五局」代表第一大限從虛歲 5 歲開始（5–14 歲），「水二局」從 2 歲開始。這也反映了不同命盤開啟人生第一個十年節奏的起點差異。',
    relatedIds: ['daxian'],
  },

  // =========================================================================
  // 西洋占星名詞小學堂
  // =========================================================================
  {
    id: 'tropical',
    term: '回歸黃道（Tropical Zodiac）',
    english: 'Tropical Zodiac',
    category: 'western',
    shortDef: '以北半球春分點為 0° 牡羊座起點的季節黃道系統，也是現代西洋占星最通行的座標基準。',
    detail:
      '西洋占星的十二星座並非直接對應夜空中的恆星群，而是以地球公轉與四季循環（春分、夏至、秋分、冬至）將黃道均分為十二個 30° 區間。這也是為何本網站會明確標示「回歸黃道」，與印度占星常用的「恆星黃道（Sidereal）」做出區隔。',
    relatedIds: ['housesystem', 'asc_mc'],
  },
  {
    id: 'asc_mc',
    term: '四軸（ASC・DSC・MC・IC）',
    english: 'The Four Angles',
    category: 'western',
    shortDef: '星盤最核心的十字座標：上升點（自我門戶）、下降點（伴侶鏡像）、天頂（志業高點）與天底（內在根脈）。',
    detail:
      '出生那一刻，東方地平線升起的黃道度數是「上升點 ASC（第一宮頭）」，西方落下的是「下降點 DSC（第七宮頭）」；正南方子午線最高處是「天頂 MC（第十宮頭）」，地底相對處則是「天底 IC（第四宮頭）」。由於地球每 4 分鐘就自轉約 1°，因此準確的出生時間與出生地點對四軸至關重要。',
    relatedIds: ['housesystem', 'tropical'],
  },
  {
    id: 'housesystem',
    term: '後天宮位制（Placidus / Whole Sign 等）',
    english: 'House Systems',
    category: 'western',
    shortDef: '將天空劃分成十二個生活領域（宮位）的幾何切分方式，不同流派會選用不同分宮法。',
    detail:
      '「星座」回答一顆行星展現什麼風格，「宮位」則回答它發生在哪個生活領域。現代最常用「普拉西德制（Placidus）」，依天體晝夜半弧切分，宮位大小會隨出生緯度變化；「整宮制（Whole Sign）」則是古典占星主流，直接以上升星座整格作為第一宮，結構簡潔俐落。你可以在「排盤與檔案」隨時切換比較。',
    relatedIds: ['asc_mc', 'tropical'],
  },
  {
    id: 'aspect',
    term: '行星相位（Aspect）',
    english: 'Planetary Aspects',
    category: 'western',
    shortDef: '兩顆行星在圓盤上形成的特定幾何夾角，用來觀察內在兩種特質是和諧共鳴，還是拉扯砥礪。',
    detail:
      '五大主要相位分別是：合相（0°，強烈融合聚焦）、六分相（60°，友善契機與協作）、四分相（90°，直角張力與行動推力）、三分相（120°，同元素自然流暢天賦）、對分相（180°，兩極對望與平衡功課）。硬相位（四分、對分）並非壞事，往往也是帶來行動力與成長深度的關鍵。',
    relatedIds: ['orb', 'applying'],
  },
  {
    id: 'orb',
    term: '容許度（Orb）',
    english: 'Aspect Orb',
    category: 'western',
    shortDef: '實際夾角與精準相位角度之間的誤差範圍；容許度數字越小，代表兩顆行星共振越緊密強烈。',
    detail:
      '天體運行很少剛好停在整數 90.0° 或 120.0°，因此占星允許一定的誤差範圍，稱為「容許度」。例如實際夾角為 121.4° 時，距離三分相（120°）的容許度是 1.4°。一般來說，容許度在 2° 以內的相位感受特別鮮明；太陽與月亮作為發光體，通常會給予略寬的容許度。',
    relatedIds: ['aspect', 'applying'],
  },
  {
    id: 'applying',
    term: '入相位 / 出相位',
    english: 'Applying & Separating',
    category: 'western',
    shortDef: '判斷兩顆行星正「越來越接近精準夾角（入相）」，還是剛「走過精準點正在漸遠（出相）」。',
    detail:
      '因為每顆行星移動速度不同（例如月亮每天走約 13°，土星每天僅走約 0.05°），比較出生當下與一小時後的距離就能判斷方向。「入相位（Applying）」代表能量正在聚攏、張力逐漸浮現，常給人正在醞釀與展開的感受；「出相位（Separating）」則像已經體驗過高峰、正在沉澱與整合這段能量。',
    relatedIds: ['aspect', 'orb'],
  },
  {
    id: 'retrograde',
    term: '行星逆行（℞）',
    english: 'Retrograde',
    category: 'western',
    shortDef: '從地球視角觀察行星在黃道上暫時「向後退行」的天文現象，在占星中象徵能量向內回看與反覆沉澱。',
    detail:
      '逆行並不是行星真的倒轉，而是地球與其他行星公轉速度差異造成的視覺超車現象（太陽與月亮永遠不會逆行）。本命盤中帶有 ℞ 標記的行星，通常代表你在該行星主題上較不急著照外界標準外顯，反而習慣在內心反覆消化、修正，久而久之發展出非常獨特的個人見解。',
    relatedIds: ['aspect', 'northnode'],
  },
  {
    id: 'northnode',
    term: '南北交點（☊ / ☋）',
    english: 'Lunar Nodes',
    category: 'western',
    shortDef: '月球軌道與地球公轉軌道的兩個交會點，常被用來象徵慣性舒適圈（南交）與邀請成長的新方向（北交）。',
    detail:
      '北交點與南交點永遠精準相對 180°。南交點描繪你天生駕輕就熟、甚至有點過度依賴的慣性模式；北交點則指向起初略顯陌生、卻能為生命帶來開闊感與新平衡的練習方向。',
    relatedIds: ['retrograde'],
  },
  {
    id: 'elements_modalities',
    term: '四元素與三模式',
    english: 'Elements & Modalities',
    category: 'western',
    shortDef: '把十顆行星的星座特質歸納成火土風水（氣質底色）與開創／固定／變動（行動節奏）的整體能量儀表。',
    detail:
      '「四元素」看的是驅動方式：火象重熱情直覺、土象重務實累積、風象重思辨連結、水象重情感共鳴。「三模式」看的是推進節奏：開創星座擅長起頭破冰、固定星座擅長堅持深耕、變動星座擅長彈性調整。如果某個元素比例偏少，往往會成為你特別欣賞他人或有意識去補強的面向。',
    relatedIds: ['tropical'],
  },

  // =========================================================================
  // 共通觀念與使用原則
  // =========================================================================
  {
    id: 'dst_timezone',
    term: '歷史時區與夏令時間',
    english: 'Historical Timezone & DST',
    category: 'general',
    shortDef: '依出生年份與城市自動還原當時是否實施日光節約時間，確保換算出的天文世界時（UTC）精確無誤。',
    detail:
      '許多地區在歷史上曾經斷續實施夏令時間（例如台灣在 1945–1979 年間的多個夏季曾撥快一小時為 UTC+09:00）。若直接一律以現今時區計算，西占上升點可能偏差高達 15°，紫微也可能跨時辰。本網站使用 IANA 歷史時區資料庫自動精準反推。',
    relatedIds: ['asc_mc'],
  },
  {
    id: 'symbolic_principle',
    term: '天文計算 vs. 象徵解讀',
    english: 'Ephemeris vs. Symbolism',
    category: 'general',
    shortDef: '星體位置與曆法換算追求科學可重現的精準；命理文字則作為自我觀察與對話的象徵語言。',
    detail:
      '「星籍 Astral Archive」嚴格區分兩個層次：星盤上的度數、宮位、逆行與農曆四化皆由確定性演算法計算，不隨機造假；而解讀文字則呈現為開放的心理原型與思考方向，不以「好壞吉凶」或單一分數替你的人生下定論。',
  },
];

export const GLOSSARY_MAP: Record<string, GlossaryTerm> = Object.fromEntries(
  GLOSSARY_TERMS.map((t) => [t.id, t])
);
