import * as Astronomy from 'astronomy-engine';
import type {
  BirthProfile,
  WesternHouseSystem,
  WesternOrbPreset,
  WesternSettings,
} from '../types/archive';
import { resolveBirthInstant, type ResolvedBirthInstant } from './timezone';

export type ZodiacElement = 'fire' | 'earth' | 'air' | 'water';
export type ZodiacModality = 'cardinal' | 'fixed' | 'mutable';

export interface ZodiacSignInfo {
  index: number; // 0 = Aries .. 11 = Pisces
  id: string;
  name: string;
  latin: string;
  glyph: string;
  element: ZodiacElement;
  elementName: string;
  modality: ZodiacModality;
  modalityName: string;
}

export const ZODIAC_SIGNS: ZodiacSignInfo[] = [
  { index: 0, id: 'aries', name: '牡羊座', latin: 'Aries', glyph: '♈\uFE0E', element: 'fire', elementName: '火', modality: 'cardinal', modalityName: '開創' },
  { index: 1, id: 'taurus', name: '金牛座', latin: 'Taurus', glyph: '♉\uFE0E', element: 'earth', elementName: '土', modality: 'fixed', modalityName: '固定' },
  { index: 2, id: 'gemini', name: '雙子座', latin: 'Gemini', glyph: '♊\uFE0E', element: 'air', elementName: '風', modality: 'mutable', modalityName: '變動' },
  { index: 3, id: 'cancer', name: '巨蟹座', latin: 'Cancer', glyph: '♋\uFE0E', element: 'water', elementName: '水', modality: 'cardinal', modalityName: '開創' },
  { index: 4, id: 'leo', name: '獅子座', latin: 'Leo', glyph: '♌\uFE0E', element: 'fire', elementName: '火', modality: 'fixed', modalityName: '固定' },
  { index: 5, id: 'virgo', name: '處女座', latin: 'Virgo', glyph: '♍\uFE0E', element: 'earth', elementName: '土', modality: 'mutable', modalityName: '變動' },
  { index: 6, id: 'libra', name: '天秤座', latin: 'Libra', glyph: '♎\uFE0E', element: 'air', elementName: '風', modality: 'cardinal', modalityName: '開創' },
  { index: 7, id: 'scorpio', name: '天蠍座', latin: 'Scorpio', glyph: '♏\uFE0E', element: 'water', elementName: '水', modality: 'fixed', modalityName: '固定' },
  { index: 8, id: 'sagittarius', name: '射手座', latin: 'Sagittarius', glyph: '♐\uFE0E', element: 'fire', elementName: '火', modality: 'mutable', modalityName: '變動' },
  { index: 9, id: 'capricorn', name: '摩羯座', latin: 'Capricorn', glyph: '♑\uFE0E', element: 'earth', elementName: '土', modality: 'cardinal', modalityName: '開創' },
  { index: 10, id: 'aquarius', name: '水瓶座', latin: 'Aquarius', glyph: '♒\uFE0E', element: 'air', elementName: '風', modality: 'fixed', modalityName: '固定' },
  { index: 11, id: 'pisces', name: '雙魚座', latin: 'Pisces', glyph: '♓\uFE0E', element: 'water', elementName: '水', modality: 'mutable', modalityName: '變動' },
];

export type PlanetId =
  | 'sun'
  | 'moon'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'pluto'
  | 'northNode';

export interface PlanetPosition {
  id: PlanetId;
  name: string;
  englishName: string;
  glyph: string;
  longitude: number; // 0..360 tropical ecliptic longitude
  signIndex: number;
  sign: ZodiacSignInfo;
  degreeInSign: number; // 0..30
  formattedDegree: string; // e.g. 27°20'
  speedDegPerDay: number;
  retrograde: boolean;
  house: number | null; // 1..12 or null if timeUnknown
  isOuter: boolean;
}

export interface HouseCusp {
  house: number; // 1..12
  longitude: number;
  sign: ZodiacSignInfo;
  degreeInSign: number;
  formattedDegree: string;
}

