/**
 * Format a number as Indian currency with comma separators
 * @param amount - The amount to format
 * @param decimals - Number of decimal places (default: 0)
 * @returns Formatted string with commas (e.g., "1,00,000")
 */
export const formatCurrency = (amount: number | string, decimals: number = 0): string => {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  if (isNaN(num)) {
    return '0';
  }
  
  // Round to specified decimal places
  const rounded = decimals > 0 ? num.toFixed(decimals) : Math.round(num).toString();
  
  // Use Indian locale for comma formatting
  return parseFloat(rounded).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

/**
 * Format a number as currency with rupee symbol
 * @param amount - The amount to format
 * @param decimals - Number of decimal places (default: 0)
 * @returns Formatted string with ₹ symbol (e.g., "₹1,00,000")
 */
export const formatAmount = (amount: number | string, decimals: number = 0): string => {
  return `₹${formatCurrency(amount, decimals)}`;
};
