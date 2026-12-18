import { DEFAULT_BIRTH_PLACE, PRESET_CITIES } from '../data/cities';
import type {
  ArchiveExportPayload,
  BirthProfile,
  CalculationSettings,
  ConstellationState,
  JournalEntry,
  LifeEvent,
  SavedSynastry,
} from '../types/archive';

export const DEFAULT_CALCULATION_SETTINGS: CalculationSettings = {
  ziwei: {
    algorithm: 'default',
    yearDivide: 'normal',
    dayDivide: 'forward',
    fixLeap: true,
  },
  western: {
    zodiac: 'tropical',
    houseSystem: 'placidus',
    orbPreset: 'standard',
    showOuterPlanets: true,
  },
};

export const SAMPLE_PROFILES: BirthProfile[] = [
  {
    id: 'sample-observatory-1',
    name: '林星語',
    birthDate: '1996-05-18',
    birthTime: '08:15',
    timeUnknown: false,
    gender: 'female',
    birthPlace: DEFAULT_BIRTH_PLACE, // 台北
    avatarTint: '#D8BC86',
    relationTag: '本人檔案',
    customGroup: '核心星群',
    isFavorite: true,
    notes: '生於初夏清晨的台北，適合體驗紫微與回歸黃道雙盤對照。',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'sample-observatory-2',
    name: '陳觀瀾',
    birthDate: '1991-11-04',
    birthTime: '21:40',
    timeUnknown: false,
    gender: 'male',
    birthPlace: PRESET_CITIES.find((c) => c.name === '高雄') ?? DEFAULT_BIRTH_PLACE,
    avatarTint: '#8FA7C4',
    relationTag: '摯友',
    customGroup: '核心星群',
    isFavorite: true,
    notes: '秋夜生於港都，可對照夜間星盤與雙星交會合盤。',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'sample-observatory-3',
    name: '周映雪',
    birthDate: '1998-02-09',
    birthTime: '14:25',
    timeUnknown: false,
    gender: 'female',
    birthPlace: PRESET_CITIES.find((c) => c.name === '台中') ?? DEFAULT_BIRTH_PLACE,
    avatarTint: '#8DB19A',
    relationTag: '夥伴',
    customGroup: '共事夥伴',
    isFavorite: false,
    notes: '立春後午後生於台中，適合觀察風象與不同四化互動。',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export const EMPTY_CONSTELLATION: ConstellationState = {
  positions: {},
  links: [],
};

export interface ArchiveSnapshot {
  profiles: BirthProfile[];
  activeProfileId: string | null;
  settings: CalculationSettings;
  journalEntries: JournalEntry[];
  lifeEvents: LifeEvent[];
  savedSynastries: SavedSynastry[];
  constellation: ConstellationState;
}

/**
 * Storage abstraction interface designed so cloud sync (Supabase Auth + PostgreSQL + RLS)
 * can drop in without touching UI or deterministic calculation engines.
 */
export interface ArchiveStorageProvider {
  readonly mode: 'local' | 'supabase';
  loadProfiles(): BirthProfile[];
  saveProfiles(profiles: BirthProfile[]): void;
  loadActiveProfileId(): string | null;
  saveActiveProfileId(id: string | null): void;
  loadSettings(): CalculationSettings;
  saveSettings(settings: CalculationSettings): void;
  loadJournalEntries(): JournalEntry[];
  saveJournalEntries(entries: JournalEntry[]): void;
  loadLifeEvents(): LifeEvent[];
  saveLifeEvents(events: LifeEvent[]): void;
  loadSavedSynastries(): SavedSynastry[];
  saveSavedSynastries(items: SavedSynastry[]): void;
  loadConstellation(): ConstellationState;
  saveConstellation(state: ConstellationState): void;
  exportJson(): string;
  importJson(raw: string): ArchiveSnapshot;
  clearAll(): void;
}

const KEYS = {
  profiles: 'astral_archive.v1.profiles',
  activeId: 'astral_archive.v1.activeProfileId',
  settings: 'astral_archive.v1.settings',
  journal: 'astral_archive.v2.journalEntries',
  lifeEvents: 'astral_archive.v2.lifeEvents',
  synastries: 'astral_archive.v2.savedSynastries',
  constellation: 'astral_archive.v2.constellation',
};

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export class LocalArchiveStorage implements ArchiveStorageProvider {
  readonly mode = 'local' as const;

  loadProfiles(): BirthProfile[] {
    return readJsonArray<BirthProfile>(KEYS.profiles);
  }

  saveProfiles(profiles: BirthProfile[]): void {
    window.localStorage.setItem(KEYS.profiles, JSON.stringify(profiles));
  }

  loadActiveProfileId(): string | null {
    return window.localStorage.getItem(KEYS.activeId);
  }

  saveActiveProfileId(id: string | null): void {
    if (id) {
      window.localStorage.setItem(KEYS.activeId, id);
    } else {
      window.localStorage.removeItem(KEYS.activeId);
    }
  }

  loadSettings(): CalculationSettings {
    try {
      const raw = window.localStorage.getItem(KEYS.settings);
      if (!raw) return DEFAULT_CALCULATION_SETTINGS;
      const parsed = JSON.parse(raw);
      return {
        ziwei: { ...DEFAULT_CALCULATION_SETTINGS.ziwei, ...(parsed?.ziwei ?? {}) },
        western: { ...DEFAULT_CALCULATION_SETTINGS.western, ...(parsed?.western ?? {}) },
      };
    } catch {
      return DEFAULT_CALCULATION_SETTINGS;
    }
  }

  saveSettings(settings: CalculationSettings): void {
    window.localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  }

  loadJournalEntries(): JournalEntry[] {
    return readJsonArray<JournalEntry>(KEYS.journal);
  }

  saveJournalEntries(entries: JournalEntry[]): void {
    window.localStorage.setItem(KEYS.journal, JSON.stringify(entries));
  }

  loadLifeEvents(): LifeEvent[] {
    return readJsonArray<LifeEvent>(KEYS.lifeEvents);
  }

  saveLifeEvents(events: LifeEvent[]): void {
    window.localStorage.setItem(KEYS.lifeEvents, JSON.stringify(events));
  }

  loadSavedSynastries(): SavedSynastry[] {
    return readJsonArray<SavedSynastry>(KEYS.synastries);
  }

  saveSavedSynastries(items: SavedSynastry[]): void {
    window.localStorage.setItem(KEYS.synastries, JSON.stringify(items));
  }

  loadConstellation(): ConstellationState {
    try {
      const raw = window.localStorage.getItem(KEYS.constellation);
      if (!raw) return EMPTY_CONSTELLATION;
      const parsed = JSON.parse(raw);
      return {
        positions: parsed?.positions && typeof parsed.positions === 'object' ? parsed.positions : {},
        links: Array.isArray(parsed?.links) ? parsed.links : [],
        customGroups: Array.isArray(parsed?.customGroups) ? parsed.customGroups : undefined,
        customNotes:
          parsed?.customNotes && typeof parsed.customNotes === 'object'
            ? parsed.customNotes
            : undefined,
      };
    } catch {
      return EMPTY_CONSTELLATION;
    }
  }

  saveConstellation(state: ConstellationState): void {
    window.localStorage.setItem(KEYS.constellation, JSON.stringify(state));
  }

  exportJson(): string {
    const payload: ArchiveExportPayload = {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      app: 'Astral Archive',
      profiles: this.loadProfiles(),
      activeProfileId: this.loadActiveProfileId(),
      settings: this.loadSettings(),
      journalEntries: this.loadJournalEntries(),
      lifeEvents: this.loadLifeEvents(),
      savedSynastries: this.loadSavedSynastries(),
      constellation: this.loadConstellation(),
    };
    return JSON.stringify(payload, null, 2);
  }

  importJson(raw: string): ArchiveSnapshot {
    const parsed = JSON.parse(raw) as Partial<ArchiveExportPayload>;
    if (!parsed || parsed.app !== 'Astral Archive' || !Array.isArray(parsed.profiles)) {
      throw new Error('檔案格式不符，請選擇由「星籍 Astral Archive」匯出的 JSON 備份檔。');
    }
    const settings: CalculationSettings = {
      ziwei: { ...DEFAULT_CALCULATION_SETTINGS.ziwei, ...(parsed.settings?.ziwei ?? {}) },
      western: { ...DEFAULT_CALCULATION_SETTINGS.western, ...(parsed.settings?.western ?? {}) },
    };
    const profiles = parsed.profiles;
    const activeProfileId =
      parsed.activeProfileId && profiles.some((p) => p.id === parsed.activeProfileId)
        ? parsed.activeProfileId
        : profiles[0]?.id ?? null;

    const journalEntries = Array.isArray(parsed.journalEntries) ? parsed.journalEntries : [];
    const lifeEvents = Array.isArray(parsed.lifeEvents) ? parsed.lifeEvents : [];
    const savedSynastries = Array.isArray(parsed.savedSynastries) ? parsed.savedSynastries : [];
    const constellation: ConstellationState = {
      positions: parsed.constellation?.positions ?? {},
      links: Array.isArray(parsed.constellation?.links) ? parsed.constellation.links : [],
      customGroups: Array.isArray(parsed.constellation?.customGroups)
        ? parsed.constellation.customGroups
        : undefined,
      customNotes:
        parsed.constellation?.customNotes && typeof parsed.constellation.customNotes === 'object'
          ? parsed.constellation.customNotes
          : undefined,
    };

    this.saveProfiles(profiles);
    this.saveActiveProfileId(activeProfileId);
    this.saveSettings(settings);
    this.saveJournalEntries(journalEntries);
    this.saveLifeEvents(lifeEvents);
    this.saveSavedSynastries(savedSynastries);
    this.saveConstellation(constellation);

    return {
      profiles,
      activeProfileId,
      settings,
      journalEntries,
      lifeEvents,
      savedSynastries,
      constellation,
    };
  }

  clearAll(): void {
    Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
  }
}

export const archiveStorage: ArchiveStorageProvider = new LocalArchiveStorage();
