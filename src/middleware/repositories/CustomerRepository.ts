import { databaseService } from '../../services/databaseService';
import type { Customer } from '../types';

/**
 * Customer Repository - Manages customers and wholesalers
 */
export class CustomerRepository {
  /**
   * Create a new customer
   */
  static async create(customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Promise<Customer> {
    // console.log('[CustomerRepository] Creating customer:', customer.name);
    const id = `cust-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();
    
    const newCustomer: Customer = {
      ...customer,
      id,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    };

    try {
      await databaseService.execute(`
        INSERT INTO customer (
          id, name, phone, gov_id, aadhaar, address, type,
          sync_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        newCustomer.id,
        newCustomer.name,
        newCustomer.phone,
        newCustomer.govId || null,
        newCustomer.aadhaar || null,
        newCustomer.address || null,
        newCustomer.type,
        newCustomer.syncStatus,
        newCustomer.createdAt,
        newCustomer.updatedAt,
      ]);
      // console.log('[CustomerRepository] Customer created successfully:', id);
      return newCustomer;
    } catch (error) {
      console.error('[CustomerRepository] Failed to create customer:', error);
      throw error;
    }
  }

  /**
   * Get all customers
   */
  static async getAll(type?: 'customer' | 'wholesaler'): Promise<Customer[]> {
    const db = databaseService.getDatabase();
    
    let query = 'SELECT * FROM customer';
    const params: any[] = [];
    
    if (type) {
      query += ' WHERE type = ?';
      params.push(type);
    }
    
    query += ' ORDER BY name ASC';

    const rows = await db.prepare(query).all(params);
    return (rows as any[]).map(this.mapRowToCustomer);
  }

  /**
   * Search customers by name or phone
   */
  static async search(searchTerm: string): Promise<Customer[]> {
    const db = databaseService.getDatabase();
    
    const rows = await db.prepare(`
      SELECT * FROM customer 
      WHERE name LIKE ? OR phone LIKE ?
      ORDER BY name ASC
      LIMIT 20
    `).all([`%${searchTerm}%`, `%${searchTerm}%`]);

    return (rows as any[]).map(this.mapRowToCustomer);
  }

  /**
   * Get customer by ID
   */
  static async getById(id: string): Promise<Customer | null> {
    const db = databaseService.getDatabase();
    
    const row = await db.prepare('SELECT * FROM customer WHERE id = ?').get([id]);
    if (!row) return null;
    return this.mapRowToCustomer(row);
  }

  /**
   * Update customer
   */
  static async update(id: string, updates: Partial<Customer>): Promise<void> {
    const db = databaseService.getDatabase();
    
    const now = new Date().toISOString();
    const updateFields: string[] = [];
    const params: any[] = [];

    const fieldMap: Record<string, string> = {
      name: 'name',
      phone: 'phone',
      govId: 'gov_id',
      aadhaar: 'aadhaar',
      address: 'address',
      type: 'type',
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
      UPDATE customer SET ${updateFields.join(', ')} WHERE id = ?
    `).run(params);
  }

  /**
   * Delete customer
   */
  static async delete(id: string): Promise<void> {
    const db = databaseService.getDatabase();
    await db.prepare('DELETE FROM customer WHERE id = ?').run([id]);
  }

  /**
   * Map database row to Customer interface
   */
  private static mapRowToCustomer(row: any): Customer {
    return {
      id: row.id,
      name: row.name,
      phone: row.phone,
      govId: row.gov_id,
      aadhaar: row.aadhaar,
      address: row.address,
      type: row.type,
      syncStatus: row.sync_status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastSyncedAt: row.last_synced_at,
      localId: row.local_id,
    };
  }
}
