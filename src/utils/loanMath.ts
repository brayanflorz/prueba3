import React from "react";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const calculateRowDueDate = (dateGen: string, monthIndex: number, frequency: string): string => {
  const parts = dateGen.split(' ');
  if (parts.length !== 3) return dateGen;

  const day = parseInt(parts[0], 10);
  const monthStr = parts[1];
  const year = parseInt(parts[2], 10);

  const monthMap: Record<string, number> = {
    'Ene': 0, 'Feb': 1, 'Mar': 2, 'Abr': 3, 'May': 4, 'Jun': 5,
    'Jul': 6, 'Ago': 7, 'Sep': 8, 'Oct': 9, 'Nov': 10, 'Dic': 11
  };
  const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

  const dateObj = new Date(year, monthMap[monthStr], day);

  if (frequency === 'semanal') {
    dateObj.setDate(dateObj.getDate() + (monthIndex * 7));
  } else if (frequency === 'quincenal') {
    dateObj.setDate(dateObj.getDate() + (monthIndex * 15));
  } else {
    // mensual
    dateObj.setMonth(dateObj.getMonth() + monthIndex);
  }

  return `${dateObj.getDate().toString().padStart(2, '0')} ${monthNames[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
};

export const generateAmortizationScheduleStatic = (
  principal: number,
  totalPeriods: number,
  system: 'francés' | 'americano',
  freq: string,
  dateCreatedStr?: string,
  temRate = 3.5
) => {
  const schedule = [];
  let balance = principal;
  const TEM = temRate / 100; // standard TEM
  let periodicRate = TEM;

  if (freq === 'semanal') {
    periodicRate = TEM / 4;
  } else if (freq === 'quincenal') {
    periodicRate = TEM / 2;
  } else {
    periodicRate = TEM;
  }

  const dateGen = dateCreatedStr || '10 Jun 2026';

  if (system === 'francés') {
    const installment = totalPeriods > 1
      ? (principal * periodicRate) / (1 - Math.pow(1 + periodicRate, -totalPeriods))
      : principal * (1 + periodicRate);

    for (let k = 1; k <= totalPeriods; k++) {
      const interest = balance * periodicRate;
      const amortization = totalPeriods > 1 ? (installment - interest) : principal;
      const finalBalance = Math.round(Math.max(0, balance - amortization) * 100) / 100;

      schedule.push({
        month: k,
        payment: Math.round((k === 1 && totalPeriods === 1 ? principal * (1 + periodicRate) : installment) * 100) / 100,
        interest: Math.round(interest * 100) / 100,
        amortization: Math.round(amortization * 100) / 100,
        remainingBalance: finalBalance,
        status: 'Pendiente',
        dueDate: calculateRowDueDate(dateGen, k, freq)
      });
      balance = finalBalance;
    }
    return {
      monthlyPayment: Math.round((totalPeriods === 1 ? principal * (1 + periodicRate) : installment) * 100) / 100,
      schedule,
      totalPeriods,
      totalInterest: Math.round((totalPeriods === 1 ? (principal * periodicRate) : (installment * totalPeriods) - principal) * 100) / 100
    };
  } else {
    const periodicInterestPayment = principal * periodicRate;
    let totalInterestCombined = 0;

    for (let k = 1; k <= totalPeriods; k++) {
      const interest = principal * periodicRate;
      const amortization = k === totalPeriods ? principal : 0;
      const payment = interest + amortization;
      const finalBalance = k === totalPeriods ? 0 : principal;

      totalInterestCombined += interest;

      schedule.push({
        month: k,
        payment: payment,
        interest: interest,
        amortization: amortization,
        remainingBalance: finalBalance,
        status: 'Pendiente',
        dueDate: calculateRowDueDate(dateGen, k, freq)
      });
    }
    return {
      monthlyPayment: periodicInterestPayment,
      installment: periodicInterestPayment,
      schedule,
      totalPeriods,
      totalInterest: totalInterestCombined
    };
  }
};
