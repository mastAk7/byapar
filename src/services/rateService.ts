import { databaseService } from './databaseService';
import { apiService } from './apiService';

// ─────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────

/** Hardcoded fallback rates used when the DB is empty / not yet initialized */
const FALLBACK_RATES = {
  gold: 7200,   // ₹/gram 24K
  silver: 85,   // ₹/gram 99.9%
};

// ─────────────────────────────────────────────────────────────────
// Core DB read
// ─────────────────────────────────────────────────────────────────

/**
 * Returns the live market rate (₹/gram) for a given metal type.
 * Reads from the gold_rates table. Falls back to hardcoded defaults
 * if the table is empty or the DB is not yet initialized.
 */
export async function getLiveRate(type: 'gold' | 'silver'): Promise<number> {
  try {
    if (!databaseService.isInitialized()) {
      return FALLBACK_RATES[type];
    }

    const rows = await databaseService.query(
      'SELECT rate FROM gold_rates WHERE type = ?',
      [type]
    );

    if (rows.length === 0) {
      return FALLBACK_RATES[type];
    }

    return rows[0].rate ?? FALLBACK_RATES[type];
  } catch {
    return FALLBACK_RATES[type];
  }
}

// ─────────────────────────────────────────────────────────────────
// nextUpdate tracking (DB)
// ─────────────────────────────────────────────────────────────────

async function getNextUpdate(type: 'gold' | 'silver'): Promise<Date> {
  try {
    const rows = await databaseService.query(
      'SELECT next_update FROM gold_rates WHERE type = ?',
      [type]
    );
    if (rows.length > 0 && rows[0].next_update) {
      return new Date(rows[0].next_update);
    }
  } catch {
    // ignore
  }
  return new Date(0); // epoch — forces immediate fetch
}

async function shouldFetchFromBackend(type: 'gold' | 'silver'): Promise<boolean> {
  const nextUpdate = await getNextUpdate(type);
  return Date.now() >= nextUpdate.getTime();
}

// ─────────────────────────────────────────────────────────────────
// Backend fetch + persist
// ─────────────────────────────────────────────────────────────────

async function saveRate(type: 'gold' | 'silver', rate: number, nextUpdate: string): Promise<void> {
  await databaseService.execute(
    `INSERT OR REPLACE INTO gold_rates (type, rate, next_update) VALUES (?, ?, ?)`,
    [type, rate, nextUpdate]
  );
}

/**
 * Fetches both gold and silver rates from the backend and saves them to the DB.
 * Exported so the manual "Fetch Rates" button can call it directly.
 */
export async function fetchAndSaveRatesFromBackend(): Promise<boolean> {
  try {
    const { data, error } = await apiService.getMetalRates('ALL');
    if (error || !data) {
      console.warn('[rateService] backend fetch failed:', error);
      return false;
    }

    const rates = Array.isArray(data) ? data : [data];

    let saved = false;
    for (const r of rates) {
      const type = r.type?.toLowerCase();
      if ((type === 'gold' || type === 'silver') && r.rate != null && r.next_update) {
        await saveRate(type, r.rate, r.next_update);
        await databaseService.execute('DELETE FROM purity_rates WHERE type = ?', [type]);
        saved = true;
      }
    }

    if (!saved) {
      console.warn('[rateService] no usable rates in backend response');
      return false;
    }

    console.log('[rateService] rates updated from backend');
    return true;
  } catch (err) {
    console.warn('[rateService] unexpected error during fetch:', err);
    return false;
  }
}

/**
 * Returns the user-overridden rate for a specific metal type + purity, or null if not set.
 */
export async function getCustomPurityRate(type: string, purity: string): Promise<number | null> {
  try {
    if (!databaseService.isInitialized()) return null;
    const rows = await databaseService.query(
      'SELECT rate FROM purity_rates WHERE type = ? AND purity = ?',
      [type, purity]
    );
    return rows.length > 0 ? rows[0].rate : null;
  } catch {
    return null;
  }
}

/**
 * Saves the user-entered rate for a specific metal type + purity.
 * Overwrites any previous override for the same combo.
 */
export async function saveCustomPurityRate(type: string, purity: string, rate: number): Promise<void> {
  try {
    await databaseService.execute(
      `INSERT OR REPLACE INTO purity_rates (type, purity, rate, updated_at) VALUES (?, ?, ?, ?)`,
      [type, purity, rate, new Date().toISOString()]
    );
  } catch (err) {
    console.warn('[rateService] failed to save custom purity rate:', err);
  }
}

/**
 * Clears stored rates so the next refresh always fetches fresh from the backend.
 */
export async function clearRateCache(): Promise<void> {
  try {
    await databaseService.execute('DELETE FROM gold_rates');
    console.log('[rateService] rate cache cleared');
  } catch (err) {
    console.warn('[rateService] failed to clear rate cache:', err);
  }
}

/**
 * Main entry point called by RateSyncManager on network connect / periodic check.
 * Checks next_update from DB; fetches if expired or table is empty.
 */
export async function refreshRatesIfNeeded(): Promise<void> {
  if (!databaseService.isInitialized()) return;

  let tableEmpty = false;
  try {
    const rows = await databaseService.query('SELECT 1 FROM gold_rates LIMIT 1');
    tableEmpty = rows.length === 0;
  } catch {
    // ignore
  }

  const [goldExpired, silverExpired] = await Promise.all([
    shouldFetchFromBackend('gold'),
    shouldFetchFromBackend('silver'),
  ]);

  if (tableEmpty || goldExpired || silverExpired) {
    console.log(`[rateService] refreshing rates (empty: ${tableEmpty}, gold expired: ${goldExpired}, silver expired: ${silverExpired})`);
    await fetchAndSaveRatesFromBackend();
  }
}

// ─────────────────────────────────────────────────────────────────
// Purity ratio helpers
// ─────────────────────────────────────────────────────────────────

/**
 * Returns the multiplier relative to the highest purity for a given purity string.
 * e.g. '22K' → 22/24 ≈ 0.917, '92.5%' → 0.925
 */
export function getPurityRatio(type: string, purity: string): number {
  if (!purity) return 1;
  const t = type.toLowerCase();
  const p = purity.toLowerCase();

  if (t === 'gold') {
    if (p.includes('22')) return 0.92;
    if (p.includes('18')) return 0.755;
    const match = p.match(/(\d+(\.\d+)?)\s*k/);
    if (match) return parseFloat(match[1]) / 24;
    return 1;
  }

  if (t === 'silver') {
    const match = p.match(/(\d+(\.\d+)?)/);
    if (match) return parseFloat(match[1]) / 100;
    return 1;
  }

  return 1;
}

/**
 * Returns the rate per gram for a specific purity, derived from the live DB rate.
 */
export async function getRateForPurity(type: string, purity: string): Promise<number> {
  const t = type.toLowerCase() as 'gold' | 'silver';
  if (t !== 'gold' && t !== 'silver') return 0;

  const baseRate = await getLiveRate(t);
  const ratio = getPurityRatio(t, purity);
  return Math.round(baseRate * ratio);
}
