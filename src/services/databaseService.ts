import { connect, Database } from '@tursodatabase/sync-react-native';
import Constants from 'expo-constants';

/**
 * DatabaseService handles Turso embedded replica with offline-first sync.
 * 
 * Features:
 * - Local-first: All reads/writes happen on local SQLite replica
 * - Automatic sync: Pull remote changes and push local changes
 * - Offline support: Fully functional without internet connection
 */
class DatabaseService {
  private db: Database | null = null;
  private currentDbName: string | null = null;

  /**
   * Initialize a Turso embedded replica for a specific business database.
   * 
   * @param dbName - Database name returned from backend (e.g., MD5 hash)
   */
  async initDatabase(dbName: string): Promise<void> {
    try {
      // Don't re-initialize if it's the same database
      if (this.db && this.currentDbName === dbName) {
        // console.log(`Database '${dbName}' already initialized`);
        return;
      }

      // Close existing connection if switching databases
      if (this.db) {
        await this.db.close();
        // console.log(`Closed previous database connection: ${this.currentDbName}`);
      }

      const orgSlug = Constants.expoConfig?.extra?.TURSO_ORG_SLUG || 
                      process.env.EXPO_PUBLIC_TURSO_ORG_SLUG;
      const groupToken = Constants.expoConfig?.extra?.TURSO_GROUP_TOKEN || 
                         process.env.EXPO_PUBLIC_TURSO_GROUP_TOKEN;

      if (!orgSlug || !groupToken) {
        throw new Error('Missing Turso configuration. Check EXPO_PUBLIC_TURSO_ORG_SLUG and EXPO_PUBLIC_TURSO_GROUP_TOKEN in .env.local');
      }

      const syncUrl = `libsql://${dbName}-${orgSlug}.turso.io`;

      // console.log(`Initializing Turso embedded replica: ${dbName}`);
      // console.log(`Sync URL: ${syncUrl}`);

      // Create embedded replica with sync
      this.db = await connect({
        path: `${dbName}.db`, // Local SQLite file
        url: syncUrl, // Remote Turso database
        authToken: groupToken,
      });

      this.currentDbName = dbName;

      // Pull latest changes from remote (offline-safe)
      try {
        await this.db.pull();
        // console.log('✅ Initial sync completed (pull)');
      } catch (pullError: any) {
        const msg = pullError?.message ?? String(pullError);
        const isNetworkError = /network request failed|fetch failed|ECONNREFUSED|ETIMEDOUT|network error/i.test(msg) || msg.includes('HTTP request failed');
        if (isNetworkError) {
          // offline start — use local DB, sync when online
        } else {
          throw pullError;
        }
      }

      // Initialize schema if needed
      await this.initializeSchema();

      // console.log(`✅ Database initialized: ${dbName}`);
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }

  /**
   * Initialize database schema (all business tables)
   */
  private async initializeSchema(): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    try {
      const { createTablesSQL, createIndexesSQL } = await import('../middleware/database/schema');

      // Create all tables
      for (const [, sql] of Object.entries(createTablesSQL)) {
        await this.db.prepare(sql).run();
      }

      // Create indexes
      for (const indexSQL of createIndexesSQL) {
        await this.db.prepare(indexSQL).run();
      }

      // Run migrations (safe to re-run — errors ignored)
      const migrations = [
        'ALTER TABLE inventory ADD COLUMN customer_id TEXT',
        'ALTER TABLE inventory ADD COLUMN branch_id TEXT',
        // Drop old gold_rates schema (incompatible columns) and recreate with new 3-column schema
        'DROP TABLE IF EXISTS gold_rates',
        'CREATE TABLE IF NOT EXISTS gold_rates (type TEXT PRIMARY KEY, rate REAL NOT NULL, next_update TEXT NOT NULL)',
        'CREATE TABLE IF NOT EXISTS purity_rates (type TEXT NOT NULL, purity TEXT NOT NULL, rate REAL NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (type, purity))',
      ];
      for (const migration of migrations) {
        try {
          await this.db.prepare(migration).run();
        } catch {
          // Column already exists — ignore
        }
      }

      // console.log('✅ Full schema initialized with all business tables');
    } catch (error: any) {
      // Ignore "table already exists" errors
      if (!error.message?.includes('already exists')) {
        console.error('Schema initialization error:', error);
        throw error;
      }
    }
  }

