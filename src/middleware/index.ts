/**
 * Middleware exports - Offline-first data layer
 */

export * from './types';
export { DashboardRepository } from './repositories/DashboardRepository';
export { BillingRepository } from './repositories/BillingRepository';
export { BranchRepository } from './repositories/BranchRepository';
export { CustomerRepository } from './repositories/CustomerRepository';
export { InventoryRepository } from './repositories/InventoryRepository';
export { TransactionRepository } from './repositories/TransactionRepository';
export { DocumentRepository } from './repositories/DocumentRepository';
export { autoSyncManager } from './sync/AutoSyncManager';
export { documentSyncManager } from './sync/DocumentSyncManager';
export { createTablesSQL, createIndexesSQL } from './database/schema';
