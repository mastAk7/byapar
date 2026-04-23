import { databaseService } from '../../services/databaseService';
import { InventoryRepository } from './InventoryRepository';
import type { Bill } from '../types';

/**
 * Billing Repository - Manages bill creation and associations
 */
export class BillingRepository {
    /**
     * Generate invoice number: INV-YYYYMMDD###
     * Serial is count of bills for branch for the day + 1
     */
    static async generateInvoiceNumber(branchId: string): Promise<string> {
      // Get today's date using local time for the invoice date label
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const dateStr = `${year}${month}${day}`;
      const db = databaseService.getDatabase();

      // Count bills for this branch today to get the starting serial
      const rows = await db.prepare(
        'SELECT COUNT(*) as count FROM bills WHERE branch_id = ? AND created_at LIKE ?'
      ).all([branchId, `${year}-${month}-${day}%`]);
      let serial = (Number(rows[0]?.count) || 0) + 1;

      // Guard against cross-branch collisions or timezone edge-cases:
      // keep incrementing until we find a number not yet used globally.
      let billNumber: string;
      do {
        billNumber = `INV-${dateStr}${String(serial).padStart(3, '0')}`;
        const existing = await db
          .prepare('SELECT 1 FROM bills WHERE bill_number = ?')
          .get([billNumber]);
        if (!existing) break;
        serial++;
      } while (true);

      return billNumber;
    }
  /**
   * Create an entry in Bill table
   */
  static async createBill(billData: {
    branchId: string;
    customerId: string;
    itemTotal: number;
    gst: number;
    totalAmount: number;
    dueDate?: string;
    billType: 'b2b' | 'b2c';
    billNumber?: string;
  }): Promise<string> {
    // Generate invoice number if not provided
    const id = `bill-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();
    let billNumber = billData.billNumber;
    if (!billNumber) {
      billNumber = await BillingRepository.generateInvoiceNumber(billData.branchId);
    }
    try {
      await databaseService.execute(`
        INSERT INTO bills (
          id, branch_id, customer_id, item_total, GST, total_amount,
          due_date, bill_type, status, bill_number, sync_status,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        id,
        billData.branchId,
        billData.customerId,
        billData.itemTotal,
        billData.gst,
        billData.totalAmount,
        billData.dueDate || null,
        billData.billType,
        'pending',
        billNumber,
        'pending',
        now,
        now,
      ]);
      return id;
    } catch (error) {
      console.error('[BillingRepository] Failed to create bill:', error);
      throw error;
    }
  }

  /**
   * Add items to a bill
   * Calls createAssets and links in bill_items. action defaults to 'debit' (sales); use 'credit' for purchases.
   */
  static async addItems(
    billId: string,
    items: Omit<Parameters<typeof InventoryRepository.createAssets>[0][number], 'action'>[],
    action: 'debit' | 'credit' = 'debit'
  ): Promise<string[]> {
    // console.log('[BillingRepository] Adding items to bill:', billId, 'Count:', items.length);
    try {
      const assetIds = await InventoryRepository.createAssets(items, action);
      const now = new Date().toISOString();

      for (const assetId of assetIds) {
        const id = `bi-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        await databaseService.execute(`
          INSERT INTO bill_items (id, bill_id, asset_id, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?)
        `, [id, billId, assetId, now, now]);
      }
      // console.log('[BillingRepository] Items added successfully');
      return assetIds;
    } catch (error) {
      console.error('[BillingRepository] Failed to add items:', error);
      throw error;
    }
  }

  /**
   * Link transaction to bill
   */
  static async addBillTransaction(billId: string, transactionId: string): Promise<void> {
    // console.log('[BillingRepository] Linking transaction:', transactionId, 'to bill:', billId);
    try {
      const id = `bt-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const now = new Date().toISOString();

      await databaseService.execute(`
        INSERT INTO bill_transaction (id, bill_id, transaction_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `, [id, billId, transactionId, now, now]);
      // console.log('[BillingRepository] Transaction linked successfully');
    } catch (error) {
      console.error('[BillingRepository] Failed to link transaction:', error);
      throw error;
    }
  }

  /**
   * Update the status of a bill (e.g. 'pending' → 'paid')
   */
  static async updateStatus(billId: string, status: 'pending' | 'paid'): Promise<void> {
    try {
      await databaseService.execute(
        `UPDATE bills SET status = ?, updated_at = ? WHERE id = ?`,
        [status, new Date().toISOString(), billId]
      );
    } catch (error) {
      console.error('[BillingRepository] Failed to update bill status:', error);
      throw error;
    }
  }

  /**
   * Get all bills with optional filters
   */
  static async getAll(filters?: { status?: string; limit?: number }): Promise<Bill[]> {
    const db = databaseService.getDatabase();

    let query = 'SELECT * FROM bills';
    const params: any[] = [];

    if (filters?.status) {
      query += ' WHERE status = ?';
      params.push(filters.status);
    }

    query += ' ORDER BY created_at DESC';

    if (filters?.limit) {
      query += ' LIMIT ?';
      params.push(filters.limit);
    }

    const rows = await db.prepare(query).all(params);

    return (rows as any[]).map(row => ({
      id: row.id,
      branchId: row.branch_id,
      customerId: row.customer_id,
      itemTotal: row.item_total,
      taxAmount: row.GST,
      totalAmount: row.total_amount,
      dueDate: row.due_date,
      billType: row.bill_type,
      status: row.status,
      billNumber: row.bill_number,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      syncStatus: row.sync_status,
      lastSyncedAt: row.last_synced_at,
      localId: row.local_id,
    }));
  }

  /**
   * Retrieve detailed information for a specific bill, including related branch,
   * customer, items, and payment breakdown. Useful for summary screens.
   */
  static async getById(billId: string): Promise<any> {
    const db = databaseService.getDatabase();

    // fetch base bill
    const billRow: any = await db
      .prepare('SELECT * FROM bills WHERE id = ?')
      .get([billId]);
    if (!billRow) {
      throw new Error('Bill not found');
    }

    // fetch branch
    const branchRow: any = await db
      .prepare('SELECT * FROM branch WHERE id = ?')
      .get([billRow.branch_id]);

    // fetch customer
    const customerRow: any = await db
      .prepare('SELECT * FROM customer WHERE id = ?')
      .get([billRow.customer_id]);

    // fetch items with asset details
    const itemRows: any[] = await db
      .prepare(
        `SELECT a.* FROM bill_items bi
           JOIN assets a ON bi.asset_id = a.id
           WHERE bi.bill_id = ?`
      )
      .all([billId]);

    // fetch payment details and documents
    const { TransactionRepository } = await import('./TransactionRepository');
    const { DocumentRepository } = await import('./DocumentRepository');

    const trs = await TransactionRepository.getTransactions(billId);
    const documents = await DocumentRepository.retrieveBillDocument(billId);

    const isB2B = billRow.bill_type === 'b2b';

    const paymentDetails: any = {
      cash: 0,
      bank: 0,
      // B2B: weight-based metal fields (matched by BillSummaryScreen JSX)
      goldWeight: 0,
      goldPurity: '',
      goldRatePerGram: '',
      silverWeight: 0,
      silverPurity: '',
      silverRatePerGram: '',
      diamondWeight: 0,
      diamondRatePerGram: '',
      // B2C: rupee-value metal fields
      gold: 0,
      silver: 0,
      duePayment: 0,
    };

    // Running total used to compute due.
    // B2B: only cash+bank reduce the cash-due (metal is tracked by weight, not deducted).
    // B2C: all payment types (cash + bank + gold value + silver value) reduce the due.
    let totalPaid = 0;

    for (const tx of trs) {
      for (const p of tx.payments) {
        switch (p.type) {
          case 'cash':
            paymentDetails.cash += p.value || 0;
            totalPaid += p.value || 0;
            break;
          case 'bank':
            paymentDetails.bank += p.value || 0;
            totalPaid += p.value || 0;
            break;
          case 'gold':
            if (isB2B) {
              // B2B: store as weight; due is cash-only so gold does NOT add to totalPaid
              paymentDetails.goldWeight += p.weight || 0;
              if (p.purity) paymentDetails.goldPurity = p.purity;
              if (p.costPerGram) paymentDetails.goldRatePerGram = p.costPerGram.toString();
            } else {
              // B2C: store as rupee value; deducted from due
              paymentDetails.gold += p.value || 0;
              totalPaid += p.value || 0;
            }
            break;
          case 'silver':
            if (isB2B) {
              paymentDetails.silverWeight += p.weight || 0;
              if (p.purity) paymentDetails.silverPurity = p.purity;
              if (p.costPerGram) paymentDetails.silverRatePerGram = p.costPerGram.toString();
            } else {
              paymentDetails.silver += p.value || 0;
              totalPaid += p.value || 0;
            }
            break;
          case 'diamond':
            // Diamond is always B2B-style (weight-based)
            paymentDetails.diamondWeight += p.weight || 0;
            if (p.costPerGram) paymentDetails.diamondRatePerGram = p.costPerGram.toString();
            break;
        }
      }
    }

    paymentDetails.duePayment = Math.max(0, billRow.total_amount - totalPaid);

    return {
      bill: {
        id: billRow.id,
        billType: billRow.bill_type,
        billNumber: billRow.bill_number,
        itemTotal: billRow.item_total,
        gstAmount: billRow.GST,
        totalAmount: billRow.total_amount,
        dueDate: billRow.due_date,
        status: billRow.status,
        createdAt: billRow.created_at,
        updatedAt: billRow.updated_at,
      },
      branch: branchRow,
      customer: customerRow,
      items: itemRows,
      itemsTotal: billRow.item_total,
      gstAmount: billRow.GST,
      totalPayable: billRow.total_amount,
      paymentDetails,
      documents,
    };
  }
}