export type AspectTypeId = 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition';

export interface AspectDefinition {
  id: AspectTypeId;
  name: string;
  englishName: string;
  glyph: string;
  angle: number;
  harmony: 'fusion' | 'soft' | 'hard';
  defaultOrb: number;
}

export const ASPECT_DEFINITIONS: AspectDefinition[] = [
  { id: 'conjunction', name: '合相', englishName: 'Conjunction', glyph: '☌', angle: 0, harmony: 'fusion', defaultOrb: 8 },
  { id: 'sextile', name: '六分相', englishName: 'Sextile', glyph: '⚹', angle: 60, harmony: 'soft', defaultOrb: 5 },
  { id: 'square', name: '四分相', englishName: 'Square', glyph: '□', angle: 90, harmony: 'hard', defaultOrb: 7 },
  { id: 'trine', name: '三分相', englishName: 'Trine', glyph: '△', angle: 120, harmony: 'soft', defaultOrb: 7 },
  { id: 'opposition', name: '對分相', englishName: 'Opposition', glyph: '☍', angle: 180, harmony: 'hard', defaultOrb: 8 },
];

export interface ChartAspect {
  id: string;
  planetA: PlanetId;
  planetB: PlanetId;
  planetAName: string;
  planetBName: string;
  type: AspectDefinition;
  exactAngle: number; // actual separation 0..180
  orb: number; // deviation from exact aspect angle
  applying: boolean;
}

export interface WesternChartResult {
  profile: BirthProfile;
  instant: ResolvedBirthInstant;
  timeUnknown: boolean;
  houseSystemUsed: WesternHouseSystem;
  houseSystemLabel: string;
  fallbackNotice?: string;
  ruleSummary: string;
  planets: PlanetPosition[];
  ascendant: { longitude: number; sign: ZodiacSignInfo; degreeInSign: number; formattedDegree: string } | null;
  descendant: { longitude: number; sign: ZodiacSignInfo; degreeInSign: number; formattedDegree: string } | null;
  midheaven: { longitude: number; sign: ZodiacSignInfo; degreeInSign: number; formattedDegree: string } | null;
  imumCoeli: { longitude: number; sign: ZodiacSignInfo; degreeInSign: number; formattedDegree: string } | null;
  houses: HouseCusp[];
  aspects: ChartAspect[];
  elements: Record<ZodiacElement, { count: number; percent: number; planets: PlanetId[] }>;
  modalities: Record<ZodiacModality, { count: number; percent: number; planets: PlanetId[] }>;
  moonPhase: {
    angle: number;
    name: string;
    illuminationPercent: number;
  };
}

