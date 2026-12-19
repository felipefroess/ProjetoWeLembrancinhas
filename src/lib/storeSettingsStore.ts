import fs from 'fs';
import path from 'path';
import { StoreSettings, DEFAULT_SETTINGS } from '@/types/storeSettings';
import { sql, isDbConfigured } from '@/server/db/client';
import { getSeedMeta, markSeedMeta } from '@/lib/seedMeta';
import { updateAllCustomProductsLeadTime } from '@/lib/productsStore';

export type { StoreSettings, TopBannerSettings } from '@/types/storeSettings';
export { DEFAULT_SETTINGS };

const SETTINGS_FILE = path.join(process.cwd(), 'src', 'data', 'store-settings.json');
const STATUS_FILE = path.join(process.cwd(), 'src', 'data', 'store-status.json');
const SETTINGS_ROW_ID = 'main';
const STATUS_ROW_ID = 'status';

let memoryFallbackSettings: StoreSettings | null = null;

export function isMaintenanceEnvActive(): boolean {
  const val = (process.env.MAINTENANCE_MODE || process.env.NEXT_PUBLIC_MAINTENANCE_MODE || '')
    .trim()
    .toLowerCase();
  return val === 'true' || val === '1';
}

function mergeSettings(raw: Partial<StoreSettings> | null | undefined): StoreSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    topBanner: {
      ...DEFAULT_SETTINGS.topBanner,
      ...(raw.topBanner || {}),
    },
    maintenance: {
      ...(DEFAULT_SETTINGS.maintenance || { enabled: false, message: '' }),
      ...(raw.maintenance || {}),
    },
  };
}

function readLocalSettings(): StoreSettings {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) {
      return DEFAULT_SETTINGS;
    }
    const raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
    return mergeSettings(JSON.parse(raw));
  } catch (error) {
    console.error('Erro ao ler configurações locais da loja:', error);
    return DEFAULT_SETTINGS;
  }
}

