import * as Astronomy from 'astronomy-engine';
import type { BirthProfile, CalculationSettings } from '../types/archive';
import {
  ASPECT_DEFINITIONS,
  computeWesternChart,
  getMoonPhaseName,
  longitudeToSignPoint,
  norm360,
  type AspectDefinition,
  type ChartAspect,
  type PlanetId,
  type PlanetPosition,
  type WesternChartResult,
} from './western';
import { computeZiWeiChart, formatPalaceTitle, type ZiWeiChartResult } from './ziwei';

export interface TransitToNatalAspect {
  id: string;
  transitPlanet: PlanetPosition;
  natalPlanet: PlanetPosition;
  type: AspectDefinition;
  exactAngle: number;
  orb: number;
  applying: boolean;
}

export interface DailyObservatoryResult {
  dateStr: string;
  targetDate: Date;
  skyPlanets: PlanetPosition[];
  skyAspects: ChartAspect[];
  moonPhase: {
    angle: number;
    name: string;
    illuminationPercent: number;
  };
  retrogradePlanets: PlanetPosition[];
  transitToNatal: TransitToNatalAspect[];
  natalWestern: WesternChartResult;
  ziwei: ZiWeiChartResult;
  dailyPalaceName: string;
  monthlyPalaceName: string;
  yearlyPalaceName: string;
  themes: Array<{ title: string; source: string; note: string }>;
  reflectionLine: string;
}

export interface PlanetaryCycleMilestone {
  id: string;
  age: number;
  year: number;
  title: string;
  planetName: string;
  planetGlyph: string;
  category: 'jupiter-return' | 'saturn-return' | 'saturn-opposition' | 'uranus-opposition';
  description: string;
}

export interface LifeTimelineResult {
  birthYear: number;
  ziwei: ZiWeiChartResult;
  western: WesternChartResult;
  decadals: Array<{
    palaceIndex: number;
    palaceName: string;
    heavenlyStem: string;
    earthlyBranch: string;
    ageStart: number;
    ageEnd: number;
    yearStart: number;
    yearEnd: number;
    majorStars: string[];
  }>;
  westernCycles: PlanetaryCycleMilestone[];
}

const SKY_CATALOG: Array<{
  id: PlanetId;
  body?: Astronomy.Body;
  name: string;
  englishName: string;
  glyph: string;
  isOuter: boolean;
}> = [
  { id: 'sun', body: Astronomy.Body.Sun, name: '太陽', englishName: 'Sun', glyph: '☉', isOuter: false },
  { id: 'moon', body: Astronomy.Body.Moon, name: '月亮', englishName: 'Moon', glyph: '☽', isOuter: false },
  { id: 'mercury', body: Astronomy.Body.Mercury, name: '水星', englishName: 'Mercury', glyph: '☿', isOuter: false },
  { id: 'venus', body: Astronomy.Body.Venus, name: '金星', englishName: 'Venus', glyph: '♀', isOuter: false },
  { id: 'mars', body: Astronomy.Body.Mars, name: '火星', englishName: 'Mars', glyph: '♂', isOuter: false },
  { id: 'jupiter', body: Astronomy.Body.Jupiter, name: '木星', englishName: 'Jupiter', glyph: '♃', isOuter: false },
  { id: 'saturn', body: Astronomy.Body.Saturn, name: '土星', englishName: 'Saturn', glyph: '♄', isOuter: false },
  { id: 'uranus', body: Astronomy.Body.Uranus, name: '天王星', englishName: 'Uranus', glyph: '♅', isOuter: true },
  { id: 'neptune', body: Astronomy.Body.Neptune, name: '海王星', englishName: 'Neptune', glyph: '♆', isOuter: true },
  { id: 'pluto', body: Astronomy.Body.Pluto, name: '冥王星', englishName: 'Pluto', glyph: '♇', isOuter: true },
  { id: 'northNode', name: '北交點', englishName: 'North Node', glyph: '☊', isOuter: true },
];

