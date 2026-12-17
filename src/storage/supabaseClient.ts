import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const RUNTIME_CONFIG_KEY = 'astral_archive.v2.supabaseRuntimeConfig';

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'runtime';
}

/**
 * Safety check: blocks accidental use of Supabase secret/service_role keys in frontend.
 * Only publishable / anon keys are allowed in the browser because PostgreSQL RLS enforces isolation.
 */
export function validatePublicSupabaseKey(key: string): { ok: boolean; reason?: string } {
  const trimmed = key.trim();
  if (!trimmed) {
    return { ok: false, reason: '請輸入公開金鑰（anon public / publishable key）。' };
  }
  if (trimmed.startsWith('sb_secret_')) {
    return {
      ok: false,
      reason: '偵測到 sb_secret_ 管理金鑰！基於資料安全規範，前端禁止使用管理金鑰，請改貼 publishable / anon public 金鑰。',
    };
  }
  // Inspect JWT payload if key is a legacy JWT-format Supabase key
  const parts = trimmed.split('.');
  if (parts.length === 3) {
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const payload = JSON.parse(atob(padded)) as { role?: string };
      if (payload.role === 'service_role') {
        return {
          ok: false,
          reason: '偵測到 service_role 管理金鑰！請勿將管理金鑰暴露於前端，請改用 anon public 金鑰。',
        };
      }
    } catch {
      // Non-JSON payload; allow non-secret publishable formats
    }
  }
  return { ok: true };
}

export function validateSupabaseUrl(url: string): { ok: boolean; reason?: string } {
  const trimmed = url.trim();
  if (!trimmed) return { ok: false, reason: '請輸入 Supabase Project URL。' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return { ok: false, reason: 'Project URL 必須使用 HTTPS 加密連線。' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: '網址格式無效，範例：https://your-project.supabase.co' };
  }
}

export function getActiveSupabaseConfig(): SupabasePublicConfig | null {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

  if (envUrl && envKey && validateSupabaseUrl(envUrl).ok && validatePublicSupabaseKey(envKey).ok) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  try {
    const raw = window.localStorage.getItem(RUNTIME_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url?: string; anonKey?: string };
    if (
      parsed.url &&
      parsed.anonKey &&
      validateSupabaseUrl(parsed.url).ok &&
      validatePublicSupabaseKey(parsed.anonKey).ok
    ) {
      return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim(), source: 'runtime' };
    }
  } catch {
    return null;
  }

  return null;
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseClient(): SupabaseClient | null {
  const config = getActiveSupabaseConfig();
  if (!config) {
    cachedClient = null;
    cachedSignature = '';
    return null;
  }
  const sig = `${config.url}|${config.anonKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }

  cachedClient = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'astral_archive.supabase.auth',
    },
  });
  cachedSignature = sig;
  return cachedClient;
}

export function saveRuntimeSupabaseConfig(url: string, anonKey: string): void {
  const urlCheck = validateSupabaseUrl(url);
  if (!urlCheck.ok) throw new Error(urlCheck.reason);
  const keyCheck = validatePublicSupabaseKey(anonKey);
  if (!keyCheck.ok) throw new Error(keyCheck.reason);

  window.localStorage.setItem(
    RUNTIME_CONFIG_KEY,
    JSON.stringify({ url: url.trim().replace(/\/$/, ''), anonKey: anonKey.trim() })
  );
  cachedClient = null;
  cachedSignature = '';
}

export function clearRuntimeSupabaseConfig(): void {
  window.localStorage.removeItem(RUNTIME_CONFIG_KEY);
  cachedClient = null;
  cachedSignature = '';
}

/**
 * Returns the exact static deployment callback URL safe for GitHub Pages subpath hosting.
 */
export function getAuthRedirectUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}
