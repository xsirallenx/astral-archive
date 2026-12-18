import type { BirthProfile, CalculationSettings } from '../types/archive';
import { computeSkyPlanetsAtDate } from './transits';
import {
  ASPECT_DEFINITIONS,
  computeWesternChart,
  longitudeToSignPoint,
  norm360,
  type AspectDefinition,
  type ChartAspect,
  type PlanetId,
  type PlanetPosition,
  type WesternChartResult,
} from './western';
import { computeZiWeiChart, formatPalaceTitle, type ZiWeiChartResult } from './ziwei';

export type RelationshipThemeId =
  | 'emotion'
  | 'attraction'
  | 'communication'
  | 'friendship'
  | 'work'
  | 'values'
  | 'longevity'
  | 'friction';

export interface RelationshipThemeDef {
  id: RelationshipThemeId;
  label: string;
  subtitle: string;
  description: string;
  westernPlanets: PlanetId[];
  ziweiPalaces: string[];
  reflectionPrompt: string;
}

export const RELATIONSHIP_THEMES: RelationshipThemeDef[] = [
  {
    id: 'emotion',
    label: '情感與親密關係',
    subtitle: '情緒需求、親密感與安全感',
    description: '觀察雙方如何安放脆弱、回應彼此情緒節奏，以及在一起時是否容易產生被理解的歸屬感。',
    westernPlanets: ['moon', 'venus', 'sun', 'neptune'],
    ziweiPalaces: ['命宮', '福德', '夫妻'],
    reflectionPrompt: '當你們其中一方感到疲憊或不安時，對方通常用什麼方式最能讓你感到被接住？',
  },
  {
    id: 'attraction',
    label: '吸引力',
    subtitle: '浪漫張力、魅力與磁場火花',
    description: '觀察最初點燃好奇心與心動火花的互動頻率，以及彼此氣質中相互牽引的磁力來源。',
    westernPlanets: ['venus', 'mars', 'sun', 'pluto'],
    ziweiPalaces: ['命宮', '夫妻', '子女'],
    reflectionPrompt: '對方身上最先吸引你目光的特質，和你內在渴望體驗的氣質有什麼呼應？',
  },
  {
    id: 'communication',
    label: '溝通方式',
    subtitle: '思考方式、理解與表達節奏',
    description: '觀察兩人交換想法、討論日常與處理觀點分歧時的語言默契，以及容易產生誤讀的盲點。',
    westernPlanets: ['mercury', 'sun', 'moon', 'jupiter'],
    ziweiPalaces: ['命宮', '兄弟', '僕役', '福德'],
    reflectionPrompt: '在意見不同時，你們更容易透過直接攤開討論、寫字冷靜，還是留白沈澱來找到共識？',
  },
  {
    id: 'friendship',
    label: '友誼',
    subtitle: '相處模式、共同興趣與自在度',
    description: '觀察褪去角色壓力後，兩人能不能像真正的好友一樣輕鬆聊天、分享笑點與同行探索。',
    westernPlanets: ['sun', 'moon', 'jupiter', 'uranus', 'mercury'],
    ziweiPalaces: ['僕役', '兄弟', '遷移', '福德'],
    reflectionPrompt: '不談正事的時候，你們一起做什麼平凡的小事最容易覺得時間過得特別快？',
  },
  {
    id: 'work',
    label: '工作合作',
    subtitle: '合作方式、權責分工與執行默契',
    description: '觀察共同推進目標時的互補效率、決策速度、風險態度，以及彼此最擅長承擔的合作位置。',
    westernPlanets: ['mars', 'saturn', 'mercury', 'sun', 'jupiter'],
    ziweiPalaces: ['官祿', '財帛', '僕役', '命宮'],
    reflectionPrompt: '如果兩人一起完成一個重要專案，誰適合掌舵定方向、誰適合打磨細節與節奏？',
  },
  {
    id: 'values',
    label: '價值觀',
    subtitle: '金錢觀、人生排序與生活品味',
    description: '觀察兩人對時間、資源、美感與幸福感的優先順序是否相近，以及差異如何成為互補的視野。',
    westernPlanets: ['venus', 'jupiter', 'saturn', 'sun'],
    ziweiPalaces: ['財帛', '福德', '命宮'],
    reflectionPrompt: '在消費、時間分配或人生選擇上，有哪些原則是你們彼此最看重、也最值得先說清楚的？',
  },
  {
    id: 'longevity',
    label: '長期相處',
    subtitle: '承諾、責任與經得起時間的穩定性',
    description: '觀察走過新鮮期之後，支撐彼此在現實生活中並肩同行、共同承擔責任的結構底氣。',
    westernPlanets: ['saturn', 'sun', 'moon', 'northNode'],
    ziweiPalaces: ['夫妻', '田宅', '福德', '命宮'],
    reflectionPrompt: '面對未來幾年的生活變化，你們對安穩、成長與承諾的核心共識有哪些？',
  },
  {
    id: 'friction',
    label: '權力與衝突',
    subtitle: '容易產生拉扯、界線磨合與覺察點',
    description: '盤面中的張力位置並非「不合的判決」，而是提醒雙方提早看見主導權拉扯、界線與節奏落差。',
    westernPlanets: ['mars', 'saturn', 'pluto', 'uranus', 'moon'],
    ziweiPalaces: ['命宮', '夫妻', '福德', '僕役'],
    reflectionPrompt: '回想過往的小摩擦，究竟是原則與界線衝突，還是彼此表達在乎的方式恰好相反？',
  },
];

