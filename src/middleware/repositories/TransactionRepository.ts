import md5 from 'md5';
import { databaseService } from '../../services/databaseService';
import { InventoryRepository } from './InventoryRepository';
import type { Asset, TransactionObject } from '../types';



/**
 * Transaction Repository - Manages financial transactions and asset associations
 */
export class TransactionRepository {
  /**
   * Get payment details for a specific payment_id
   * Performs join on transaction_payments and assets
   */
  static async getPaymentDetails(paymentId: number): Promise<Asset | null> {
    const db = databaseService.getDatabase();
    const row = await db.prepare(`
      SELECT tp.payment_id, tp.transaction_id, a.*
      FROM transaction_payments tp
      JOIN assets a ON tp.asset_id = a.id
      WHERE tp.payment_id = ?
    `).get([paymentId]);

    if (!row) return null;
    
    // Map database row to Asset including payment_id
    const asset = this.mapRowToAsset(row);
    (asset as any).paymentId = row.payment_id;
    (asset as any).transactionId = row.transaction_id;
    return asset;
  }

  /**
   * Create a transaction from an array of asset_id
   */
  static async createTransaction(assetIds: string[]): Promise<TransactionObject> {
    // console.log('[TransactionRepository] Creating transaction for assets:', assetIds);
    const now = new Date().toISOString();

    // Generate transaction_id: md5 hash of underscore_separated concatenation of asset_ids
    const assetIdsString = assetIds.sort().join('_');
    const transactionId = md5(assetIdsString);

    try {
      const payments: Asset[] = [];

      for (const assetId of assetIds) {
        // Add entry to transaction_payments
        await databaseService.execute(`
          INSERT INTO transaction_payments (transaction_id, asset_id, created_at, updated_at)
          VALUES (?, ?, ?, ?)
        `, [transactionId, assetId, now, now]);

        // Fetch payment details (Asset)
        const asset = await InventoryRepository.getById(assetId);
        if (asset) {
          payments.push(asset);
        }
      }

      // console.log('[TransactionRepository] Transaction created successfully:', transactionId);
      return {
        transactionId,
        payments,
      };
    } catch (error) {
      console.error('[TransactionRepository] Failed to create transaction:', error);
      throw error;
    }
  }

  /**
   * Get all transactions for a bill
   */
  static async getTransactions(billId: string): Promise<TransactionObject[]> {
    const db = databaseService.getDatabase();

    // Find all transaction_ids associated with the bill
    const transactionRows = await db.prepare(`
      SELECT transaction_id FROM bill_transaction
      WHERE bill_id = ?
    `).all([billId]);

    const transactionIds = (transactionRows as any[]).map(row => row.transaction_id);
    const transactions: TransactionObject[] = [];

    for (const tid of transactionIds) {
      // Find all payments for this transaction
      const paymentRows = await db.prepare(`
        SELECT payment_id FROM transaction_payments
        WHERE transaction_id = ?
      `).all([tid]);

      const payments: Asset[] = [];
      for (const prow of paymentRows as any[]) {
        const asset = await this.getPaymentDetails(prow.payment_id);
        if (asset) {
          payments.push(asset);
        }
      }

      transactions.push({
        transactionId: tid,
        payments,
      });
    }

    return transactions;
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
