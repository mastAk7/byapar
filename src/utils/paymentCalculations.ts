/**
 * Payment Calculation Utilities
 * Extracted business logic for payment processing, calculations, and formatting
 */

import { DEFAULT_PRICE_PER_GRAM } from '../config/constants';

/** Default rate per gram (₹/gram) for gold/silver when adding bill items – from app constant */
export const DEFAULT_RATE_PER_GRAM = DEFAULT_PRICE_PER_GRAM;

// ============================================================================
// DATE UTILITIES
// ============================================================================

/**
 * Get default due date (30 days from today)
 */
export const getDefaultDueDate = (): Date => {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  return date;
};

/**
 * Get minimum due date (today at midnight)
 */
export const getMinDueDate = (): Date => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

/**
 * Format date as locale string (en-IN format)
 * Example: 22 Jan 2026
 */
export const formatDate = (date: Date): string =>
  date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

/**
 * Validate if a date is valid and >= today
 */
export const isValidDueDate = (date: Date): boolean => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const picked = new Date(date);
  picked.setHours(0, 0, 0, 0);
  return picked >= today;
};

// ============================================================================
// PARSING & VALIDATION UTILITIES
// ============================================================================

/**
 * Safely parse float with fallback to 0
 */
export const safeParseFloat = (value: string | number): number => {
  const parsed = parseFloat(String(value));
  return isNaN(parsed) ? 0 : parsed;
};

/**
 * Check if a value is greater than 0 (accounting for floating point precision)
 */
export const isPositiveValue = (value: string | number): boolean => {
  return safeParseFloat(value) > 0.001;
};

// ============================================================================
// AMOUNT CALCULATIONS
// ============================================================================

/**
 * Calculate total metal weight (gold + silver + diamond)
 */
export const calculateTotalMetalWeight = (
  goldWeight: string,
  silverWeight: string,
  diamondWeight: string
): number => {
  return (
    safeParseFloat(goldWeight) +
    safeParseFloat(silverWeight) +
    safeParseFloat(diamondWeight)
  );
};

/**
 * Calculate total cash received (cash + bank transfer)
 */
export const calculateTotalCashReceived = (
  cashPayment: string,
  bankTransfer: string
): number => {
  return safeParseFloat(cashPayment) + safeParseFloat(bankTransfer);
};

/**
 * Calculate total received (for B2C: cash + bank + gold + silver)
 */
export const calculateTotalReceived = (
  cashPayment: string,
  bankTransfer: string,
  goldPayment: string,
  silverPayment: string
): number => {
  return (
    safeParseFloat(cashPayment) +
    safeParseFloat(bankTransfer) +
    safeParseFloat(goldPayment) +
    safeParseFloat(silverPayment)
  );
};

/**
 * Calculate due amount (totalPayable - totalCashReceived)
 */
export const calculateDueAmount = (
  totalPayable: number,
  totalCashReceived: number
): number => {
  return Math.max(0, totalPayable - totalCashReceived);
};

/**
 * Calculate pending metal weight based on due amount
 */
export const calculatePendingMetalWeight = (
  dueAmount: number,
  goldPricePerGram: number = DEFAULT_RATE_PER_GRAM
): number => {
  return dueAmount / goldPricePerGram;
};

/**
 * Calculate pending amount (totalPayable - totalReceived)
 */
export const calculatePendingAmount = (
  totalPayable: number,
  totalReceived: number
): number => {
  return Math.max(0, totalPayable - totalReceived);
};

// ============================================================================
// DISPLAY FORMATTING UTILITIES
// ============================================================================

/**
 * Format amount as currency with locale formatting
 * Example: ₹1,23,456
 */
export const formatCurrency = (amount: number): string => {
  return Math.round(amount).toLocaleString('en-IN');
};

/**
 * Format weight with proper precision (rounded to 2 decimals)
 * Example: 12.45g
 */
export const formatWeight = (weight: number, decimals: number = 2): string => {
  const multiplier = Math.pow(10, decimals);
  return `${Math.round(weight * multiplier) / multiplier}g`;
};

/**
 * Format weight for dashboard: show in grams, or in kg if |weight| >= 1000g
 * Example: 250g, 1.5kg, -500g, -1.2kg
 */
