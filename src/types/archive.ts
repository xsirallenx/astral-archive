export type Gender = 'male' | 'female';

export interface BirthPlace {
  name: string;
  region?: string;
  country: string;
  lat: number;
  lng: number;
  timezone: string; // IANA timezone, e.g. 'Asia/Taipei'
}

export interface BirthProfile {
  id: string;
  name: string;
  birthDate: string; // YYYY-MM-DD (local wall date)
  birthTime: string; // HH:mm (local wall time, 24h)
  timeUnknown: boolean;
  gender: Gender;
  birthPlace: BirthPlace;
  avatarTint: string;
  relationTag?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type ZiWeiAlgorithm = 'default' | 'zhongzhou';
export type ZiWeiYearDivide = 'normal' | 'exact';
export type ZiWeiDayDivide = 'forward' | 'current';

export interface ZiWeiSettings {
  algorithm: ZiWeiAlgorithm;
  yearDivide: ZiWeiYearDivide;
  dayDivide: ZiWeiDayDivide;
  fixLeap: boolean;
}

export type WesternHouseSystem = 'placidus' | 'whole-sign' | 'equal' | 'porphyry';
export type WesternOrbPreset = 'standard' | 'tight' | 'wide';

export interface WesternSettings {
  zodiac: 'tropical';
  houseSystem: WesternHouseSystem;
  orbPreset: WesternOrbPreset;
  showOuterPlanets: boolean;
}

export interface CalculationSettings {
  ziwei: ZiWeiSettings;
  western: WesternSettings;
}

export type ReadingDensity = 'simple' | 'complete' | 'explore';
export type ChartViewMode = 'ziwei' | 'western' | 'split';

export type ActiveRoom =
  | 'chart'
  | 'glossary'
  | 'design-system'
  | 'settings'
  | 'today'
  | 'roster'
  | 'synastry'
  | 'timeline'
  | 'convergence'
  | 'codex';

export interface ArchiveExportPayload {
  schemaVersion: 1;
  exportedAt: string;
  app: 'Astral Archive';
  profiles: BirthProfile[];
  activeProfileId: string | null;
  settings: CalculationSettings;
}