function getBodyLongitude(body: Astronomy.Body, date: Date): number {
  if (body === Astronomy.Body.Sun) return norm360(Astronomy.SunPosition(date).elon);
  if (body === Astronomy.Body.Moon) return norm360(Astronomy.EclipticGeoMoon(date).lon);
  return norm360(Astronomy.Ecliptic(Astronomy.GeoVector(body, date, true)).elon);
}

function getMeanNodeLongitude(date: Date): number {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;
  return norm360(125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000.0);
}

function angleDeltaSigned(lonB: number, lonA: number): number {
  let diff = norm360(lonB) - norm360(lonA);
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

export function computeSkyPlanetsAtDate(date: Date): PlanetPosition[] {
  const next = new Date(date.getTime() + 3600 * 1000);
  return SKY_CATALOG.map((item) => {
    const lon0 = item.body ? getBodyLongitude(item.body, date) : getMeanNodeLongitude(date);
    const lon1 = item.body ? getBodyLongitude(item.body, next) : getMeanNodeLongitude(next);
    const speedDegPerDay = angleDeltaSigned(lon1, lon0) * 24;
    const pt = longitudeToSignPoint(lon0);
    return {
      id: item.id,
      name: item.name,
      englishName: item.englishName,
      glyph: item.glyph,
      longitude: pt.longitude,
      signIndex: pt.signIndex,
      sign: pt.sign,
      degreeInSign: pt.degreeInSign,
      formattedDegree: pt.formattedDegree,
      speedDegPerDay,
      retrograde: item.id !== 'sun' && item.id !== 'moon' && speedDegPerDay < 0,
      house: null,
      isOuter: item.isOuter,
    };
  });
}

const DAILY_CONTEMPLATIONS = [
  '星辰不替我們做決定，它們只是提醒我們：此刻的光影正照亮哪一扇門。',
  '把今天發生的微瀾寫進手札，幾個月後回頭對照，你會看見屬於自己的節律。',
  '逆行不是停滯，而是時間邀請我們回身校準刻度。',
  '當心緒比步調跑得更快時，先回到呼吸與眼前最實在的一件小事。',
  '每一次星軌交會都在提問：你願意用舊慣性回應，還是嘗試一種新的姿勢？',
  '月相有盈虧，人的專注與能量亦有潮汐；順應節律比硬撐更有力量。',
  '真正的洞見往往不在急促的結論裡，而在願意多觀察一會兒的餘裕中。',
  '今日的天空只存在二十四小時，卻能成為日後回望自己的一枚星座標。',
];

const PALACE_DAILY_THEME: Record<string, string> = {
  命宮: '自我步調與主見對焦：適合釐清近期真正想投入的個人方向。',
  兄弟: '同輩交流與日常資源：留意與摯友或夥伴之間的互動默契與支援。',
  夫妻: '一對一關係與互動界線：適合傾聽重要夥伴或檢視合作中的平衡。',
  子女: '靈感玩心與創造輸出：把腦中的點子化作具體小作品或與後輩交流。',
  財帛: '價值交換與務實配置：適合檢視開支節奏、報價或長期累積計畫。',
  疾厄: '身心節律與休養提醒：留意身體發出的疲勞訊號，給作息一點留白。',
  遷移: '外部視界與移動契機：換個環境、散步或接觸陌生圈子容易帶來新靈感。',
  僕役: '社群互動與團隊協作：適合分享資訊、傾聽群體回饋並拿捏人情界線。',
  官祿: '專業推進與任務定錨：專注在最具長遠份量的一兩項核心工作上。',
  田宅: '棲居空間與內在安頓：整理桌面、居家環境或與家人相處能帶來平靜。',
  福德: '精神花園與審美滋養：留一段不為功利的獨處時間給閱讀、音樂或思緒。',
  父母: '長輩互動與制度文書：處理正式文件、合約或請教前輩經驗的良機。',
};

export function computeDailyObservatory(
  profile: BirthProfile,
  settings: CalculationSettings,
  dateStr: string
): DailyObservatoryResult {
  // Use local noon (12:00) of target date in UTC+8 baseline for crisp daily snapshot
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetDate = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 4, 0, 0)); // 12:00 UTC+8
  const localHoroscopeDate = new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);

  const skyPlanets = computeSkyPlanetsAtDate(targetDate);
  const phaseAngle = Astronomy.MoonPhase(targetDate);
  const illum = Astronomy.Illumination(Astronomy.Body.Moon, targetDate);

  // Sky-to-sky major aspects (tighter orbs for crisp daily sky signal)
  const skyAspects: ChartAspect[] = [];
  for (let i = 0; i < skyPlanets.length; i++) {
    for (let j = i + 1; j < skyPlanets.length; j++) {
      const a = skyPlanets[i];
      const b = skyPlanets[j];
      if (a.id === 'northNode' || b.id === 'northNode') continue;
      const sep = Math.abs(angleDeltaSigned(b.longitude, a.longitude));
      for (const def of ASPECT_DEFINITIONS) {
        const maxOrb = Math.min(4.5, def.defaultOrb * 0.6);
        const orb = Math.abs(sep - def.angle);
        if (orb <= maxOrb) {
          const nextSep = Math.abs(
            angleDeltaSigned(b.longitude + b.speedDegPerDay / 24, a.longitude + a.speedDegPerDay / 24)
          );
          skyAspects.push({
            id: `sky-${a.id}-${b.id}-${def.id}`,
            planetA: a.id,
            planetB: b.id,
            planetAName: a.name,
            planetBName: b.name,
            type: def,
            exactAngle: Number(sep.toFixed(2)),
            orb: Number(orb.toFixed(2)),
            applying: Math.abs(nextSep - def.angle) < orb,
          });
          break;
        }
      }
    }
  }
  skyAspects.sort((a, b) => a.orb - b.orb);

  // Natal Western & Transit-to-Natal aspects
  const natalWestern = computeWesternChart(profile, settings.western);
  const transitToNatal: TransitToNatalAspect[] = [];

  for (const tp of skyPlanets) {
    if (tp.id === 'northNode') continue;
    for (const np of natalWestern.planets) {
      if (np.id === 'northNode') continue;
      const sep = Math.abs(angleDeltaSigned(tp.longitude, np.longitude));
      for (const def of ASPECT_DEFINITIONS) {
        const maxOrb = tp.id === 'moon' ? 2.5 : tp.isOuter ? 2.0 : 3.2;
        const orb = Math.abs(sep - def.angle);
        if (orb <= maxOrb) {
          const nextSep = Math.abs(
            angleDeltaSigned(tp.longitude + tp.speedDegPerDay / 24, np.longitude)
          );
          transitToNatal.push({
            id: `tn-${tp.id}-${np.id}-${def.id}`,
            transitPlanet: tp,
            natalPlanet: np,
            type: def,
            exactAngle: Number(sep.toFixed(2)),
            orb: Number(orb.toFixed(2)),
            applying: Math.abs(nextSep - def.angle) < orb,
          });
          break;
        }
      }
    }
  }
  transitToNatal.sort((a, b) => a.orb - b.orb);

  // Zi Wei horoscope for selected date
  const ziwei = computeZiWeiChart(profile, settings.ziwei, localHoroscopeDate);
  const dailyPalace = ziwei.palaces[ziwei.horoscope.daily.palaceIndex];
  const monthlyPalace = ziwei.palaces[ziwei.horoscope.monthly.palaceIndex];
  const yearlyPalace = ziwei.palaces[ziwei.horoscope.yearly.palaceIndex];
  const dailyPalaceName = dailyPalace?.name ?? '命宮';
  const monthlyPalaceName = monthlyPalace?.name ?? '命宮';
  const yearlyPalaceName = yearlyPalace?.name ?? '命宮';

  const retrogradePlanets = skyPlanets.filter((p) => p.retrograde && p.id !== 'northNode');

  // Build deterministic themes for the day
  const themes: DailyObservatoryResult['themes'] = [];
  themes.push({
    title: `紫微流日落於本命「${formatPalaceTitle(dailyPalaceName)}」`,
    source: `流日 ${ziwei.horoscope.daily.heavenlyStem}${ziwei.horoscope.daily.earthlyBranch}`,
    note: PALACE_DAILY_THEME[dailyPalaceName] ?? '適合留心今日生活節奏與內在狀態的細微變化。',
  });

  if (transitToNatal.length > 0) {
    const top = transitToNatal[0];
    const tone =
      top.type.harmony === 'hard'
        ? '帶來醒目的提醒與張力，適合放慢腳步、用彈性應對考驗。'
        : top.type.harmony === 'soft'
          ? '氣流相對順暢，適合主動把握靈感或推進你在意的事。'
          : '能量高度聚焦於此主題，容易成為今日最有感的焦點事件。';
    themes.push({
      title: `行運${top.transitPlanet.name} ${top.type.glyph} 本命${top.natalPlanet.name}`,
      source: `容許 ${top.orb.toFixed(1)}° · ${top.applying ? '入相' : '出相'}`,
      note: `今日天上的${top.transitPlanet.name}（${top.transitPlanet.sign.name}）與你本命${top.natalPlanet.name}形成${top.type.name}，${tone}`,
    });
  }

  const moonPt = skyPlanets.find((p) => p.id === 'moon');
  if (moonPt) {
    themes.push({
      title: `行運月亮行經「${moonPt.sign.name}」`,
      source: getMoonPhaseName(phaseAngle).split('·')[0].trim(),
      note: `當日集體情緒底色帶有${moonPt.sign.elementName}象・${moonPt.sign.modalityName}氣質（月面照度 ${Math.round(illum.phase_fraction * 100)}%），適合順著這股節奏照顧內心感受。`,
    });
  }

  const daySeed = (y || 2026) * 372 + (m || 1) * 31 + (d || 1);
  const reflectionLine = DAILY_CONTEMPLATIONS[daySeed % DAILY_CONTEMPLATIONS.length];

  return {
    dateStr,
    targetDate,
    skyPlanets,
    skyAspects: skyAspects.slice(0, 12),
    moonPhase: {
      angle: Number(phaseAngle.toFixed(1)),
      name: getMoonPhaseName(phaseAngle),
      illuminationPercent: Math.round(illum.phase_fraction * 100),
    },
    retrogradePlanets,
    transitToNatal: transitToNatal.slice(0, 14),
    natalWestern,
    ziwei,
    dailyPalaceName,
    monthlyPalaceName,
    yearlyPalaceName,
    themes,
    reflectionLine,
  };
}

