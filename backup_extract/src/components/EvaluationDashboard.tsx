/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  ShieldCheck, 
  TrendingUp, 
  Calculator, 
  Calendar, 
  CheckCircle, 
  XOctagon, 
  ChevronRight, 
  Landmark, 
  FileSpreadsheet, 
  ArrowLeft,
  UserCheck,
  AlertTriangle,
  Info,
  DollarSign,
  Bookmark
} from 'lucide-react';
import { EvaluationResult, CreditOffer } from '../types';

interface EvaluationDashboardProps {
  result: EvaluationResult;
  onReset: () => void;
  onDisburseConfirm?: (amount: number, totalPeriods: number, installment: number, frequency: 'semanal' | 'quincenal' | 'mensual') => void;
}

export default function EvaluationDashboard({ result, onReset, onDisburseConfirm }: EvaluationDashboardProps) {
  const { extractedData, selfieValidation, financialAssessment, reasons, creditOffers } = result;

  const calculateAge = (dateString: string): number => {
    if (!dateString) return 0;
    const today = new Date();
    const birthDate = new Date(dateString);
    if (isNaN(birthDate.getTime())) return 0;
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const formatMoney = (val: number) => Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const isApproved = result.identityVerified && (financialAssessment?.maxLoanAmount >= 500);
  const maxApproved = isApproved ? (financialAssessment.maxLoanAmount || 5000) : 0;
  const baseRate = financialAssessment?.suggestedInterestRate || 3.5; // TEM
  
  const [selectedAmount, setSelectedAmount] = useState<number>(Math.min(10000, maxApproved));
  const [paymentFrequency, setPaymentFrequency] = useState<'semanal' | 'quincenal' | 'mensual'>('mensual');
  const [totalPeriods, setTotalPeriods] = useState<number>(6); // Default 6 cuotas
  const [amortizationTable, setAmortizationTable] = useState<any[]>([]);
  const [showDesembolsoSuccess, setShowDesembolsoSuccess] = useState(false);

  // Re-adjust slider maximum if approved amount changes
  useEffect(() => {
    setSelectedAmount(Math.min(10000, maxApproved));
  }, [maxApproved]);

  // Recalculate PMT payment & Amortization schedule dynamically when user changes inputs
  useEffect(() => {
    const P = selectedAmount;
    const TEM = baseRate / 100; // baseRate is monthly interest rate (TEM)
    
    // Choose periodic compound rate:
    // Semanal: TES = (1 + TEM)^(7/30) - 1
    // Quincenal: TEQ = (1 + TEM)^(15/30) - 1
    // Mensual: TEM
    let periodicRate = TEM;
    if (paymentFrequency === 'semanal') {
      periodicRate = Math.pow(1 + TEM, 7 / 30) - 1;
    } else if (paymentFrequency === 'quincenal') {
      periodicRate = Math.pow(1 + TEM, 15 / 30) - 1;
    }
    
    const n = totalPeriods;

    // French amortization formula: PMT = (P * r) / (1 - (1 + r)^-n)
    const installmentAmount = n > 1 
      ? (P * periodicRate) / (1 - Math.pow(1 + periodicRate, -n))
      : P * (1 + periodicRate);

    // Compile amortization table
    let balance = P;
    const rows = [];
    for (let i = 1; i <= n; i++) {
      const interestPayment = balance * periodicRate;
      const principalPayment = n > 1 ? (installmentAmount - interestPayment) : P;
      balance = Math.max(0, balance - principalPayment);

      rows.push({
        month: i,
        installment: n > 1 ? installmentAmount : P * (1 + periodicRate),
        interest: interestPayment,
        principal: principalPayment,
        remaining: balance,
      });
    }

    setAmortizationTable(rows);
  }, [selectedAmount, totalPeriods, paymentFrequency, baseRate]);

  // Find amortization rows sums for info box
  const totalPaid = amortizationTable.reduce((acc, row) => acc + row.installment, 0);
  const totalInterest = Math.max(0, totalPaid - selectedAmount);

  // Get color for credit score
  const getScoreColor = (score: number) => {
    if (score < 550) return { bg: 'bg-rose-500/10', border: 'border-rose-500/20', text: 'text-rose-400', fill: 'fill-rose-500', barCol: 'bg-rose-500' };
    if (score < 680) return { bg: 'bg-amber-500/10', border: 'border-amber-500/20', text: 'text-amber-400', fill: 'fill-amber-500', barCol: 'bg-amber-500' };
    if (score < 750) return { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', text: 'text-emerald-400', fill: 'fill-emerald-500', barCol: 'bg-emerald-500' };
    return { bg: 'bg-teal-500/10', border: 'border-teal-500/20', text: 'text-teal-400', fill: 'fill-teal-500', barCol: 'bg-teal-500' };
  };

  const scoreMeta = getScoreColor(financialAssessment.score);

  return (
    <div id="evaluation_dashboard" className="w-full max-w-5xl mx-auto space-y-4 step-entrance font-sans">
      {/* Header bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/5 pb-2">
        <div className="text-left font-sans">
          <button
            id="back_to_form"
            onClick={onReset}
            className="flex items-center gap-1 text-[10px] font-bold text-zinc-400 hover:text-white mb-1 transition-colors cursor-pointer font-sans"
          >
            <ArrowLeft className="w-3 h-3" /> Re-simular / Cambiar datos
          </button>
          <h1 className="text-sm sm:text-base font-display font-black text-white flex items-center gap-1.5 leading-none font-sans">
            <ShieldCheck className="w-5 h-5 text-teal-400 shrink-0" />
            Dictamen de Pre-Aprobación
          </h1>
          <p className="text-[9.5px] text-zinc-500 font-sans mt-0.5 leading-tight">
            Análisis biométrico y perfil crediticio procesado por IA.
          </p>
        </div>

        <div className="flex items-center gap-2 mt-1 sm:mt-0 font-sans">
          <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-550">Estado:</span>
          {result.identityVerified && financialAssessment.maxLoanAmount >= 500 ? (
            <span className="px-2 py-0.5 bg-teal-500/10 text-teal-400 border border-teal-500/20 rounded-lg text-[9px] font-bold flex items-center gap-1 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse"></span>
              APROBADO
            </span>
          ) : (
            <span className="px-2 py-0.5 bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg text-[9px] font-bold flex items-center gap-1">
              <XOctagon className="w-3.5 h-3.5 text-rose-450" />
              RECHAZADO
            </span>
          )}
        </div>
      </div>

      {/* Main layout grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Left Column: Biometry & Verification Indicators */}
        <div className="lg:col-span-1 space-y-4">
          {/* Section 1: Biometry Match Card */}
          <div id="biometry_card" className="bg-zinc-900/60 border border-white/5 rounded-2xl shadow-sm p-3.5 space-y-3">
            <h3 className="font-display font-bold text-[11px] uppercase tracking-wider text-zinc-400 border-b border-white/5 pb-1.5 flex items-center gap-1.5 font-sans">
              <UserCheck className="w-3.5 h-3.5 text-teal-400" />
              ID & Biométrica DNI
            </h3>

            {/* Selfie score check */}
            <div className="flex items-center gap-4 bg-zinc-950/40 p-4 border border-white/5 rounded-xl">
              <div className="relative shrink-0 flex items-center justify-center">
                {/* Visual circle percentage tracker */}
                <svg className="w-16 h-16 transform -rotate-90">
                  <circle cx="32" cy="32" r="28" stroke="#1f1f23" strokeWidth="4" fill="transparent" />
                  <circle 
                    cx="32" 
                    cy="32" 
                    r="28" 
                    stroke={selfieValidation.matchPercentage > 85 ? "#14b8a6" : "#f59e0b"} 
                    strokeWidth="4" 
                    fill="transparent" 
                    strokeDasharray={2 * Math.PI * 28}
                    strokeDashoffset={2 * Math.PI * 28 * (1 - (selfieValidation.matchPercentage || 0) / 100)}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-center">
                  <span className="text-xs font-bold text-zinc-300 font-mono">
                    {selfieValidation.matchPercentage}%
                  </span>
                </div>
              </div>
              <div>
                <span className="text-[10px] font-semibold text-teal-400 uppercase tracking-wider block">Verificación Facial</span>
                <h4 className="text-sm font-semibold text-white">Coincidencia de Selfie</h4>
                <p className="text-[11px] text-zinc-400 font-sans mt-0.5 leading-snug">
                  Contraste biográfico facial con foto DNI.
                </p>
              </div>
            </div>

            {/* Scraped / Extracted Data OCR DNI */}
            <div className="space-y-2 bg-zinc-950/60 border border-white/5 rounded-xl p-3 text-xs font-sans">
              <span className="text-[9px] font-bold text-teal-400 uppercase tracking-wider block mb-0.5">Datos Extraídos de DNI (OCR)</span>
              
              <div>
                <span className="text-zinc-550 block font-semibold uppercase text-[8px]">Nombre Completo del Solicitante:</span>
                <span className="text-zinc-200 font-semibold block uppercase text-xs">{extractedData.fullName}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-1">
                <div>
                  <span className="text-zinc-500 block font-semibold uppercase text-[8px]">Doc. Identidad:</span>
                  <span className="text-zinc-205 font-mono font-bold block text-xs">{extractedData.dniNumber}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block font-semibold uppercase text-[8px]">Fecha Nacimiento:</span>
                  <span className="text-zinc-205 font-semibold block text-xs">{extractedData.birthDate}</span>
                </div>
              </div>

              {/* Calculated verified age */}
              {extractedData.birthDate && (
                <div className="border-t border-white/5 pt-1.5 mt-1">
                  <span className="text-zinc-500 block font-semibold uppercase text-[8px]">Edad del Solicitante:</span>
                  <span className="text-zinc-250 font-bold block text-xs">
                    {calculateAge(extractedData.birthDate)} años <span className="text-teal-400 text-[9px] font-normal font-sans ml-1">(Validado SBS)</span>
                  </span>
                </div>
              )}

              {extractedData.rucNumber && (
                <div className="border-t border-white/5 pt-1.5 mt-1">
                  <span className="text-zinc-500 block font-semibold uppercase text-[8px]">RUC Asociado Registrado:</span>
                  <span className="text-teal-400 font-mono font-bold text-xs">{extractedData.rucNumber}</span>
                  {extractedData.businessName && (
                    <span className="text-zinc-400 block text-[9.5px] italic">{extractedData.businessName}</span>
                  )}
                </div>
              )}
            </div>

            {/* AI textual comments */}
            <p className="text-[10.5px] text-zinc-400 italic font-sans leading-normal border-l-2 border-teal-500/30 pl-2">
              "{selfieValidation.analysis}"
            </p>
          </div>

          {/* Section 2: Financial Assessment / Credit Score */}
          <div id="credit_score_card" className="bg-zinc-900/60 border border-white/5 rounded-2xl shadow-sm p-3.5 space-y-3">
            <h3 className="font-display font-bold text-[11px] uppercase tracking-wider text-zinc-400 border-b border-white/5 pb-1.5 flex items-center gap-1.5 font-sans">
              <TrendingUp className="w-3.5 h-3.5 text-teal-400" />
              Puntaje Crediticio & Dictamen
            </h3>

            {/* Score gauge */}
            <div className={`p-3 border rounded-xl ${scoreMeta.bg} ${scoreMeta.border} text-center`}>
              <span className="text-[10px] font-semibold text-zinc-400 block uppercase font-mono">Mi Score Predictivo</span>
              <span className={`text-2xl font-display font-black ${scoreMeta.text} block font-mono my-0.5`}>
                {financialAssessment.score}
              </span>
              <p className="text-[9.5px] text-zinc-350 mt-0.5 max-w-[175px] mx-auto leading-tight font-sans">
                Rango estándar (300-850). Riesgo asociado: <strong className={scoreMeta.text}>{financialAssessment.riskLevel}</strong>
              </p>

              {/* Score bar visual representation */}
              <div className="w-full h-1.5 bg-zinc-950 rounded-full mt-2 overflow-hidden">
                <div 
                  className={`h-full rounded-full ${scoreMeta.barCol}`} 
                  style={{ width: `${Math.min(100, Math.max(10, ((financialAssessment.score - 300) / 550) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Assessment detailed text */}
            <div className="p-2.5 bg-zinc-950/30 border border-white/5 rounded-xl text-[10.5px] leading-relaxed text-zinc-350 font-sans">
              <div className="flex gap-1.5 font-bold text-white font-display mb-1">
                <Info className="w-3.5 h-3.5 text-teal-400 shrink-0 mt-0.5" />
                Análisis de Capacidad Estimado
              </div>
              <p className="font-sans text-zinc-450 leading-relaxed font-sans text-[10px]">
                {financialAssessment.analysis}
              </p>
            </div>
          </div>
        </div>
              {/* Right Column: Interactive Loan Simulator & Summary (Span 2) */}
        <div className="lg:col-span-2 space-y-4">
          {isApproved ? (
            <>
              <div id="loan_simulator_card" className="bg-zinc-900/60 border border-white/5 rounded-2xl shadow-sm p-4 space-y-4">
                <h3 className="font-display font-bold text-xs uppercase tracking-wider text-teal-400 border-b border-white/5 pb-2 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-teal-400" />
                  Simulador Interactivo de Préstamo
                </h3>

                {/* Approved parameters line */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 border-b border-white/5 pb-3">
                  <div>
                    <span className="text-[9px] font-bold text-zinc-450 block uppercase tracking-wider">Aprobado Máximo</span>
                    <b className="text-sm font-display font-bold text-white font-mono font-bold">S/ {formatMoney(maxApproved)}</b>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-zinc-450 block uppercase tracking-wider">Tasa (TEM)</span>
                    <b className="text-sm font-display font-medium text-teal-400 font-mono">{baseRate}% <span className="text-[8.5px] text-zinc-500 font-sans">Mensual</span></b>
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <span className="text-[9px] font-bold text-zinc-450 block uppercase tracking-wider">Riesgo</span>
                    <span className={`inline-block px-2 py-0.5 font-semibold text-[9px] rounded-md mt-0.5 ${scoreMeta.bg} ${scoreMeta.text} border ${scoreMeta.border}`}>
                      {financialAssessment.riskLevel}
                    </span>
                  </div>
                </div>

                {/* Slider control 1: Amount */}
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-xs">
                    <label className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1 font-mono">
                      <DollarSign className="w-3 h-3 text-teal-400" /> ¿Cuánto desea?
                    </label>
                    <div className="px-1.5 py-0.5 bg-teal-500/10 text-teal-400 font-mono text-xs font-black rounded">
                      S/ {formatMoney(selectedAmount)}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={maxApproved}
                    step={250}
                    value={selectedAmount}
                    onChange={(e) => setSelectedAmount(parseInt(e.target.value))}
                    className="w-full accent-teal-400 h-1 bg-zinc-950 rounded cursor-pointer"
                  />
                  <div className="flex justify-between text-[8px] text-zinc-500 uppercase font-mono">
                    <span>Mín: S/ 500.00</span>
                    <span>Máx: S/ {formatMoney(maxApproved)}</span>
                  </div>
                </div>

                {/* Frecuencia de Pago */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1 font-mono">
                    <Calendar className="w-3 h-3 text-teal-400" /> Frecuencia de Pago
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['semanal', 'quincenal', 'mensual'] as const).map((freq) => (
                      <button
                        key={freq}
                        id={`freq_button_${freq}`}
                        onClick={() => {
                          setPaymentFrequency(freq);
                          setTotalPeriods(freq === 'semanal' ? 12 : freq === 'quincenal' ? 6 : 6);
                        }}
                        className={`py-1.5 px-0.5 border rounded-lg text-[10px] font-semibold transition-all cursor-pointer text-center uppercase tracking-tight ${
                          paymentFrequency === freq
                            ? 'border-teal-500 bg-teal-500/10 text-teal-400 font-bold'
                            : 'border-white/5 hover:border-white/10 text-zinc-400 font-normal bg-zinc-900/40'
                        }`}
                      >
                        {freq}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Número de Cuotas */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1 font-mono">
                    <Bookmark className="w-3 h-3 text-teal-400" /> Número de Cuotas
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(paymentFrequency === 'semanal' 
                      ? [4, 8, 12, 16] 
                      : paymentFrequency === 'quincenal' 
                        ? [4, 6, 8, 12] 
                        : [3, 6, 12, 18]
                    ).map((periods) => (
                      <button
                        key={periods}
                        id={`periods_button_${periods}`}
                        onClick={() => setTotalPeriods(periods)}
                        className={`py-1.5 px-0.5 border rounded-lg text-xs font-semibold transition-all cursor-pointer text-center ${
                          totalPeriods === periods
                            ? 'border-teal-500 bg-teal-500/10 text-teal-400 font-bold'
                            : 'border-white/5 hover:border-white/10 text-zinc-400 text-[11px] bg-zinc-900/40'
                        }`}
                      >
                        {periods} <span className="text-[8px] text-zinc-500 block font-normal leading-none mt-0.5">cuotas</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Results visual dashboard */}
                <div className="bg-zinc-950 border border-white/5 text-white rounded-xl p-3 grid grid-cols-1 md:grid-cols-3 gap-3 relative overflow-hidden">
                  <div className="absolute right-0 bottom-0 p-2 opacity-5 pointer-events-none">
                    <Landmark className="w-16 h-16" />
                  </div>

                  <div className="md:col-span-1 border-b border-white/5 md:border-b-0 md:border-r md:border-white/5 pb-2 md:pb-0 md:pr-3">
                    <span className="text-[8px] text-zinc-500 uppercase tracking-widest block font-bold font-mono">Monto por Cuota</span>
                    <span className="text-xl font-display font-black text-teal-300 font-mono">
                      S/ {amortizationTable[0] ? formatMoney(amortizationTable[0].installment) : '0.00'}
                    </span>
                    <span className="text-[8px] text-zinc-500 block mt-0.5 leading-tight font-sans capitalize">
                      Pago {paymentFrequency} fijo
                    </span>
                  </div>

                  <div className="md:col-span-2 grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[8px] text-zinc-500 uppercase tracking-wider block font-bold font-mono">Total Devolver</span>
                      <span className="text-xs font-bold font-mono text-zinc-200 block">
                        S/ {formatMoney(totalPaid)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[8px] text-zinc-500 uppercase tracking-wider block font-bold font-mono">Interés Estimado</span>
                      <span className="text-xs font-bold font-mono text-teal-300 block">
                        S/ {formatMoney(totalInterest)}
                      </span>
                    </div>

                    <div className="col-span-2 border-t border-white/5 pt-2 mt-0.5 flex flex-col gap-2 items-stretch">
                      <span className="text-[8px] text-zinc-500 font-sans leading-relaxed">
                        * Cálculo exacto con capitalización periódica (interés compuesto).
                      </span>
                      
                      {/* Disbursement Button */}
                      <button
                        id="trigger_disburse_modal"
                        onClick={() => {
                          setShowDesembolsoSuccess(true);
                        }}
                        className="w-full px-3 py-1.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-display font-bold text-[10px] uppercase tracking-wider rounded-lg shadow-md cursor-pointer transition-all active:scale-[0.98]"
                      >
                        Confirmar y Desembolsar
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Verdict Explanations Box */}
              <div id="reasons_card" className="bg-zinc-900/60 border border-white/5 rounded-2xl shadow-sm p-3.5 space-y-2">
                <h3 className="font-display font-bold text-[10px] uppercase tracking-wider text-zinc-400 border-b border-white/5 pb-1">
                  Sustentos de Calificación Crediticia
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-sans">
                  {reasons.map((reason, index) => (
                    <div 
                      key={index} 
                      id={`reason_bullet_${index}`}
                      className="flex items-start gap-1.5 p-2 bg-zinc-950/40 border border-white/5 rounded-xl text-[10px] text-zinc-350"
                    >
                      <CheckCircle className="w-3.5 h-3.5 text-teal-400 shrink-0 mt-0.5" />
                      <span>{reason}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 4: Dynamic Amortization Grid list */}
              <div id="amortization_card" className="bg-zinc-900/60 border border-white/5 rounded-2xl shadow-sm p-3.5 space-y-3">
                <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                  <h3 className="font-display font-bold text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-teal-400" />
                    Cronograma de Pagos Detallado
                  </h3>
                  <span className="text-[8px] bg-zinc-950 px-1.5 py-0.5 rounded border border-white/5 text-zinc-400 font-mono capitalize">
                    {totalPeriods} cuotas | {paymentFrequency}
                  </span>
                </div>

                {/* Table */}
                <div className="overflow-x-auto max-h-[180px] scrollbar-thin">
                  <table className="w-full text-left text-[10px] text-zinc-400 font-mono border-collapse">
                    <thead className="text-[8.5px] text-zinc-500 uppercase bg-zinc-950 sticky top-0 font-bold border-b border-white/5">
                      <tr>
                        <th scope="col" className="px-2 py-1">N° Cuota</th>
                        <th scope="col" className="px-2 py-1">Cuota</th>
                        <th scope="col" className="px-2 py-1">Capital</th>
                        <th scope="col" className="px-2 py-1">Interés</th>
                        <th scope="col" className="px-2 py-1">Saldo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {amortizationTable.map((row) => (
                        <tr key={row.month} id={`amort_row_${row.month}`} className="hover:bg-zinc-900/20">
                          <td className="px-2 py-1.5 font-bold text-zinc-300">{row.month}</td>
                          <td className="px-2 py-1.5 font-semibold text-white">S/ {formatMoney(row.installment)}</td>
                          <td className="px-2 py-1.5 text-zinc-400">S/ {formatMoney(row.principal)}</td>
                          <td className="px-2 py-1.5 text-teal-400">S/ {formatMoney(row.interest)}</td>
                          <td className="px-2 py-1.5 text-zinc-500">S/ {formatMoney(row.remaining)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div id="rejection_explanation_card" className="bg-zinc-900/60 border border-rose-500/10 rounded-2xl shadow-sm p-6 space-y-6">
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 bg-rose-500/10 text-rose-400 rounded-full flex items-center justify-center mx-auto border border-rose-500/20 animate-pulse">
                  <XOctagon className="w-10 h-10" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-display font-black text-white">Línea de Crédito No Activada</h3>
                  <p className="text-xs text-zinc-450 max-w-sm mx-auto leading-relaxed">
                    Nuestro motor analítico de riesgo de Prestakash Wk ha completado la evaluación biométrica e institucional de su expediente y lamentablemente no califica en este momento.
                  </p>
                </div>
              </div>

              <div id="rejection_reasons_box" className="p-4 bg-zinc-950/65 border border-white/5 rounded-xl space-y-3 text-xs leading-normal">
                <h4 className="font-bold uppercase tracking-wider text-[10px] text-rose-400">Detalles de la Denegación:</h4>
                <div className="space-y-2">
                  {reasons && reasons.length > 0 ? (
                    reasons.map((reason, index) => (
                      <div key={index} className="flex items-start gap-2 text-zinc-300">
                        <span className="text-rose-400 font-bold mt-0.5">•</span>
                        <span>{reason}</span>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-start gap-2 text-zinc-300">
                      <span className="text-rose-400 font-bold mt-0.5">•</span>
                      <span>No cumple los criterios de solvencia mínimos de la regulación actual.</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3.5 bg-rose-950/10 border border-rose-500/10 rounded-xl text-left text-[11px] text-zinc-400 leading-normal gap-2 flex">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  Según las normativas de la SBS, usted podrá volver a iniciar un expediente biográfico de precalificación después de transcurrir un plazo de 30 días, o puede reintentar en este simulador de forma inmediata seleccionando un perfil de demostración con calificación positiva.
                </span>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={onReset}
                  className="flex-1 py-3 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 rounded-xl text-xs font-bold font-display cursor-pointer transition-all uppercase tracking-wider text-center"
                >
                  Cambiar Datos o Intentar de Nuevo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Success Disbursement Modal */}
      {showDesembolsoSuccess && (
        <div id="disburse_success_modal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setShowDesembolsoSuccess(false)}></div>
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-zinc-950 rounded-3xl p-6 max-w-sm w-full border border-white/10 shadow-2xl relative z-10 text-center space-y-4"
          >
            <div className="w-16 h-16 bg-teal-500/10 text-teal-400 rounded-full flex items-center justify-center mx-auto mb-2 border border-teal-500/30">
              <ShieldCheck className="w-10 h-10" />
            </div>

            <h3 className="text-lg font-display font-black text-white">¡Transferencia en camino!</h3>
            
            <p className="text-xs text-zinc-400 leading-relaxed font-sans">
              La solicitud para el desembolso de <strong>S/ {formatMoney(selectedAmount)}</strong> ha sido enviada con éxito. En un plazo máximo de 10 minutos recibirá su confirmación mediante su correo y cuenta interbancaria registrada.
            </p>

            <div className="bg-zinc-900/65 p-3 rounded-xl text-[11px] font-mono text-zinc-300 text-left border border-white/5 space-y-1">
              <div><span className="font-semibold text-zinc-500">Monto:</span> S/ {formatMoney(selectedAmount)}</div>
              <div><span className="font-semibold text-zinc-500">Frecuencia:</span> <span className="capitalize">{paymentFrequency}</span></div>
              <div><span className="font-semibold text-zinc-500">Cuotas:</span> {totalPeriods} cuotas</div>
              <div><span className="font-semibold text-zinc-500">DNI Beneficiario:</span> {extractedData.dniNumber}</div>
              <div><span className="font-semibold text-zinc-500">Tasa TEM:</span> {baseRate}%</div>
            </div>

            <button
              id="close_disburse_modal"
              onClick={() => {
                setShowDesembolsoSuccess(false);
                if (onDisburseConfirm) {
                  const firstInst = amortizationTable[0] ? Math.round(amortizationTable[0].installment) : 0;
                  onDisburseConfirm(selectedAmount, totalPeriods, firstInst, paymentFrequency);
                }
              }}
              className="w-full py-2.5 bg-teal-500 hover:bg-teal-400 text-black font-display text-sm font-bold rounded-xl cursor-pointer transition-all active:scale-95"
            >
              Regresar al inicio
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
