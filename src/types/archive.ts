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
  customGroup?: string;
  isFavorite?: boolean;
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
  | 'today'
  | 'roster'
  | 'synastry'
  | 'timeline'
  | 'convergence'
  | 'codex'
  | 'glossary'
  | 'design-system'
  | 'settings';

// =========================================================================
// Phase 2 Persistent Entities
// =========================================================================

export type JournalAlignment = 'aligned' | 'partial' | 'not-aligned' | 'unsure';

export interface JournalEntry {
  id: string;
  profileId: string;
  date: string; // YYYY-MM-DD
  mood: string;
  summary: string;
  alignment: JournalAlignment;
  createdAt: string;
  updatedAt: string;
}

export type LifeEventCategory =
  | '學業'
  | '職涯'
  | '關係'
  | '旅行'
  | '創作'
  | '轉折'
  | '生活';

export interface LifeEvent {
  id: string;
  profileId: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: LifeEventCategory;
  mood?: string;
  decision?: string;
  notes?: string;
  createdAt: string;
}

export interface RelationshipTimelineEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  notes?: string;
}

export interface SavedSynastry {
  id: string;
  profileAId: string;
  profileBId: string;
  label: string;
  metDate?: string;
  notes?: string;
  events: RelationshipTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface ConstellationLink {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  meaning: string;
}

export interface ConstellationState {
  /** Normalized 0..100 coordinates in the starfield canvas per profileId */
  positions: Record<string, { x: number; y: number }>;
  links: ConstellationLink[];
}

export interface ArchiveExportPayload {
  schemaVersion: 1 | 2;
  exportedAt: string;
  app: 'Astral Archive';
  profiles: BirthProfile[];
  activeProfileId: string | null;
  settings: CalculationSettings;
  journalEntries?: JournalEntry[];
  lifeEvents?: LifeEvent[];
  savedSynastries?: SavedSynastry[];
  constellation?: ConstellationState;
}
