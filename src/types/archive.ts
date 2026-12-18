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
  /** Stage 3: Multiple star cluster memberships (e.g. ['家人', '樂團夥伴']) */
  groups?: string[];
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

export type ReadingDensity = 'overview' | 'pro' | 'immersive';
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
// Phase 2 & Stage 3 Persistent Entities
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
  | '求學'
  | '畢業'
  | '工作'
  | '轉職'
  | '入伍'
  | '旅行'
  | '搬家'
  | '認識重要的人'
  | '感情關係變化'
  | '其他自訂事件'
  // Legacy Phase 2 values preserved for full backward compatibility
  | '學業'
  | '職涯'
  | '關係'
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
  /** Stage 3: Related people from the Star Archive */
  relatedProfileIds?: string[];
  /** Stage 3: Separate personal observation note (never mixed with deterministic transits) */
  observationNote?: string;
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
  /** Stage 3: User-chosen link color and category */
  color?: string;
  category?: string;
}

export interface ConstellationState {
  /** Normalized 0..100 coordinates in the starfield canvas per profileId */
  positions: Record<string, { x: number; y: number }>;
  links: ConstellationLink[];
  /** Stage 3: User-created custom star cluster names */
  customGroups?: string[];
  /** Stage 5: Private user notes keyed by `${profileId}:${targetKey}` */
  customNotes?: Record<string, string>;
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
