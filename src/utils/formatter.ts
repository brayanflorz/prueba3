import React from "react";
/**
 * Global currency and financial formatter utility.
 * Formats financial values uniformly to show exactly two decimal places and commas for thousands (es-PE style).
 * For Soles: S/. 1,250.00
 * For Dollars: $ 1,250.00
 */

export const formatCurrency = (val: number | string | undefined | null, currency: 'SOL' | 'USD' | string = 'SOL'): string => {
  const numericVal = typeof val === 'number' ? val : parseFloat(val || '0');
  const safeVal = isNaN(numericVal) ? 0 : numericVal;
  
  // Format with commas for thousands and two decimal places (S/ 4,000.00 format)
  const formatted = safeVal.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  
  const isSol = currency === 'SOL' || currency === 'soles' || currency === 'PEN' || currency === 'sol';
  if (isSol) {
    return `S/ ${formatted}`;
  } else {
    return `$ ${formatted}`;
  }
};

/**
 * Formats generic rates (interest rate, TEA) to always show exactly two decimal places.
 * Example: 20.00%
 */
export const formatPercentage = (val: number | string | undefined | null): string => {
  const numericVal = typeof val === 'number' ? val : parseFloat(val || '0');
  const safeVal = isNaN(numericVal) ? 0 : numericVal;
  return `${safeVal.toFixed(2)}%`;
};
