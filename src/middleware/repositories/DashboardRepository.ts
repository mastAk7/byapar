import { databaseService } from '../../services/databaseService';
import type { DashboardSummary } from '../types';

/**
 * Dashboard Repository - Aggregates data for dashboard view
 * All reads use databaseService.query() for consistency.
 */
export class DashboardRepository {
  static async getSummary(): Promise<DashboardSummary> {
    // Inventory: net weight/value per type using databaseService.query
    const invRows = await databaseService.query(`
      SELECT
        COALESCE(SUM(CASE WHEN LOWER(type) = 'gold' AND action = 'credit' THEN COALESCE(weight, 0) ELSE 0 END), 0) -
        COALESCE(SUM(CASE WHEN LOWER(type) = 'gold' AND action = 'debit' THEN COALESCE(weight, 0) ELSE 0 END), 0) AS gold_weight,
        COALESCE(SUM(CASE WHEN LOWER(type) = 'silver' AND action = 'credit' THEN COALESCE(weight, 0) ELSE 0 END), 0) -
        COALESCE(SUM(CASE WHEN LOWER(type) = 'silver' AND action = 'debit' THEN COALESCE(weight, 0) ELSE 0 END), 0) AS silver_weight,
        COALESCE(SUM(CASE WHEN LOWER(type) = 'cash' AND action = 'credit' THEN COALESCE(value, 0) ELSE 0 END), 0) -
        COALESCE(SUM(CASE WHEN LOWER(type) = 'cash' AND action = 'debit' THEN COALESCE(value, 0) ELSE 0 END), 0) AS cash_amount,
        (SELECT COUNT(DISTINCT LOWER(type)) FROM assets WHERE LOWER(type) NOT IN ('gold', 'silver', 'cash')) AS other_type_count
      FROM assets
    `);
    const inv = invRows[0] || {};

    // Pending payments
    const payRows = await databaseService.query(`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'pending' THEN total_amount ELSE 0 END), 0) as to_receive,
        0 as to_pay
      FROM bills
    `);
    const pay = payRows[0] || {};

    // Sales: today, week, month
    const today = new Date().toISOString().split('T')[0];
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];

    const [todayRows, weekRows, monthRows] = await Promise.all([
      databaseService.query(
        "SELECT COALESCE(SUM(total_amount), 0) as amount FROM bills WHERE DATE(created_at) = ? AND status = 'paid'",
        [today]
      ),
      databaseService.query(
        "SELECT COALESCE(SUM(total_amount), 0) as amount FROM bills WHERE DATE(created_at) >= ? AND status = 'paid'",
        [weekAgo]
      ),
      databaseService.query(
        "SELECT COALESCE(SUM(total_amount), 0) as amount FROM bills WHERE DATE(created_at) >= ? AND status = 'paid'",
        [monthAgo]
      ),
    ]);

    return {
      inventory: {
        gold: {
          weight: Number(inv.gold_weight) || 0,
          value: (Number(inv.gold_weight) || 0) * 6500,
        },
        silver: {
          weight: Number(inv.silver_weight) || 0,
          value: (Number(inv.silver_weight) || 0) * 80,
        },
        cash: Number(inv.cash_amount) || 0,
        otherItems: Number(inv.other_type_count) || 0,
      },
      payments: {
        toReceive: Number(pay.to_receive) || 0,
        toPay: Number(pay.to_pay) || 0,
      },
      sales: {
        today: { amount: Number(todayRows[0]?.amount) || 0, trend: 12 },
        week: { amount: Number(weekRows[0]?.amount) || 0, trend: 12 },
        month: { amount: Number(monthRows[0]?.amount) || 0, trend: -5 },
      },
    };
  }
}
