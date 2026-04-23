import { databaseService } from '../../services/databaseService';
import type { Asset } from '../types';

export type InventoryGroupRow = {
  type: string;
  purity: string;
  creditValue: number;
  creditWeight: number;
  creditCount: number;
  debitValue: number;
  debitWeight: number;
  debitCount: number;
};

/**
 * Inventory Repository - Manages assets (gold, silver, cash, etc.)
 */
export class InventoryRepository {
  /**
   * Create asset entries
   */
  static async createAssets(
    assets: Omit<Asset, 'id' | 'createdAt' | 'updatedAt' | 'action' | 'syncStatus'>[],
    action: 'credit' | 'debit'
  ): Promise<string[]> {
    const assetIds: string[] = [];
    const now = new Date().toISOString();

    try {
      for (const assetData of assets) {
        const id = `asset-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const typeNormalized = (assetData.type || '').toLowerCase();
        await databaseService.execute(`
          INSERT INTO assets (
            id, name, type, value, weight, purity, making,
            discount, cost_per_gram, action, sync_status,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          id,
          assetData.name ?? null,
          typeNormalized,
          assetData.value ?? null,
          assetData.weight ?? null,
          assetData.purity ?? null,
          assetData.making ?? null,
          assetData.discount ?? null,
          assetData.costPerGram ?? null,
          action,
          'pending',
          now,
          now,
        ]);

        assetIds.push(id);
      }

      console.log('[InventoryRepo] Created', assetIds.length, action, 'assets, type:', assets[0]?.type);
      return assetIds;
    } catch (error) {
      console.error('[InventoryRepository] Failed to create assets:', error);
      throw error;
    }
  }

  /**
   * Fetch ALL assets as raw rows using databaseService.query().
   * This is the simplest possible read — same wrapper that BillingRepository uses successfully.
   */
  static async getAllRaw(): Promise<any[]> {
    const rows = await databaseService.query(
      'SELECT id, type, purity, value, weight, action, created_at FROM assets ORDER BY created_at DESC'
    );
    console.log('[InventoryRepo] getAllRaw returned', rows.length, 'rows');
    if (rows.length > 0) {
      console.log('[InventoryRepo] first row:', JSON.stringify(rows[0]));
    }
    return rows;
  }

  /**
   * Get asset by ID
   */
  static async getById(id: string): Promise<Asset | null> {
    const rows = await databaseService.query('SELECT * FROM assets WHERE id = ?', [id]);
    if (rows.length === 0) return null;
    return this.mapRowToAsset(rows[0]);
  }

  /**
   * Get all assets (typed)
   */
  static async getAll(): Promise<Asset[]> {
    const rows = await databaseService.query('SELECT * FROM assets ORDER BY created_at DESC');
    return rows.map((row) => this.mapRowToAsset(row));
  }

  /**
   * Get assets by type
   */
  static async getByType(type: 'gold' | 'silver' | 'cash' | 'bank' | 'diamond'): Promise<Asset[]> {
    const rows = await databaseService.query(
      'SELECT * FROM assets WHERE type = ? ORDER BY created_at DESC',
      [type]
    );
    return rows.map((row) => this.mapRowToAsset(row));
  }

  /**
   * Create a full inventory purchase: assets → inventory → inventory_assets
   * Rolls back created assets if inventory entry creation fails.
   */
  static async createInventoryPurchase(params: {
    asset: Omit<Asset, 'id' | 'createdAt' | 'updatedAt' | 'action' | 'syncStatus'>;
    dueCash: number | null;
    dueMetal: number | null;
    customerId: string;
    branchId: string;
  }): Promise<string> {
    const now = new Date().toISOString();
    let createdAssetIds: string[] = [];

    // Step 1: Create asset (rollback if fails)
    try {
      createdAssetIds = await InventoryRepository.createAssets([params.asset], 'credit');
    } catch (error) {
      // Nothing to roll back — asset creation failed
      throw error;
    }

    // Step 2: Create inventory entry (rollback assets if fails)
    const inventoryId = `inv-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    try {
      await databaseService.execute(
        `INSERT INTO inventory (id, customer_id, branch_id, due_cash, due_metal, sync_status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [inventoryId, params.customerId, params.branchId, params.dueCash ?? null, params.dueMetal ?? null, now, now]
      );
    } catch (error) {
      // Rollback: delete created assets
      for (const id of createdAssetIds) {
        await databaseService.execute('DELETE FROM assets WHERE id = ?', [id]).catch(() => {});
      }
      throw error;
    }

    // Step 3: Link assets to inventory
    for (const assetId of createdAssetIds) {
      const iaId = `ia-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      await databaseService.execute(
        `INSERT INTO inventory_assets (id, inventory_id, asset_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
        [iaId, inventoryId, assetId, now, now]
      );
    }

    return inventoryId;
  }

  /**
   * Delete asset by ID
   */
  static async delete(id: string): Promise<void> {
    await databaseService.execute('DELETE FROM assets WHERE id = ?', [id]);
  }

  /**
   * Update asset
   */
  static async update(id: string, updates: Partial<Asset>): Promise<void> {
    const now = new Date().toISOString();
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined) { fields.push('name = ?'); values.push(updates.name); }
    if (updates.value !== undefined) { fields.push('value = ?'); values.push(updates.value); }
    if (updates.weight !== undefined) { fields.push('weight = ?'); values.push(updates.weight); }
    if (updates.purity !== undefined) { fields.push('purity = ?'); values.push(updates.purity); }

    if (fields.length === 0) return;

    fields.push('updated_at = ?');
    values.push(now);
    values.push(id);

    await databaseService.execute(
      `UPDATE assets SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  }

  /**
   * Map database row to Asset interface
   */
  private static mapRowToAsset(row: any): Asset {
    return {
      id: row.id,
      name: row.name,
      type: row.type as any,
      value: row.value,
      weight: row.weight,
      purity: row.purity,
      making: row.making,
      discount: row.discount,
      costPerGram: row.cost_per_gram,
      action: row.action as any,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