export interface CurrentSkySnapshot {
  timestamp: Date;
  sunSign: ZodiacSignInfo;
  sunDegree: string;
  moonSign: ZodiacSignInfo;
  moonDegree: string;
  moonPhaseAngle: number;
  moonPhaseName: string;
  moonIllumination: number;
  retrogradePlanets: Array<{ id: PlanetId; name: string; glyph: string }>;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function norm360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function formatDegMin(degInSign: number): string {
  const totalMinutes = Math.round(degInSign * 60);
  const d = Math.floor(totalMinutes / 60) % 30;
  const m = totalMinutes % 60;
  return `${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}′`;
}

export function longitudeToSignPoint(longitude: number) {
  const lon = norm360(longitude);
  const signIndex = Math.floor(lon / 30) % 12;
  const degreeInSign = lon - signIndex * 30;
  return {
    longitude: lon,
    signIndex,
    sign: ZODIAC_SIGNS[signIndex],
    degreeInSign,
    formattedDegree: formatDegMin(degreeInSign),
  };
}

function getPlanetEclipticLongitude(body: Astronomy.Body, date: Date): number {
  if (body === Astronomy.Body.Sun) {
    return norm360(Astronomy.SunPosition(date).elon);
  }
  if (body === Astronomy.Body.Moon) {
    return norm360(Astronomy.EclipticGeoMoon(date).lon);
  }
  const vec = Astronomy.GeoVector(body, date, true);
  return norm360(Astronomy.Ecliptic(vec).elon);
}

/**
 * Mean Lunar North Node (Meeus Astronomical Algorithms, Ch. 47)
 * Returns tropical ecliptic longitude in degrees [0, 360).
 */
function getMeanNorthNodeLongitude(date: Date): number {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;
  const omega =
    125.04452 -
    1934.136261 * T +
    0.0020708 * T * T +
    (T * T * T) / 450000.0;
  return norm360(omega);
}

function angleDeltaSigned(lonB: number, lonA: number): number {
  let diff = norm360(lonB) - norm360(lonA);
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

function eclipticLonFromRA(raDeg: number, epsDeg: number): number {
  const ra = norm360(raDeg) * DEG2RAD;
  const eps = epsDeg * DEG2RAD;
  return norm360(Math.atan2(Math.sin(ra), Math.cos(ra) * Math.cos(eps)) * RAD2DEG);
}

/**
 * Computes exact Ascendant, Midheaven, and 12 House Cusps using true obliquity and GMST.
 */
function computeAnglesAndHouses(
  date: Date,
  lat: number,
  lng: number,
  requestedSystem: WesternHouseSystem
): {
  asc: number;
  mc: number;
  cusps: number[];
  usedSystem: WesternHouseSystem;
  fallbackNotice?: string;
} {
  const astroTime = Astronomy.MakeTime(date);
  const gmstHours = Astronomy.SiderealTime(astroTime);
  const ramc = norm360(gmstHours * 15 + lng);
  const eps = Astronomy.e_tilt(astroTime).tobl;

  const ramcRad = ramc * DEG2RAD;
  const epsRad = eps * DEG2RAD;
  const latRad = lat * DEG2RAD;

  // Midheaven (MC)
  const mc = norm360(
    Math.atan2(Math.sin(ramcRad), Math.cos(ramcRad) * Math.cos(epsRad)) * RAD2DEG
  );

  // Ascendant (ASC)
  const asc = norm360(
    Math.atan2(
      Math.cos(ramcRad),
      -(Math.sin(epsRad) * Math.tan(latRad) + Math.cos(epsRad) * Math.sin(ramcRad))
    ) * RAD2DEG
  );

  const ic = norm360(mc + 180);
  const dsc = norm360(asc + 180);

  let usedSystem: WesternHouseSystem = requestedSystem;
  let fallbackNotice: string | undefined;

  if (requestedSystem === 'placidus' && Math.abs(lat) >= 66.0) {
    usedSystem = 'porphyry';
    fallbackNotice = '出生地點位於極圈高緯度區域，普拉西德制無解，已自動切換為波菲利制（Porphyry）。';
  }

  if (usedSystem === 'whole-sign') {
    const ascSignStart = Math.floor(asc / 30) * 30;
    const cusps = Array.from({ length: 12 }, (_, i) => norm360(ascSignStart + i * 30));
    return { asc, mc, cusps, usedSystem, fallbackNotice };
  }

  if (usedSystem === 'equal') {
    const cusps = Array.from({ length: 12 }, (_, i) => norm360(asc + i * 30));
    return { asc, mc, cusps, usedSystem, fallbackNotice };
  }

  if (usedSystem === 'porphyry') {
    const arcAscToIc = norm360(ic - asc);
    const arcIcToDsc = norm360(dsc - ic);
    const cusps = new Array<number>(12);
    cusps[0] = asc;
    cusps[1] = norm360(asc + arcAscToIc / 3);
    cusps[2] = norm360(asc + (2 * arcAscToIc) / 3);
    cusps[3] = ic;
    cusps[4] = norm360(ic + arcIcToDsc / 3);
    cusps[5] = norm360(ic + (2 * arcIcToDsc) / 3);
    for (let i = 0; i < 6; i++) {
      cusps[i + 6] = norm360(cusps[i] + 180);
    }
    return { asc, mc, cusps, usedSystem, fallbackNotice };
  }

  // Placidus iterative semi-arc calculation
  const solvePlacidusDiurnal = (fraction: number): number => {
    let ra = norm360(ramc + fraction * 90);
    for (let iter = 0; iter < 24; iter++) {
      const lon = eclipticLonFromRA(ra, eps);
      const dec = Math.asin(Math.sin(epsRad) * Math.sin(lon * DEG2RAD));
      const arg = Math.max(-0.999999, Math.min(0.999999, -Math.tan(latRad) * Math.tan(dec)));
      const dsa = Math.acos(arg) * RAD2DEG; // diurnal semi-arc in degrees
      const nextRa = norm360(ramc + fraction * dsa);
      if (Math.abs(angleDeltaSigned(nextRa, ra)) < 1e-6) {
        ra = nextRa;
        break;
      }
      ra = nextRa;
    }
    return eclipticLonFromRA(ra, eps);
  };

  const solvePlacidusNocturnal = (fractionBeforeIc: number): number => {
    let ra = norm360(ramc + 180 - fractionBeforeIc * 90);
    for (let iter = 0; iter < 24; iter++) {
      const lon = eclipticLonFromRA(ra, eps);
      const dec = Math.asin(Math.sin(epsRad) * Math.sin(lon * DEG2RAD));
      const arg = Math.max(-0.999999, Math.min(0.999999, -Math.tan(latRad) * Math.tan(dec)));
      const dsa = Math.acos(arg) * RAD2DEG;
      const nsa = 180 - dsa; // nocturnal semi-arc in degrees
      const nextRa = norm360(ramc + 180 - fractionBeforeIc * nsa);
      if (Math.abs(angleDeltaSigned(nextRa, ra)) < 1e-6) {
        ra = nextRa;
        break;
      }
      ra = nextRa;
    }
    return eclipticLonFromRA(ra, eps);
  };

  const h11 = solvePlacidusDiurnal(1 / 3);
  const h12 = solvePlacidusDiurnal(2 / 3);
  const h2 = solvePlacidusNocturnal(2 / 3);
  const h3 = solvePlacidusNocturnal(1 / 3);

  const cusps = [
    asc,
    h2,
    h3,
    ic,
    norm360(h11 + 180),
    norm360(h12 + 180),
    dsc,
    norm360(h2 + 180),
    norm360(h3 + 180),
    mc,
    h11,
    h12,
  ];

  return { asc, mc, cusps, usedSystem, fallbackNotice };
}

function findHouseForLongitude(lon: number, cusps: number[]): number {
  const normLon = norm360(lon);
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    const span = norm360(end - start);
    const offset = norm360(normLon - start);
    if (offset >= 0 && offset < span) {
      return i + 1;
    }
  }
  return 1;
}

export function getMoonPhaseName(phaseAngle: number): string {
  const a = norm360(phaseAngle);
  if (a < 22.5 || a >= 337.5) return '新月 · New Moon';
  if (a < 67.5) return '眉月 · Waxing Crescent';
  if (a < 112.5) return '上弦月 · First Quarter';
  if (a < 157.5) return '盈凸月 · Waxing Gibbous';
  if (a < 202.5) return '滿月 · Full Moon';
  if (a < 247.5) return '虧凸月 · Waning Gibbous';
  if (a < 292.5) return '下弦月 · Last Quarter';
  return '殘月 · Waning Crescent';
}

const PLANET_CATALOG: Array<{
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

const HOUSE_SYSTEM_LABELS: Record<WesternHouseSystem, string> = {
  placidus: '普拉西德制 (Placidus)',
  'whole-sign': '整宮制 (Whole Sign)',
  equal: '等宮制 (Equal House)',
  porphyry: '波菲利制 (Porphyry)',
};

const ORB_MULTIPLIER: Record<WesternOrbPreset, number> = {
  tight: 0.72,
  standard: 1.0,
  wide: 1.25,
};

const ORB_LABELS: Record<WesternOrbPreset, string> = {
  tight: '嚴謹容許度',
  standard: '標準容許度',
  wide: '寬鬆容許度',
};

export function computeWesternChart(
  profile: BirthProfile,
  settings: WesternSettings
): WesternChartResult {
  const instant = resolveBirthInstant(
    profile.birthDate,
    profile.birthTime,
    profile.birthPlace.timezone,
    profile.timeUnknown
  );

  const utcDate = instant.utcDate;
  const utcPlus1h = new Date(utcDate.getTime() + 3600 * 1000);

  let ascPoint: WesternChartResult['ascendant'] = null;
  let dscPoint: WesternChartResult['descendant'] = null;
  let mcPoint: WesternChartResult['midheaven'] = null;
  let icPoint: WesternChartResult['imumCoeli'] = null;
  let houses: HouseCusp[] = [];
  let usedSystem = settings.houseSystem;
  let fallbackNotice: string | undefined;

  if (!profile.timeUnknown) {
    const computed = computeAnglesAndHouses(
      utcDate,
      profile.birthPlace.lat,
      profile.birthPlace.lng,
      settings.houseSystem
    );
    usedSystem = computed.usedSystem;
    fallbackNotice = computed.fallbackNotice;
    ascPoint = longitudeToSignPoint(computed.asc);
    dscPoint = longitudeToSignPoint(norm360(computed.asc + 180));
    mcPoint = longitudeToSignPoint(computed.mc);
    icPoint = longitudeToSignPoint(norm360(computed.mc + 180));
    houses = computed.cusps.map((cuspLon, idx) => {
      const pt = longitudeToSignPoint(cuspLon);
      return {
        house: idx + 1,
        longitude: pt.longitude,
        sign: pt.sign,
        degreeInSign: pt.degreeInSign,
        formattedDegree: pt.formattedDegree,
      };
    });
  }

  const cuspLongitudes = houses.map((h) => h.longitude);

  const planets: PlanetPosition[] = PLANET_CATALOG.map((item) => {
    const lonNow = item.body
      ? getPlanetEclipticLongitude(item.body, utcDate)
      : getMeanNorthNodeLongitude(utcDate);
    const lonNext = item.body
      ? getPlanetEclipticLongitude(item.body, utcPlus1h)
      : getMeanNorthNodeLongitude(utcPlus1h);

    const speedDegPerDay = angleDeltaSigned(lonNext, lonNow) * 24;
    const pt = longitudeToSignPoint(lonNow);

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
      house: profile.timeUnknown ? null : findHouseForLongitude(pt.longitude, cuspLongitudes),
      isOuter: item.isOuter,
    };
  });

  // Compute Major Aspects
  const orbMult = ORB_MULTIPLIER[settings.orbPreset];
  const aspects: ChartAspect[] = [];

  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const pA = planets[i];
      const pB = planets[j];
      const rawSep = Math.abs(angleDeltaSigned(pB.longitude, pA.longitude));

      for (const def of ASPECT_DEFINITIONS) {
        const isLuminary = pA.id === 'sun' || pA.id === 'moon' || pB.id === 'sun' || pB.id === 'moon';
        const maxOrb = (def.defaultOrb + (isLuminary ? 1.5 : 0)) * orbMult;
        const orb = Math.abs(rawSep - def.angle);

        if (orb <= maxOrb) {
          // Check applying vs separating using 1-hour future separation
          const nextA = norm360(pA.longitude + pA.speedDegPerDay / 24);
          const nextB = norm360(pB.longitude + pB.speedDegPerDay / 24);
          const nextSep = Math.abs(angleDeltaSigned(nextB, nextA));
          const nextOrb = Math.abs(nextSep - def.angle);

          aspects.push({
            id: `${pA.id}-${pB.id}-${def.id}`,
            planetA: pA.id,
            planetB: pB.id,
            planetAName: pA.name,
            planetBName: pB.name,
            type: def,
            exactAngle: Number(rawSep.toFixed(2)),
            orb: Number(orb.toFixed(2)),
            applying: nextOrb < orb,
          });
          break;
        }
      }
    }
  }

  aspects.sort((a, b) => a.orb - b.orb);

  // Elements & Modalities distribution (10 classical + modern planets, excluding North Node)
  const corePlanets = planets.filter((p) => p.id !== 'northNode');
  const elements: WesternChartResult['elements'] = {
    fire: { count: 0, percent: 0, planets: [] },
    earth: { count: 0, percent: 0, planets: [] },
    air: { count: 0, percent: 0, planets: [] },
    water: { count: 0, percent: 0, planets: [] },
  };
  const modalities: WesternChartResult['modalities'] = {
    cardinal: { count: 0, percent: 0, planets: [] },
    fixed: { count: 0, percent: 0, planets: [] },
    mutable: { count: 0, percent: 0, planets: [] },
  };

  for (const p of corePlanets) {
    elements[p.sign.element].count += 1;
    elements[p.sign.element].planets.push(p.id);
    modalities[p.sign.modality].count += 1;
    modalities[p.sign.modality].planets.push(p.id);
  }
  const totalCount = corePlanets.length || 1;
  (Object.keys(elements) as ZodiacElement[]).forEach((k) => {
    elements[k].percent = Math.round((elements[k].count / totalCount) * 100);
  });
  (Object.keys(modalities) as ZodiacModality[]).forEach((k) => {
    modalities[k].percent = Math.round((modalities[k].count / totalCount) * 100);
  });

  // Natal Moon phase
  const phaseAngle = Astronomy.MoonPhase(utcDate);
  const illum = Astronomy.Illumination(Astronomy.Body.Moon, utcDate);

  const houseLabel = profile.timeUnknown
    ? '時間不明（未排宮位與四軸）'
    : HOUSE_SYSTEM_LABELS[usedSystem];

  return {
    profile,
    instant,
    timeUnknown: profile.timeUnknown,
    houseSystemUsed: usedSystem,
    houseSystemLabel: houseLabel,
    fallbackNotice,
    ruleSummary: `回歸黃道 (Tropical) · ${houseLabel} · ${ORB_LABELS[settings.orbPreset]}`,
    planets,
    ascendant: ascPoint,
    descendant: dscPoint,
    midheaven: mcPoint,
    imumCoeli: icPoint,
    houses,
    aspects,
    elements,
    modalities,
    moonPhase: {
      angle: Number(phaseAngle.toFixed(1)),
      name: getMoonPhaseName(phaseAngle),
      illuminationPercent: Math.round(illum.phase_fraction * 100),
    },
  };
}

