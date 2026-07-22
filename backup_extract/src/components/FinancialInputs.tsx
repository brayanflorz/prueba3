import React, { useState, useEffect } from 'react';

interface CurrencyInputProps {
  value: number;
  onChange: (value: number) => void;
  currency: 'PEN' | 'USD';
  id?: string;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
}

export function CurrencyInput({
  value,
  onChange,
  currency,
  id,
  className = '',
  placeholder = '0.00',
  disabled = false
}: CurrencyInputProps) {
  const [displayValue, setDisplayValue] = useState('');

  // Helper helper to format numerical values to thousands separators
  const formatValue = (num: number): string => {
    if (num === 0) return '';
    // Format to 2 decimals
    const parts = num.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  };

  // Keep display synchronized with incoming prop value (if parsed value differs)
  useEffect(() => {
    const parsedDisplay = parseFloat(displayValue.replace(/,/g, '')) || 0;
    if (parsedDisplay !== value) {
      setDisplayValue(formatValue(value));
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawText = e.target.value;
    
    // Strip everything except digits and ONE decimal dot
    let clean = rawText.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) {
      clean = parts[0] + '.' + parts.slice(1).join('');
    }

    // Limit decimal places to 2
    const dotIndex = clean.indexOf('.');
    if (dotIndex !== -1 && clean.length - dotIndex > 3) {
      clean = clean.substring(0, dotIndex + 3);
    }

    if (clean === '') {
      setDisplayValue('');
      onChange(0);
      return;
    }

    // Format integer part for immediate visual feedback
    const activeParts = clean.split('.');
    const integerFormatted = activeParts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const formatted = activeParts.length > 1 ? `${integerFormatted}.${activeParts[1]}` : integerFormatted;

    setDisplayValue(formatted);

    // Guard against typing trailing dot or single dot for actual firestore state
    const floatVal = parseFloat(clean);
    if (!isNaN(floatVal)) {
      onChange(floatVal);
    }
  };

  const handleBlur = () => {
    // On blur, format value perfectly with .00 if needed
    if (value > 0) {
      setDisplayValue(formatValue(value));
    } else {
      setDisplayValue('');
    }
  };

  const prefix = currency === 'PEN' ? 'S/.' : '$';

  return (
    <div className="relative flex items-center w-full">
      <span className="absolute left-3 text-[11px] font-mono font-bold text-zinc-500 select-none">
        {prefix}
      </span>
      <input
        id={id}
        type="text"
        value={displayValue}
        onChange={handleChange}
        onBlur={handleBlur}
        disabled={disabled}
        placeholder={placeholder}
        className={`w-full py-2 pl-[38px] pr-3 text-[11.5px] font-mono text-white placeholder-zinc-650 bg-black/40 border border-zinc-900 rounded-xl focus:outline-none focus:border-teal-500/75 transition-all text-left ${className} ${
          disabled ? 'opacity-50 cursor-not-allowed bg-zinc-950/20' : ''
        }`}
      />
    </div>
  );
}

interface PercentageInputProps {
  value: number;
  onChange: (value: number) => void;
  id?: string;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
}

export function PercentageInput({
  value,
  onChange,
  id,
  className = '',
  placeholder = '0.00',
  disabled = false,
  min = 0,
  max = 100
}: PercentageInputProps) {
  const [displayValue, setDisplayValue] = useState('');

  const formatValue = (num: number): string => {
    if (num === 0) return '';
    return num.toFixed(2);
  };

  useEffect(() => {
    const parsedDisplay = parseFloat(displayValue) || 0;
    if (parsedDisplay !== value) {
      setDisplayValue(formatValue(value));
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawText = e.target.value;
    
    // Strip everything except digits and ONE decimal dot
    let clean = rawText.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) {
      clean = parts[0] + '.' + parts.slice(1).join('');
    }

    // Limit decimal places to 2
    const dotIndex = clean.indexOf('.');
    if (dotIndex !== -1 && clean.length - dotIndex > 3) {
      clean = clean.substring(0, dotIndex + 3);
    }

    if (clean === '') {
      setDisplayValue('');
      onChange(0);
      return;
    }

    setDisplayValue(clean);

    let floatVal = parseFloat(clean);
    if (!isNaN(floatVal)) {
      if (floatVal > max) floatVal = max;
      if (floatVal < min) floatVal = min;
      onChange(floatVal);
    }
  };

  const handleBlur = () => {
    if (value > 0) {
      setDisplayValue(formatValue(value));
    } else {
      setDisplayValue('');
    }
  };

  return (
    <div className="relative flex items-center w-full">
      <input
        id={id}
        type="text"
        value={displayValue}
        onChange={handleChange}
        onBlur={handleBlur}
        disabled={disabled}
        placeholder={placeholder}
        className={`w-full py-2 pl-3 pr-8 text-[11.5px] font-mono text-white placeholder-zinc-650 bg-black/40 border border-zinc-900 rounded-xl focus:outline-none focus:border-teal-500/75 transition-all text-left ${className} ${
          disabled ? 'opacity-50 cursor-not-allowed bg-zinc-950/20' : ''
        }`}
      />
      <span className="absolute right-3 text-[11px] font-mono font-bold text-zinc-500 select-none">
        %
      </span>
    </div>
  );
}
