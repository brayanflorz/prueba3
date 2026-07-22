import React, { useState } from "react";
import { Check, ArrowUpRight, ShieldCheck, DollarSign, User, FileText, Smartphone } from "lucide-react";

interface LoanDisbursementCardProps {
  loan: any;
  clientUser?: any;
  cajas: any[];
  onDisburse: (loanId: string, cajaId: string, opNum: string, voucherDataUrl: string, adjustedAmount: number, adjustedRate: number) => Promise<void>;
  onViewProfile?: (user: any) => void;
  onViewDocuments?: (loan: any) => void;
}

const formatMoneyDecimal = (val: number): string => {
  return (val || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export function LoanDisbursementCard({
  loan,
  clientUser,
  cajas,
  onDisburse,
  onViewProfile,
  onViewDocuments,
}: LoanDisbursementCardProps) {
  const [selectedCajaId, setSelectedCajaId] = useState("");
  const [opNum, setOpNum] = useState("");
  const [voucherDataUrl, setVoucherDataUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [amountInput, setAmountInput] = useState<number>(loan.amount);
  const [rateInput, setRateInput] = useState<number>(loan.approvedInterestRate || loan.interestRate || 15);

  const isSol = loan.currency === "SOL";
  const currencySymbol = isSol ? "S/. " : "$ ";

  const displayBankName =
    loan.disbursementBankName ||
    clientUser?.bankAccounts?.[0]?.bankName ||
    "N/A";
  const displayAccountNumber =
    loan.disbursementAccountNumber ||
    clientUser?.bankAccounts?.[0]?.accountNumber ||
    "N/A";
  const displayCci =
    loan.disbursementCci || clientUser?.bankAccounts?.[0]?.cci || "N/A";

  const handleGenerateVoucher = () => {
    const randomOp = Math.floor(100000 + Math.random() * 899999).toString();
    setOpNum(randomOp);
    
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 300;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#09090b";
      ctx.fillRect(0, 0, 400, 300);
      
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, 380, 280);
      
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px monospace";
      ctx.fillText("INVERSIONES GENERALES WK S.A.C.", 30, 45);
      
      ctx.fillStyle = "#34d399";
      ctx.font = "11px monospace";
      ctx.fillText("CÓDIGO DE OPERACIÓN: OP-" + randomOp, 30, 80);
      ctx.fillText("ESTADO: TRANSFERENCIA COMPLETA LIMA", 30, 100);
      
      ctx.fillStyle = "#a1a1aa";
      ctx.fillText("MONTO: " + currencySymbol + loan.amount.toFixed(2), 30, 140);
      ctx.fillText("CONCEPTO: DESEMBOLSO CRÉDITO #" + loan.id, 30, 160);
      ctx.fillText("FECHA DESEMBOLSO: " + new Date().toLocaleDateString("es-PE"), 30, 180);
      ctx.fillText("BANCO DESTINO: " + displayBankName, 30, 200);
      ctx.fillText("CUENTA ASOCIADA: " + displayAccountNumber, 30, 220);
      
      ctx.fillStyle = "#e4e4e7";
      ctx.font = "9px monospace";
      ctx.fillText("Liquidado por Tesorería de INVERSIONES GENERALES WK S.A.C.", 30, 260);
      
      setVoucherDataUrl(canvas.toDataURL("image/png"));
      alert("⚡ ¡Voucher de Transferencia Auto-generado exitosamente! Código: OP-" + randomOp);
    }
  };

  const handleSubmit = async () => {
    if (!selectedCajaId) {
      alert("Por favor, seleccione una Caja activa antes de liquidar el desembolso.");
      return;
    }
    if (!opNum || !opNum.trim()) {
      alert("🚫 El N° Operación Bancaria es estrictamente obligatorio para el egreso.");
      return;
    }
    if (!voucherDataUrl) {
      alert("🚫 El Voucher de Desembolso es requerido para confirmar fianza.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onDisburse(loan.id, selectedCajaId, opNum, voucherDataUrl, amountInput, rateInput);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 shadow-xl flex flex-col justify-between gap-5 relative overflow-hidden group hover:border-zinc-800 transition-all duration-300">
      {/* Visual Accent Glow on Hover */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl group-hover:bg-amber-500/10 transition-all duration-300 pointer-events-none" />

      {/* Header Info */}
      <div className="space-y-3.5">
        <div className="flex justify-between items-start border-b border-zinc-900 pb-3">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] bg-amber-500/10 border border-amber-500/20 text-amber-400 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider font-mono flex items-center gap-1">
                <Check className="w-3 h-3" /> APROBADO & FIRMADO
              </span>
              <span className="text-[8.5px] text-zinc-500 font-mono">
                {loan.dateCreated || "Reciente"}
              </span>
            </div>
            <h4 className="text-sm font-black text-white uppercase mt-1 font-mono tracking-tight flex items-center gap-1">
              ID: {loan.id}
            </h4>
          </div>

          <div className="text-right flex flex-col items-end gap-1">
            <span className="text-[8px] text-zinc-500 block uppercase font-mono tracking-wider">
              Monto a Desembolsar
            </span>
            <div className="flex items-center bg-zinc-900 border border-white/10 rounded-lg px-2 w-[120px]">
              <span className="text-teal-400 font-black text-sm">{currencySymbol}</span>
              <input
                type="number" step="any"
                value={amountInput}
                onChange={(e) => setAmountInput(Number(e.target.value))}
                className="w-full bg-transparent border-none text-teal-400 font-mono font-black text-sm tracking-tight text-right focus:outline-none focus:ring-0 p-1 appearance-none"
              />
            </div>
            
            <div className="flex items-center gap-1 mt-1">
              <span className="text-[8px] text-zinc-500 font-mono tracking-wider uppercase">Tasa TEM:</span>
              <div className="flex items-center bg-zinc-900 border border-white/10 rounded-md px-1.5 w-[70px]">
                <input
                  type="number"
                  step="0.01"
                  value={rateInput}
                  onChange={(e) => setRateInput(Number(e.target.value))}
                  className="w-full bg-transparent border-none text-white font-mono font-bold text-[10px] text-right focus:outline-none focus:ring-0 p-0.5 appearance-none"
                />
                <span className="text-zinc-400 text-[9px] font-bold ml-0.5">%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Socio Info Section */}
        <div className="bg-zinc-900/40 p-3 rounded-2xl border border-white/5 space-y-2">
          <div className="flex justify-between items-start gap-2">
            <div>
              <span className="text-[8px] text-zinc-500 block uppercase font-mono">
                Socio Titular:
              </span>
              <strong className="text-[11px] font-bold text-white block truncate max-w-[200px]">
                {loan.clientName || clientUser?.fullName || "Cliente WK"}
              </strong>
              <span className="text-[8.5px] text-zinc-400 font-mono block">
                DNI: {loan.clientDni || clientUser?.dni || "N/A"}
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
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-900 text-[8.5px] text-zinc-400 font-sans">
             <div className="col-span-2">
                <span className="text-[7.5px] font-black uppercase text-amber-500 tracking-wider">
                  Ruta de Abono Destino:
                </span>
                <div className="mt-1">
                  Banco: <strong className="text-white">{displayBankName}</strong>
                </div>
                <div>
                  Cta: <strong className="text-yellow-400 font-mono select-all">{displayAccountNumber}</strong>
                </div>
                <div>
                  CCI: <strong className="text-teal-300 font-mono select-all">{displayCci}</strong>
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* Disbursal Action Section */}
      <div className="space-y-3 bg-amber-500/5 p-3 rounded-2xl border border-amber-500/20 text-xs mt-2">
        <span className="text-[9px] font-black text-amber-400 uppercase tracking-wider flex items-center gap-1">
          <DollarSign className="w-3.5 h-3.5 text-amber-500" /> Tesorería: Datos de Salida
        </span>

        {/* Caja Selection */}
        <div>
          <label className="text-[8px] text-amber-500 font-bold uppercase mb-1 block">Caja Origen:</label>
          <select
            value={selectedCajaId}
            onChange={(e) => setSelectedCajaId(e.target.value)}
            className="w-full p-2 bg-black border border-amber-500/30 text-amber-300 text-[9px] font-bold rounded focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            <option value="">-- SELECCIONE CAJA PARA DESEMBOLSO --</option>
            {cajas
              .filter((c) => c.status === "Activa" && c.currency === loan.currency)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({currencySymbol}{formatMoneyDecimal(c.balance)})
                </option>
              ))}
          </select>
        </div>

        {/* N Operación */}
        <div>
           <label className="text-[8px] text-amber-500 font-bold uppercase mb-1 block">N° Operación Bancaria:</label>
           <input
              type="text"
              placeholder="Ej. OP-495819"
              value={opNum}
              onChange={(e) => setOpNum(e.target.value)}
              className="w-full p-2 bg-black border border-amber-500/30 rounded text-white font-mono text-[10px] placeholder-zinc-650 focus:outline-none focus:border-amber-400"
            />
        </div>

        {/* Voucher handling */}
        <div className="w-full flex flex-col gap-2 pt-1 border-t border-amber-500/10">
          <label className="flex flex-col items-center justify-center border border-dashed border-amber-500/30 hover:border-amber-400 p-2 rounded cursor-pointer text-amber-500 hover:text-amber-300 transition-all text-[8.5px] font-sans bg-black/50">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onloadend = () => {
                    setVoucherDataUrl(reader.result as string);
                  };
                  reader.readAsDataURL(file);
                }
              }}
            />
            {voucherDataUrl ? (
              <div className="flex items-center gap-1 text-emerald-400 font-bold">
                <Check className="w-3 h-3" /> Voucher Cargado Correctamente
              </div>
            ) : (
              <span>📁 Cargar Imagen del Voucher Real</span>
            )}
          </label>

          <button
            type="button"
            onClick={handleGenerateVoucher}
            className="w-full py-1.5 px-2 border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-lg text-[8.5px] uppercase font-bold transition-all cursor-pointer flex items-center justify-center gap-1"
          >
            ⚡ Auto-Generar Voucher Interno
          </button>
        </div>
      </div>

      <div className="pt-2">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleSubmit}
          className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 border border-teal-400 text-black font-black uppercase text-[10px] tracking-wider rounded-xl transition-all cursor-pointer shadow-[0_0_15px_rgba(20,184,166,0.3)] flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:grayscale"
        >
          <ArrowUpRight className="w-4 h-4" />
          {isSubmitting ? "Procesando Giro..." : "Girar Desembolso y Activar Crédito"}
        </button>
      </div>
    </div>
  );
}