export interface SynastryCrossAspect {
  id: string;
  planetA: PlanetPosition;
  planetB: PlanetPosition;
  type: AspectDefinition;
  exactAngle: number;
  orb: number;
}

export interface HouseOverlay {
  planet: PlanetPosition;
  targetHouse: number;
}

export interface CompositeChartData {
  planets: PlanetPosition[];
  aspects: ChartAspect[];
  ascendantLon: number | null;
  midheavenLon: number | null;
}

export interface ZiWeiMutualFlight {
  fromLabel: string; // e.g. "A 命宮宮干(庚)"
  stem: string;
  mutagen: '祿' | '權' | '科' | '忌';
  starName: string;
  targetPalaceInOther: string;
}

export interface SynastryResult {
  profileA: BirthProfile;
  profileB: BirthProfile;
  westernA: WesternChartResult;
  westernB: WesternChartResult;
  ziweiA: ZiWeiChartResult;
  ziweiB: ZiWeiChartResult;
  crossAspects: SynastryCrossAspect[];
  aInBHouses: HouseOverlay[];
  bInAHouses: HouseOverlay[];
  composite: CompositeChartData;
  relationshipTransits: Array<{
    transitPlanet: PlanetPosition;
    compositePlanet: PlanetPosition;
    type: AspectDefinition;
    orb: number;
  }>;
  ziweiMutualFlights: {
    aSoulToB: ZiWeiMutualFlight[];
    bSoulToA: ZiWeiMutualFlight[];
  };
}

// Canonical Ten-Stem Four Transformations tables (matching iztro default vs zhongzhou)
const STEM_MUTAGENS_DEFAULT: Record<string, [string, string, string, string]> = {
  甲: ['廉貞', '破軍', '武曲', '太陽'],
  乙: ['天機', '天梁', '紫微', '太陰'],
  丙: ['天同', '天機', '文昌', '廉貞'],
  丁: ['太陰', '天同', '天機', '巨門'],
  戊: ['貪狼', '太陰', '右弼', '天機'],
  己: ['武曲', '貪狼', '天梁', '文曲'],
  庚: ['太陽', '武曲', '太陰', '天同'],
  辛: ['巨門', '太陽', '文曲', '文昌'],
  壬: ['天梁', '紫微', '左輔', '武曲'],
  癸: ['破軍', '巨門', '太陰', '貪狼'],
};

const STEM_MUTAGENS_ZHONGZHOU: Record<string, [string, string, string, string]> = {
  ...STEM_MUTAGENS_DEFAULT,
  庚: ['太陽', '武曲', '天府', '天同'],
  戊: ['貪狼', '太陰', '太陽', '天機'],
  壬: ['天梁', '紫微', '天府', '武曲'],
};

function angleDeltaSigned(lonB: number, lonA: number): number {
  let diff = norm360(lonB) - norm360(lonA);
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

function shorterArcMidpoint(lonA: number, lonB: number): number {
  const delta = angleDeltaSigned(lonB, lonA);
  return norm360(lonA + delta / 2);
}

function findHouseForLon(lon: number, cusps: number[]): number | null {
  if (cusps.length !== 12) return null;
  const n = norm360(lon);
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    const span = norm360(end - start);
    const offset = norm360(n - start);
    if (offset >= 0 && offset < span) return i + 1;
  }
  return 1;
}

