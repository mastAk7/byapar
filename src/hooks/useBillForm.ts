import { useState } from 'react';
import { safeParseFloat } from '../utils/paymentCalculations';

export interface FormBillItem {
  id: string;
  name: string;
  purity: string;
  weight: string;
  price: number;
  makingCharges: number;
  discount: number;
  /** For display and edit pre-fill: show as % or ₹ */
  makingType?: 'amount' | 'percent';
  makingPercent?: number;
  discountType?: 'amount' | 'percent';
  discountPercent?: number;
  type: string;
  costPerGram: number;
}

export interface UseBillFormReturn {
  billItems: FormBillItem[];
  editingItemId: string | null;
  gstApplicable: boolean;
  itemsTotal: number;
  gstAmount: number;
  totalPayable: number;
  itemsCount: number;
  addOrUpdateItem: (itemData: any, editingId?: string | null) => void;
  editItem: (itemId: string) => void;
  deleteItem: (itemId: string) => void;
  setGstApplicable: (value: boolean) => void;
  resetBill: () => void;
}

/**
 * Custom hook for managing bill form state and operations
 * Handles bill items, GST calculations, and item CRUD operations
 */
export function useBillForm(): UseBillFormReturn {
  const [billItems, setBillItems] = useState<FormBillItem[]>([]);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [gstApplicable, setGstApplicable] = useState(true);

  const itemsTotal = billItems.reduce(
    (sum, item) =>
      sum +
      safeParseFloat(item.price) +
      safeParseFloat(item.makingCharges) -
      safeParseFloat(item.discount),
    0
  );
  const gstAmount = gstApplicable ? Math.round((itemsTotal * 0.03) * 100) / 100 : 0;
  const totalPayable = Math.round((itemsTotal + gstAmount) * 100) / 100;
  const itemsCount = billItems.length;

  const getHighestPurity = (type: string) => {
    if (type && type.toLowerCase() === 'gold') return 24;
    if (type && type.toLowerCase() === 'silver') return 100;
    return null;
  };

  const parsePurity = (purity: string, type: string) => {
    if (type && type.toLowerCase() === 'gold') {
      const match = purity.match(/(\d+)/);
      return match ? parseFloat(match[1]) : 24;
    }
    if (type && type.toLowerCase() === 'silver') {
      const match = purity.match(/(\d+)/);
      return match ? parseFloat(match[1]) : 100;
    }
    return 1;
  };

  const addOrUpdateItem = (itemData: any, editingId?: string | null) => {
    // Defensive validation for all numeric fields

    // Parse all values as numbers and log for debug
    let costPerGram = Number(itemData.costPerGram);
    let weight = Number(itemData.weight);
    let rawMaking = Number(itemData.making);
    let rawDiscount = Number(itemData.discount || 0);
    // Debug log all inputs
    // eslint-disable-next-line no-console
    console.log('[addOrUpdateItem] Inputs:', { weight, costPerGram, rawMaking, rawDiscount, itemData });

    // Clamp values to reasonable ranges
    if (isNaN(weight) || weight <= 0 || weight > 10000) {
      alert('Weight must be between 0 and 10,000 grams.');
      return;
    }
    if (isNaN(costPerGram) || costPerGram <= 0 || costPerGram > 1000000) {
      alert('Cost per gram must be between 0 and 1,000,000.');
      return;
    }
    if (isNaN(rawMaking) || rawMaking < 0 || rawMaking > 1000000) {
      alert('Making charge/percent is too large or invalid.');
      return;
    }
    if (isNaN(rawDiscount) || rawDiscount < 0 || rawDiscount > 1000000) {
      alert('Discount is too large or invalid.');
      return;
    }

    const baseAmount = weight * costPerGram;
    const itemPrice = baseAmount;

    const makingType = itemData.makingType || 'amount';
    let makingCharges = rawMaking;
    if (makingType === 'percent' && rawMaking > 0) {
      const type = itemData.type || 'gold';
      const purity = parsePurity(itemData.purity || '', type);
      const highestPurity = getHighestPurity(type);
      let adjustedValue = baseAmount;
      if (highestPurity && purity && purity !== highestPurity) {
        adjustedValue = baseAmount * (highestPurity / purity);
      }
      // Debug log for adjustedValue
      // eslint-disable-next-line no-console
      console.log('[addOrUpdateItem] adjustedValue:', adjustedValue, 'baseAmount:', baseAmount, 'highestPurity:', highestPurity, 'purity:', purity);
      makingCharges = Math.round((adjustedValue * rawMaking) / 100 * 100) / 100;
      // Relaxed threshold and debug log
      if (makingCharges < 0 || makingCharges > 10000000 || isNaN(makingCharges)) {
        // eslint-disable-next-line no-console
        console.warn('Debug: Calculated makingCharges =', makingCharges, 'weight:', weight, 'costPerGram:', costPerGram, 'rawMaking:', rawMaking, 'purity:', purity, 'highestPurity:', highestPurity);
        alert('Calculated making charges are too large or invalid. Value: ' + makingCharges);
        return;
      }
    }

    const discountType = itemData.discountType || 'amount';
    const discount =
      discountType === 'percent' && rawDiscount > 0
        ? Math.round((makingCharges * rawDiscount) / 100 * 100) / 100
        : rawDiscount;

    const newItem: FormBillItem = {
      id: editingId || String(billItems.length + 1),
      name: itemData.itemName,
      purity: itemData.purity,
      weight: itemData.weight,
      price: itemPrice,
      makingCharges,
      discount,
      makingType,
      makingPercent: makingType === 'percent' && rawMaking > 0 ? rawMaking : undefined,
      discountType,
      discountPercent: discountType === 'percent' && rawDiscount > 0 ? rawDiscount : undefined,
      type: itemData.type || 'gold',
      costPerGram: costPerGram,
    };

    if (editingId) {
      setBillItems(billItems.map(item => item.id === editingId ? newItem : item));
      setEditingItemId(null);
    } else {
      setBillItems([...billItems, newItem]);
    }
  };

  const editItem = (itemId: string) => {
    setEditingItemId(itemId);
  };

  const deleteItem = (itemId: string) => {
    setBillItems(billItems.filter(item => item.id !== itemId));
  };

  const resetBill = () => {
    setBillItems([]);
    setEditingItemId(null);
  };

  return {
    billItems,
    editingItemId,
    gstApplicable,
    itemsTotal,
    gstAmount,
    totalPayable,
    itemsCount,
    addOrUpdateItem,
    editItem,
    deleteItem,
    setGstApplicable,
    resetBill,
  };
}
