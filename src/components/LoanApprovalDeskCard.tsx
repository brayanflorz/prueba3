import React, { useState } from "react";
import {
  Check,
  X,
  TrendingUp,
  AlertCircle,
  FileText,
  DollarSign,
  User,
  Percent,
  Coins,
  ShieldAlert,
  ArrowUpRight,
  Sparkles
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface LoanApprovalDeskCardProps {
  key?: any;
  loan: {
    id: string;
    userId: string;
    amount: number;
    currency: string;
    interestRate: number;
    approvedInterestRate?: number;
    termMonths: number;
    paymentFrequency?: string;
    amortizationSystem?: string;
    dateCreated?: string;
    clientName?: string;
    clientDni?: string;
  };
  clientUser?: {
    id: string;
    fullName?: string;
    dni?: string;
    phone?: string;
    creditLimitSol?: number;
    creditLimitUsd?: number;
    economic?: {
      monthlyIncome?: string | number;
      monthlyExpenses?: string | number;
      employmentType?: string;
      occupation?: string;
    };
  };
  onApprove: (
    loanId: string,
    adjustedAmount: number,
    adjustedRate: number,
    adjustedCreditLimit: number
  ) => Promise<void>;
  onDeny: (loanId: string, reason: string) => Promise<void>;
  onViewProfile?: (clientUser: any) => void;
  onViewDocuments?: (loan: any) => void;
}

export function LoanApprovalDeskCard({
  loan,
  clientUser,
  onApprove,
  onDeny,
  onViewProfile,
  onViewDocuments,
}: LoanApprovalDeskCardProps) {
  // Determine loan currency and symbols
  const isSol = loan.currency === "SOL";
  const currencySymbol = isSol ? "S/. " : "$ ";

  // Set up editable inputs
  const initialRate = loan.approvedInterestRate || loan.interestRate || 15;
  const [rateInput, setRateInput] = useState<number>(initialRate);
  const [amountInput, setAmountInput] = useState<number>(loan.amount);

  // Get current user credit limit based on loan currency
  const currentLimit = isSol
    ? clientUser?.creditLimitSol ?? 5000
    : clientUser?.creditLimitUsd ?? 1500;
  const [limitInput, setLimitInput] = useState<number>(currentLimit);

  // Rejection UI state
  const [isRejecting, setIsRejecting] = useState<boolean>(false);
  const [rejectReason, setRejectReason] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Financial Ratio Analytics (Debt-to-Income / Capacidad de Pago)
  const monthlyIncome = Number(clientUser?.economic?.monthlyIncome || 0);
  const monthlyExpenses = Number(clientUser?.economic?.monthlyExpenses || 0);
  const freeIncome = Math.max(0, monthlyIncome - monthlyExpenses);

  // Estimate monthly installment using simple interest or French method
  const r = rateInput / 100;
  const t = loan.termMonths;
  // Simple French amortization approximation for immediate UI context
  const estimatedInstallment =
    r > 0
      ? (amountInput * r * Math.pow(1 + r, t)) / (Math.pow(1 + r, t) - 1)
      : amountInput / t;

  const installmentToIncomeRatio =
    freeIncome > 0 ? (estimatedInstallment / freeIncome) * 100 : 0;

  // Adjustments helper
  const handleQuickAmountAdjust = (percent: number) => {
    const newVal = Math.round(loan.amount * (1 + percent));
    setAmountInput(newVal);
  };

  const handleQuickLimitAdjust = (percent: number) => {
    const newVal = Math.round(currentLimit * (1 + percent));
    setLimitInput(newVal);
  };

  const handleApproveClick = async () => {
    if (amountInput <= 0 || isNaN(amountInput)) {
      alert("El monto aprobado debe ser mayor a cero.");
      return;
    }
    if (rateInput <= 0 || isNaN(rateInput)) {
      alert("La tasa de interés debe ser mayor a cero.");
      return;
    }
    if (limitInput < 0 || isNaN(limitInput)) {
      alert("El límite de crédito no puede ser negativo.");
      return;
    }

    if (
      confirm(
        `¿Confirmar aprobación del crédito ${loan.id}?\n\n` +
          `• Monto aprobado: ${currencySymbol}${amountInput.toLocaleString()}\n` +
          `• Tasa fijada: ${rateInput.toFixed(2)}% TEM\n` +
          `• Nuevo Límite de Crédito: ${currencySymbol}${limitInput.toLocaleString()}`
      )
    ) {
      setIsSubmitting(true);
      try {
        await onApprove(loan.id, amountInput, rateInput, limitInput);
      } catch (err) {
        console.error("Error confirming approval:", err);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleDenyConfirmClick = async () => {
    if (!rejectReason.trim()) {
      alert("Debe ingresar un motivo para denegar este crédito.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onDeny(loan.id, rejectReason.trim());
      setIsRejecting(false);
    } catch (err) {
      console.error("Error confirming rejection:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      layout
      className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 shadow-xl flex flex-col justify-between gap-5 relative overflow-hidden group hover:border-zinc-800 transition-all duration-300"
    >
      {/* Visual Accent Glow on Hover */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl group-hover:bg-amber-500/10 transition-all duration-300 pointer-events-none" />

      {/* Header Info */}
      <div className="space-y-3.5">
        <div className="flex justify-between items-start border-b border-zinc-900 pb-3">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] bg-amber-500/10 border border-amber-500/20 text-amber-400 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider font-mono">
                Mesa de Aprobación
              </span>
              <span className="text-[8.5px] text-zinc-500 font-mono">
                {loan.dateCreated || "Fecha Reciente"}
              </span>
            </div>
            <h4 className="text-sm font-black text-white uppercase mt-1 font-mono tracking-tight flex items-center gap-1">
              ID: {loan.id}
            </h4>
          </div>

          <div className="text-right">
            <span className="text-[8px] text-zinc-500 block uppercase font-mono tracking-wider">
              Monto Solicitado
            </span>
            <span className="text-sm text-amber-400 font-mono font-black tracking-tight">
              {currencySymbol}
              {loan.amount.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Socio Info Section with mini financial audit details */}
        <div className="bg-zinc-900/40 p-3 rounded-2xl border border-white/5 space-y-2">
          <div className="flex justify-between items-start gap-2">
            <div>
              <span className="text-[8px] text-zinc-500 block uppercase font-mono">
                Socio Deudor:
              </span>
              <strong className="text-[11px] font-bold text-white block truncate max-w-[200px]">
                {loan.clientName || clientUser?.fullName || "Cliente WK"}
              </strong>
              <span className="text-[8.5px] text-zinc-400 font-mono block">
                DNI: {loan.clientDni || clientUser?.dni || "N/A"} • Telf:{" "}
                {clientUser?.phone || "N/A"}
              </span>
            </div>

            <div className="flex flex-col gap-1 shrink-0">
              {clientUser && onViewProfile && (
                <button
                  type="button"
                  onClick={() => onViewProfile(clientUser)}
                  className="py-1 px-2 bg-zinc-950 border border-zinc-800 hover:border-amber-500/30 text-amber-400 text-[8.5px] font-black uppercase rounded-lg transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1"
                >
                  <User className="w-2.5 h-2.5" /> Ficha
                </button>
              )}
              {onViewDocuments && (
                <button
                  type="button"
                  onClick={() => onViewDocuments(loan)}
                  className="py-1 px-2 bg-zinc-950 border border-zinc-800 hover:border-teal-500/30 text-teal-400 text-[8.5px] font-black uppercase rounded-lg transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1"
                >
                  <FileText className="w-2.5 h-2.5" /> Exp.
                </button>
              )}
            </div>
          </div>

          {/* Quick Economic Snapshot inside the Approval Desk card */}
          {clientUser?.economic && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-900 text-[8.5px] text-zinc-400 font-sans">
              <div>
                Ocupación:{" "}
                <strong className="text-zinc-200 block truncate uppercase">
                  {clientUser.economic.employmentType || "No registrado"}
                </strong>
              </div>
              <div>
                Capacidad Mensual:{" "}
                <strong className="text-lime-400 font-mono block">
                  {currencySymbol}
                  {freeIncome.toLocaleString()}
                </strong>
              </div>

              {/* Installment Risk Analysis Indicator */}
              <div className="col-span-2 pt-1">
                <div className="flex justify-between items-center text-[7.5px] text-zinc-550 uppercase font-mono">
                  <span>Impacto de Cuota Est. ({currencySymbol}{Math.round(estimatedInstallment).toLocaleString()})</span>
                  <span
                    className={
                      installmentToIncomeRatio > 40
                        ? "text-rose-400 font-black"
                        : installmentToIncomeRatio > 25
                        ? "text-amber-400 font-bold"
                        : "text-emerald-400 font-bold"
                    }
                  >
                    {installmentToIncomeRatio.toFixed(2)}% del excedente
                  </span>
                </div>
                <div className="w-full bg-zinc-900 h-1.5 rounded-full mt-1 overflow-hidden border border-white/5">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      installmentToIncomeRatio > 40
                        ? "bg-rose-500"
                        : installmentToIncomeRatio > 25
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(100, installmentToIncomeRatio)}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Current Financial Conditions */}
        <div className="grid grid-cols-3 gap-2 text-[8px] bg-zinc-900/10 p-2 border border-zinc-900 rounded-xl text-zinc-400 font-mono">
          <div>
            TASA SOLICITADA:
            <strong className="text-white block mt-0.5">{loan.interestRate}% TEM</strong>
          </div>
          <div>
            PLAZO:
            <strong className="text-white block mt-0.5">{loan.termMonths} Meses</strong>
          </div>
          <div>
            AMORTIZACIÓN:
            <strong className="text-white block mt-0.5 uppercase">
              {loan.amortizationSystem || "Francés"}
            </strong>
          </div>
        </div>

        {/* INTERACTIVE ADJUSTMENT PANEL (Core of the request) */}
        {!isRejecting && (
          <div className="space-y-3 bg-zinc-900/20 p-3 rounded-2xl border border-white/5 text-xs">
            <span className="text-[9px] font-black text-amber-400 uppercase tracking-wider block flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" /> Parámetros de Aprobación de Riesgos
            </span>

            {/* Adjust Interest Rate TEM */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-[9px] uppercase font-black text-zinc-400 flex items-center gap-1 font-mono">
                  <Percent className="w-3 h-3 text-amber-500" /> Tasa de Interés (% TEM)
                </label>
                <span className="text-[10px] font-mono font-black text-white bg-zinc-900 px-2 py-0.5 rounded border border-white/5">
                  {rateInput.toFixed(2)}% mensual
                </span>
              </div>
              <input
                type="range"
                min="1.0"
                max="10.0"
                step="0.05"
                value={rateInput}
                onChange={(e) => setRateInput(parseFloat(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer h-1.5 bg-zinc-900 rounded-lg appearance-none"
              />
              <div className="flex gap-1 justify-between">
                {[2.5, 3.5, 4.5, 5.0, 6.0].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setRateInput(rate)}
                    className={`py-0.5 px-2 bg-zinc-900 hover:bg-zinc-800 text-[8px] font-bold font-mono rounded border transition-all cursor-pointer ${
                      rateInput === rate
                        ? "border-amber-500 text-amber-400 font-extrabold bg-amber-500/10"
                        : "border-white/5 text-zinc-400"
                    }`}
                  >
                    {rate.toFixed(2)}%
                  </button>
                ))}
              </div>
            </div>

            {/* Adjust Loan Amount (Límite de crédito otorgado) */}
            <div className="space-y-1.5 pt-1 border-t border-zinc-900">
              <div className="flex justify-between items-center">
                <label className="text-[9px] uppercase font-black text-zinc-400 flex items-center gap-1 font-mono">
                  <Coins className="w-3 h-3 text-teal-400" /> Préstamo Autorizado ({loan.currency})
                </label>
                <input
                  type="number" step="any"
                  value={amountInput}
                  onChange={(e) => setAmountInput(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-24 bg-black border border-zinc-800 rounded px-2 py-0.5 font-mono text-white text-right text-[10px] focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickAmountAdjust(-0.2)}
                  className="flex-1 py-1 bg-zinc-900 border border-white/5 hover:border-zinc-800 text-[8px] text-zinc-400 font-black rounded uppercase cursor-pointer transition-all"
                >
                  -20%
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAmountAdjust(-0.1)}
                  className="flex-1 py-1 bg-zinc-900 border border-white/5 hover:border-zinc-800 text-[8px] text-zinc-400 font-black rounded uppercase cursor-pointer transition-all"
                >
                  -10%
                </button>
                <button
                  type="button"
                  onClick={() => setAmountInput(loan.amount)}
                  className="flex-1 py-1 bg-zinc-900 border border-white/5 hover:border-zinc-800 text-[8px] text-zinc-400 font-black rounded uppercase cursor-pointer transition-all"
                >
                  Orig
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAmountAdjust(0.1)}
                  className="flex-1 py-1 bg-zinc-900 border border-white/5 hover:border-zinc-800 text-[8px] text-zinc-400 font-black rounded uppercase cursor-pointer transition-all"
                >
                  +10%
                </button>
              </div>
            </div>

            {/* Adjust User Credit Line Limit (Límite de Crédito) */}
            <div className="space-y-1.5 pt-1 border-t border-zinc-900">
              <div className="flex justify-between items-center">
                <div className="flex flex-col">
                  <label className="text-[9px] uppercase font-black text-zinc-400 flex items-center gap-1 font-mono">
                    <TrendingUp className="w-3 h-3 text-emerald-400" /> Línea Máx del Socio
                  </label>
                  <span className="text-[7.5px] text-zinc-550 font-mono">
                    Límite actual: {currencySymbol}
                    {currentLimit.toLocaleString()}
                  </span>
                </div>
                <input
                  type="number" step="any"
                  value={limitInput}
                  onChange={(e) => setLimitInput(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-24 bg-black border border-zinc-800 rounded px-2 py-0.5 font-mono text-white text-right text-[10px] focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickLimitAdjust(-0.25)}
                  className="flex-1 py-1 bg-zinc-900 border border-white/5 hover:border-zinc-800 text-[8px] text-zinc-400 font-black rounded uppercase cursor-pointer transition-all"
                >
                  -25%
                </button>
                <button
                  type="button"
                  onClick={() => setLimitInput(currentLimit)}
                  className="flex-1 py-1 bg-zinc-900 border border-white/5 hover:border-zinc-800 text-[8px] text-zinc-400 font-black rounded uppercase cursor-pointer transition-all"
                >
                  Actual
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickLimitAdjust(0.25)}
                  className="flex-1 py-1 bg-zinc-900 border border-white/5 hover:border-zinc-800 text-[8px] text-zinc-400 font-black rounded uppercase cursor-pointer transition-all"
                >
                  +25%
                </button>
                <button
                  type="button"
                  onClick={() => setLimitInput(Math.max(currentLimit, amountInput * 1.5))}
                  className="flex-1 py-1 bg-zinc-900 border border-white/5 hover:border-zinc-800 text-[8px] text-zinc-400 font-black rounded uppercase cursor-pointer transition-all"
                >
                  Monto×1.5
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* REJECTION INLINE CONTAINER */}
      <AnimatePresence>
        {isRejecting && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden space-y-3 bg-red-950/10 border border-red-500/10 p-3 rounded-2xl"
          >
            <span className="text-[9px] font-black text-red-400 uppercase tracking-wider block flex items-center gap-1 font-mono">
              <ShieldAlert className="w-3.5 h-3.5 text-red-500" /> Declarar Motivo del Rechazo
            </span>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Ej. Capacidad de pago insuficiente, deudas reportadas en central de riesgos o inconsistencias en documentos."
              className="w-full bg-black border border-zinc-800 rounded-lg p-2.5 text-xs text-white placeholder-zinc-650 h-20 focus:border-red-500 focus:outline-none font-sans"
            />
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setIsRejecting(false);
                  setRejectReason("");
                }}
                className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 text-[9px] font-bold uppercase rounded-lg border border-white/5 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSubmitting || !rejectReason.trim()}
                onClick={handleDenyConfirmClick}
                className="flex-1 py-1.5 bg-red-600 hover:bg-red-500 text-black text-[9px] font-extrabold uppercase rounded-lg transition cursor-pointer disabled:opacity-40"
              >
                {isSubmitting ? "Denegando..." : "Confirmar Rechazo"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main actions console */}
      <div className="border-t border-zinc-900 pt-3 flex items-center justify-between gap-3">
        {!isRejecting ? (
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setIsRejecting(true)}
              className="py-2 px-3.5 bg-red-950/20 hover:bg-red-900/30 text-red-400 border border-red-500/20 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
            >
              ✕ Denegar
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleApproveClick}
              className="flex-1 py-2 px-4 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:brightness-110 border border-teal-500/30 text-teal-300 font-black uppercase text-[9px] tracking-wider rounded-xl transition-all cursor-pointer shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {isSubmitting ? "Aprobando..." : "✓ Aprobar con Cambios"}
            </button>
          </>
        ) : null}
      </div>
    </motion.div>
  );
}