export const formatWeightDisplay = (weightGrams: number): string => {
  const sign = weightGrams < 0 ? '-' : '';
  const abs = Math.abs(weightGrams);
  if (abs >= 1000) {
    const kg = abs / 1000;
    const kgStr = kg % 1 === 0 ? kg.toFixed(0) : kg.toFixed(1);
    return `${sign}${kgStr}kg`;
  }
  const gStr = abs < 1 && abs > 0 ? abs.toFixed(2) : Math.round(abs).toString();
  return `${sign}${gStr}g`;
};

/**
 * Format amount for display with proper rounding
 */
export const formatAmount = (amount: number): string => {
  return Math.round(amount).toLocaleString('en-IN');
};

// ============================================================================
// ASSET BUILDING UTILITIES
// ============================================================================

interface PaymentAsset {
  type: 'gold' | 'silver' | 'diamond' | 'cash' | 'bank';
  weight?: number;
  value?: number;
  purity?: string;
  name: string;
  costPerGram?: number;
}

interface PaymentFormState {
  goldWeight: string;
  silverWeight: string;
  diamondWeight: string;
  goldPurity: string;
  silverPurity: string;
  goldRatePerGram?: string;
  silverRatePerGram?: string;
  diamondRatePerGram?: string;
  cashPayment: string;
  bankTransfer: string;
  goldPayment: string;
  silverPayment: string;
}

/**
 * Build payment assets array based on bill type and form state
 * Consolidates complex conditional logic for B2B vs B2C
 */
export const buildPaymentAssets = (
  billType: 'B2B' | 'B2C',
  formState: PaymentFormState
): PaymentAsset[] => {
  const assets: PaymentAsset[] = [];

  if (billType === 'B2B') {
    // B2B: Metal payments with weight, purity, and optional price/gm (valuation)
    if (isPositiveValue(formState.goldWeight)) {
      const weight = safeParseFloat(formState.goldWeight);
      const rate = safeParseFloat(formState.goldRatePerGram ?? '');
      assets.push({
        type: 'gold',
        weight,
        purity: formState.goldPurity,
        name: 'Gold Payment',
        ...(rate > 0 && { costPerGram: rate, value: weight * rate }),
      });
    }

    if (isPositiveValue(formState.silverWeight)) {
      const weight = safeParseFloat(formState.silverWeight);
      const rate = safeParseFloat(formState.silverRatePerGram ?? '');
      assets.push({
        type: 'silver',
        weight,
        purity: formState.silverPurity,
        name: 'Silver Payment',
        ...(rate > 0 && { costPerGram: rate, value: weight * rate }),
      });
    }

    if (isPositiveValue(formState.diamondWeight)) {
      const weight = safeParseFloat(formState.diamondWeight);
      const rate = safeParseFloat(formState.diamondRatePerGram ?? '');
      assets.push({
        type: 'diamond',
        weight,
        name: 'Diamond Payment',
        ...(rate > 0 && { costPerGram: rate, value: weight * rate }),
      });
    }

    if (isPositiveValue(formState.cashPayment)) {
      assets.push({
        type: 'cash',
        value: safeParseFloat(formState.cashPayment),
        name: 'Cash Payment',
      });
    }

    if (isPositiveValue(formState.bankTransfer)) {
      assets.push({
        type: 'bank',
        value: safeParseFloat(formState.bankTransfer),
        name: 'Bank Transfer',
      });
    }
  } else {
    // B2C: Value-based payments
    if (isPositiveValue(formState.goldPayment)) {
      assets.push({
        type: 'gold',
        value: safeParseFloat(formState.goldPayment),
        name: 'Gold Payment',
      });
    }

    if (isPositiveValue(formState.silverPayment)) {
      assets.push({
        type: 'silver',
        value: safeParseFloat(formState.silverPayment),
        name: 'Silver Payment',
      });
    }

    if (isPositiveValue(formState.cashPayment)) {
      assets.push({
        type: 'cash',
        value: safeParseFloat(formState.cashPayment),
        name: 'Cash Payment',
      });
    }

    if (isPositiveValue(formState.bankTransfer)) {
      assets.push({
        type: 'bank',
        value: safeParseFloat(formState.bankTransfer),
        name: 'Bank Transfer',
      });
    }
  }

  return assets;
};

// ============================================================================
// VALIDATION UTILITIES
// ============================================================================

/**
 * Validate payment data has at least one payment method
 */
export const hasValidPayment = (assets: PaymentAsset[]): boolean => {
  return assets.length > 0;
};

/**
 * Validate if total payments meet or exceed due amount
 */
export const isSufficientPayment = (
  totalReceived: number,
  totalPayable: number
): boolean => {
  return totalReceived >= totalPayable;
};