function writeLocalSettings(settings: StoreSettings): void {
  try {
    const dir = path.dirname(SETTINGS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
  } catch {
  }
}

function readLocalStatus(): { isOnline: boolean } {
  try {
    if (!fs.existsSync(STATUS_FILE)) {
      return { isOnline: true };
    }
    const raw = fs.readFileSync(STATUS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return { isOnline: parsed?.isOnline !== false };
  } catch {
    return { isOnline: true };
  }
}

function writeLocalStatus(data: { isOnline: boolean }): void {
  try {
    const dir = path.dirname(STATUS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STATUS_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {
  }
}

export async function getStoreSettings(): Promise<StoreSettings> {
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    return readLocalSettings();
  }

  if (isDbConfigured()) {
    try {
      const rows = await sql<{ data: Partial<StoreSettings> }>`
        SELECT data FROM public.store_settings WHERE id = ${SETTINGS_ROW_ID} LIMIT 1
      `;

      if (rows.length > 0 && rows[0]?.data) {
        return mergeSettings(rows[0].data);
      }

      const meta = await getSeedMeta();
      const local = readLocalSettings();
      if (!meta.settingsSeeded) {
        const nowIso = new Date().toISOString();
        await sql`
          INSERT INTO public.store_settings (id, data, updated_at)
          VALUES (${SETTINGS_ROW_ID}, ${JSON.stringify(local)}::jsonb, ${nowIso})
          ON CONFLICT (id) DO UPDATE
          SET data = ${JSON.stringify(local)}::jsonb, updated_at = ${nowIso}
        `;
        await markSeedMeta({ settingsSeeded: true });
      }
      return local;
    } catch (err: any) {
      const isPrerenderAbort =
        err?.digest === 'HANGING_PROMISE_REJECTION' ||
        err?.sourceError?.digest === 'HANGING_PROMISE_REJECTION' ||
        String(err?.message || '').includes('During prerendering, fetch() rejects');

      if (!isPrerenderAbort) {
        console.error('Erro ao buscar ajustes da loja no Neon, usando fallback local:', err);
      }
    }
  }

  return memoryFallbackSettings || readLocalSettings();
}

export async function updateStoreSettings(
  updates: Partial<StoreSettings>,
  applyLeadTimeToAllProducts = false
): Promise<{ success: boolean; settings: StoreSettings; error?: string; warning?: string }> {
  try {
    const current = await getStoreSettings();

    let whatsappNumber =
      typeof updates.whatsappNumber === 'string'
        ? updates.whatsappNumber.replace(/\D/g, '')
        : current.whatsappNumber;
    if (whatsappNumber.length === 10 || whatsappNumber.length === 11) {
      whatsappNumber = '55' + whatsappNumber;
    }

    const instagram =
      typeof updates.instagram === 'string'
        ? updates.instagram.replace(/^@/, '').trim()
        : current.instagram;
    const instagramUrl = instagram ? `https://instagram.com/${instagram}` : current.instagramUrl;

    const updatedSettings: StoreSettings = {
      ...current,
      ...updates,
      whatsappNumber,
      instagram,
      instagramUrl,
      defaultLeadTimeDays:
        updates.defaultLeadTimeDays !== undefined
          ? Math.max(1, Number(updates.defaultLeadTimeDays))
          : current.defaultLeadTimeDays,
      topBanner: {
        ...current.topBanner,
        ...(updates.topBanner || {}),
      },
      maintenance: {
        ...(current.maintenance || DEFAULT_SETTINGS.maintenance!),
        ...(updates.maintenance || {}),
      },
    };

    let dbWarning: string | undefined;

    if (isDbConfigured()) {
      const nowIso = new Date().toISOString();
      const payload = JSON.stringify(updatedSettings);

      try {
        await sql`
          INSERT INTO public.store_settings (id, data, updated_at)
          VALUES (${SETTINGS_ROW_ID}, ${payload}::jsonb, ${nowIso})
          ON CONFLICT (id) DO UPDATE
          SET data = ${payload}::jsonb, updated_at = ${nowIso}
        `;
      } catch (error) {
        console.error('Erro ao salvar ajustes no Neon, salvando em fallback local:', error);
        dbWarning =
          'Salvo temporariamente no servidor (Neon indisponível). Para manter após reinícios, use MAINTENANCE_MODE=true no Render.';
      }
    }

    memoryFallbackSettings = updatedSettings;
    writeLocalSettings(updatedSettings);

    if (applyLeadTimeToAllProducts && updatedSettings.defaultLeadTimeDays && !dbWarning) {
      await updateAllCustomProductsLeadTime(updatedSettings.defaultLeadTimeDays);
    }

    return { success: true, settings: updatedSettings, warning: dbWarning };
  } catch (error) {
    console.error('Erro ao salvar configurações da loja:', error);
    return {
      success: false,
      settings: await getStoreSettings(),
      error: 'Erro ao gravar configurações da loja.',
    };
  }
}

export async function getStoreStatus(): Promise<{ isOnline: boolean }> {
  if (isDbConfigured()) {
    try {
      const rows = await sql<{ data: { isOnline?: boolean } }>`
        SELECT data FROM public.store_settings WHERE id = ${STATUS_ROW_ID} LIMIT 1
      `;

      if (rows.length > 0 && rows[0]?.data && typeof rows[0].data.isOnline === 'boolean') {
        return { isOnline: Boolean(rows[0].data.isOnline) };
      }

      const meta = await getSeedMeta();
      const local = readLocalStatus();
      if (!meta.statusSeeded) {
        const nowIso = new Date().toISOString();
        await sql`
          INSERT INTO public.store_settings (id, data, updated_at)
          VALUES (${STATUS_ROW_ID}, ${JSON.stringify(local)}::jsonb, ${nowIso})
          ON CONFLICT (id) DO UPDATE
          SET data = ${JSON.stringify(local)}::jsonb, updated_at = ${nowIso}
        `;
        await markSeedMeta({ statusSeeded: true });
      }
      return local;
    } catch (err) {
      console.error('Erro ao buscar status da loja no Neon:', err);
    }
  }

  return readLocalStatus();
}

export async function updateStoreStatus(isOnline: boolean): Promise<{ isOnline: boolean }> {
  const payload = { isOnline: Boolean(isOnline) };

  if (isDbConfigured()) {
    try {
      const nowIso = new Date().toISOString();
      await sql`
        INSERT INTO public.store_settings (id, data, updated_at)
        VALUES (${STATUS_ROW_ID}, ${JSON.stringify(payload)}::jsonb, ${nowIso})
        ON CONFLICT (id) DO UPDATE
        SET data = ${JSON.stringify(payload)}::jsonb, updated_at = ${nowIso}
      `;
    } catch (error) {
      console.error('Erro ao atualizar status da loja no Neon:', error);
      throw new Error('Erro ao atualizar status da loja no Neon.');
    }
  }

  writeLocalStatus(payload);
  return payload;
}