function computeMutualSoulFlights(
  fromChart: ZiWeiChartResult,
  toChart: ZiWeiChartResult,
  algorithm: 'default' | 'zhongzhou',
  fromLabel: string
): ZiWeiMutualFlight[] {
  const soulPalace = fromChart.palaces[fromChart.soulPalaceIndex];
  if (!soulPalace) return [];
  const table = algorithm === 'zhongzhou' ? STEM_MUTAGENS_ZHONGZHOU : STEM_MUTAGENS_DEFAULT;
  const stars = table[soulPalace.heavenlyStem];
  if (!stars) return [];

  const labels: Array<'祿' | '權' | '科' | '忌'> = ['祿', '權', '科', '忌'];
  const flights: ZiWeiMutualFlight[] = [];

  stars.forEach((starName, idx) => {
    const foundPalace = toChart.palaces.find(
      (p) =>
        p.majorStars.some((s) => s.name === starName) ||
        p.minorStars.some((s) => s.name === starName)
    );
    if (foundPalace) {
      flights.push({
        fromLabel,
        stem: soulPalace.heavenlyStem,
        mutagen: labels[idx],
        starName,
        targetPalaceInOther: `${formatPalaceTitle(foundPalace.name)}（${foundPalace.earthlyBranch}）`,
      });
    }
  });

  return flights;
}

export function computeSynastry(
  profileA: BirthProfile,
  profileB: BirthProfile,
  settings: CalculationSettings,
  transitDateStr?: string
): SynastryResult {
  const westernA = computeWesternChart(profileA, settings.western);
  const westernB = computeWesternChart(profileB, settings.western);

  const refDate = transitDateStr
    ? new Date(`${transitDateStr}T12:00:00`)
    : new Date();
  const ziweiA = computeZiWeiChart(profileA, settings.ziwei, refDate);
  const ziweiB = computeZiWeiChart(profileB, settings.ziwei, refDate);

  // 1. Western Synastry Cross-Aspects
  const crossAspects: SynastryCrossAspect[] = [];
  for (const pA of westernA.planets) {
    for (const pB of westernB.planets) {
      const sep = Math.abs(angleDeltaSigned(pB.longitude, pA.longitude));
      for (const def of ASPECT_DEFINITIONS) {
        const isLum = pA.id === 'sun' || pA.id === 'moon' || pB.id === 'sun' || pB.id === 'moon';
        const maxOrb = Math.min(6.5, def.defaultOrb * 0.78 + (isLum ? 0.8 : 0));
        const orb = Math.abs(sep - def.angle);
        if (orb <= maxOrb) {
          crossAspects.push({
            id: `syn-${pA.id}-${pB.id}-${def.id}`,
            planetA: pA,
            planetB: pB,
            type: def,
            exactAngle: Number(sep.toFixed(2)),
            orb: Number(orb.toFixed(2)),
          });
          break;
        }
      }
    }
  }
  crossAspects.sort((a, b) => a.orb - b.orb);

  // 2. House Overlays
  const cuspsB = westernB.houses.map((h) => h.longitude);
  const cuspsA = westernA.houses.map((h) => h.longitude);

  const aInBHouses: HouseOverlay[] = !westernB.timeUnknown
    ? westernA.planets
        .map((p) => ({ planet: p, targetHouse: findHouseForLon(p.longitude, cuspsB) ?? 1 }))
    : [];

  const bInAHouses: HouseOverlay[] = !westernA.timeUnknown
    ? westernB.planets
        .map((p) => ({ planet: p, targetHouse: findHouseForLon(p.longitude, cuspsA) ?? 1 }))
    : [];

  // 3. True Midpoint Composite Chart (組合中點盤)
  const compositePlanets: PlanetPosition[] = westernA.planets.map((pA, idx) => {
    const pB = westernB.planets[idx];
    const midLon = shorterArcMidpoint(pA.longitude, pB.longitude);
    const pt = longitudeToSignPoint(midLon);
    return {
      ...pA,
      longitude: pt.longitude,
      signIndex: pt.signIndex,
      sign: pt.sign,
      degreeInSign: pt.degreeInSign,
      formattedDegree: pt.formattedDegree,
      retrograde: false,
      house: null,
    };
  });

  const compositeAspects: ChartAspect[] = [];
  for (let i = 0; i < compositePlanets.length; i++) {
    for (let j = i + 1; j < compositePlanets.length; j++) {
      const a = compositePlanets[i];
      const b = compositePlanets[j];
      const sep = Math.abs(angleDeltaSigned(b.longitude, a.longitude));
      for (const def of ASPECT_DEFINITIONS) {
        const orb = Math.abs(sep - def.angle);
        if (orb <= def.defaultOrb * 0.8) {
          compositeAspects.push({
            id: `comp-${a.id}-${b.id}-${def.id}`,
            planetA: a.id,
            planetB: b.id,
            planetAName: a.name,
            planetBName: b.name,
            type: def,
            exactAngle: Number(sep.toFixed(2)),
            orb: Number(orb.toFixed(2)),
            applying: false,
          });
          break;
        }
      }
    }
  }
  compositeAspects.sort((a, b) => a.orb - b.orb);

  const compositeAsc =
    westernA.ascendant && westernB.ascendant
      ? shorterArcMidpoint(westernA.ascendant.longitude, westernB.ascendant.longitude)
      : null;
  const compositeMc =
    westernA.midheaven && westernB.midheaven
      ? shorterArcMidpoint(westernA.midheaven.longitude, westernB.midheaven.longitude)
      : null;

  // 4. Relationship Transits on selected date against Composite Chart
  const transitPlanets = computeSkyPlanetsAtDate(refDate);
  const relationshipTransits: SynastryResult['relationshipTransits'] = [];
  for (const tp of transitPlanets) {
    if (tp.id === 'moon' || tp.id === 'northNode') continue;
    for (const cp of compositePlanets) {
      if (cp.id === 'northNode') continue;
      const sep = Math.abs(angleDeltaSigned(tp.longitude, cp.longitude));
      for (const def of ASPECT_DEFINITIONS) {
        const orb = Math.abs(sep - def.angle);
        if (orb <= 2.6) {
          relationshipTransits.push({
            transitPlanet: tp,
            compositePlanet: cp,
            type: def,
            orb: Number(orb.toFixed(2)),
          });
          break;
        }
      }
    }
  }
  relationshipTransits.sort((a, b) => a.orb - b.orb);

  // 5. Zi Wei Mutual Soul-Palace Stem Flights
  const ziweiMutualFlights = {
    aSoulToB: computeMutualSoulFlights(
      ziweiA,
      ziweiB,
      settings.ziwei.algorithm,
      `${profileA.name}命宮`
    ),
    bSoulToA: computeMutualSoulFlights(
      ziweiB,
      ziweiA,
      settings.ziwei.algorithm,
      `${profileB.name}命宮`
    ),
  };

  return {
    profileA,
    profileB,
    westernA,
    westernB,
    ziweiA,
    ziweiB,
    crossAspects,
    aInBHouses,
    bInAHouses,
    composite: {
      planets: compositePlanets,
      aspects: compositeAspects,
      ascendantLon: compositeAsc,
      midheavenLon: compositeMc,
    },
    relationshipTransits: relationshipTransits.slice(0, 8),
    ziweiMutualFlights,
  };
}