/**
 * Computes Zi Wei decadal timeline + real astronomical Jupiter/Saturn/Uranus milestones (ages 0..80).
 */
export function computeLifeTimeline(
  profile: BirthProfile,
  settings: CalculationSettings
): LifeTimelineResult {
  const birthYear = Number(profile.birthDate.slice(0, 4)) || 1996;
  const ziwei = computeZiWeiChart(profile, settings.ziwei, new Date());
  const western = computeWesternChart(profile, settings.western);

  const decadals = ziwei.palaces
    .map((p) => ({
      palaceIndex: p.index,
      palaceName: p.name,
      heavenlyStem: p.heavenlyStem,
      earthlyBranch: p.earthlyBranch,
      ageStart: p.decadalRange[0],
      ageEnd: p.decadalRange[1],
      yearStart: birthYear + Math.max(0, p.decadalRange[0] - 1),
      yearEnd: birthYear + Math.max(0, p.decadalRange[1] - 1),
      majorStars: p.majorStars.map((s) => s.name),
    }))
    .sort((a, b) => a.ageStart - b.ageStart);

  // Real astronomical cycle detection by sampling natal Jupiter/Saturn/Uranus returns & oppositions
  const natalJupiter = western.planets.find((p) => p.id === 'jupiter')?.longitude ?? 0;
  const natalSaturn = western.planets.find((p) => p.id === 'saturn')?.longitude ?? 0;
  const natalUranus = western.planets.find((p) => p.id === 'uranus')?.longitude ?? 0;

  const westernCycles: PlanetaryCycleMilestone[] = [];
  const seenBuckets = new Set<string>();

  for (let age = 6; age <= 78; age++) {
    const sampleYear = birthYear + age;
    const sampleDate = new Date(Date.UTC(sampleYear, 5, 15, 12, 0, 0));

    const jupLon = getBodyLongitude(Astronomy.Body.Jupiter, sampleDate);
    const satLon = getBodyLongitude(Astronomy.Body.Saturn, sampleDate);
    const uraLon = getBodyLongitude(Astronomy.Body.Uranus, sampleDate);

    // Jupiter Return (~every 11.86 yrs)
    const jupDiff = Math.abs(angleDeltaSigned(jupLon, natalJupiter));
    const jupBucket = `jup-${Math.round(age / 10)}`;
    if (jupDiff < 16 && !seenBuckets.has(jupBucket) && age >= 10) {
      seenBuckets.add(jupBucket);
      westernCycles.push({
        id: `cycle-jup-${sampleYear}`,
        age,
        year: sampleYear,
        title: `木星回歸（約 ${age} 歲）`,
        planetName: '木星',
        planetGlyph: '♃',
        category: 'jupiter-return',
        description: '木星回到你出生時的黃道座標，象徵開啟新的十二年視野擴張、進修探索與信念更新循環。',
      });
    }

    // Saturn Opposition (~14–15, ~44–45, ~73–74)
    const satOppDiff = Math.abs(Math.abs(angleDeltaSigned(satLon, natalSaturn)) - 180);
    const satOppBucket = `sat-opp-${Math.round(age / 25)}`;
    if (satOppDiff < 9 && !seenBuckets.has(satOppBucket)) {
      seenBuckets.add(satOppBucket);
      westernCycles.push({
        id: `cycle-satopp-${sampleYear}`,
        age,
        year: sampleYear,
        title: `土星半回歸對分（約 ${age} 歲）`,
        planetName: '土星',
        planetGlyph: '♄',
        category: 'saturn-opposition',
        description: '土星行至本命土星正對面，常是檢視既有架構、承擔成果與調整人生責任分配的中期驗收點。',
      });
    }

    // Saturn Return (~29, ~59)
    const satRetDiff = Math.abs(angleDeltaSigned(satLon, natalSaturn));
    const satRetBucket = `sat-ret-${Math.round(age / 25)}`;
    if (satRetDiff < 9 && age >= 26 && !seenBuckets.has(satRetBucket)) {
      seenBuckets.add(satRetBucket);
      westernCycles.push({
        id: `cycle-satret-${sampleYear}`,
        age,
        year: sampleYear,
        title: `土星回歸（約 ${age} 歲）`,
        planetName: '土星',
        planetGlyph: '♄',
        category: 'saturn-return',
        description: '占星中最具份量的成年轉折週期之一——卸下不再合身的舊期待，確立真正屬於自己的長期根基與承諾。',
      });
    }

    // Uranus Opposition (~41–43)
    const uraOppDiff = Math.abs(Math.abs(angleDeltaSigned(uraLon, natalUranus)) - 180);
    if (uraOppDiff < 5 && age >= 38 && age <= 46 && !seenBuckets.has('ura-opp')) {
      seenBuckets.add('ura-opp');
      westernCycles.push({
        id: `cycle-uraopp-${sampleYear}`,
        age,
        year: sampleYear,
        title: `天王星對分（約 ${age} 歲）`,
        planetName: '天王星',
        planetGlyph: '♅',
        category: 'uranus-opposition',
        description: '常被稱為中年生涯覺醒週期，喚醒對自由、獨創性與真實活法的重新叩問，邀請打破過於僵化的日常慣性。',
      });
    }
  }

  westernCycles.sort((a, b) => a.age - b.age);

  return {
    birthYear,
    ziwei,
    western,
    decadals,
    westernCycles,
  };
}

