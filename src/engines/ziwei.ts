import { astro } from 'iztro';
import type { BirthProfile, ZiWeiSettings } from '../types/archive';
import { resolveBirthInstant, type ResolvedBirthInstant } from './timezone';

export interface ZiWeiStarData {
  name: string;
  type: 'major' | 'minor' | 'adjective';
  rawType: string;
  brightness: string;
  mutagen?: string; // 祿 | 權 | 科 | 忌
}

export interface ZiWeiPalaceData {
  index: number; // iztro palace index 0..11 (starting from 寅=0)
  name: string;
  heavenlyStem: string;
  earthlyBranch: string;
  isBodyPalace: boolean;
  isSoulPalace: boolean;
  majorStars: ZiWeiStarData[];
  minorStars: ZiWeiStarData[];
  adjectiveStars: ZiWeiStarData[];
  changsheng12: string;
  boshi12: string;
  decadalRange: [number, number];
  decadalStem: string;
  decadalBranch: string;
  ages: number[];
  /** Indices of palaces that this palace's heavenly stem flies 祿/權/科/忌 into */
  flyingMutagens: Array<{
    mutagen: '祿' | '權' | '科' | '忌';
    targetPalaceIndex: number;
    targetPalaceName: string;
    isSelfMutaged: boolean;
  }>;
}

export interface ZiWeiHoroscopeLayer {
  label: string;
  targetDate: string;
  lunarDate: string;
  decadal: {
    palaceIndex: number;
    heavenlyStem: string;
    earthlyBranch: string;
    palaceNames: string[];
    mutagen: string[];
  };
  yearly: {
    palaceIndex: number;
    heavenlyStem: string;
    earthlyBranch: string;
    palaceNames: string[];
    mutagen: string[];
  };
  monthly: {
    palaceIndex: number;
    heavenlyStem: string;
    earthlyBranch: string;
    palaceNames: string[];
    mutagen: string[];
  };
  daily: {
    palaceIndex: number;
    heavenlyStem: string;
    earthlyBranch: string;
    palaceNames: string[];
    mutagen: string[];
  };
}

export interface ZiWeiChartResult {
  profile: BirthProfile;
  instant: ResolvedBirthInstant;
  timeUnknown: boolean;
  ruleSummary: string;
  schoolName: string;
  solarDate: string;
  lunarDate: string;
  chineseDate: string;
  timeName: string;
  timeRange: string;
  zodiac: string;
  fiveElementsClass: string;
  soulStar: string;
  bodyStar: string;
  soulBranch: string;
  bodyBranch: string;
  soulPalaceIndex: number;
  bodyPalaceIndex: number;
  palaces: ZiWeiPalaceData[];
  horoscope: ZiWeiHoroscopeLayer;
  natalMutagens: Array<{
    mutagen: '祿' | '權' | '科' | '忌';
    starName: string;
    palaceIndex: number;
    palaceName: string;
  }>;
}

/**
 * Standard 4×4 Zi Wei square chart grid coordinates (row 0..3, col 0..3)
 * mapped by Earthly Branch so 巳午未申 sit on top, 寅丑子亥 on bottom.
 */
export const BRANCH_GRID_POSITION: Record<string, { row: number; col: number }> = {
  巳: { row: 0, col: 0 },
  午: { row: 0, col: 1 },
  未: { row: 0, col: 2 },
  申: { row: 0, col: 3 },
  辰: { row: 1, col: 0 },
  酉: { row: 1, col: 3 },
  卯: { row: 2, col: 0 },
  戌: { row: 2, col: 3 },
  寅: { row: 3, col: 0 },
  丑: { row: 3, col: 1 },
  子: { row: 3, col: 2 },
  亥: { row: 3, col: 3 },
};

/**
 * Center coordinates (in normalized 0..100 SVG space over the 4x4 grid)
 * for drawing 三方四正 & 四化連線 vectors smoothly across palaces.
 */
export function getPalaceSvgAnchor(branch: string): { x: number; y: number } {
  const pos = BRANCH_GRID_POSITION[branch] ?? { row: 0, col: 0 };
  return {
    x: pos.col * 25 + 12.5,
    y: pos.row * 25 + 12.5,
  };
}

/**
 * Exact anchor coordinates (in 0..100 SVG space of the 2×2 center court)
 * where each of the 12 surrounding palaces meets the center frame.
 * Keeps 三方四正 & 飛化 lines 100% continuous and unbroken without crossing
 * over palace star labels or getting clipped by the center box.
 */
