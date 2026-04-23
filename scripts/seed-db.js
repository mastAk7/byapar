#!/usr/bin/env node

/**
 * Database Seeding Script
 *
 * This script seeds the local SQLite database with sample data including:
 * - Branches (2 sample branches)
 * - Inventory (gold, silver, cash)
 * - Sample bills
 *
 * Usage:
 *   npm run seed
 *
 * Note: This script works with the local SQLite database used by the app.
 * Make sure the app has been initialized at least once before running this.
 */

const path = require('path');
const fs = require('fs');

console.log('🌱 Database Seeding Script\n');
console.log('⚠️  IMPORTANT: This script requires the @libsql/client package.');
console.log('⚠️  For React Native apps, seeding should be done through the app itself.\n');

// SQL statements for seeding
const seedSQL = `
-- Seed Branches
INSERT OR IGNORE INTO branches (id, name, address, gstin, phone, email, sync_status, created_at, updated_at)
VALUES
  ('branch-1', 'Main Branch - Madhuvihar', 'St.11, Veerchowk, Madhuvihar, Delhi', '17837B78U782772', '+91 9876543210', 'main@example.com', 'synced', datetime('now'), datetime('now')),
  ('branch-2', 'Branch 2 - Pitampura', 'St.5, Shivamandi, Pitampura, Delhi', '18373B78U782772', '+91 9876543211', 'branch2@example.com', 'synced', datetime('now'), datetime('now'));

-- Seed Inventory
INSERT OR IGNORE INTO inventory (id, name, type, weight, quantity, rate, sync_status, created_at, updated_at)
VALUES
  ('inv-gold-1', 'Gold Stock', 'gold', 1240, 1240, 6500, 'synced', datetime('now'), datetime('now')),
  ('inv-silver-1', 'Silver Stock', 'silver', 4500, 4500, 80, 'synced', datetime('now'), datetime('now')),
  ('inv-cash-1', 'Cash on Hand', 'cash', NULL, 820000, 1, 'synced', datetime('now'), datetime('now'));

-- Seed Sample Bills
INSERT OR IGNORE INTO bills (
  id, bill_number, branch_id, customer_name, bill_type, items,
  subtotal, gst_amount, total_amount, paid_amount, pending_amount,
  invoice_date, status, gst_applicable, sync_status, created_at, updated_at
)
VALUES
  ('bill-1', 'BILL-001', 'branch-1', 'Rajesh Kumar', 'B2C', '[]',
   40000, 2000, 42000, 0, 42000,
   date('now'), 'completed', 1, 'synced', datetime('now'), datetime('now')),
  ('bill-2', 'BILL-002', 'branch-1', 'Amit Singh', 'B2C', '[]',
   150000, 5000, 145000, 60000, 85000,
   date('now', '-3 days'), 'completed', 1, 'synced', datetime('now'), datetime('now'));
`;

console.log('📋 SQL Seed Commands:');
console.log('═'.repeat(60));
console.log(seedSQL);
console.log('═'.repeat(60));

console.log('\n✅ Copy the SQL commands above and run them in your SQLite database.');
console.log('\n📱 For React Native/Expo apps:');
console.log('   1. The seeding will happen automatically when you open the Dashboard');
console.log('   2. Make sure your app has been initialized at least once');
console.log('   3. If branches are missing, the app will auto-seed on next Dashboard load');
console.log('\n💡 To force immediate seeding:');
console.log('   - Delete inventory data to trigger auto-seeding');
console.log('   - Or manually run these SQL commands in your database tool\n');