// =========================================================================
// Stage 5: Deterministic 7-Day, 30-Day & Annual Transit Forecast Engine
// =========================================================================

export type ForecastRange = '7d' | '30d' | 'year';

export interface ForecastTransitPeak {
  id: string;
  date: string; // YYYY-MM-DD
  transitPlanet: PlanetPosition;
  natalPlanet: PlanetPosition;
  aspect: AspectDefinition;
  orb: number;
  note: string;
}

export interface ForecastLunarPeak {
  date: string;
  phase: '新月' | '滿月';
  signName: string;
  signGlyph: string;
  degree: string;
}

export interface ForecastRetrogradeSpan {
  planetId: PlanetId;
  planetName: string;
  planetGlyph: string;
  startDate: string;
  endDate: string;
}

export interface ForecastZiWeiPulse {
  date: string;
  label: string;
  palaceName: string;
  stemBranch: string;
}

export interface TransitForecastResult {
  range: ForecastRange;
  startDate: string;
  endDate: string;
  transitPeaks: ForecastTransitPeak[];
  lunarPeaks: ForecastLunarPeak[];
  retrogrades: ForecastRetrogradeSpan[];
  ziweiPulses: ForecastZiWeiPulse[];
}

function toIsoYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function computeTransitForecast(
  profile: BirthProfile,
  settings: CalculationSettings,
  baseDateStr: string,
  range: ForecastRange
): TransitForecastResult {
  const [by, bm, bd] = baseDateStr.split('-').map(Number);
  const startDt =
    range === 'year'
      ? new Date(by || new Date().getFullYear(), 0, 1, 12, 0, 0)
      : new Date(by || new Date().getFullYear(), (bm || 1) - 1, bd || 1, 12, 0, 0);

  const sampleDates: Date[] = [];
  if (range === '7d') {
    for (let i = 0; i < 7; i++) {
      const d = new Date(startDt.getTime());
      d.setDate(d.getDate() + i);
      sampleDates.push(d);
    }
  } else if (range === '30d') {
    for (let i = 0; i < 30; i += 2) {
      const d = new Date(startDt.getTime());
      d.setDate(d.getDate() + i);
      sampleDates.push(d);
    }
  } else {
    // Full year: 1st & 15th of each month (24 astronomical checkpoints)
    const yr = startDt.getFullYear();
    for (let m = 0; m < 12; m++) {
      sampleDates.push(new Date(yr, m, 1, 12, 0, 0));
      sampleDates.push(new Date(yr, m, 15, 12, 0, 0));
    }
  }

  const natalWestern = computeWesternChart(profile, settings.western);
  const natalCore = natalWestern.planets.filter((p) => p.id !== 'northNode');

  // Track best (minimum orb) hit per (transitPlanet, natalPlanet, aspect)
  const bestPeakMap = new Map<string, ForecastTransitPeak>();
  const lunarPeaks: ForecastLunarPeak[] = [];
  const retroMap = new Map<PlanetId, { name: string; glyph: string; dates: string[] }>();

  const maxOrb = range === '7d' ? 2.4 : range === '30d' ? 2.0 : 2.6;
  const skipTransitIds: PlanetId[] =
    range === 'year' ? ['moon', 'sun', 'mercury', 'northNode'] : ['moon', 'northNode'];

  let prevMoonPhase = -1;

  for (const dt of sampleDates) {
    const iso = toIsoYmd(dt);
    const sky = computeSkyPlanetsAtDate(dt);

    // 1. Retrogrades
    for (const p of sky) {
      if (p.id === 'sun' || p.id === 'moon' || p.id === 'northNode') continue;
      if (p.retrograde) {
        const entry = retroMap.get(p.id) ?? { name: p.name, glyph: p.glyph, dates: [] };
        entry.dates.push(iso);
        retroMap.set(p.id, entry);
      }
    }

    // 2. Lunar New/Full Moon peaks
    const phase = Astronomy.MoonPhase(dt);
    const moon = sky.find((p) => p.id === 'moon');
    if (moon) {
      const nearNew = phase < 18 || phase > 342;
      const nearFull = Math.abs(phase - 180) < 18;
      if ((nearNew || nearFull) && prevMoonPhase >= 0) {
        const kind: '新月' | '滿月' = nearNew ? '新月' : '滿月';
        const lastLunar = lunarPeaks[lunarPeaks.length - 1];
        if (!lastLunar || lastLunar.phase !== kind) {
          lunarPeaks.push({
            date: iso,
            phase: kind,
            signName: moon.sign.name,
            signGlyph: moon.sign.glyph,
            degree: moon.formattedDegree,
          });
        }
      }
    }
    prevMoonPhase = phase;

    // 3. Transit-to-Natal peaks
    for (const tp of sky) {
      if (skipTransitIds.includes(tp.id)) continue;
      for (const np of natalCore) {
        const sep = Math.abs(angleDeltaSigned(tp.longitude, np.longitude));
        for (const def of ASPECT_DEFINITIONS) {
          const orb = Math.abs(sep - def.angle);
          if (orb <= maxOrb) {
            const key = `${tp.id}-${np.id}-${def.id}`;
            const existing = bestPeakMap.get(key);
            if (!existing || orb < existing.orb) {
              bestPeakMap.set(key, {
                id: `${key}-${iso}`,
                date: iso,
                transitPlanet: tp,
                natalPlanet: np,
                aspect: def,
                orb: Number(orb.toFixed(2)),
                note:
                  def.harmony === 'soft'
                    ? `行運${tp.name}與本命${np.name}形成流暢${def.name}，適合順勢展開對話、整理靈感或推進計畫。`
                    : def.harmony === 'hard'
                      ? `行運${tp.name}觸動本命${np.name}形成張力${def.name}，提醒放慢步調、看見界線與內在真正需求。`
                      : `行運${tp.name}與本命${np.name}精準${def.name}，能量高度集中，適合作為此階段的核心焦點。`,
              });
            }
            break;
          }
        }
      }
    }
  }

  const transitPeaks = Array.from(bestPeakMap.values())
    .sort((a, b) => a.date.localeCompare(b.date) || a.orb - b.orb)
    .slice(0, range === '7d' ? 10 : range === '30d' ? 14 : 18);

  const retrogrades: ForecastRetrogradeSpan[] = Array.from(retroMap.entries()).map(
    ([planetId, info]) => ({
      planetId,
      planetName: info.name,
      planetGlyph: info.glyph,
      startDate: info.dates[0],
      endDate: info.dates[info.dates.length - 1],
    })
  );

  // 4. Zi Wei flow snapshots (daily for 7d, weekly for 30d, monthly for year)
  const ziweiPulses: ForecastZiWeiPulse[] = [];
  const zwSampleIndices =
    range === '7d'
      ? sampleDates.map((_, i) => i)
      : range === '30d'
        ? [0, 3, 7, 11, 14].filter((i) => i < sampleDates.length)
        : Array.from({ length: 12 }, (_, m) => m * 2).filter((i) => i < sampleDates.length);

  for (const idx of zwSampleIndices) {
    const dt = sampleDates[idx];
    const zw = computeZiWeiChart(profile, settings.ziwei, dt);
    const scopeInfo = range === 'year' ? zw.horoscope.monthly : zw.horoscope.daily;
    const palace = zw.palaces[scopeInfo.palaceIndex];
    ziweiPulses.push({
      date: toIsoYmd(dt),
      label: range === 'year' ? `${dt.getMonth() + 1} 月流月` : `流日`,
      palaceName: palace ? `${palace.name.endsWith('宮') ? palace.name : `${palace.name}宮`}` : '命宮',
      stemBranch: `${scopeInfo.heavenlyStem}${scopeInfo.earthlyBranch}`,
    });
  }

  return {
    range,
    startDate: toIsoYmd(sampleDates[0]),
    endDate: toIsoYmd(sampleDates[sampleDates.length - 1]),
    transitPeaks,
    lunarPeaks: lunarPeaks.slice(0, range === 'year' ? 12 : 4),
    retrogrades,
    ziweiPulses,
  };
}

