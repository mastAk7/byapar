/**
 * Seed script for demo sales data.
 * Call seedSalesData() from __DEV__ builds to populate the local DB with
 * sample bills spread across the past 30 days.
 */

import { databaseService } from '../services/databaseService';

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function daysAgo(n: number, hour = 10, minute = 30): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export async function seedSalesData(): Promise<void> {
  const db = databaseService.getDatabase();

  // 1. Ensure a branch exists; reuse first found or create one
  let branchRow: any = await db.prepare('SELECT id FROM branch LIMIT 1').get([]);
  if (!branchRow) {
    const branchId = uid('branch');
    await databaseService.execute(
      `INSERT INTO branch (id, name, GSTIN, address, sync_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'synced', datetime('now'), datetime('now'))`,
      [branchId, 'Demo Branch', '27AAPFU0939F1ZV', 'Demo Street, City']
    );
    branchRow = { id: branchId };
  }
  const branchId: string = branchRow.id;

  // 2. Seed customers
  const customers = [
    { name: 'Ravi Kumar',     phone: '9000000001' },
    { name: 'Sneha Gupta',    phone: '9000000002' },
    { name: 'Amit Shah',      phone: '9000000003' },
    { name: 'Priya D',        phone: '9000000004' },
    { name: 'Rajesh Singh',   phone: '9000000005' },
    { name: 'Anaya Jain',     phone: '9000000006' },
    { name: 'Prakash Mathur', phone: '9000000007' },
    { name: 'Chhavi Sethi',   phone: '9000000008' },
  ];

  const custIds: string[] = [];
  for (const c of customers) {
    const existing: any = await db.prepare('SELECT id FROM customer WHERE phone = ?').get([c.phone]);
    if (existing) {
      custIds.push(existing.id);
    } else {
      const cid = uid('cust');
      await databaseService.execute(
        `INSERT INTO customer (id, name, phone, type, sync_status, created_at, updated_at)
         VALUES (?, ?, ?, 'customer', 'synced', datetime('now'), datetime('now'))`,
        [cid, c.name, c.phone]
      );
      custIds.push(cid);
    }
  }

  // 3. Bills config: [customerIdx, totalAmount, dueAmount, daysAgo, hour, minute]
  const billsConfig: [number, number, number, number, number, number][] = [
    [0, 45000,  10000, 0,  14, 25],   // today        – Ravi Kumar
    [1, 32000,  0,     0,  15, 10],   // today        – Sneha Gupta
    [4, 27000,  0,     0,  9,  5],    // today        – Rajesh Singh
    [0, 45000,  10000, 1,  12, 25],   // yesterday    – Ravi Kumar
    [1, 32000,  0,     2,  11, 10],   // 2d ago       – Sneha Gupta
    [2, 125000, 40852, 3,  10, 0],    // this week    – Amit Shah
    [3, 95000,  40852, 3,  10, 30],   // this week    – Priya D
    [5, 225000, 40852, 4,  9,  0],    // this week    – Anaya Jain
    [6, 130000, 40852, 5,  14, 0],    // this week    – Prakash Mathur
    [7, 205000, 40852, 6,  16, 0],    // this week    – Chhavi Sethi
    [0, 38000,  0,     8,  10, 0],    // last week
    [1, 55000,  5000,  9,  11, 0],
    [2, 72000,  0,     10, 14, 0],
    [4, 41000,  8000,  12, 9,  30],
    [3, 90000,  0,     15, 13, 0],    // ~2 weeks ago
    [5, 110000, 25000, 18, 10, 0],
    [6, 63000,  0,     20, 11, 0],
    [7, 48000,  12000, 22, 15, 0],
    [0, 87000,  0,     25, 10, 0],    // ~4 weeks ago
    [2, 145000, 0,     28, 12, 0],
  ];

  let serial = 900; // start high to avoid collision with real bills
  for (const [ci, total, due, ago, hr, min] of billsConfig) {
    const createdAt = daysAgo(ago, hr, min);
    const dateStr = createdAt.slice(0, 10).replace(/-/g, '');
    serial++;
    const billNumber = `INV-${dateStr}${String(serial).padStart(3, '0')}`;

    const existing: any = await db.prepare('SELECT 1 FROM bills WHERE bill_number = ?').get([billNumber]);
    if (existing) continue; // already seeded

    const itemTotal = Math.round(total / 1.03);
    const gst = total - itemTotal;
    const paid = total - due;

    const billId     = uid('bill');
    const assetId    = uid('asset');
    const billItemId = uid('bi');

    // Insert debit asset (item sold)
    await databaseService.execute(
      `INSERT INTO assets (id, name, type, value, weight, purity, making, discount, action, sync_status, created_at, updated_at)
       VALUES (?, 'Gold Necklace', 'gold', ?, 10, '22k', 1000, 0, 'debit', 'synced', ?, ?)`,
      [assetId, itemTotal, createdAt, createdAt]
    );

    // Insert bill
    await databaseService.execute(
      `INSERT INTO bills (id, branch_id, customer_id, item_total, GST, total_amount, bill_type, status, bill_number, sync_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'b2c', ?, ?, 'synced', ?, ?)`,
      [billId, branchId, custIds[ci], itemTotal, gst, total,
       due > 0 ? 'pending' : 'paid', billNumber, createdAt, createdAt]
    );

    // Insert bill_item linking bill → asset
    await databaseService.execute(
      `INSERT INTO bill_items (id, bill_id, asset_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
      [billItemId, billId, assetId, createdAt, createdAt]
    );

    // If any payment was made, record it
    if (paid > 0) {
      const payAssetId = uid('asset');
      // transaction_id is just a string identifier shared by bill_transaction + transaction_payments
      const txId = uid('tx');
      const btId = uid('bt');

      // Credit asset for payment received
      await databaseService.execute(
        `INSERT INTO assets (id, name, type, value, action, sync_status, created_at, updated_at)
         VALUES (?, 'Cash Payment', 'cash', ?, 'credit', 'synced', ?, ?)`,
        [payAssetId, paid, createdAt, createdAt]
      );

      // Link transaction to bill
      await databaseService.execute(
        `INSERT INTO bill_transaction (id, bill_id, transaction_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [btId, billId, txId, createdAt, createdAt]
      );

      // Record payment (payment_id is AUTOINCREMENT – omit it)
      await databaseService.execute(
        `INSERT INTO transaction_payments (transaction_id, asset_id, created_at, updated_at)
         VALUES (?, ?, ?, ?)`,
        [txId, payAssetId, createdAt, createdAt]
      );
    }
  }

  console.log('[seedSalesData] Done – seeded demo bills.');
}