// =========================================================================
// Stage 5: Multi-Person Group Synastry Engine (3–6 People)
// =========================================================================

export interface GroupMemberSummary {
  profile: BirthProfile;
  sunSignName: string;
  sunSignGlyph: string;
  moonSignName: string;
  ascSignName: string | null;
  dominantElement: 'fire' | 'earth' | 'air' | 'water';
  ziweiSoulStars: string;
  ziweiArchetype: string;
}

export interface GroupPairHighlight {
  profileA: BirthProfile;
  profileB: BirthProfile;
  topAspects: SynastryCrossAspect[];
}

export interface GroupSynastryResult {
  members: GroupMemberSummary[];
  elementCounts: Record<'fire' | 'earth' | 'air' | 'water', number>;
  modalityCounts: Record<'cardinal' | 'fixed' | 'mutable', number>;
  dominantElement: 'fire' | 'earth' | 'air' | 'water';
  scarceElement: 'fire' | 'earth' | 'air' | 'water';
  pairHighlights: GroupPairHighlight[];
  groupObservation: string;
}

const ELEMENT_ZH: Record<'fire' | 'earth' | 'air' | 'water', string> = {
  fire: '火象（行動與熱忱）',
  earth: '土象（務實與承擔）',
  air: '風象（溝通與點子）',
  water: '水象（共情與直覺）',
};

