import { db } from '../../../lib/firebase';
import { doc, updateDoc, setDoc } from 'firebase/firestore';
import React, { useState } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { motion, AnimatePresence } from 'framer-motion';

export function AdminTabLoans(props: any) {
  const { setExpandedLoanId, setCounterAmount, setCounterTerm, setCounterFrequency, setCounterRate, setCounterSystem, expandedLoanId, counterAmount, counterTerm, counterRate, counterFrequency, counterSystem, handleSendCounterOffer, setPromptDialog, logFinancialAction, onAddNotification, adminDisburseVouchers, setAdminDisburseVouchers, adminDisburseOps, setAdminDisburseOps, handleDisburseLoanWithCaja, loanStatusFilter, setViewingTicketUser, setViewingLoanRequestTicket, formatMoneySymbol, handleUpdateLoanStatus, formatMoneyDecimal, setLoanStatusFilter, searchQuery, handleToggleMora, handleChangeInstallmentDate } = props;
  const [editDateModal, setEditDateModal] = useState({ isOpen: false, loanId: '', instNum: 0, currentDate: '', newDate: '', updateFuture: false });

  

  

  const { users, loans, cajas, withdrawalRequests, profileChangeRequests, limitExpansions, referrals, financialLogs, notifications, userBinaries, systemSettings, currentUserProfile, isAdminDataLoading, isClientDataLoading } = useAppStore();

  return (
    <>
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
                                              type="number"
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
                                              type="number"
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
          

          {/* TAB C: VOUCHERS PENDING CLEARING */}
          
    </>
  );
}