  /**
   * Get the current database instance.
   * Throws error if database is not initialized.
   */
  getDatabase(): Database {
    if (!this.db) {
      throw new Error('Database not initialized. Call initDatabase() first.');
    }
    return this.db;
  }

  /**
   * Execute a SQL query with parameters
   * Auto-syncs after write operations
   */
  async execute(sql: string, params: any[] = []): Promise<any> {
    const db = this.getDatabase();
    const stmt = db.prepare(sql);
    const result = await stmt.run(params);

    // Trigger auto-sync after write operations
    const isWriteOperation = /^(INSERT|UPDATE|DELETE)/i.test(sql.trim());
    if (isWriteOperation) {
      // const operation = sql.trim().split(' ')[0].toUpperCase();
      // console.log(`✍️  [DatabaseService] Write operation detected: ${operation}`);
      // console.log(`   - Scheduling auto-sync...`);

      // Dynamic import to avoid circular dependency
      import('../middleware/sync/AutoSyncManager').then(({ autoSyncManager }) => {
        autoSyncManager.scheduleSyncAfterWrite();
      });
    }

    return result;
  }

  /**
   * Execute a SELECT query and return all rows
   */
  async query(sql: string, params: any[] = []): Promise<any[]> {
    const db = this.getDatabase();
    const stmt = db.prepare(sql);
    const result = await stmt.all(params);
    return result || [];
  }

  /**
   * Check if database is initialized
   */
  isInitialized(): boolean {
    return this.db !== null;
  }

  /**
   * Pull remote changes to local database
   */
  async pull(): Promise<void> {
    // console.log('📥 [DatabaseService] Pulling remote changes...');
    try {
      const db = this.getDatabase();
      await db.pull();
    } catch (error: any) {
      console.error('❌ [DatabaseService] Pull failed:', error);
      throw error;
    }
  }

  /**
   * Push local changes to remote Turso database
   */
  async push(): Promise<void> {
    // console.log('📤 [DatabaseService] Pushing local changes...');
    try {
      const db = this.getDatabase();
      await db.push();
    } catch (error: any) {
      console.error('❌ [DatabaseService] Push failed:', error);
      throw error;
    }
  }

  /**
   * Bidirectional sync: pull then push
   */
  async sync(): Promise<void> {
    // console.log('🔄 [DatabaseService] Starting bidirectional sync...');
    // console.log(`   - Database: ${this.currentDbName}`);
    // console.log(`   - Time: ${new Date().toISOString()}`);

    try {
      await this.pull();
      await this.push();
      // console.log('✅ [DatabaseService] Bidirectional sync completed successfully');
    } catch (error: any) {
      console.error('❌ [DatabaseService] Sync failed:', error);
      console.error('   - Error message:', error.message);
      console.error('   - Error code:', error.code);
      throw error;
    }
  }

  /**
   * Clear all local data from every table, then pull fresh data from remote.
   * Useful for resetting local state without losing remote data.
   */
  async clearAllLocalData(): Promise<void> {
    const db = this.getDatabase();
    const tables = [
      'inventory_payments',
      'inventory_assets',
      'inventory_transaction',
      'inventory',
      'transaction_payments',
      'bill_transaction',
      'bill_items',
      'bills',
      'assets',
      'gold_rates',
      'sync_queue',
      'customer',
      'document',
      'branch',
    ];
    for (const table of tables) {
      try {
        await db.prepare(`DELETE FROM ${table}`).run();
      } catch {
        // Table may not exist yet — safe to ignore
      }
    }
    // Pull fresh data from remote
    try {
      await db.pull();
    } catch {
      // Ignore network errors — local data is cleared
    }
  }

  /**
   * Close the database connection
   */
  async close(): Promise<void> {
    if (this.db) {
      await this.db.close();
      // console.log(`Database connection closed: ${this.currentDbName}`);
      this.db = null;
      this.currentDbName = null;
    }
  }
}

export const databaseService = new DatabaseService();
