import { db } from '../../../lib/firebase';
import { updateDoc, doc, setDoc } from 'firebase/firestore';
import React, { useState } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { 
  Users, Activity, DollarSign, Wallet, Percent, Map, UserX, Key, UserCheck, Smartphone, 
  Building, MapPin, CheckCircle, Clock, AlertTriangle, AlertCircle, RefreshCw, X, Filter,
  Phone, Mail, FileText, Search, CreditCard, Play, Send, Archive, Trash2, Home, ArrowRight,
  TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, User, Shield, Info, FileSignature, Fingerprint
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend, Cell, PieChart, Pie } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';

export function AdminTabCobranzas(props: any) {
  const { loans, cajas, withdrawalRequests, profileChangeRequests, limitExpansions, referrals, financialLogs, notifications, userBinaries, systemSettings, currentUserProfile, isAdminDataLoading, isClientDataLoading } = useAppStore();

  const [selectedCurrency, setSelectedCurrency] = useState<'SOL'|'USD'>('SOL');
  const [editDateModal, setEditDateModal] = useState({ isOpen: false, loanId: '', instNum: 0, currentDate: '', newDate: '', updateFuture: false });
  // Try to use props passed from AdminDashboard if they exist, otherwise use our own logic
  const { cronStatus, setCronStatus, cobranzasActiveTab, setCobranzasActiveTab, setActiveCallLoan, setCompromisoFecha, setCompromisoNota, searchQuery, setSearchQuery, users, processedInstalments, onAddNotification, loanStatusFilter, setLoanStatusFilter, setViewingTicketUser, setViewingLoanRequestTicket, formatMoneySymbol, handleUpdateLoanStatus, formatMoneyDecimal, adminDisburseOps, setAdminDisburseOps, setAdminDisburseVouchers, adminDisburseVouchers, handleDisburseLoanWithCaja, expandedLoanId, setExpandedLoanId, setCounterAmount, setCounterTerm, setCounterFrequency, setCounterRate, setCounterSystem, logFinancialAction, counterAmount, counterTerm, counterRate, counterFrequency, counterSystem, handleSendCounterOffer, setPromptDialog, setFilterVencimiento, setFilterPaymentState, filterVencimiento, filterPaymentState, filterAmountMin, filterAmountMax, filterVencimientoDate, setFilterVencimientoDate, setFilterAmountMin, setFilterAmountMax, handleCopyCobranzaAlert, handleSendInAppCobranzaNotification, setConfirmDialog, handleMarkInstalmentPaid, handleToggleMora, handleChangeInstallmentDate } = props;

  const formatMoney = (amount: number, currency: 'SOL'|'USD' = selectedCurrency) => {
    return `${currency === 'SOL' ? 'S/.' : '$'} ${amount.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  };

  return (
    <>
      <div className="space-y-4 animate-fade-in font-sans text-left">
        <div className="flex bg-zinc-950/90 border border-zinc-900 p-1 rounded-xl gap-1 shrink-0 w-fit flex-wrap sm:flex-nowrap">
          <button
            type="button"
            onClick={() => setCobranzasActiveTab('mora')}
            className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              cobranzasActiveTab === 'mora'
                ? 'bg-rose-500 text-white font-extrabold shadow-md'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            📞 Mora / Cobros (${loans.filter(l => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)).length})
          </button>
          <button
            type="button"
            onClick={() => setCobranzasActiveTab('activos')}
            className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              cobranzasActiveTab === 'activos'
                ? 'bg-rose-500 text-white font-extrabold shadow-md'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            🪙 Préstamos Activos (${loans.length})
          </button>
          <button
            type="button"
            onClick={() => setCobranzasActiveTab('agenda')}
            className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              cobranzasActiveTab === 'agenda'
                ? 'bg-rose-500 text-white font-extrabold shadow-md'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            📅 Agenda (${processedInstalments.filter(i => i.isOverdue || i.isUpcoming).length})
          </button>
        </div>

        {cobranzasActiveTab === 'mora' && (
          <div className="space-y-4">

            <div className="space-y-4 animate-fade-in font-sans">
              <div className="p-4 bg-zinc-950/70 border border-zinc-900 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <span className="text-[8px] font-black uppercase text-rose-500 tracking-wider block font-mono">
                    WK CRM CORE SERVICES
                  </span>
                  <h3 className="text-sm font-black text-white uppercase tracking-tight">
                    📞 Panel de Gestión & Recuperación de Cobranza Multi-Canal
                  </h3>
                  <p className="text-[10px] text-zinc-550 mt-0.5 max-w-2xl leading-relaxed">
                    Lista automatizada en tiempo real de obligaciones vigentes con más de un día de retraso. Gestione y envíe notificaciones con plantillas ajustadas sicológicamente al nivel de mora.
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      setCronStatus({ loading: true, message: "Calculando moras sistémicamente..." });
                      try {
                        const res = await fetch("/api/cron/simulate-midnight", { method: "POST" });
                        const data = await res.json();
                        if (data.success) {
                          setCronStatus({
                            loading: false,
                            message: `Cierre Exitoso: ${data.updatedLoans} créditos penalizados, ${data.frozenUsers} socios suspendidos por mora.`,
                            results: data
                          });
                          onAddNotification(
                            "⚡ CRON EJECUTADO CON ÉXITO",
                            `Se actualizaron ${data.updatedLoans} préstamos y se congeló a ${data.frozenUsers} deudores morosos.`,
                            "info"
                          );
                        } else {
                          setCronStatus({ loading: false, message: `Error en simulación: ${data.error}` });
                        }
                      } catch (err: any) {
                        setCronStatus({ loading: false, message: `Error de red: ${err.message}` });
                      }
                    }}
                    disabled={cronStatus?.loading}
                    className="px-3.5 py-1.5 bg-gradient-to-r from-rose-900/60 to-red-950/60 hover:brightness-110 border border-red-800 text-white font-mono text-[9px] font-extrabold uppercase rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-lg disabled:opacity-50"
                  >
                    ⚡ {cronStatus?.loading ? "Ejecutando..." : "Simular Cierre Diario (Cron Job)"}
                  </button>
                </div>
              </div>

              {cronStatus && (
                <div className={`p-3 border rounded-xl flex items-center justify-between text-[10px] ${cronStatus.results ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300" : "bg-rose-500/10 border-rose-500/20 text-rose-300"}`}>
                  <span className="font-mono">{cronStatus.message}</span>
                  <button onClick={() => setCronStatus(null)} className="text-zinc-400 hover:text-white font-bold">✕ Dismiss</button>
                </div>
              )}

              {/* LIST OVERDUE LOANS */}
              <div className="bg-[#0b0b0d] border border-zinc-900 rounded-3xl overflow-hidden shadow-2xl">
                <div className="p-4 border-b border-zinc-900 flex justify-between items-center">
                  <h4 className="text-xs font-black text-white uppercase flex items-center gap-2 font-bold">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                    Carpeta de Recuperación Activa ({loans.filter(l => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)).length} deudores)
                  </h4>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-zinc-950/80 text-[8.5px] font-black uppercase text-zinc-550 border-b border-zinc-900">
                        <th className="p-3 pl-4">Código / Socio</th>
                        <th className="p-3">Días de Mora</th>
                        <th className="p-3">Compromiso / Gestión</th>
                        <th className="p-3">Saldo Vencido (Monto Regular)</th>
                        <th className="p-3">Interés Moratorio Acumulado</th>
                        <th className="p-3 text-right pr-4">Canalización Inmediata</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/60">
                      {loans.filter(l => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-10 text-center text-[10px] text-zinc-500 font-mono">
                            ✅ No se reportan préstamos vencidos en cartera de préstamos.
                          </td>
                        </tr>
                      ) : (
                        loans.filter(l => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)).map((loan) => {
                          const client = users.find(u => u.id === loan.userId);
                          const clientName = client?.fullName || "Cliente Prestakash Wk";
                          const clientPhone = client?.phone || "";
                          const clientEmail = client?.email || "";
                          const clientDoc = client?.idDoc || client?.dni || "N/D";
                          
                          const overdueDays = loan.daysOverdue || 1;
                          
                          // Estimate current unpaid part
                          const unpaidInsts = (loan.schedule || []).filter((s:any) => s.status !== "Pagado");
                          const nextInstAmt = unpaidInsts[0]?.payment || loan.monthlyInstallment || 0;
                          
                          // Moratorio accrued: days * nextInstAmt * 0.95% flat per day
                          const morasAccrued = loan.penaltyFee || (overdueDays * nextInstAmt * 0.0095);
                          const currentTotalDebt = nextInstAmt + morasAccrued;
                          
                          // Generate dynamic tones for Whatsapp
                          let toneText = "";
                          let urgencyLabel = "";
                          let urgencyColor = "";
                          
                          if (overdueDays <= 3) {
                            urgencyLabel = "Amigable";
                            urgencyColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
                            toneText = `Hola ${clientName}, te saludamos de INVERSIONES GENERALES WK S.A.C. Te recordamos de manera amigable que tu cuota de ${loan.currency === "SOL" ? "S/." : "$"} ${nextInstAmt.toFixed(2)} venció hace ${overdueDays} días. El saldo actual con mora es ${loan.currency === "SOL" ? "S/." : "$"} ${currentTotalDebt.toFixed(2)}. Evita cargos adicionales pagando hoy. ¡Gracias!`;
                          } else if (overdueDays <= 14) {
                            urgencyLabel = "Firme";
                            urgencyColor = "text-amber-400 bg-amber-500/10 border-amber-500/20";
                            toneText = `Hola ${clientName}, INVERSIONES GENERALES WK S.A.C. le informa que su cuota con un saldo deudor acumulado de ${loan.currency === "SOL" ? "S/." : "$"} ${currentTotalDebt.toFixed(2)} cuenta con ${overdueDays} días de atraso. Su límite crediticio dinámico y calificación interna se encuentran temporalmente suspendidos. Por favor, regularice hoy mismo enviando su voucher.`;
                          } else {
                            urgencyLabel = "Legal / Severo";
                            urgencyColor = "text-rose-400 bg-rose-500/10 border-rose-500/20";
                            toneText = `URGENTE: ${clientName}, se le comunica que ante los ${overdueDays} días de mora e incumplimiento del Contrato de Mutuo Dinerario firmado digitalmente bajo DNI ${clientDoc} e IP registrada, INVERSIONES GENERALES WK S.A.C. iniciará acciones de recuperación extrajudicial / prejudicial. Saldo total adeudado: ${loan.currency === "SOL" ? "S/." : "$"} ${currentTotalDebt.toFixed(2)}. Regularice inmediatamente para evitar el reporte a centrales de riesgo e iniciación de fianza solidaria.`;
                          }

                          const encodedWA = encodeURIComponent(toneText);
                          const encodedMail = encodeURIComponent(toneText);

                          return (
                            <tr key={loan.id} className="hover:bg-zinc-900/30 text-[10px]">
                              <td className="p-3 pl-4">
                                <div className="font-bold text-white uppercase">{clientName}</div>
                                <div className="text-[7.5px] text-zinc-550 font-mono">DNI: {clientDoc} • ID: {loan.id}</div>
                              </td>
                              <td className="p-3">
                                <span className={`p-1 px-2.5 rounded-lg border font-black text-[9px] ${urgencyColor}`}>
                                  {overdueDays} días retrasados ({urgencyLabel})
                                </span>
                              </td>
                              <td className="p-3">
                                {loan.compromisoFecha ? (
                                  <div>
                                    <span className="text-teal-400 font-mono font-bold block text-[8px]">PROMESA: {loan.compromisoFecha}</span>
                                    <span className="text-zinc-450 truncate max-w-[125px] block text-[8.5px]">{loan.compromisoNota}</span>
                                  </div>
                                ) : (
                                  <span className="text-zinc-650 italic">Sin gestión</span>
                                )}
                              </td>
                              <td className="p-3 font-mono font-black text-white">
                                {loan.currency === "SOL" ? "S/. " : "$ "}
                                {nextInstAmt.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </td>
                              <td className="p-3 font-mono text-rose-400 font-bold">
                                {loan.currency === "SOL" ? "S/. " : "$ "}
                                {morasAccrued.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </td>
                              <td className="p-3 text-right pr-4 space-x-1.5 whitespace-nowrap">
                                <button
                                  onClick={() => {
                                    setActiveCallLoan(loan);
                                    setCompromisoFecha(loan.compromisoFecha || "");
                                    setCompromisoNota(loan.compromisoNota || "");
                                  }}
                                  className="py-1 px-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded text-[8.5px] uppercase font-black transition-all cursor-pointer inline-flex items-center gap-1 font-bold"
                                >
                                  📞 Llamada Script
                                </button>
                                <a
                                  href={`mailto:${clientEmail}?subject=NOTIFICACION CONCILIACION PRESTAKASH - IDP: ${loan.id}&body=${encodedMail}`}
                                  className="py-1 px-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-805 text-zinc-300 rounded text-[8.5px] uppercase font-black transition-all cursor-pointer inline-flex items-center gap-1 font-bold"
                                >
                                  ✉️ Correo
                                </a>
                                <a
                                  href={`https://wa.me/${clientPhone}?text=${encodedWA}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="py-1 px-2.5 bg-rose-950/20 hover:bg-rose-900/30 border border-rose-500/20 text-rose-400 rounded text-[8.5px] uppercase font-black transition-all cursor-pointer inline-flex items-center gap-1 font-bold"
                                >
                                  💬 WhatsApp
                                </a>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          
          </div>
        )}

        {cobranzasActiveTab === 'activos' && (

            <div className="space-y-4">
              {/* FILTRADO DE ESTADO - PIPELINE MUTUALISTA PASO A PASO */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono font-black text-lime-400 tracking-wider uppercase">
                      📊 FLUJO DE CRÉDITO MUTUALISTA (PIP-LINE DE CONTROL)
                    </span>
                    <span className="text-[8px] bg-lime-400/10 text-lime-400 font-extrabold px-1.5 py-0.5 rounded-full font-mono uppercase">
                      SBS compliance
                    </span>
                  </div>
                  <span className="text-[8px] text-zinc-550 font-mono">
                    Seleccione un paso del embudo para gestionar
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {[
                    {
                      id: "Todos",
                      label: "🔍 Mostrar Todo",
                      desc: "Consolidado total",
                      color: "text-zinc-400",
                      borderColor: "border-zinc-800",
                      bgActive: "bg-zinc-800 text-white border-zinc-700",
                      count: loans.length
                    },
                    {
                      id: "pendiente_revision",
                      label: "⏳ 1. Solicitudes",
                      desc: "Evaluar Riesgo",
                      color: "text-amber-400",
                      borderColor: "border-amber-400/20",
                      bgActive: "bg-amber-400/10 text-amber-300 border-amber-400/40 shadow-sm shadow-amber-400/5",
                      count: loans.filter(l => l.status === "pendiente_revision" || l.status === "Pendiente").length
                    },
                    {
                      id: "pending_client_acceptance",
                      label: "⚡ 2. Contra-Ofertas",
                      desc: "Espera de Cliente",
                      color: "text-purple-400",
                      borderColor: "border-purple-400/20",
                      bgActive: "bg-purple-400/10 text-purple-300 border-purple-400/40 shadow-sm shadow-purple-400/5",
                      count: loans.filter(l => l.status === "pending_client_acceptance" || l.status === "Contra-ofertado").length
                    },
                    {
                      id: "Pendiente de Desembolso",
                      label: "✍️ 3. Firmados/Aprobados",
                      desc: "Girar Fianza/Fondos",
                      color: "text-sky-400",
                      borderColor: "border-sky-400/20",
                      bgActive: "bg-sky-400/10 text-sky-300 border-sky-400/40 shadow-sm shadow-sky-400/5",
                      count: loans.filter(l => l.status === "Pendiente de Desembolso" || l.status === "aprobado").length
                    },
                    {
                      id: "Activos",
                      label: "🟢 4. Créditos Activos",
                      desc: "Gestión de Cuotas",
                      color: "text-emerald-400",
                      borderColor: "border-emerald-400/20",
                      bgActive: "bg-emerald-400/10 text-emerald-300 border-emerald-400/40 shadow-sm shadow-emerald-400/5",
                      count: loans.filter(l => l.status === "Al día" || l.status === "Atrasado" || l.status === "En revisión").length
                    },
                    {
                      id: "Pagado",
                      label: "🏆 5. Liquidados",
                      desc: "Cerrados y Cancelados",
                      color: "text-[#a3e635]",
                      borderColor: "border-[#a3e635]/20",
                      bgActive: "bg-[#a3e635]/10 text-[#a3e635] border-[#a3e635]/40 shadow-sm shadow-[#a3e635]/5",
                      count: loans.filter(l => l.status === "Pagado").length
                    }
                  ].map((step) => {
                    const isActive = loanStatusFilter === step.id;
                    return (
                      <button
                        key={step.id}
                        onClick={() => setLoanStatusFilter(step.id)}
                        className={`p-2 rounded-xl border text-left flex flex-col justify-between transition-all duration-200 cursor-pointer ${
                          isActive
                            ? `${step.bgActive} scale-[1.02]`
                            : `bg-black/45 hover:bg-zinc-900/60 text-zinc-400 hover:text-white ${step.borderColor}`
                        }`}
                      >
                        <div className="flex items-start justify-between w-full">
                          <span className="font-mono text-[9px] font-black uppercase tracking-wider">
                            {step.label}
                          </span>
                          <span className={`text-[9.5px] font-bold font-mono px-1.5 py-0.5 rounded-md ${isActive ? 'bg-black/50 text-white' : 'bg-zinc-900 text-zinc-400'}`}>
                            {step.count}
                          </span>
                        </div>
                        <span className="text-[7.5px] text-zinc-500 font-sans mt-1">
                          {step.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl overflow-x-auto shadow-md">
                <table className="w-full text-left border-collapse select-none">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[8.5px] uppercase text-zinc-400 font-bold font-mono">
                      <th className="py-2.5">ID Crédito</th>
                      <th>Socio / Persona</th>
                      <th>Moneda</th>
                      <th>Financiamiento</th>
                      <th>Plazo</th>
                      <th>Cuota Mensual</th>
                      <th>Capital Restante</th>
                      <th>Estado de Pago</th>
                      <th className="text-right">Herramientas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900 text-xs">
                    {loans
                      .filter((l) => {
                        const matchesSearch =
                          l.id
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          l.userId
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase());
                        
                        let matchesStatus = false;
                        if (loanStatusFilter === "Todos") {
                          matchesStatus = true;
                        } else if (loanStatusFilter === "pendiente_revision") {
                          matchesStatus = l.status === "pendiente_revision" || l.status === "Pendiente";
                        } else if (loanStatusFilter === "pending_client_acceptance") {
                          matchesStatus = l.status === "pending_client_acceptance" || l.status === "Contra-ofertado";
                        } else if (loanStatusFilter === "Pendiente de Desembolso") {
                          matchesStatus = l.status === "Pendiente de Desembolso" || l.status === "aprobado";
                        } else if (loanStatusFilter === "Activos") {
                          matchesStatus = l.status === "Al día" || l.status === "Atrasado" || l.status === "En revisión";
                        } else if (loanStatusFilter === "Pagado") {
                          matchesStatus = l.status === "Pagado";
                        } else {
                          matchesStatus = l.status === loanStatusFilter;
                        }

                        return matchesSearch && matchesStatus;
                      })
                      .map((item) => {
                        const client = users.find((u) => u.id === item.userId);
                        const clientName =
                          client?.fullName || "Socio Solicitante";
                        const initialCap = item.amount || 0;
                        const remCap = item.remainingPrincipal ?? initialCap;
                        const clientAccount =
                          client?.bankAccounts?.find(
                            (a: any) => a.currency === item.currency,
                          ) || client?.bankAccounts?.[0];
                        const displayAccountNumber =
                          item.accountNumber ||
                          clientAccount?.accountNumber ||
                          "No registrada";
                        const displayCci =
                          item.cci || clientAccount?.cci || "No registrada";
                        const displayBankName =
                          item.bankName ||
                          clientAccount?.bankName ||
                          "Prestakash Wk Bank";

                        return (
                          <tr
                            key={item.id}
                            className="hover:bg-zinc-900/30 transition-colors"
                          >
                            <td className="py-3 font-mono text-left">
                              <span className="font-bold text-amber-400 block">{item.id}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const uObj = users.find((u) => u.id === item.userId);
                                  setViewingTicketUser(uObj || { fullName: item.clientName || "Cliente WK", email: item.clientEmail || "", id: item.userId });
                                  setViewingLoanRequestTicket(item);
                                }}
                                className="mt-1 py-0.5 px-1 bg-zinc-900 hover:bg-zinc-800 border border-teal-500/25 text-teal-400 font-bold uppercase text-[7.5px] rounded transition-all cursor-pointer block text-center w-fit"
                              >
                                📄 Expediente
                              </button>
                            </td>
                            <td>
                              <div className="flex flex-col gap-0.5">
                                <span className="font-bold text-white uppercase">
                                  {clientName}
                                </span>
                                <span className="text-[8.5px] text-zinc-400 font-mono">
                                  DNI: {client?.dni || "No registrado"}
                                </span>
                                <span className="text-[8px] text-zinc-550">
                                  ID: {item.userId}
                                </span>
                                {item.status === "Pendiente de Desembolso" && (
                                  <div className="text-[9px] text-teal-400 font-sans mt-1 p-2 bg-zinc-950 border border-zinc-90 w-fit max-w-[210px] rounded-xl space-y-0.5">
                                    <div className="text-[7.5px] font-black uppercase text-amber-500 tracking-wider">
                                      Ruta de Abono Destino:
                                    </div>
                                    <div>
                                      Banco:{" "}
                                      <strong className="text-white text-[9.5px]">
                                        {displayBankName}
                                      </strong>
                                    </div>
                                    <div>
                                      Cta:{" "}
                                      <strong className="text-yellow-400 font-mono text-[9.5px] select-all">
                                        {displayAccountNumber}
                                      </strong>
                                    </div>
                                    <div>
                                      CCI:{" "}
                                      <strong className="text-teal-300 font-mono text-[9.5px] select-all">
                                        {displayCci}
                                      </strong>
                                    </div>
                                    <div>
                                      Tasa:{" "}
                                      <strong className="text-[#a3e635]">
                                        {(
                                          client?.approvedInterestRate || 15
                                        ).toFixed(2)}
                                        % TEM
                                      </strong>
                                    </div>
                                  </div>
                                )}

                                {/* FIRMA DIGITAL Y GEOLOCALIZACIÓN DEL CLIENTE (AUDITORÍA SBS) */}
                                {(item.contractSigned || item.disbursementRequestLocation || client?.lastLoginLocation) && (
                                  <div className="mt-1.5 p-2 bg-zinc-950 border border-zinc-850 rounded-xl space-y-1 text-[8.5px] max-w-[210px] text-left">
                                    {item.contractSigned && (
                                      <div className="border-b border-zinc-900 pb-1 select-none">
                                        <span className="text-[7px] font-black uppercase text-amber-500 tracking-wider block">✍️ Firma Digital Registrada:</span>
                                        <div className="text-white font-bold text-[9px] mt-0.5">{item.contractSigned.signedBy}</div>
                                        <div className="text-zinc-500 font-mono text-[7.5px]">IP: {item.contractSigned.ip}</div>
                                        {item.contractSigned.signatureDataUrl && (
                                          <div className="mt-1 p-1 bg-white/5 rounded-lg border border-white/5 flex items-center justify-center">
                                            <img
                                              src={item.contractSigned.signatureDataUrl}
                                              alt="Firma del Socio"
                                              className="max-h-[40px] object-contain invert brightness-200"
                                              referrerPolicy="no-referrer"
                                            />
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    
                                    {(item.disbursementRequestLocation || client?.lastLoginLocation) && (
                                      <div className="space-y-1 pt-0.5">
                                        <span className="text-[7px] font-black uppercase text-teal-400 tracking-wider block">📍 Geoposicionamiento Auditoría:</span>
                                        {item.disbursementRequestLocation && (
                                          <div className="mb-0.5">
                                            <span className="text-zinc-500 block text-[7px]">Coordenadas del Préstamo:</span>
                                            <a
                                              href={`https://www.google.com/maps/search/?api=1&query=${item.disbursementRequestLocation.latitude},${item.disbursementRequestLocation.longitude}`}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="text-amber-400 hover:underline font-mono text-[7.5px] block font-bold"
                                            >
                                              {item.disbursementRequestLocation.latitude.toFixed(5)}, {item.disbursementRequestLocation.longitude.toFixed(5)} (Ir a Mapa)
                                            </a>
                                          </div>
                                        )}
                                        {client?.lastLoginLocation && (
                                          <div>
                                            <span className="text-zinc-500 block text-[7px]">Última Sesión (Login):</span>
                                            <a
                                              href={`https://www.google.com/maps/search/?api=1&query=${client.lastLoginLocation.latitude},${client.lastLoginLocation.longitude}`}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="text-teal-450 hover:underline font-mono text-[7.5px] block font-bold"
                                            >
                                              {client.lastLoginLocation.latitude.toFixed(5)}, {client.lastLoginLocation.longitude.toFixed(5)} (Ir a Mapa)
                                            </a>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="font-mono text-[10.5px] font-bold text-zinc-300">
                              {item.currency}
                            </td>
                            <td className="font-mono font-bold text-white">
                              {formatMoneySymbol(initialCap, item.currency)}
                            </td>
                            <td className="font-mono">
                              {item.termMonths} meses
                            </td>
                            <td className="font-mono text-zinc-300">
                              {formatMoneySymbol(
                                item.monthlyInstallment || 0,
                                item.currency,
                              )}
                            </td>
                            <td className="font-mono text-zinc-350 font-bold">
                              {formatMoneySymbol(remCap, item.currency)}
                            </td>
                            <td>
                              <select
                                value={item.status}
                                onChange={(e) =>
                                  handleUpdateLoanStatus(
                                    item.id,
                                    e.target.value,
                                  )
                                }
                                className={`p-0.5 px-2 bg-black text-[8px] font-extrabold border rounded focus:outline-none cursor-pointer ${
                                  (item.status === "Al día" || item.status === "aprobado")
                                    ? "border-teal-500/30 text-teal-400 bg-teal-500/5"
                                    : item.status === "Pagado"
                                      ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/5"
                                      : (item.status === "Atrasado" || item.status === "denegado")
                                        ? "border-red-500/30 text-red-400 bg-red-500/5"
                                        : (item.status === "Pendiente de Desembolso" || item.status === "pendiente_revision" || item.status === "pending_client_acceptance")
                                          ? "border-amber-400 text-amber-400 bg-amber-500/10"
                                          : "border-zinc-550/30 text-zinc-400"
                                }`}
                              >
                                <option value="pendiente_revision">Pendiente de Revisión</option>
                                <option value="aprobado">Aprobado</option>
                                <option value="denegado">Denegado</option>
                                <option value="Pendiente de Desembolso">Pendiente de Desembolso</option>
                                <option value="pending_client_acceptance">Propuesta Enviada (Aceptación del Cliente)</option>
                                <option value="Al día">Al día</option>
                                <option value="Atrasado">Atrasado</option>
                                <option value="En revisión">En revisión</option>
                                <option value="Pagado">Liquidado</option>
                              </select>
                            </td>
                            <td className="text-right">
                              <div className="flex flex-col items-end gap-1.5">
                                {item.status === "Pendiente de Desembolso" || item.status === "pendiente_revision" || item.status === "aprobado" ? (
                                  <div className="flex flex-col gap-1 items-end bg-amber-500/5 border border-amber-500/10 p-2 rounded-xl text-[9px] max-w-[190px]">
                                    <span className="text-[7.5px] text-amber-400 font-black uppercase tracking-wider">
                                      Caja Destinataria:
                                    </span>
                                    <select
                                      id={`disburse-caja-${item.id}`}
                                      className="w-full p-1 bg-black border border-zinc-850 text-amber-300 text-[8.5px] font-bold rounded focus:outline-none focus:border-amber-400 cursor-pointer"
                                    >
                                      <option value="">
                                        Seleccione Caja...
                                      </option>
                                      {cajas
                                        .filter(
                                          (c) =>
                                            c.status === "Activa" &&
                                            c.currency === item.currency,
                                        )
                                        .map((c) => (
                                          <option key={c.id} value={c.id}>
                                            {c.name} (
                                            {item.currency === "SOL"
                                              ? "S/."
                                              : "$"}{" "}
                                            {formatMoneyDecimal(c.balance)})
                                          </option>
                                        ))}
                                    </select>
                                    {/* Inline N° Operación input */}
                                    <input
                                      type="text"
                                      placeholder="N° Operación Bancaria"
                                      value={adminDisburseOps[item.id] || ""}
                                      onChange={(e) => setAdminDisburseOps({ ...adminDisburseOps, [item.id]: e.target.value })}
                                      className="w-full p-1 bg-black border border-zinc-850 rounded text-white font-mono text-[8.5px] placeholder-zinc-650 focus:outline-none focus:border-amber-400"
                                    />

                                    {/* Voucher upload preview / upload input */}
                                    <div className="w-full">
                                      <label className="flex flex-col items-center justify-center border border-dashed border-zinc-800 hover:border-amber-500/40 p-1 rounded cursor-pointer text-zinc-500 hover:text-amber-300 transition-all text-[7.5px] font-sans">
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="hidden"
                                          onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                              const reader = new FileReader();
                                              reader.onloadend = () => {
                                                setAdminDisburseVouchers({
                                                  ...adminDisburseVouchers,
                                                  [item.id]: reader.result as string
                                                });
                                              };
                                              reader.readAsDataURL(file);
                                            }
                                          }}
                                        />
                                        {adminDisburseVouchers[item.id] ? (
                                          <div className="flex items-center gap-1 text-emerald-400 font-bold">
                                            <span>✓ Voucher Cargado</span>
                                          </div>
                                        ) : (
                                          <span>📁 Cargar Voucher</span>
                                        )}
                                      </label>
                                    </div>

                                    {/* Auto-generate backup voucher button */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const randomOp = Math.floor(100000 + Math.random() * 899999).toString();
                                        setAdminDisburseOps({ ...adminDisburseOps, [item.id]: randomOp });
                                        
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
                                          ctx.fillText("MONTO: " + (item.currency === "SOL" ? "S/. " : "$ ") + item.amount.toFixed(2), 30, 140);
                                          ctx.fillText("CONCEPTO: DESEMBOLSO CRÉDITO #" + item.id, 30, 160);
                                          ctx.fillText("FECHA DESEMBOLSO: " + new Date().toLocaleDateString("es-PE"), 30, 180);
                                          ctx.fillText("BANCO DESTINO: " + (item.bankName || "INTERBANK"), 30, 200);
                                          ctx.fillText("CUENTA ASOCIADA: " + (item.accountNumber || "CCI DECLARADO"), 30, 220);
                                          
                                          ctx.fillStyle = "#e4e4e7";
                                          ctx.font = "9px monospace";
                                          ctx.fillText("Liquidado por Tesorería de INVERSIONES GENERALES WK S.A.C.", 30, 260);
                                          
                                          setAdminDisburseVouchers({
                                            ...adminDisburseVouchers,
                                            [item.id]: canvas.toDataURL("image/png")
                                          });
                                          alert("⚡ ¡Voucher de Transferencia Auto-generado exitosamente! Código: OP-" + randomOp);
                                        }
                                      }}
                                      className="w-full py-0.5 px-1 border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/15 text-amber-400 rounded text-[7.5px] uppercase font-bold transition-all cursor-pointer"
                                    >
                                      ⚡ Auto-Generar Voucher
                                    </button>

                                    <button
                                      onClick={() => {
                                        const selCaja = (
                                          document.getElementById(
                                            `disburse-caja-${item.id}`,
                                          ) as HTMLSelectElement
                                        )?.value;
                                        if (!selCaja) {
                                          alert(
                                            "Por favor, seleccione una Caja activa antes de liquidar el desembolso.",
                                          );
                                          return;
                                        }
                                        const opNum = adminDisburseOps[item.id];
                                        if (!opNum || !opNum.trim()) {
                                          alert(
                                            "🚫 El N° Operación Bancaria es estrictamente obligatorio para el egreso.",
                                          );
                                          return;
                                        }
                                        const voucherImg = adminDisburseVouchers[item.id];
                                        if (!voucherImg) {
                                          alert(
                                            "🚫 El Voucher de Desembolso (imagen o documento autogenerado) es requerido para confirmar fianza.",
                                          );
                                          return;
                                        }
                                        handleDisburseLoanWithCaja(
                                          item,
                                          selCaja,
                                          opNum,
                                          voucherImg,
                                        );
                                      }}
                                      className="w-full mt-1 py-1 px-1 bg-gradient-to-r from-emerald-400 to-teal-500 text-black font-black uppercase rounded text-[8px] hover:brightness-110 shadow-lg cursor-pointer transition-all"
                                    >
                                      Girar Desembolso
                                    </button>

                                    <button
                                      onClick={() => {
                                        if (expandedLoanId === item.id) {
                                          setExpandedLoanId(null);
                                        } else {
                                          setExpandedLoanId(item.id);
                                          setCounterAmount(String(item.amount));
                                          setCounterTerm(
                                            String(item.termMonths),
                                          );
                                          setCounterFrequency(
                                            item.paymentFrequency || "mensual",
                                          );
                                          setCounterRate(
                                            String(
                                              item.approvedInterestRate ||
                                                item.counterProposedInterestRate ||
                                                "15",
                                            ),
                                          );
                                          setCounterSystem(
                                            item.amortizationSystem ||
                                              "francés",
                                          );
                                        }
                                      }}
                                      className="w-full mt-2 py-1 px-2 border border-amber-500/25 bg-amber-500/5 hover:bg-amber-500/10 text-amber-400 hover:text-white rounded-lg text-[8px] font-black uppercase tracking-wider transition-all cursor-pointer inline-flex items-center justify-center gap-1"
                                    >
                                      💬 Contra-Ofertar
                                    </button>

                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const reason = prompt("Ingrese el motivo del rechazo de la solicitud crediticia:");
                                        if (reason === null) return;
                                        if (!reason.trim()) {
                                          alert("El motivo de rechazo es estrictamente obligatorio.");
                                          return;
                                        }
                                        try {
                                          await updateDoc(doc(db, "loans", item.id), {
                                            status: "Rechazado",
                                            rejectReason: reason,
                                            dateRejected: new Date().toLocaleDateString("es-PE"),
                                            rejectedAt: Date.now(),
                                            updatedAt: new Date().toISOString(),
                                          });
                                          await logFinancialAction(
                                            item.userId,
                                            item.id,
                                            "RECHAZO_CREDITO",
                                            item.amount,
                                            item.currency,
                                            `Solicitud de crédito ${item.id} rechazada por administración. Motivo: ${reason}`
                                          );
                                          const symb = item.currency === "SOL" ? "S/." : "$";
                                          const notifId = `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
                                          const notifObj = {
                                            id: notifId,
                                            title: "❌ SOLICITUD DE CRÉDITO RECHAZADA",
                                            body: `Su solicitud de crédito ${item.id} por ${symb} ${item.amount.toLocaleString()} ha sido rechazada por administración debido a: ${reason}`,
                                            type: "rechazada",
                                            timestamp: new Date().toLocaleTimeString("es-PE", {
                                              hour: "2-digit",
                                              minute: "2-digit",
                                            }),
                                            userId: item.userId,
                                            read: false,
                                          };
                                          await setDoc(doc(db, "notifications", notifObj.id), notifObj);
                                          onAddNotification(
                                            "❌ SOLICITUD RECHAZADA",
                                            `La solicitud ${item.id} ha sido rechazada exitosamente.`,
                                            "rechazada"
                                          );
                                        } catch (err) {
                                          console.error("Error rejecting loan:", err);
                                          alert("Ocurrió un error al procesar el rechazo.");
                                        }
                                      }}
                                      className="w-full mt-1.5 py-1 px-2 border border-red-500/25 bg-red-500/5 hover:bg-red-500/10 text-red-400 hover:text-white rounded-lg text-[8px] font-black uppercase tracking-wider transition-all cursor-pointer inline-flex items-center justify-center gap-1"
                                    >
                                      ❌ Rechazar Solicitud
                                    </button>

                                    {expandedLoanId === item.id && (
                                      <div className="w-full mt-2 p-2 bg-black border border-amber-500/30 rounded-xl space-y-1.5 text-left text-[8.5px]">
                                        <div className="font-bold text-amber-400 text-[8px] uppercase tracking-wider">
                                          Contra-propuesta:
                                        </div>

                                        <div className="grid grid-cols-2 gap-1.5">
                                          <div className="flex flex-col gap-0.5">
                                            <span className="text-[7.5px] text-zinc-550">
                                              Monto:
                                            </span>
                                            <input
                                              type="number" step="any"
                                              value={counterAmount}
                                              onChange={(e) =>
                                                setCounterAmount(e.target.value)
                                              }
                                              className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white font-mono"
                                            />
                                          </div>
                                          <div className="flex flex-col gap-0.5">
                                            <span className="text-[7.5px] text-zinc-550">
                                              N° Cuotas:
                                            </span>
                                            <input
                                              type="number" step="any"
                                              value={counterTerm}
                                              onChange={(e) =>
                                                setCounterTerm(e.target.value)
                                              }
                                              className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white font-mono"
                                            />
                                          </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-1.5">
                                          <div className="flex flex-col gap-0.5">
                                            <span className="text-[7.5px] text-zinc-550">
                                              TEM (% Mensual):
                                            </span>
                                            <input
                                              type="number"
                                              step="0.1"
                                              value={counterRate}
                                              onChange={(e) =>
                                                setCounterRate(e.target.value)
                                              }
                                              className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white font-mono"
                                            />
                                          </div>
                                          <div className="flex flex-col gap-0.5">
                                            <span className="text-[7.5px] text-zinc-550">
                                              Frecuencia:
                                            </span>
                                            <select
                                              value={counterFrequency}
                                              onChange={(e: any) =>
                                                setCounterFrequency(
                                                  e.target.value,
                                                )
                                              }
                                              className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white text-[8px] cursor-pointer"
                                            >
                                              <option value="semanal">
                                                Semanal
                                              </option>
                                              <option value="quincenal">
                                                Quincenal
                                              </option>
                                              <option value="mensual">
                                                Mensual
                                              </option>
                                            </select>
                                          </div>
                                        </div>

                                        <div className="flex flex-col gap-0.5">
                                          <span className="text-[7.5px] text-zinc-550">
                                            Sistema Amortización:
                                          </span>
                                          <select
                                            value={counterSystem}
                                            onChange={(e: any) =>
                                              setCounterSystem(e.target.value)
                                            }
                                            className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white text-[8px] cursor-pointer"
                                          >
                                            <option value="francés">
                                              Francés (Cuota constante)
                                            </option>
                                            <option value="americano">
                                              Americano (Interés puro)
                                            </option>
                                          </select>
                                        </div>

                                        <button
                                          onClick={() =>
                                            handleSendCounterOffer(item.id)
                                          }
                                          className="w-full mt-1.5 py-1 bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-black font-black uppercase text-[8px] rounded transition-all cursor-pointer"
                                        >
                                          Enviar Propuesta
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <button
                                    onClick={async () => {
                                      // Manual amortization trigger
                                      setPromptDialog({
                                        isOpen: true,
                                        title: "Amortizar Préstamo Libremente",
                                        description: `Ingrese el monto capital que desea amortizar de este préstamo (Saldo actual: ${item.currency === "SOL" ? "S/." : "$"} ${remCap}):`,
                                        inputs: [
                                          { key: "amount", label: "Monto a Amortizar", type: "number", defaultValue: "250" }
                                        ],
                                        onSubmit: async (values) => {
                                          const amt = values.amount;
                                          if (amt) {
                                            const nextRem = Math.max(
                                              0,
                                              remCap - Number(amt),
                                            );
                                            await updateDoc(
                                              doc(db, "loans", item.id),
                                              {
                                                remainingPrincipal: nextRem,
                                                status:
                                                  nextRem === 0
                                                    ? "Pagado"
                                                    : item.status,
                                              },
                                            );
                                            onAddNotification(
                                              "💰 AMORTIZACIÓN APLICADA",
                                              `Se amortizó un monto de ${item.currency === "SOL" ? "S/." : "$"}${amt} al préstamo ${item.id}.`,
                                              "aprobada",
                                            );
                                          }
                                          setPromptDialog(null);
                                        }
                                      });
                                    }}
                                    className="p-1 px-1.5 bg-zinc-900 border border-white/5 hover:border-teal-500 hover:text-teal-400 text-zinc-400 rounded text-[8px] font-extrabold tracking-tight uppercase cursor-pointer transition-all"
                                  >
                                    Amortizar
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          
        )}

        {cobranzasActiveTab === 'agenda' && (

            <div className="space-y-6 font-sans">
              <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl">
                <h3 className="text-sm font-black text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Clock className="w-5 h-5 text-rose-500 animate-pulse" />
                  Mesa de Cobranza Global y Seguimiento de Cuotas
                </h3>
                <p className="text-[10px] text-zinc-500 mt-1 leading-relaxed">
                  Consolidado general de todas las cuotas de
                  amortización registradas en Prestakash Wk. Permite rastrear
                  moras, pre-notificar vencimientos próximos en un rango de 7
                  días y registrar pagos directamente.
                </p>
              </div>

              {/* Bento de Cobranza Highlights */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
                <div className="p-4 bg-zinc-950/70 border border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[8px] font-bold text-rose-400 uppercase font-mono">
                    Mora Total Soles (PEN)
                  </span>
                  <strong className="text-base font-mono font-black text-rose-500 block leading-tight mt-2">
                    S/.{" "}
                    {processedInstalments
                      .filter((i) => i.isOverdue && i.currency === "SOL")
                      .reduce((acc, curr) => acc + curr.payment, 0)
                      .toLocaleString(undefined, { minimumFractionDigits: 1 })}
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 lowercase mt-1 block">
                    {
                      processedInstalments.filter(
                        (i) => i.isOverdue && i.currency === "SOL",
                      ).length
                    }{" "}
                    cuotas vencidas
                  </span>
                </div>

                <div className="p-4 bg-zinc-950/70 border border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[8px] font-bold text-rose-450 uppercase font-mono">
                    Mora Total Dólares (USD)
                  </span>
                  <strong className="text-base font-mono font-black text-rose-455 block leading-tight mt-2">
                    ${" "}
                    {processedInstalments
                      .filter((i) => i.isOverdue && i.currency === "USD")
                      .reduce((acc, curr) => acc + curr.payment, 0)
                      .toLocaleString(undefined, {
                        minimumFractionDigits: 1,
                      })}{" "}
                    USD
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 lowercase mt-1 block">
                    {
                      processedInstalments.filter(
                        (i) => i.isOverdue && i.currency === "USD",
                      ).length
                    }{" "}
                    cuotas vencidas
                  </span>
                </div>

                <div className="p-4 bg-zinc-950/70 border border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[8px] font-bold text-amber-400 uppercase font-mono">
                    Próximo (7d) Soles
                  </span>
                  <strong className="text-base font-mono font-black text-amber-400 block leading-tight mt-2">
                    S/.{" "}
                    {processedInstalments
                      .filter((i) => i.isUpcoming && i.currency === "SOL")
                      .reduce((acc, curr) => acc + curr.payment, 0)
                      .toLocaleString(undefined, { minimumFractionDigits: 1 })}
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 lowercase mt-1 block">
                    {
                      processedInstalments.filter(
                        (i) => i.isUpcoming && i.currency === "SOL",
                      ).length
                    }{" "}
                    cuotas por vencer
                  </span>
                </div>

                <div className="p-4 bg-zinc-950/70 border border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[8px] font-bold text-teal-400 uppercase font-mono">
                    Próximo (7d) Dólares
                  </span>
                  <strong className="text-base font-mono font-black text-teal-400 block leading-tight mt-2">
                    ${" "}
                    {processedInstalments
                      .filter((i) => i.isUpcoming && i.currency === "USD")
                      .reduce((acc, curr) => acc + curr.payment, 0)
                      .toLocaleString(undefined, {
                        minimumFractionDigits: 1,
                      })}{" "}
                    USD
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 mt-1 lowercase block">
                    {
                      processedInstalments.filter(
                        (i) => i.isUpcoming && i.currency === "USD",
                      ).length
                    }{" "}
                    cuotas por vencer
                  </span>
                </div>

                <div className="p-4 bg-zinc-950/70 border border-orange-500/10 rounded-2xl flex flex-col justify-between col-span-2 md:col-span-1">
                  <span className="text-[8px] font-bold text-orange-400 uppercase font-mono">
                    Socios en Alerta
                  </span>
                  <strong className="text-base font-mono font-black text-orange-300 block leading-tight mt-2">
                    {
                      Array.from(
                        new Set(
                          processedInstalments
                            .filter((i) => i.isOverdue || i.isUpcoming)
                            .map((i) => i.clientId),
                        ),
                      ).length
                    }{" "}
                    Clientes
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 mt-1 block">
                    Con cobros pendientes
                  </span>
                </div>
              </div>

              {/* Controles de Filtro Directos */}
              <div className="space-y-4 bg-zinc-950 p-4 border border-zinc-900 rounded-3xl">
                {/* Primarios */}
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3.5 pb-3.5 border-b border-zinc-900">
                  <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto">
                    <button
                      onClick={() => {
                        setFilterVencimiento("todos");
                        setFilterPaymentState("all");
                      }}
                      className={`py-1.5 px-3 rounded-xl border uppercase tracking-wider text-[8px] font-black transition-all cursor-pointer ${
                        filterVencimiento === "todos" &&
                        filterPaymentState === "all"
                          ? "border-amber-400 text-amber-400 bg-amber-500/5"
                          : "border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900/30"
                      }`}
                    >
                      🔍 Todos los Pendientes (
                      {
                        processedInstalments.filter(
                          (i) => i.status !== "Pagado",
                        ).length
                      }
                      )
                    </button>
                    <button
                      onClick={() => {
                        setFilterVencimiento("vencidos");
                        setFilterPaymentState("overdue");
                      }}
                      className={`py-1.5 px-3 rounded-xl border uppercase tracking-wider text-[8px] font-black transition-all cursor-pointer ${
                        filterPaymentState === "overdue"
                          ? "border-rose-500 text-rose-450 bg-rose-500/5"
                          : "border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900/30"
                      }`}
                    >
                      🚨 Solo Vencidos (
                      {processedInstalments.filter((i) => i.isOverdue).length})
                    </button>
                    <button
                      onClick={() => {
                        setFilterVencimiento("proximos");
                        setFilterPaymentState("upcoming");
                      }}
                      className={`py-1.5 px-3 rounded-xl border uppercase tracking-wider text-[8px] font-black transition-all cursor-pointer ${
                        filterPaymentState === "upcoming"
                          ? "border-amber-500 text-amber-300 bg-amber-500/5"
                          : "border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900/30"
                      }`}
                    >
                      ⏳ Próximos 7 días (
                      {processedInstalments.filter((i) => i.isUpcoming).length})
                    </button>
                  </div>

                  <span className="text-[7.5px] uppercase font-mono text-zinc-550">
                    Total Cartera Filtrada:{" "}
                    {
                      processedInstalments.filter((inst) => {
                        const matchesSearch =
                          inst.clientName
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          inst.loanId
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          inst.clientEmail
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase());
                        if (!matchesSearch) return false;

                        if (filterPaymentState === "overdue" && !inst.isOverdue)
                          return false;
                        if (
                          filterPaymentState === "upcoming" &&
                          !inst.isUpcoming
                        )
                          return false;
                        if (
                          filterPaymentState === "pending" &&
                          (inst.status === "Pagado" || inst.isOverdue)
                        )
                          return false;
                        if (
                          filterPaymentState === "paid" &&
                          inst.status !== "Pagado"
                        )
                          return false;

                        if (
                          filterAmountMin &&
                          inst.payment < parseFloat(filterAmountMin)
                        )
                          return false;
                        if (
                          filterAmountMax &&
                          inst.payment > parseFloat(filterAmountMax)
                        )
                          return false;
                        if (filterVencimientoDate) {
                          const filterDateObj = new Date(
                            filterVencimientoDate + "T12:00:00",
                          );
                          const dayMatches =
                            inst.dueDateObj.getDate() ===
                              filterDateObj.getDate() &&
                            inst.dueDateObj.getMonth() ===
                              filterDateObj.getMonth() &&
                            inst.dueDateObj.getFullYear() ===
                              filterDateObj.getFullYear();
                          if (!dayMatches) return false;
                        }

                        return true;
                      }).length
                    }{" "}
                    Registros
                  </span>
                </div>

                {/* Avanzados: Fecha de vencimiento, Estado de pago, Montos */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {/* Filtro: Fecha de Vencimiento */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                      📅 Fecha Vencimiento
                    </label>
                    <input
                      type="date"
                      value={filterVencimientoDate}
                      onChange={(e) => setFilterVencimientoDate(e.target.value)}
                      className="w-full h-8 px-2 bg-zinc-900 border border-zinc-800 text-[10.5px] text-zinc-300 rounded-xl focus:outline-none focus:border-amber-500 text-left"
                    />
                  </div>

                  {/* Filtro: Estado de Pago */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                      📋 Estado de Pago
                    </label>
                    <select
                      value={filterPaymentState}
                      onChange={(e: any) =>
                        setFilterPaymentState(e.target.value)
                      }
                      className="w-full h-8 px-2 bg-zinc-900 border border-zinc-800 text-[10.5px] text-zinc-300 rounded-xl focus:outline-none focus:border-amber-500 font-sans"
                    >
                      <option value="all">Ver Todos (Sin Liquidar)</option>
                      <option value="pending">
                        Próximos / Al Día (No Mora)
                      </option>
                      <option value="overdue">Atrasados / En Mora</option>
                      <option value="upcoming">Vence en Próx. 7 Días</option>
                      <option value="paid">
                        Historial: Pagados / Completos
                      </option>
                    </select>
                  </div>

                  {/* Filtro: Monto Mínimo */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                      💵 Cuota Mínima
                    </label>
                    <input
                      type="number" step="any"
                      placeholder="Monto mín."
                      value={filterAmountMin}
                      onChange={(e) => setFilterAmountMin(e.target.value)}
                      className="w-full h-8 px-2 bg-zinc-900 border border-zinc-800 text-[10.5px] text-zinc-300 rounded-xl focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>

                  {/* Filtro: Monto Máximo o Limpiar */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                      💵 Cuota Máxima
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="number" step="any"
                        placeholder="Monto máx."
                        value={filterAmountMax}
                        onChange={(e) => setFilterAmountMax(e.target.value)}
                        className="flex-1 h-8 px-2 bg-zinc-900 border border-zinc-800 text-[10.5px] text-zinc-300 rounded-xl focus:outline-none focus:border-amber-500 font-mono"
                      />
                      {(filterVencimientoDate ||
                        filterAmountMin ||
                        filterAmountMax ||
                        filterPaymentState !== "all") && (
                        <button
                          onClick={() => {
                            setFilterVencimientoDate("");
                            setFilterAmountMin("");
                            setFilterAmountMax("");
                            setFilterPaymentState("all");
                          }}
                          className="px-2.5 h-8 bg-zinc-800 hover:bg-zinc-700 text-zinc-350 hover:text-white rounded-xl text-[8.5px] uppercase font-black tracking-wider border border-zinc-750 transition-all cursor-pointer shrink-0"
                          title="Restablecer filtros"
                        >
                          Limpiar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabla de Cobros Centralizados */}
              <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-3xl shadow-md overflow-x-auto">
                <table className="w-full text-left border-collapse select-none">
                  <thead>
                    <tr className="border-b border-zinc-900 text-[8.5px] uppercase text-zinc-400 font-bold font-mono">
                      <th className="py-2.5">Socio / Deudor</th>
                      <th>Crédito</th>
                      <th>Período</th>
                      <th>Monto Cuota</th>
                      <th>Vencimiento</th>
                      <th>Estado</th>
                      <th>Diferencia</th>
                      <th className="text-right">Acciones de Cobranza</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900 text-xs text-white">
                    {processedInstalments
                      .filter((inst) => {
                        const matchesSearch =
                          inst.clientName
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          inst.loanId
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          inst.clientEmail
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase());
                        if (!matchesSearch) return false;

                        // Apply advanced state filters
                        if (filterPaymentState === "overdue") {
                          if (!inst.isOverdue) return false;
                        } else if (filterPaymentState === "upcoming") {
                          if (!inst.isUpcoming) return false;
                        } else if (filterPaymentState === "pending") {
                          if (inst.status === "Pagado" || inst.isOverdue)
                            return false;
                        } else if (filterPaymentState === "paid") {
                          if (inst.status !== "Pagado") return false;
                        } else {
                          // 'all' state - respect tab switches
                          if (
                            filterVencimiento === "vencidos" &&
                            !inst.isOverdue
                          )
                            return false;
                          if (
                            filterVencimiento === "proximos" &&
                            !inst.isUpcoming
                          )
                            return false;
                          // If 'todos', default to hiding paid fiduciaries
                          if (
                            filterVencimiento === "todos" &&
                            inst.status === "Pagado"
                          )
                            return false;
                        }

                        // Apply min-max payment filters
                        if (
                          filterAmountMin &&
                          inst.payment < parseFloat(filterAmountMin)
                        )
                          return false;
                        if (
                          filterAmountMax &&
                          inst.payment > parseFloat(filterAmountMax)
                        )
                          return false;

                        // Apply due date filters
                        if (filterVencimientoDate) {
                          const filterDateObj = new Date(
                            filterVencimientoDate + "T12:00:00",
                          );
                          const dayMatches =
                            inst.dueDateObj.getDate() ===
                              filterDateObj.getDate() &&
                            inst.dueDateObj.getMonth() ===
                              filterDateObj.getMonth() &&
                            inst.dueDateObj.getFullYear() ===
                              filterDateObj.getFullYear();
                          if (!dayMatches) return false;
                        }

                        return true;
                      })
                      .map((inst, idx) => {
                        return (
                          <tr
                            key={`${inst.loanId}-${inst.num}-${idx}`}
                            className="hover:bg-zinc-900/30 transition-colors"
                          >
                            <td className="py-3">
                              <div className="flex flex-col">
                                <span className="font-bold text-white uppercase">
                                  {inst.clientName}
                                </span>
                                <span className="text-[8px] text-zinc-500 font-mono">
                                  ID: {inst.clientId} | Cel:{" "}
                                  {inst.clientPhone || "No reg"}
                                </span>
                              </div>
                            </td>
                            <td className="font-mono text-zinc-400 font-bold text-[10.5px]">
                              {inst.loanId}
                            </td>
                            <td className="font-mono text-zinc-300 font-bold leading-normal">
                              Cuota #{inst.num}
                            </td>
                            <td className="font-mono font-black text-white text-[12px]">
                              {inst.currency === "SOL" ? "S/. " : "$ "}
                              {inst.payment.toLocaleString(undefined, {
                                minimumFractionDigits: 1,
                              })}
                            </td>
                            <td className="font-mono text-zinc-350">
                              <div className="flex items-center gap-2">
                                {inst.dueDate}
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditDateModal({
                                      isOpen: true,
                                      loanId: inst.loanId,
                                      instNum: inst.num,
                                      currentDate: inst.dueDate,
                                      newDate: '',
                                      updateFuture: false
                                    });
                                  }}
                                  className="text-zinc-500 hover:text-blue-400 transition-colors"
                                  title="Reprogramar fecha de cuota"
                                >
                                  ✏️
                                </button>
                              </div>
                            </td>
                            <td>
                              <span
                                className={`p-0.5 px-2 text-[7.5px] font-mono font-bold uppercase rounded border ${
                                  inst.status === "Pagado"
                                    ? "border-emerald-500/20 text-emerald-400 bg-emerald-500/5"
                                    : inst.isOverdue
                                      ? "border-rose-500/20 text-rose-455 bg-rose-500/5"
                                      : inst.isUpcoming
                                        ? "border-amber-500/10 text-amber-350 bg-amber-500/5"
                                        : "border-zinc-805 text-zinc-500"
                                }`}
                              >
                                {inst.status === "Pagado"
                                  ? "LIQUIDADA / PAGADA"
                                  : inst.isOverdue
                                    ? "MORA / VENCIDA"
                                    : inst.isUpcoming
                                      ? "PRÓXIMA A VENCER"
                                      : "PENDIENTE"}
                              </span>
                            </td>
                            <td className="font-mono">
                              {inst.status === "Pagado" ? (
                                <span className="text-emerald-500 font-bold text-[9.5px]">
                                  ✓ pagado a tiempo
                                </span>
                              ) : inst.isOverdue ? (
                                <span className="text-rose-400 font-extrabold text-[9.5px]">
                                  🔴 {Math.abs(inst.diffDays)} días de retraso
                                </span>
                              ) : inst.diffDays === 0 ? (
                                <span className="text-emerald-400 font-extrabold text-[9.5px]">
                                  🟢 vence hoy
                                </span>
                              ) : (
                                <span className="text-zinc-500 text-[9.5px]">
                                  vence en {inst.diffDays} días
                                </span>
                              )}
                            </td>
                            <td className="text-right">
                              <div className="flex justify-end gap-1.5 font-sans">
                                {inst.clientPhone && (
                                  <a
                                    href={`tel:${inst.clientPhone}`}
                                    className="p-1 px-2.5 bg-zinc-900 border border-zinc-850 text-zinc-400 hover:text-white text-[8.5px] uppercase font-black rounded-lg transition-all"
                                    title="Llamar teléfono de deudor"
                                  >
                                    📞 Llamar
                                  </a>
                                )}

                                {inst.status !== "Pagado" && (
                                  <>
                                    <button
                                      onClick={() =>
                                        handleCopyCobranzaAlert(inst)
                                      }
                                      className="p-1 px-2 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-400 hover:text-zinc-300 text-[8.5px] uppercase font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1"
                                      title="Copiar plantilla para WhatsApp o SMS de Cobranza"
                                    >
                                      💬 WhatsApp
                                    </button>

                                    <button
                                      onClick={() =>
                                        handleSendInAppCobranzaNotification(
                                          inst,
                                        )
                                      }
                                      className="p-1 px-2.5 bg-rose-950/20 hover:bg-rose-950/45 border border-rose-500/20 text-rose-350 hover:border-rose-500/35 text-[8.5px] uppercase font-black rounded-lg transition-all cursor-pointer flex items-center gap-1 animate-pulse"
                                      title="Enviar notificación oficial de cobranza directo a la app del cliente"
                                    >
                                      🔔 Alerta In-App
                                    </button>

                                    <button
                                      onClick={() => {
                                        setConfirmDialog({
                                          isOpen: true,
                                          title: "✓ Registrar Cobro de Cuota",
                                          description: `¿Confirmar el cobro de la Cuota #${inst.num} por ${inst.currency === "SOL" ? "S/." : "$"}${inst.payment.toLocaleString('en-US', { minimumFractionDigits: 2 })} al socio ${inst.clientName}? Se registrará el abono en tesorería y se recalcularán los saldos en base de datos.`,
                                          confirmLabel: "Sí, Registrar Cobro",
                                          onConfirm: () => {
                                            handleMarkInstalmentPaid(
                                              inst.loanId,
                                              inst.num,
                                              inst.payment,
                                            );
                                            setConfirmDialog(null);
                                          }
                                        });
                                      }}
                                      className="p-1 px-3 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:brightness-110 border border-emerald-500/25 text-emerald-400 font-black uppercase text-[8.5px] rounded-lg transition-all cursor-pointer"
                                      title="Marcar cuota como PAGADA"
                                    >
                                      ✓ Saldar Cuota
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                    {processedInstalments.filter((inst) => {
                      const matchesSearch =
                        inst.clientName
                          ?.toLowerCase()
                          .includes(searchQuery.toLowerCase()) ||
                        inst.loanId
                          ?.toLowerCase()
                          .includes(searchQuery.toLowerCase()) ||
                        inst.clientEmail
                          ?.toLowerCase()
                          .includes(searchQuery.toLowerCase());
                      if (!matchesSearch) return false;

                      if (filterPaymentState === "overdue") {
                        if (!inst.isOverdue) return false;
                      } else if (filterPaymentState === "upcoming") {
                        if (!inst.isUpcoming) return false;
                      } else if (filterPaymentState === "pending") {
                        if (inst.status === "Pagado" || inst.isOverdue)
                          return false;
                      } else if (filterPaymentState === "paid") {
                        if (inst.status !== "Pagado") return false;
                      } else {
                        if (filterVencimiento === "vencidos" && !inst.isOverdue)
                          return false;
                        if (
                          filterVencimiento === "proximos" &&
                          !inst.isUpcoming
                        )
                          return false;
                        if (
                          filterVencimiento === "todos" &&
                          inst.status === "Pagado"
                        )
                          return false;
                      }

                      if (
                        filterAmountMin &&
                        inst.payment < parseFloat(filterAmountMin)
                      )
                        return false;
                      if (
                        filterAmountMax &&
                        inst.payment > parseFloat(filterAmountMax)
                      )
                        return false;

                      if (filterVencimientoDate) {
                        const filterDateObj = new Date(
                          filterVencimientoDate + "T12:00:00",
                        );
                        const dayMatches =
                          inst.dueDateObj.getDate() ===
                            filterDateObj.getDate() &&
                          inst.dueDateObj.getMonth() ===
                            filterDateObj.getMonth() &&
                          inst.dueDateObj.getFullYear() ===
                            filterDateObj.getFullYear();
                        if (!dayMatches) return false;
                      }

                      return true;
                    }).length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-8 text-center text-[10px] text-zinc-550 uppercase tracking-widest font-mono font-bold"
                        >
                          🎉 Excelente. No hay cuotas vigentes filtradas en mora
                          o por vencer.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          
        )}
      </div>

      {editDateModal.isOpen && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-[#111214] border border-zinc-800 p-6 rounded-2xl w-full max-w-sm relative">
            <button onClick={() => setEditDateModal(prev => ({...prev, isOpen: false}))} className="absolute top-4 right-4 text-zinc-500 hover:text-white">✕</button>
            <h3 className="text-white font-bold mb-1">Reprogramar Fecha</h3>
            <p className="text-zinc-400 text-xs mb-4">Cuota #{editDateModal.instNum} • Actual: {editDateModal.currentDate}</p>
            
            <div className="space-y-4">
              <div>
                <label className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider mb-1 block">Nueva Fecha</label>
                <input 
                  type="date"
                  value={editDateModal.newDate}
                  onChange={(e) => setEditDateModal(prev => ({...prev, newDate: e.target.value}))}
                  className="w-full bg-black border border-zinc-800 rounded-lg p-2 text-white font-mono focus:border-blue-500 outline-none transition-colors"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer group">
                <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${editDateModal.updateFuture ? 'bg-blue-500 border-blue-500' : 'border-zinc-700 group-hover:border-zinc-500'}`}>
                  {editDateModal.updateFuture && <CheckCircle size={12} className="text-white" />}
                </div>
                <input 
                  type="checkbox"
                  checked={editDateModal.updateFuture}
                  onChange={(e) => setEditDateModal(prev => ({...prev, updateFuture: e.target.checked}))}
                  className="hidden"
                />
                <span className="text-xs text-zinc-300">Desplazar también las cuotas siguientes</span>
              </label>

              <button 
                onClick={async () => {
                  if (!editDateModal.newDate) return;
                  if (handleChangeInstallmentDate) {
                    await handleChangeInstallmentDate(editDateModal.loanId, editDateModal.instNum, editDateModal.newDate, editDateModal.updateFuture);
                  }
                  setEditDateModal(prev => ({...prev, isOpen: false}));
                }}
                disabled={!editDateModal.newDate}
                className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-lg transition-colors mt-2"
              >
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
