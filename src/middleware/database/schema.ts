/**
 * Database schema for all tables
 */

export const createTablesSQL = {
  branch: `
    CREATE TABLE IF NOT EXISTS branch (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      GSTIN TEXT,
      Owner_name TEXT,
      state TEXT,
      pin_code TEXT,
      address TEXT,
      shop_logo TEXT, -- document_id
      aadhaar TEXT,
      business_type TEXT,
      owner_photo TEXT,
      branch_status TEXT NOT NULL DEFAULT 'active', -- active/closed
      sync_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_synced_at TEXT,
      local_id TEXT
    )
  `,

  document: `
    CREATE TABLE IF NOT EXISTS document (
      id TEXT PRIMARY KEY,
      name TEXT,
      document_path_local TEXT,
      document_path_remote TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `,

  customer: `
    CREATE TABLE IF NOT EXISTS customer (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      gov_id TEXT, -- GST/PAN
      aadhaar TEXT,
      address TEXT,
      type TEXT NOT NULL DEFAULT 'customer', -- customer/wholesaler
      sync_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_synced_at TEXT,
      local_id TEXT
    )
  `,

  bills: `
    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      branch_id TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      item_total REAL NOT NULL,
      GST REAL NOT NULL,
      total_amount REAL NOT NULL,
      due_date TEXT,
      bill_type TEXT NOT NULL, -- b2b/b2c
      status TEXT NOT NULL DEFAULT 'pending', -- pending/paid
      bill_number TEXT UNIQUE, -- for backward compatibility/FE use
      sync_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_synced_at TEXT,
      local_id TEXT
    )
  `,

  bill_items: `
    CREATE TABLE IF NOT EXISTS bill_items (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL,
      asset_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `,

  bill_documents: `
    CREATE TABLE IF NOT EXISTS bill_documents (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL,
      document_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `,

  bill_transaction: `
    CREATE TABLE IF NOT EXISTS bill_transaction (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL,
      transaction_id TEXT NOT NULL,
      comments TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `,

  transaction_payments: `
    CREATE TABLE IF NOT EXISTS transaction_payments (
      payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id TEXT NOT NULL,
      asset_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `,

  assets: `
    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      name TEXT,
      type TEXT NOT NULL, -- gold/silver/diamond/cash/bank/gold_cash/silver_cash
      value REAL,
      weight REAL,
      purity TEXT,
      making REAL,
      discount REAL,
      cost_per_gram REAL,
      action TEXT NOT NULL, -- credit/debit
      sync_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_synced_at TEXT,
      local_id TEXT
    )
  `,

  gold_rates: `
    CREATE TABLE IF NOT EXISTS gold_rates (
      type TEXT PRIMARY KEY,
      rate REAL NOT NULL,
      next_update TEXT NOT NULL
    )
  `,

  purity_rates: `
    CREATE TABLE IF NOT EXISTS purity_rates (
      type TEXT NOT NULL,
      purity TEXT NOT NULL,
      rate REAL NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (type, purity)
    )
  `,

  inventory: `
    CREATE TABLE IF NOT EXISTS inventory (
      id TEXT PRIMARY KEY,
      due_cash REAL,
      due_metal REAL,
      sync_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_synced_at TEXT,
      local_id TEXT
    )
  `,

  inventory_assets: `
    CREATE TABLE IF NOT EXISTS inventory_assets (
      id TEXT PRIMARY KEY,
      inventory_id TEXT NOT NULL,
      asset_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `,

  inventory_transaction: `
    CREATE TABLE IF NOT EXISTS inventory_transaction (
      transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
      inventory_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `,

  inventory_payments: `
    CREATE TABLE IF NOT EXISTS inventory_payments (
      payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER NOT NULL,
      asset_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `,

  sync_queue: `
    CREATE TABLE IF NOT EXISTS sync_queue (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      operation TEXT NOT NULL,
      data TEXT NOT NULL,
      retry_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      last_attempt_at TEXT,
      error TEXT
    )
  `,
};

// Create indexes for better query performance
export const createIndexesSQL = [
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_name ON customer(name)',
  'CREATE INDEX IF NOT EXISTS idx_customer_phone ON customer(phone)',
  'CREATE INDEX IF NOT EXISTS idx_customer_sync_status ON customer(sync_status)',
  'CREATE INDEX IF NOT EXISTS idx_bills_customer_id ON bills(customer_id)',
  'CREATE INDEX IF NOT EXISTS idx_bills_branch_id ON bills(branch_id)',
  'CREATE INDEX IF NOT EXISTS idx_bill_items_bill_id ON bill_items(bill_id)',
  'CREATE INDEX IF NOT EXISTS idx_bill_transaction_bill_id ON bill_transaction(bill_id)',
  'CREATE INDEX IF NOT EXISTS idx_transaction_payments_transaction_id ON transaction_payments(transaction_id)',
  'CREATE INDEX IF NOT EXISTS idx_assets_type ON assets(type)',
  'CREATE INDEX IF NOT EXISTS idx_sync_queue_entity_type ON sync_queue(entity_type)',
  'CREATE INDEX IF NOT EXISTS idx_inventory_assets_inventory_id ON inventory_assets(inventory_id)',
  'CREATE INDEX IF NOT EXISTS idx_inventory_transaction_inventory_id ON inventory_transaction(inventory_id)',
  'CREATE INDEX IF NOT EXISTS idx_inventory_payments_transaction_id ON inventory_payments(transaction_id)',
  'CREATE INDEX IF NOT EXISTS idx_document_path_remote ON document(document_path_remote)',
];
