import { databaseService } from '../../services/databaseService';
import type { SalesSummary, TopSale } from '../types';
import { CustomerRepository } from './CustomerRepository';

/**
 * Sales Repository - provides helpers for sales-related queries
 */
export class SalesRepository {
  /**
   * Compute time bounds (start/end) for a given period and reference date
   */
  private static computeBounds(period: 'daily' | 'weekly' | 'monthly' | 'yearly', refDate: Date) {
    // Use local-time day boundaries converted to UTC ISO for correct timezone handling.
    // This ensures bills created at any hour of the local day are included.
    const startOfDay = (d: Date): string =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).toISOString();
    const endOfDay = (d: Date): string =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).toISOString();

    let start: string;
    let end: string;
    let prevStart: string;
    let prevEnd: string;

    const current = new Date(refDate);

    switch (period) {
      case 'daily': {
        start = startOfDay(current);
        end = endOfDay(current);
        const prev = new Date(current);
        prev.setDate(prev.getDate() - 1);
        prevStart = startOfDay(prev);
        prevEnd = endOfDay(prev);
        break;
      }
      case 'weekly': {
        const monday = new Date(current);
        const day = monday.getDay();
        const diff = (day + 6) % 7;
        monday.setDate(monday.getDate() - diff);
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);

        start = startOfDay(monday);
        end = endOfDay(sunday);

        const prevMonday = new Date(monday);
        prevMonday.setDate(prevMonday.getDate() - 7);
        const prevSunday = new Date(prevMonday);
        prevSunday.setDate(prevMonday.getDate() + 6);

        prevStart = startOfDay(prevMonday);
        prevEnd = endOfDay(prevSunday);
        break;
      }
      case 'monthly': {
        const first = new Date(current.getFullYear(), current.getMonth(), 1);
        const last = new Date(current.getFullYear(), current.getMonth() + 1, 0);
        start = startOfDay(first);
        end = endOfDay(last);

        const prevFirst = new Date(first);
        prevFirst.setMonth(prevFirst.getMonth() - 1);
        const prevLast = new Date(prevFirst.getFullYear(), prevFirst.getMonth() + 1, 0);
        prevStart = startOfDay(prevFirst);
        prevEnd = endOfDay(prevLast);
        break;
      }
      case 'yearly': {
        const first = new Date(current.getFullYear(), 0, 1);
        const last = new Date(current.getFullYear(), 11, 31);
        start = startOfDay(first);
        end = endOfDay(last);

        const prevFirst = new Date(first);
        prevFirst.setFullYear(prevFirst.getFullYear() - 1);
        const prevLast = new Date(prevFirst.getFullYear(), 11, 31);
        prevStart = startOfDay(prevFirst);
        prevEnd = endOfDay(prevLast);
        break;
      }
    }

    return { start, end, prevStart, prevEnd };
  }

  /**
   * Returns aggregated sales amount and trend for a period
   */
  static async getSalesSummary(
    period: 'daily' | 'weekly' | 'monthly' | 'yearly',
    refDate: Date = new Date()
  ): Promise<SalesSummary> {
    const db = databaseService.getDatabase();
    const { start, end, prevStart, prevEnd } = SalesRepository.computeBounds(period, refDate);

    const currentRow = await db
      .prepare(
        `SELECT COALESCE(SUM(total_amount),0) as amount
         FROM bills
         WHERE created_at >= ? AND created_at <= ?`
      )
      .get([start, end]);

    const prevRow = await db
      .prepare(
        `SELECT COALESCE(SUM(total_amount),0) as amount
         FROM bills
         WHERE created_at >= ? AND created_at <= ?`
      )
      .get([prevStart, prevEnd]);

    const current = (currentRow as any)?.amount || 0;
    const previous = (prevRow as any)?.amount || 0;
    const trend = previous === 0 ? 0 : Math.round(((current - previous) / previous) * 100);

    // Compute total due for the period: sum of bill amounts minus payments received
    let dueAmount = 0;
    try {
      const dueRow = await db
        .prepare(
          `SELECT COALESCE(SUM(b.total_amount), 0) -
                  COALESCE((
                    SELECT SUM(a.value)
                    FROM bill_transaction bt
                    JOIN transaction_payments tp ON tp.transaction_id = bt.transaction_id
                    JOIN assets a ON a.id = tp.asset_id
                    WHERE bt.bill_id IN (
                      SELECT id FROM bills WHERE created_at >= ? AND created_at <= ?
                    )
                  ), 0) AS due
           FROM bills b
           WHERE b.created_at >= ? AND b.created_at <= ?`
        )
        .get([start, end, start, end]);
      dueAmount = Math.max(0, (dueRow as any)?.due || 0);
    } catch {
      // ignore
    }

    return { amount: current, trend, dueAmount };
  }

  /**
   * Returns list of top sales (by total amount) within period
   */
  static async getTopSales(
    period: 'daily' | 'weekly' | 'monthly' | 'yearly',
    refDate: Date = new Date(),
    limit = 5
  ): Promise<TopSale[]> {
    const db = databaseService.getDatabase();
    const { start, end } = SalesRepository.computeBounds(period, refDate);

    const rows: any[] = await db
      .prepare(
        `SELECT b.id, b.total_amount, b.created_at, b.customer_id,
                (SELECT COUNT(*) FROM bill_items bi WHERE bi.bill_id = b.id) as item_count
           FROM bills b
           WHERE b.created_at >= ? AND b.created_at <= ?
           ORDER BY b.total_amount DESC
           LIMIT ?`
      )
      .all([start, end, limit]);

    const sales: TopSale[] = [];

    for (const row of rows) {
      let custName: string | undefined;
      if (row.customer_id) {
        const cust = await CustomerRepository.getById(row.customer_id);
        custName = cust?.name || undefined;
      }

      // Query due amount: totalAmount - sum of payments
      let dueAmount = 0;
      try {
        const paidRow: any = await db
          .prepare(
            `SELECT COALESCE(SUM(a.value), 0) as total_paid
             FROM bill_transaction bt
             JOIN transaction_payments tp ON tp.transaction_id = bt.transaction_id
             JOIN assets a ON a.id = tp.asset_id
             WHERE bt.bill_id = ?`
          )
          .get([row.id]);
        dueAmount = Math.max(0, (row.total_amount || 0) - (paidRow?.total_paid || 0));
      } catch {
        // table may not exist yet, ignore
      }

      // Query distinct item types
      let itemTypes: string[] = [];
      try {
        const typeRows: any[] = await db
          .prepare(
            `SELECT DISTINCT a.type FROM bill_items bi
             JOIN assets a ON a.id = bi.asset_id
             WHERE bi.bill_id = ?`
          )
          .all([row.id]);
        itemTypes = typeRows.map((r: any) => r.type).filter(Boolean);
      } catch {
        // ignore
      }

      sales.push({
        id: row.id,
        billId: row.id,
        customerId: row.customer_id,
        customerName: custName,
        totalAmount: row.total_amount,
        createdAt: row.created_at,
        itemCount: row.item_count || 0,
        dueAmount,
        itemTypes,
      });
    }

    return sales;
  }

  // ---------- Remote helpers ----------
  /**
   * Fetch summary data from backend service
   */
  static async fetchRemoteSummary(
    period: 'daily' | 'weekly' | 'monthly' | 'yearly',
    refDate: Date = new Date()
  ): Promise<SalesSummary | null> {
    try {
      // lazy import to avoid circular dependencies
      const { apiService } = await import('../../services/apiService');
      const { data, error } = await apiService.customRequest<{
        summary?: SalesSummary;
      }>(`/sales?period=${period}&date=${refDate.toISOString()}`);
      if (!error && data && data.summary) {
        return data.summary;
      }
    } catch {
      // ignore
    }
    return null;
  }

  /**
   * Fetch top sales from backend service
   */
  static async fetchRemoteTopSales(
    period: 'daily' | 'weekly' | 'monthly' | 'yearly',
    refDate: Date = new Date(),
    limit = 5
  ): Promise<TopSale[] | null> {
    try {
      const { apiService } = await import('../../services/apiService');
      const { data, error } = await apiService.customRequest<{
        topSales?: TopSale[];
      }>(`/sales?period=${period}&date=${refDate.toISOString()}&limit=${limit}`);
      if (!error && data && data.topSales) {
        // ensure each object exposes billId for our navigation fallback
        return data.topSales.map(ts => ({ ...ts, billId: ts.billId || ts.id }));
      }
    } catch {
      // ignore
    }
    return null;
  }
}