function classifyZiWeiArchetype(majorStars: string[]): string {
  const joined = majorStars.join('');
  if (/[七殺破軍廉貞貪狼]/.test(joined)) return '開創突破型';
  if (/[紫微天府武曲天相]/.test(joined)) return '統籌掌舵型';
  if (/[太陽巨門天機]/.test(joined)) return '思辨支援型';
  if (/[天同太陰天梁]/.test(joined)) return '溫潤協調型';
  return '彈性借宮型';
}

export function computeGroupSynastry(
  profiles: BirthProfile[],
  settings: CalculationSettings
): GroupSynastryResult {
  const selected = profiles.slice(0, 6);
  const elementCounts = { fire: 0, earth: 0, air: 0, water: 0 };
  const modalityCounts = { cardinal: 0, fixed: 0, mutable: 0 };

  const computed = selected.map((profile) => {
    const western = computeWesternChart(profile, settings.western);
    const ziwei = computeZiWeiChart(profile, settings.ziwei, new Date());
    const personal = western.planets.filter(
      (p) => !p.isOuter && p.id !== 'northNode'
    );
    const localEl = { fire: 0, earth: 0, air: 0, water: 0 };
    personal.forEach((p) => {
      elementCounts[p.sign.element] += 1;
      localEl[p.sign.element] += 1;
      modalityCounts[p.sign.modality] += 1;
    });

    const sun = western.planets.find((p) => p.id === 'sun');
    const moon = western.planets.find((p) => p.id === 'moon');
    const soulPalace = ziwei.palaces[ziwei.soulPalaceIndex];
    const soulStarNames = soulPalace?.majorStars.map((s) => s.name) ?? [];
    const dominantElement = (Object.entries(localEl).sort((a, b) => b[1] - a[1])[0]?.[0] ??
      'fire') as 'fire' | 'earth' | 'air' | 'water';

    return {
      profile,
      western,
      summary: {
        profile,
        sunSignName: sun?.sign.name ?? '—',
        sunSignGlyph: sun?.sign.glyph ?? '☉',
        moonSignName: moon?.sign.name ?? '—',
        ascSignName: western.ascendant?.sign.name ?? null,
        dominantElement,
        ziweiSoulStars: soulStarNames.length > 0 ? soulStarNames.join('・') : '空宮（借對宮）',
        ziweiArchetype: classifyZiWeiArchetype(soulStarNames),
      } satisfies GroupMemberSummary,
    };
  });

  const sortedEl = (Object.entries(elementCounts) as Array<
    ['fire' | 'earth' | 'air' | 'water', number]
  >).sort((a, b) => b[1] - a[1]);
  const dominantElement = sortedEl[0][0];
  const scarceElement = sortedEl[sortedEl.length - 1][0];

  const pairHighlights: GroupPairHighlight[] = [];
  for (let i = 0; i < computed.length; i++) {
    for (let j = i + 1; j < computed.length; j++) {
      const A = computed[i];
      const B = computed[j];
      const aspects: SynastryCrossAspect[] = [];
      const coreA = A.western.planets.filter((p) => !p.isOuter);
      const coreB = B.western.planets.filter((p) => !p.isOuter);
      for (const pA of coreA) {
        for (const pB of coreB) {
          const sep = Math.abs(angleDeltaSigned(pB.longitude, pA.longitude));
          for (const def of ASPECT_DEFINITIONS) {
            const orb = Math.abs(sep - def.angle);
            if (orb <= 4.2) {
              aspects.push({
                id: `grp-${A.profile.id}-${B.profile.id}-${pA.id}-${pB.id}-${def.id}`,
                planetA: pA,
                planetB: pB,
                type: def,
                exactAngle: Number(sep.toFixed(1)),
                orb: Number(orb.toFixed(2)),
              });
              break;
            }
          }
        }
      }
      aspects.sort((x, y) => x.orb - y.orb);
      pairHighlights.push({
        profileA: A.profile,
        profileB: B.profile,
        topAspects: aspects.slice(0, 2),
      });
    }
  }

  const groupObservation = `此 ${selected.length} 人星群的個人行星能量以${ELEMENT_ZH[dominantElement]}最為充沛，而${ELEMENT_ZH[scarceElement]}相對稀缺。聚在一起時容易自然放大${ELEMENT_ZH[dominantElement].slice(0, 2)}的節奏；若有意識地替團隊補位「${ELEMENT_ZH[scarceElement]}」的視角，相處與協作會更加平衡。`;

  return {
    members: computed.map((c) => c.summary),
    elementCounts,
    modalityCounts,
    dominantElement,
    scarceElement,
    pairHighlights,
    groupObservation,
  };
}