export function getPalaceCenterEdgeAnchor(branch: string): { x: number; y: number } {
  const pad = 1.6;
  const map: Record<string, { x: number; y: number }> = {
    巳: { x: pad, y: pad },
    午: { x: 25, y: pad },
    未: { x: 75, y: pad },
    申: { x: 100 - pad, y: pad },
    酉: { x: 100 - pad, y: 25 },
    戌: { x: 100 - pad, y: 75 },
    亥: { x: 100 - pad, y: 100 - pad },
    子: { x: 75, y: 100 - pad },
    丑: { x: 25, y: 100 - pad },
    寅: { x: pad, y: 100 - pad },
    卯: { x: pad, y: 75 },
    辰: { x: pad, y: 25 },
  };
  return map[branch] ?? { x: 50, y: 50 };
}

/**
 * Ensures palace titles cleanly end with a single 「宮」 (avoids 「命宮宮」).
 */
export function formatPalaceTitle(name: string): string {
  if (!name) return '';
  return name.endsWith('宮') ? name : `${name}宮`;
}

/**
 * Returns the 三方四正 indices (self, opposite 遷移, and the two trine palaces)
 * in iztro's 0..11 sequential Earthly Branch order.
 */
export function getSanFangSiZhengIndices(palaceIndex: number): {
  self: number;
  opposite: number;
  trineA: number;
  trineB: number;
  all: number[];
} {
  const self = ((palaceIndex % 12) + 12) % 12;
  const opposite = (self + 6) % 12;
  const trineA = (self + 4) % 12;
  const trineB = (self + 8) % 12;
  return {
    self,
    opposite,
    trineA,
    trineB,
    all: [self, opposite, trineA, trineB],
  };
}

const MUTAGEN_LABELS: Array<'祿' | '權' | '科' | '忌'> = ['祿', '權', '科', '忌'];

