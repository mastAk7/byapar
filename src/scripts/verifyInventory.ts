/**
 * Inventory verification utility.
 * Call verifyInventory() from a dev screen or console to diagnose inventory issues.
 * Logs raw asset rows, grouped totals, and validates the data flow.
 */

import { databaseService } from '../services/databaseService';

export async function verifyInventory(): Promise<void> {
  if (!databaseService.isInitialized()) {
    console.log('[VERIFY] DB not initialized');
    return;
  }

  console.log('=== INVENTORY VERIFICATION START ===');

  // 1. Total asset count
  const countRows = await databaseService.query('SELECT COUNT(*) as cnt FROM assets');
  const totalCount = Number(countRows[0]?.cnt) || 0;
  console.log('[VERIFY] Total assets in DB:', totalCount);

  if (totalCount === 0) {
    console.log('[VERIFY] NO ASSETS IN DATABASE. Check if createAssets is being called.');
    console.log('=== INVENTORY VERIFICATION END ===');
    return;
  }

  // 2. All rows (limit 20 for readability)
  const allRows = await databaseService.query(
    'SELECT id, type, purity, value, weight, action, created_at FROM assets ORDER BY created_at DESC LIMIT 20'
  );
  console.log('[VERIFY] Recent assets (up to 20):');
  for (const row of allRows) {
    console.log(
      `  ${row.action} | ${row.type} | ${row.purity ?? 'N/A'} | val=${row.value} | wt=${row.weight} | ${row.created_at}`
    );
  }

  // 3. Grouped summary
  const grouped = await databaseService.query(`
    SELECT
      LOWER(type) as type,
      COALESCE(purity, 'N/A') as purity,
      action,
      SUM(COALESCE(value, 0)) as total_value,
      SUM(COALESCE(weight, 0)) as total_weight,
      COUNT(*) as cnt
    FROM assets
    GROUP BY LOWER(type), LOWER(COALESCE(purity, 'N/A')), action
    ORDER BY type, purity, action
  `);
  console.log('[VERIFY] Grouped by type+purity+action:');
  for (const g of grouped) {
    console.log(
      `  ${g.type}/${g.purity} [${g.action}]: value=${g.total_value}, weight=${g.total_weight}, count=${g.cnt}`
    );
  }

  // 4. Quick check for gold 24K specifically (the problem case)
  const gold24k = await databaseService.query(
    "SELECT * FROM assets WHERE LOWER(type) = 'gold' AND LOWER(purity) = LOWER('24K')"
  );
  console.log(`[VERIFY] Gold 24K assets: ${gold24k.length} rows`);
  for (const r of gold24k) {
    console.log(`  id=${r.id} action=${r.action} value=${r.value} weight=${r.weight}`);
  }

  console.log('=== INVENTORY VERIFICATION END ===');
}
