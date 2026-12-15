import { DEFAULT_BIRTH_PLACE, PRESET_CITIES } from '../data/cities';
import type {
  ArchiveExportPayload,
  BirthProfile,
  CalculationSettings,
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
    relationTag: '範例檔案',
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
    relationTag: '範例檔案',
    notes: '秋夜生於港都，可對照夜間星盤與不同四化格局。',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

/**
 * Storage abstraction interface designed so Phase 2 can swap in
 * Supabase (Auth + PostgreSQL + RLS) without touching UI or chart engines.
 */
export interface ArchiveStorageProvider {
  readonly mode: 'local' | 'supabase';
  loadProfiles(): BirthProfile[];
  saveProfiles(profiles: BirthProfile[]): void;
  loadActiveProfileId(): string | null;
  saveActiveProfileId(id: string | null): void;
  loadSettings(): CalculationSettings;
  saveSettings(settings: CalculationSettings): void;
  exportJson(): string;
  importJson(raw: string): { profiles: BirthProfile[]; activeProfileId: string | null; settings: CalculationSettings };
  clearAll(): void;
}

const KEYS = {
  profiles: 'astral_archive.v1.profiles',
  activeId: 'astral_archive.v1.activeProfileId',
  settings: 'astral_archive.v1.settings',
};

export class LocalArchiveStorage implements ArchiveStorageProvider {
  readonly mode = 'local' as const;

  loadProfiles(): BirthProfile[] {
    try {
      const raw = window.localStorage.getItem(KEYS.profiles);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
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

  exportJson(): string {
    const payload: ArchiveExportPayload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      app: 'Astral Archive',
      profiles: this.loadProfiles(),
      activeProfileId: this.loadActiveProfileId(),
      settings: this.loadSettings(),
    };
    return JSON.stringify(payload, null, 2);
  }

  importJson(raw: string) {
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

    this.saveProfiles(profiles);
    this.saveActiveProfileId(activeProfileId);
    this.saveSettings(settings);

    return { profiles, activeProfileId, settings };
  }

  clearAll(): void {
    window.localStorage.removeItem(KEYS.profiles);
    window.localStorage.removeItem(KEYS.activeId);
    window.localStorage.removeItem(KEYS.settings);
  }
}

export const archiveStorage: ArchiveStorageProvider = new LocalArchiveStorage();