export function computeZiWeiChart(
  profile: BirthProfile,
  settings: ZiWeiSettings,
  horoscopeDate: Date = new Date()
): ZiWeiChartResult {
  const instant = resolveBirthInstant(
    profile.birthDate,
    profile.birthTime,
    profile.birthPlace.timezone,
    profile.timeUnknown
  );

  const genderLabel = profile.gender === 'male' ? '男' : '女';

  const astrolabe = astro.withOptions({
    type: 'solar',
    dateStr: profile.birthDate,
    timeIndex: instant.ziweiTimeIndex,
    gender: genderLabel,
    fixLeap: settings.fixLeap,
    language: 'zh-TW',
    config: {
      algorithm: settings.algorithm,
      yearDivide: settings.yearDivide,
      horoscopeDivide: settings.yearDivide,
      dayDivide: settings.dayDivide,
    },
  });

  const soulBranch = String(astrolabe.earthlyBranchOfSoulPalace);
  const bodyBranch = String(astrolabe.earthlyBranchOfBodyPalace);

  let soulPalaceIndex = 0;
  let bodyPalaceIndex = 0;
  const natalMutagens: ZiWeiChartResult['natalMutagens'] = [];

  const palaces: ZiWeiPalaceData[] = astrolabe.palaces.map((p, idx) => {
    const isSoul = String(p.earthlyBranch) === soulBranch || p.name === '命宮';
    const isBody = Boolean(p.isBodyPalace);
    if (isSoul) soulPalaceIndex = idx;
    if (isBody) bodyPalaceIndex = idx;

    const mapStar = (
      s: { name: string; type: string; brightness?: string; mutagen?: string },
      group: 'major' | 'minor' | 'adjective'
    ): ZiWeiStarData => {
      const mut = s.mutagen ? String(s.mutagen) : undefined;
      if (mut && (mut === '祿' || mut === '權' || mut === '科' || mut === '忌')) {
        natalMutagens.push({
          mutagen: mut,
          starName: String(s.name),
          palaceIndex: idx,
          palaceName: String(p.name),
        });
      }
      return {
        name: String(s.name),
        type: group,
        rawType: String(s.type),
        brightness: s.brightness ? String(s.brightness) : '',
        mutagen: mut,
      };
    };

    const flyingMutagens: ZiWeiPalaceData['flyingMutagens'] = [];
    try {
      const boundPalace = astrolabe.palace(idx);
      const rawMutagedPlaces =
        boundPalace && typeof boundPalace.mutagedPlaces === 'function'
          ? boundPalace.mutagedPlaces()
          : [];
      rawMutagedPlaces.forEach((target, mIdx) => {
        if (target && MUTAGEN_LABELS[mIdx]) {
          flyingMutagens.push({
            mutagen: MUTAGEN_LABELS[mIdx],
            targetPalaceIndex: target.index,
            targetPalaceName: String(target.name),
            isSelfMutaged: target.index === idx,
          });
        }
      });
    } catch {
      // Safeguard against partial palace binding edge cases
    }

    return {
      index: idx,
      name: String(p.name),
      heavenlyStem: String(p.heavenlyStem),
      earthlyBranch: String(p.earthlyBranch),
      isBodyPalace: isBody,
      isSoulPalace: isSoul,
      majorStars: p.majorStars.map((s) => mapStar(s, 'major')),
      minorStars: p.minorStars.map((s) => mapStar(s, 'minor')),
      adjectiveStars: p.adjectiveStars.map((s) => mapStar(s, 'adjective')),
      changsheng12: String(p.changsheng12 ?? ''),
      boshi12: String(p.boshi12 ?? ''),
      decadalRange: [p.decadal.range[0], p.decadal.range[1]],
      decadalStem: String(p.decadal.heavenlyStem),
      decadalBranch: String(p.decadal.earthlyBranch),
      ages: Array.isArray(p.ages) ? [...p.ages] : [],
      flyingMutagens,
    };
  });

  // Sort natal mutagens in canonical order 祿 權 科 忌
  natalMutagens.sort(
    (a, b) => MUTAGEN_LABELS.indexOf(a.mutagen) - MUTAGEN_LABELS.indexOf(b.mutagen)
  );

  const rawH = astrolabe.horoscope(horoscopeDate);
  const horoscope: ZiWeiHoroscopeLayer = {
    label: `${horoscopeDate.getFullYear()} 年流運`,
    targetDate: rawH.solarDate,
    lunarDate: rawH.lunarDate,
    decadal: {
      palaceIndex: rawH.decadal.index,
      heavenlyStem: String(rawH.decadal.heavenlyStem),
      earthlyBranch: String(rawH.decadal.earthlyBranch),
      palaceNames: rawH.decadal.palaceNames.map(String),
      mutagen: rawH.decadal.mutagen.map(String),
    },
    yearly: {
      palaceIndex: rawH.yearly.index,
      heavenlyStem: String(rawH.yearly.heavenlyStem),
      earthlyBranch: String(rawH.yearly.earthlyBranch),
      palaceNames: rawH.yearly.palaceNames.map(String),
      mutagen: rawH.yearly.mutagen.map(String),
    },
    monthly: {
      palaceIndex: rawH.monthly.index,
      heavenlyStem: String(rawH.monthly.heavenlyStem),
      earthlyBranch: String(rawH.monthly.earthlyBranch),
      palaceNames: rawH.monthly.palaceNames.map(String),
      mutagen: rawH.monthly.mutagen.map(String),
    },
    daily: {
      palaceIndex: rawH.daily.index,
      heavenlyStem: String(rawH.daily.heavenlyStem),
      earthlyBranch: String(rawH.daily.earthlyBranch),
      palaceNames: rawH.daily.palaceNames.map(String),
      mutagen: rawH.daily.mutagen.map(String),
    },
  };

  const schoolName =
    settings.algorithm === 'zhongzhou' ? '中州派安星體系' : '三合通行安星體系';
  const yearRule = settings.yearDivide === 'exact' ? '立春換年' : '農曆正月初一換年';
  const ziRule = settings.dayDivide === 'current' ? '晚子時算當日' : '晚子時算次日';
  const leapRule = settings.fixLeap ? '閏月十五日分界' : '閏月歸當月';

  return {
    profile,
    instant,
    timeUnknown: profile.timeUnknown,
    schoolName,
    ruleSummary: `${schoolName} · ${yearRule} · ${ziRule} · ${leapRule}`,
    solarDate: String(astrolabe.solarDate),
    lunarDate: String(astrolabe.lunarDate),
    chineseDate: String(astrolabe.chineseDate),
    timeName: String(astrolabe.time),
    timeRange: String(astrolabe.timeRange),
    zodiac: String(astrolabe.zodiac),
    fiveElementsClass: String(astrolabe.fiveElementsClass),
    soulStar: String(astrolabe.soul),
    bodyStar: String(astrolabe.body),
    soulBranch,
    bodyBranch,
    soulPalaceIndex,
    bodyPalaceIndex,
    palaces,
    horoscope,
    natalMutagens,
  };
}
