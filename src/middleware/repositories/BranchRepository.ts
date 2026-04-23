import { databaseService } from '../../services/databaseService';
import type { Branch } from '../types';

/**
 * Branch Repository - Manages business branches
 */
export class BranchRepository {
  /**
   * Create a new branch
   */
  static async create(branch: Omit<Branch, 'id' | 'createdAt' | 'updatedAt' | 'branchStatus'>): Promise<Branch> {
    // console.log('[BranchRepository] Creating branch:', branch.name);
    const id = `branch-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();

    const newBranch: Branch = {
      ...branch,
      id,
      branchStatus: 'active',
      createdAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    };

    try {
      await databaseService.execute(`
        INSERT INTO branch (
          id, name, GSTIN, Owner_name, state, pin_code, address, shop_logo,
          aadhaar, business_type, owner_photo,
          branch_status, sync_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        newBranch.id,
        newBranch.name,
        newBranch.gstin || null,
        newBranch.ownerName || null,
        newBranch.state || null,
        newBranch.pinCode || null,
        newBranch.address || null,
        newBranch.shopLogo || null,
        newBranch.aadhaar || null,
        newBranch.businessType || null,
        newBranch.ownerPhoto || null,
        newBranch.branchStatus,
        newBranch.syncStatus,
        newBranch.createdAt,
        newBranch.updatedAt,
      ]);
      // console.log('[BranchRepository] Branch created successfully:', id);
      return newBranch;
    } catch (error) {
      console.error('[BranchRepository] Failed to create branch:', error);
      throw error;
    }
  }

  /**
   * Get all branches
   */
  static async getAll(): Promise<Branch[]> {
    const db = databaseService.getDatabase();

    const rows = await db.prepare(`
      SELECT * FROM branch
      ORDER BY name ASC
    `).all([]);

    return (rows as any[]).map(this.mapRowToBranch);
  }

  /**
   * Get active branches
   */
  static async getActive(): Promise<Branch[]> {
    const db = databaseService.getDatabase();

    const rows = await db.prepare(`
      SELECT * FROM branch
      WHERE branch_status = 'active'
      ORDER BY name ASC
    `).all([]);

    return (rows as any[]).map(this.mapRowToBranch);
  }

  /**
   * Get branch by ID
   */
  static async getById(id: string): Promise<Branch | null> {
    const db = databaseService.getDatabase();

    const row = await db.prepare('SELECT * FROM branch WHERE id = ?').get([id]);
    if (!row) return null;
    return this.mapRowToBranch(row);
  }

  /**
   * Update branch
   */
  static async update(id: string, updates: Partial<Branch>): Promise<void> {
    const db = databaseService.getDatabase();

    const now = new Date().toISOString();
    const updateFields: string[] = [];
    const params: any[] = [];

    const fieldMap: Record<string, string> = {
      name: 'name',
      gstin: 'GSTIN',
      ownerName: 'Owner_name',
      state: 'state',
      pinCode: 'pin_code',
      address: 'address',
      shopLogo: 'shop_logo',
      aadhaar: 'aadhaar',
      businessType: 'business_type',
      ownerPhoto: 'owner_photo',
      branchStatus: 'branch_status',
    };

    Object.entries(updates).forEach(([key, value]) => {
      if (fieldMap[key] && value !== undefined) {
        updateFields.push(`${fieldMap[key]} = ?`);
        params.push(value);
      }
    });

    updateFields.push('updated_at = ?', 'sync_status = ?');
    params.push(now, 'pending');
    params.push(id);

    await db.prepare(`
      UPDATE branch SET ${updateFields.join(', ')} WHERE id = ?
    `).run(params);
  }

  /**
   * Delete branch
   */
  static async delete(id: string): Promise<void> {
    const db = databaseService.getDatabase();
    await db.prepare('DELETE FROM branch WHERE id = ?').run([id]);
  }

  /**
   * Map database row to Branch interface
   */
  private static mapRowToBranch(row: any): Branch {
    return {
      id: row.id,
      name: row.name,
      gstin: row.GSTIN ?? row.gstin,
      ownerName: row.Owner_name ?? row.owner_name,
      state: row.state,
      pinCode: row.pin_code,
      address: row.address,
      shopLogo: row.shop_logo,
      aadhaar: row.aadhaar,
      businessType: row.business_type,
      ownerPhoto: row.owner_photo,
      branchStatus: row.branch_status,
      syncStatus: row.sync_status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastSyncedAt: row.last_synced_at,
      localId: row.local_id,
    };
  }
}
