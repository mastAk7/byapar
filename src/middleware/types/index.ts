/**
 * Core data types for the offline-first middleware system
 */

// Sync status for offline-first operations
export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

// Base entity with sync metadata
export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
  lastSyncedAt?: string;
  localId?: string; // Temporary local ID before sync
}

// Branch entity
export interface Branch extends BaseEntity {
  name: string;
  gstin: string;
  ownerName: string;
  state: string;
  pinCode: string;
  address: string;
  shopLogo?: string; // document_id
  aadhaar?: string;
  businessType?: string;
  ownerPhoto?: string;
  branchStatus: 'active' | 'closed';
}

// Document entity
export interface Document {
  id: string;
  name: string;
  documentPathLocal: string;
  documentPathRemote?: string;
  createdAt: string;
  updatedAt: string;
}

// Customer entity
export interface Customer extends BaseEntity {
  name: string;
  phone: string;
  govId?: string; // GST/PAN
  aadhaar?: string;
  address?: string;
  type: 'customer' | 'wholesaler';
}

// Asset entity
export interface Asset {
  id: string;
  name: string;
  type: 'gold' | 'silver' | 'diamond' | 'cash' | 'bank';
  value?: number;
  weight?: number;
  purity?: string;
  making?: number;
  discount?: number;
  costPerGram?: number;
  action: 'credit' | 'debit';
  createdAt: string;
  updatedAt: string;
}

// Bill entity
export interface Bill extends BaseEntity {
  id: string;
  branchId: string;
  customerId: string;
  itemTotal: number;
  taxAmount: number; // GST
  totalAmount: number;
  dueDate?: string;
  billType: 'b2b' | 'b2c';
  status: 'pending' | 'paid';
  billNumber?: string; // Keep for convenience
}

// Bill Item
export interface BillItem {
  id: string;
  billId: string;
  assetId: string;
  createdAt: string;
  updatedAt: string;
}

// Bill Document
export interface BillDocument {
  id: string;
  billId: string;
  documentId: string;
  createdAt: string;
  updatedAt: string;
}

// Bill Transaction
export interface BillTransaction {
  id: string;
  billId: string;
  transactionId: string;
  comments?: string;
  createdAt: string;
  updatedAt: string;
}

// Transaction Payment
export interface TransactionPayment {
  paymentId: string; // auto gen by DB
  transactionId: string;
  assetId: string;
  createdAt: string;
  updatedAt: string;
}

// Transaction Object (as requested in flow)
export interface TransactionObject {
  transactionId: string;
  payments: Asset[];
}

// Sync queue item
export interface SyncQueueItem {
  id: string;
  entityType: 'bill' | 'customer' | 'asset' | 'branch' | 'document' | 'transaction' | 'payment';
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  data: any;
  retryCount: number;
  createdAt: string;
  lastAttemptAt?: string;
  error?: string;
}

// Common interfaces
export interface GoldRate extends BaseEntity {
  date: string;
  rate22K: number;
  rate24K: number;
  rate18K?: number;
  silverRate?: number;
  branchId?: string;
}

export interface BusinessSettings extends BaseEntity {
  businessName: string;
  ownerName: string;
  businessType: string;
  gstin?: string;
  address?: string;
  phone?: string;
  email?: string;
  defaultBranchId?: string;
}

// Network status
export interface NetworkStatus {
  isOnline: boolean;
  isConnected: boolean;
  connectionType?: 'wifi' | 'cellular' | 'ethernet' | 'unknown';
  lastCheckedAt: string;
}

// Dashboard Summary
export interface DashboardSummary {
  inventory: {
    gold: { weight: number; value: number };
    silver: { weight: number; value: number };
    cash: number;
    otherItems: number;
  };
  payments: { toReceive: number; toPay: number };
  sales: {
    today: { amount: number; trend: number };
    week: { amount: number; trend: number };
    month: { amount: number; trend: number };
  };
}

// Sales screen data structures
export interface SalesSummary {
  amount: number;
  trend: number; // percentage vs previous period
  dueAmount?: number;
}

export interface TopSale {
  id: string;          // this is the bill id when coming from local DB
  billId?: string;     // remote API may provide explicit billId
  customerId: string;
  customerName?: string;
  totalAmount: number;
  createdAt: string;
  itemCount: number;
  dueAmount?: number;
  itemTypes?: string[];
}