/**
 * Computes real-time sky ephemeris snapshot for the Observatory top status bar.
 */
export function computeCurrentSky(date: Date = new Date()): CurrentSkySnapshot {
  const next = new Date(date.getTime() + 3600 * 1000);
  const sunPt = longitudeToSignPoint(getPlanetEclipticLongitude(Astronomy.Body.Sun, date));
  const moonPt = longitudeToSignPoint(getPlanetEclipticLongitude(Astronomy.Body.Moon, date));
  const moonPhaseAngle = Astronomy.MoonPhase(date);
  const illum = Astronomy.Illumination(Astronomy.Body.Moon, date);

  const retrogradePlanets: CurrentSkySnapshot['retrogradePlanets'] = [];
  for (const item of PLANET_CATALOG) {
    if (!item.body || item.id === 'sun' || item.id === 'moon') continue;
    const lon0 = getPlanetEclipticLongitude(item.body, date);
    const lon1 = getPlanetEclipticLongitude(item.body, next);
    if (angleDeltaSigned(lon1, lon0) < 0) {
      retrogradePlanets.push({ id: item.id, name: item.name, glyph: item.glyph });
    }
  }

  return {
    timestamp: date,
    sunSign: sunPt.sign,
    sunDegree: sunPt.formattedDegree,
    moonSign: moonPt.sign,
    moonDegree: moonPt.formattedDegree,
    moonPhaseAngle,
    moonPhaseName: getMoonPhaseName(moonPhaseAngle),
    moonIllumination: Math.round(illum.phase_fraction * 100),
    retrogradePlanets,
  };
}
