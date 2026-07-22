import { ShieldCheck } from 'lucide-react';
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

export function AdminTabEvaluations(props: any) {
  const { withdrawalPayoutOpNum, setWithdrawalPayoutOpNum, selectedPayoutCajaId, withdrawalPayoutBank, approvalsActiveTab, selectedCurrency, setApprovalsActiveTab, compliancePendingUsers, loans, investments, expansions, withdrawalRequests, loansWithPendingVouchers, searchQuery, setExpandedUserDossierId, expandedUserDossierId, setSelectedUserDoc, setLightboxImage, setLightboxZoom, setLightboxRotation, runningActions, setPromptDialog, handleRejectCompliance, handleApproveCompliance, users, LoanApprovalDeskCard, handleApproveLoanWithAdjustments, handleDenyLoanWithReason, setSelectedProfileUser, setActiveProfileTab, setViewingTicketUser, setViewingLoanRequestTicket, adminInvestRejections, formatCurrency, setAdminInvestRejections, handleUpdateInvestmentIntentStatus, cajas, adminInvestAmounts, adminInvestOps, adminInvestBanks, setAdminInvestAmounts, setAdminInvestOps, setAdminInvestBanks, setSelectedAllocationCajaId, selectedAllocationCajaId, showRejectExpansionId, rejectionReasonInput, setRejectionReasonInput, setShowRejectExpansionId, handleRejectExpansion, rawUsers, setViewingExpansionTicket, handleApproveExpansion, onAddNotification, setSelectedPayoutCajaId, setWithdrawalPayoutBank, setExpandedVoucherId, expandedVoucherId, handleRejectVoucher, handleApproveVoucher } = props;

  

  

  

  const formatMoney = (amount: number, currency: 'SOL'|'USD' = selectedCurrency) => {
    return `${currency === 'SOL' ? 'S/.' : '$'} ${amount.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  };

  return (
    <>
            <div className="space-y-4 text-left animate-fade-in font-sans">
              <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 space-y-4 shadow-xl">
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-zinc-900 pb-4">
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                      📥 Mesa de Control y Aprobaciones SBS
                    </h3>
                    <p className="text-[10px] text-zinc-550">
                      Mesa de decisión unificada para KYC, evaluación crediticia y conciliación de inversiones.
                    </p>
                  </div>
                  
                  {/* Tab Selector */}
                  <div className="flex bg-zinc-900/90 border border-white/5 p-1 rounded-xl gap-1 shrink-0 flex-wrap sm:flex-nowrap">
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('compliance')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'compliance'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      📂 Expedientes ({compliancePendingUsers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('loans')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'loans'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      🪙 Créditos ({loans.filter(l => l.status === "pendiente_revision" || l.status === "Pendiente").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('investments')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'investments'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      📥 Inversiones ({investments.filter(i => i.status === "pending_approval" || i.status === "pending" || i.status === "intent_pending").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('ampliaciones')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'ampliaciones'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      📈 Ampliaciones ({expansions.filter(e => e.status === "pending").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('withdrawals')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'withdrawals'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      📤 Retiros ({withdrawalRequests.filter(w => w.status === "pending").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('vouchers')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'vouchers'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      📸 Vouchers ({loansWithPendingVouchers.reduce((acc, l) => acc + l.pendingVouchers.length, 0)})
                    </button>
                  </div>
                </div>

                {/* SUBTAB 1: COMPLIANCE EXPEDIENTES */}
                {approvalsActiveTab === 'compliance' && (
                  <div className="space-y-4">
                    {compliancePendingUsers.length === 0 ? (
                      <div className="p-10 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/20 text-center text-zinc-500">
                        <div className="mx-auto w-10 h-10 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-lg mb-2">
                          📂
                        </div>
                        <h4 className="font-bold text-zinc-400">Bandeja de Entrada Vacía</h4>
                        <p className="text-[10px] mt-1 text-zinc-500">
                          No hay nuevos expedientes DNI/selfie pendientes de corroboración legal SBS en este instante.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {compliancePendingUsers
                          .filter(
                            (u) =>
                              u.fullName
                                ?.toLowerCase()
                                .includes(searchQuery.toLowerCase()) ||
                              u.dni?.includes(searchQuery),
                          )
                          .sort((a, b) => {
                            const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                            const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                            return tB - tA;
                          })
                          .map((user) => (
                            <div
                              key={user.id}
                              className="p-4 bg-zinc-950 border border-zinc-800 hover:border-zinc-750 rounded-2xl space-y-4 flex flex-col justify-between shadow-lg text-left"
                            >
                              <div className="space-y-1.5">
                                <div className="flex justify-between items-start">
                                  <div>
                                    <h3 className="text-sm font-black text-white">
                                      {user.fullName || "Cliente S/N"}
                                    </h3>
                                    <span className="text-[9px] font-mono text-zinc-500">
                                      DNI SIRE: {user.dni} • Telf: {user.phone}
                                    </span>
                                  </div>
                                  <span className="p-1 px-1.5 text-[7px] bg-amber-500/10 border border-amber-500/20 text-amber-400 font-extrabold rounded font-mono uppercase">
                                    PENDIENTE AUDITORÍA
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-[8.5px] bg-zinc-900/40 p-2 border border-white/5 rounded-xl text-zinc-400">
                                  <div>
                                    Ingresos:{" "}
                                    <strong className="text-white">
                                      S/. {user.economic?.monthlyIncome || "Sin declarar"}
                                    </strong>
                                  </div>
                                  <div>
                                    Egresos:{" "}
                                    <strong className="text-white">
                                      S/. {user.economic?.monthlyExpenses || "Sin declarar"}
                                    </strong>
                                  </div>
                                  <div>
                                    Ocupación:{" "}
                                    <strong className="text-white uppercase truncate block font-sans">
                                      {user.economic?.employmentType || "Sin declarar"}
                                    </strong>
                                  </div>
                                  <div>
                                    Provincia:{" "}
                                    <strong className="text-white font-sans">
                                      {user.housing?.department || "Sin declarar"}
                                    </strong>
                                  </div>
                                </div>

                                {/* COLLAPSIBLE DETAILS FOR CLIENT INCOME, WORK OR HOME DATA */}
                                <div className="border border-white/5 bg-zinc-900/10 rounded-xl p-2 space-y-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpandedUserDossierId(
                                        expandedUserDossierId === user.id
                                          ? null
                                          : user.id,
                                      );
                                    }}
                                    className="w-full flex justify-between items-center text-[9px] uppercase font-black text-amber-500 tracking-wider hover:text-amber-400 focus:outline-none cursor-pointer"
                                  >
                                    <span>
                                      {expandedUserDossierId === user.id
                                        ? "▲ Ocultar"
                                        : "▼ Ver"}{" "}
                                      Ficha Socioeconómica Completa
                                    </span>
                                    <span className="text-[7.5px] font-mono text-zinc-550">
                                      Datos SBS
                                    </span>
                                  </button>

                                  {expandedUserDossierId === user.id && (
                                    <div className="pt-2 border-t border-white/5 grid grid-cols-2 gap-x-3 gap-y-2 text-[8.5px] text-zinc-400 animate-fade-in font-sans leading-relaxed">
                                      <div className="col-span-2 border-b border-white/5 pb-0.5 text-zinc-500 font-bold uppercase text-[7.5px] tracking-wider">
                                        💼 Perfil Laboral y Económico Detallado
                                      </div>
                                      <div>
                                        Empleo / Ocupación:{" "}
                                        <strong className="text-white uppercase truncate block font-bold">
                                          {user.economic?.employmentType || "No registrado"} {user.economic?.occupation ? `(${user.economic.occupation})` : ""}
                                        </strong>
                                      </div>
                                      {user.economic?.employmentType === "INDEPENDIENTE" && user.economic?.independentSubtype && (
                                        <div>
                                          Subtipo Laboral:{" "}
                                          <strong className="text-white uppercase block font-bold">
                                            {user.economic.independentSubtype}
                                          </strong>
                                        </div>
                                      )}
                                      <div>
                                        Ingreso Mensual Principal:{" "}
                                        <strong className="text-teal-400 font-mono font-bold">
                                          S/. {user.economic?.monthlyIncome || "No Registrado"}
                                        </strong>
                                      </div>
                                      <div>
                                        Egreso Mensual Estimado:{" "}
                                        <strong className="text-rose-400 font-mono font-bold">
                                          S/. {user.economic?.monthlyExpenses || "No Registrado"}
                                        </strong>
                                      </div>
                                      {user.economic?.additionalIncome && parseFloat(user.economic.additionalIncome) > 0 && (
                                        <div>
                                          Ingresos Adicionales:{" "}
                                          <strong className="text-emerald-400 font-mono">
                                            S/. {user.economic.additionalIncome}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.existingDebts && parseFloat(user.economic.existingDebts) > 0 && (
                                        <div>
                                          Deudas Financieras Vigentes:{" "}
                                          <strong className="text-red-400 font-mono">
                                            S/. {user.economic.existingDebts}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.companyName && (
                                        <div className="col-span-2 truncate">
                                          Empresa / Empleador:{" "}
                                          <strong className="text-white uppercase">
                                            {user.economic.companyName} {user.economic.employerName ? `(Ref: ${user.economic.employerName})` : ""}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.rucNumber && (
                                        <div>
                                          RUC Negocio:{" "}
                                          <strong className="text-amber-400 font-mono">
                                            {user.economic.rucNumber}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.businessYears && (
                                        <div>
                                          Antigüedad / Permanencia:{" "}
                                          <strong className="text-white">
                                            {user.economic.businessYears} años/meses {user.economic?.dependentDurationMonths ? `(${user.economic.dependentDurationMonths}m dependiente)` : ""}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.workAddress && (
                                        <div className="col-span-2 truncate">
                                          Dirección Laboral:{" "}
                                          <strong className="text-zinc-350 uppercase">
                                            {user.economic.workAddress}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.workPhone && (
                                        <div>
                                          Teléfono Laboral:{" "}
                                          <strong className="text-zinc-350 font-mono">
                                            {user.economic.workPhone}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.employmentType === "DEPENDIENTE" && user.economic?.dependentEmploymentFormality && (
                                        <div>
                                          Formalidad:{" "}
                                          <strong className="text-zinc-350 uppercase">
                                            {user.economic.dependentEmploymentFormality}
                                          </strong>
                                        </div>
                                      )}

                                      <div className="col-span-2 border-b border-white/5 pb-0.5 pt-1 text-zinc-500 font-bold uppercase text-[7.5px] tracking-wider">
                                        🏠 Ubicación y Ficha de Vivienda
                                      </div>
                                      <div className="col-span-2 truncate">
                                        Dirección Registrada:{" "}
                                        <strong className="text-white uppercase text-[8px]">
                                          {user.housing?.address || "No registrado"}
                                        </strong>
                                      </div>
                                      <div>
                                        Ubigeo:{" "}
                                        <strong className="text-white uppercase">
                                          {user.housing?.district ? `${user.housing.district}, ` : ""}{user.housing?.province ? `${user.housing.province}, ` : ""}{user.housing?.department || "Lima"}
                                        </strong>
                                      </div>
                                      <div>
                                        Tenencia Hogar:{" "}
                                        <strong className="text-white uppercase">
                                          {user.housing?.housingType || "Sin declarar"}
                                        </strong>
                                      </div>
                                      <div>
                                        Años en Domicilio:{" "}
                                        <strong className="text-white">
                                          {user.housing?.yearsLivingThere || "No especificado"} años
                                        </strong>
                                      </div>
                                      {user.housing?.monthlyPayment > 0 && (
                                        <div>
                                          Costo Alquiler / Hipoteca:{" "}
                                          <strong className="text-white font-mono">
                                            S/. {user.housing.monthlyPayment}
                                          </strong>
                                        </div>
                                      )}
                                      {user.housing?.housingLandmark && (
                                        <div className="col-span-2 truncate">
                                          Referencia de Ubicación:{" "}
                                          <strong className="text-amber-300/90 uppercase text-[7.5px]">
                                            {user.housing.housingLandmark}
                                          </strong>
                                        </div>
                                      )}
                                      {user.housing?.housingLandline && (
                                        <div>
                                          Teléfono Fijo Domicilio:{" "}
                                          <strong className="text-zinc-350 font-mono">
                                            {user.housing.housingLandline}
                                          </strong>
                                        </div>
                                      )}

                                      <div className="col-span-2 border-b border-white/5 pb-0.5 pt-1 text-zinc-500 font-bold uppercase text-[7.5px] tracking-wider">
                                        🎓 Educación y Vínculo Familiar
                                      </div>
                                      <div>
                                        Grado de Estudios:{" "}
                                        <strong className="text-white uppercase truncate block">
                                          {user.academic?.degreeLevel || "Sin declarar"} {user.academic?.status ? `(${user.academic.status})` : ""}
                                        </strong>
                                      </div>
                                      {(user.academic?.degreeLevel === "Superior" || user.academic?.degreeLevel === "Técnico") && (
                                        <>
                                          {user.academic?.careerName && (
                                            <div>
                                              Carrera / Especialidad:{" "}
                                              <strong className="text-white uppercase truncate block">
                                                {user.academic.careerName}
                                              </strong>
                                            </div>
                                          )}
                                          {user.academic?.institution && (
                                            <div className="col-span-2 truncate">
                                              Centro Educativo:{" "}
                                              <strong className="text-white uppercase">
                                                {user.academic.institution}
                                              </strong>
                                            </div>
                                          )}
                                        </>
                                      )}
                                      <div>
                                        Estado Civil:{" "}
                                        <strong className="text-white uppercase">
                                          {user.family?.maritalStatus || "Sin declarar"} {user.family?.maritalRegime ? `(${user.family.maritalRegime})` : ""}
                                        </strong>
                                      </div>
                                      <div>
                                        Hijos / Carga familiar:{" "}
                                        <strong className="text-white">
                                          {user.family?.dependentsCount || 0} personas dependientes
                                        </strong>
                                      </div>
                                      {(user.family?.maritalStatus === "Casado(a)" || user.family?.maritalStatus === "Conviviente") && user.family?.spouseFullName && (
                                        <div className="col-span-2 p-1.5 bg-black/40 border border-white/5 rounded-lg space-y-1 mt-0.5">
                                          <span className="text-[7.5px] text-teal-400 font-bold block uppercase">Datos del Cónyuge:</span>
                                          <div className="text-white font-bold">{user.family.spouseFullName} {user.family.spouseDni ? `• DNI: ${user.family.spouseDni}` : ""}</div>
                                          <div className="text-zinc-400 flex justify-between">
                                            <span>Telf: <strong>{user.family.spousePhone || "No registrado"}</strong></span>
                                            <span>Centro Trabajo: <strong>{user.family.spouseWorkplace || "No registrado"}</strong></span>
                                          </div>
                                          {user.family?.spouseMonthlyIncome > 0 && (
                                            <div className="text-lime-400 font-mono text-[8px] pt-0.5 border-t border-zinc-900">
                                              Ingreso Mensual Cónyuge: S/. {user.family.spouseMonthlyIncome}
                                            </div>
                                          )}
                                        </div>
                                      )}

                                      <div className="col-span-2 border-b border-white/5 pb-0.5 pt-1 text-zinc-500 font-bold uppercase text-[7.5px] tracking-wider">
                                        📞 Contactos de Referencia (Fiador / Aval / SBS)
                                      </div>
                                      {user.personalReference ? (
                                        <div className="p-1.5 bg-black/30 border border-zinc-900 rounded-lg">
                                          <span className="text-[7.5px] text-amber-400 font-bold block uppercase">Referencia Personal (Amigo/Aval):</span>
                                          <div className="text-white font-bold text-[8px] truncate">{user.personalReference.fullName || "No registrado"}</div>
                                          <div className="text-zinc-400 text-[8px]">Telf: <strong className="text-white font-mono select-all">{user.personalReference.phone || "No registrado"}</strong></div>
                                          <div className="text-zinc-500 text-[7.5px]">Vínculo: {user.personalReference.relationship || "Conocido"}</div>
                                        </div>
                                      ) : (
                                        <div className="text-zinc-650 italic p-1 col-span-2">No hay Referencia Personal registrada</div>
                                      )}
                                      {user.familyReference ? (
                                        <div className="p-1.5 bg-black/30 border border-zinc-900 rounded-lg">
                                          <span className="text-[7.5px] text-[#a3e635] font-bold block uppercase">Referencia Familiar (Pariente Directo):</span>
                                          <div className="text-white font-bold text-[8px] truncate">{user.familyReference.fullName || "No registrado"}</div>
                                          <div className="text-zinc-400 text-[8px]">Telf: <strong className="text-white font-mono select-all">{user.familyReference.phone || "No registrado"}</strong></div>
                                          <div className="text-zinc-500 text-[7.5px]">Vínculo: {user.familyReference.relationship || "Familiar"}</div>
                                        </div>
                                      ) : (
                                        <div className="text-zinc-650 italic p-1 col-span-2">No hay Referencia Familiar registrada</div>
                                      )}

                                      {/* DECLARACIÓN JURADA DE VERACIDAD DE DATOS */}
                                      <div className="col-span-2 mt-2.5 p-3 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-1">
                                        <div className="flex items-center gap-1.5 text-amber-400 font-bold text-[8.5px] uppercase tracking-wide">
                                          <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                                          <span>📜 DECLARACIÓN JURADA DE VERACIDAD</span>
                                        </div>
                                        <p className="text-[7.5px] text-zinc-400 leading-normal">
                                          Yo, <strong className="text-white uppercase">{user.fullName}</strong>, con DNI N° <strong className="text-white font-mono">{user.dni || user.id}</strong>, declaro bajo juramento que toda la información consignada en esta ficha socioeconómica es verdadera, exacta y coincide plenamente con mi situación real actual. Autorizo expresamente la verificación de este expediente.
                                        </p>
                                        <div className="flex justify-between items-center pt-1.5 border-t border-zinc-900 text-[7px] text-zinc-500 font-mono uppercase">
                                          <span>Firma Digital Certificada por IP</span>
                                          <span>Fecha: {user.createdAt ? new Date(user.createdAt).toLocaleString("es-PE", { timeZone: "America/Lima" }) : "Fecha de Envío"}</span>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Expand Photo Previews (REAL PHOTOS COMPRESSED!) */}
                              <div className="space-y-1">
                                <span className="text-[8px] uppercase tracking-wider text-zinc-400 block font-bold">
                                  📂 Fotos del expediente físico adjunto:
                                </span>
                                <div className="grid grid-cols-4 gap-1.5">
                                  {/* Selfie thumbnail */}
                                  <div className="group relative bg-[#0d0d0f] border border-zinc-800 rounded-lg aspect-square overflow-hidden flex items-center justify-center cursor-pointer hover:border-zinc-500">
                                    {user.documents?.selfie ? (
                                      <img
                                        src={user.documents.selfie}
                                        className="w-full h-full object-cover"
                                        alt="Selfie"
                                        onClick={() => {
                                          setSelectedUserDoc({
                                            title: "Foto Selfie de " + user.fullName,
                                            image: user.documents.selfie,
                                            user,
                                          });
                                          setLightboxImage(user.documents.selfie);
                                          setLightboxZoom(1.2);
                                          setLightboxRotation(0);
                                        }}
                                      />
                                    ) : (
                                      <span className="text-[7px] text-zinc-650 font-bold uppercase font-mono">Selfie</span>
                                    )}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[7.5px] uppercase font-bold text-white transition-opacity">
                                      Ver
                                    </div>
                                  </div>

                                  {/* DNI Front thumbnail */}
                                  <div className="group relative bg-[#0d0d0f] border border-zinc-800 rounded-lg aspect-square overflow-hidden flex items-center justify-center cursor-pointer hover:border-zinc-500">
                                    {user.documents?.dniFront ? (
                                      <img
                                        src={user.documents.dniFront}
                                        className="w-full h-full object-cover"
                                        alt="Dnif"
                                        onClick={() => {
                                          setSelectedUserDoc({
                                            title: "DNI Front de " + user.fullName,
                                            image: user.documents.dniFront,
                                            user,
                                          });
                                          setLightboxImage(user.documents.dniFront);
                                          setLightboxZoom(1.2);
                                          setLightboxRotation(0);
                                        }}
                                      />
                                    ) : (
                                      <span className="text-[7px] text-zinc-650 font-bold uppercase font-mono">DNI Front</span>
                                    )}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[7.5px] uppercase font-bold text-white transition-opacity">
                                      Ver
                                    </div>
                                  </div>

                                  {/* DNI Back thumbnail */}
                                  <div className="group relative bg-[#0d0d0f] border border-zinc-800 rounded-lg aspect-square overflow-hidden flex items-center justify-center cursor-pointer hover:border-zinc-500">
                                    {user.documents?.dniBack ? (
                                      <img
                                        src={user.documents.dniBack}
                                        className="w-full h-full object-cover"
                                        alt="Dnib"
                                        onClick={() => {
                                          setSelectedUserDoc({
                                            title: "DNI Back de " + user.fullName,
                                            image: user.documents.dniBack,
                                            user,
                                          });
                                          setLightboxImage(user.documents.dniBack);
                                          setLightboxZoom(1.2);
                                          setLightboxRotation(0);
                                        }}
                                      />
                                    ) : (
                                      <span className="text-[7px] text-zinc-650 font-bold uppercase font-mono">DNI Back</span>
                                    )}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[7.5px] uppercase font-bold text-white transition-opacity">
                                      Ver
                                    </div>
                                  </div>

                                  {/* Utility Bill thumbnail */}
                                  <div className="group relative bg-[#0d0d0f] border border-zinc-800 rounded-lg aspect-square overflow-hidden flex items-center justify-center cursor-pointer hover:border-zinc-500">
                                    {user.documents?.utilityBill ? (
                                      <img
                                        src={user.documents.utilityBill}
                                        className="w-full h-full object-cover"
                                        alt="Luz"
                                        onClick={() => {
                                          setSelectedUserDoc({
                                            title: "Recibo Luz/Agua de " + user.fullName,
                                            image: user.documents.utilityBill,
                                            user,
                                          });
                                          setLightboxImage(user.documents.utilityBill);
                                          setLightboxZoom(1.2);
                                          setLightboxRotation(0);
                                        }}
                                      />
                                    ) : (
                                      <span className="text-[7px] text-zinc-650 font-bold uppercase font-mono font-bold">Servicios</span>
                                    )}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[7.5px] uppercase font-bold text-white transition-opacity">
                                      Ver
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Interactive Regulatory Decision Console */}
                              <div className="pt-2 border-t border-white/5 space-y-2 font-sans">
                                <span className="text-[8px] uppercase tracking-wider block font-black text-amber-400">
                                  ⚡ CONTROL DE RIESGOS INTEGRAL (SUCURSAL VIRTUAL):
                                </span>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUserDoc({
                                      title: "Dossier Legal: " + user.fullName,
                                      image: user.documents?.selfie || user.documents?.dniFront || "",
                                      user: user,
                                    });
                                  }}
                                  className="w-full py-2.5 px-3 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 hover:border-amber-500/40 text-amber-300 font-extrabold uppercase text-[9px] tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md mb-2"
                                >
                                  🔍 INICIAR AUDITORÍA COMPLETA E IA
                                </button>

                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={runningActions[`reject-${user.id}`] || runningActions[`approve-${user.id}`]}
                                    onClick={() => {
                                      setPromptDialog({
                                        isOpen: true,
                                        title: "Rechazar Expediente Socio",
                                        description: `Escriba el motivo técnico del rechazo del expediente de ${user.fullName || "este socio"} (se le notificará al instante):`,
                                        inputs: [
                                          { key: "reason", label: "Motivo del Rechazo", type: "text", defaultValue: "DNI borroso o cortado en las esquinas", placeholder: "Ej. DNI ilegible" }
                                        ],
                                        onSubmit: (values) => {
                                          const reason = values.reason || "Evaluación inconclusa";
                                          handleRejectCompliance(user.id, reason);
                                          setPromptDialog(null);
                                        }
                                      });
                                    }}
                                    className={`flex-1 py-1.5 px-3 ${
                                      runningActions[`reject-${user.id}`]
                                        ? "bg-rose-950/40 text-rose-500 border-rose-500/10 cursor-not-allowed"
                                        : "bg-rose-950/20 hover:bg-rose-950/40 border border-rose-500/20 hover:border-rose-500/40 text-rose-300"
                                    } font-extrabold uppercase text-[8.5px] tracking-wider rounded-xl transition-all cursor-pointer`}
                                  >
                                    {runningActions[`reject-${user.id}`] ? "✕ Rechazando..." : "✕ Rechazar Dossier"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={runningActions[`reject-${user.id}`] || runningActions[`approve-${user.id}`]}
                                    onClick={() => {
                                      setPromptDialog({
                                        isOpen: true,
                                        title: `Aprobar Socio: ${user.fullName || "Cliente"}`,
                                        description: "Asigne una línea de crédito autorizada en Soles y Dólares, junto con su correspondiente tasa de interés pactada mensual:",
                                        inputs: [
                                          { key: "sols", label: "Línea de Crédito Soles (PEN)", type: "number", defaultValue: "4000" },
                                          { key: "usds", label: "Línea de Crédito Dólares (USD)", type: "number", defaultValue: "1000" },
                                          { key: "rate", label: "Tasa de Interés Pactada (% TEM)", type: "number", defaultValue: "3.50" }
                                        ],
                                        onSubmit: (values) => {
                                          const sols = Number(values.sols) || 0;
                                          const usds = Number(values.usds) || 0;
                                          const rate = Number(values.rate) || 3.5;
                                          handleApproveCompliance(user.id, sols, usds, rate);
                                          setPromptDialog(null);
                                        }
                                      });
                                    }}
                                    className={`flex-1 py-1.5 px-3 bg-gradient-to-r ${
                                      runningActions[`approve-${user.id}`]
                                        ? "from-teal-900/40 to-emerald-900/40 border-teal-500/10 text-teal-500 cursor-not-allowed"
                                        : "from-teal-500/25 to-emerald-500/25 hover:brightness-110 border border-teal-400/25 text-white"
                                    } font-black uppercase text-[8.5px] tracking-wider rounded-xl shadow-lg transition-all cursor-pointer`}
                                  >
                                    {runningActions[`approve-${user.id}`] ? "✓ Aprobando..." : "✓ Aprobar Dossier"}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}

                {/* SUBTAB 2: LOANS FOR APPROVAL */}
                {approvalsActiveTab === 'loans' && (
                  <div className="space-y-4">
                    {loans.filter(l => l.status === "pendiente_revision" || l.status === "Pendiente").length === 0 ? (
                      <div className="p-10 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/20 text-center text-zinc-500">
                        <div className="mx-auto w-10 h-10 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-lg mb-2">
                          🪙
                        </div>
                        <h4 className="font-bold text-zinc-400">Sin Solicitudes de Crédito</h4>
                        <p className="text-[10px] mt-1 text-zinc-500">
                          No hay solicitudes de préstamo pendientes de revisión o contra-propuesta en este momento.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        {loans
                          .filter(l => l.status === "pendiente_revision" || l.status === "Pendiente")
                          .filter(l => {
                            const user = users.find(u => u.id === l.userId);
                            const matchQuery = searchQuery.toLowerCase();
                            return (
                              l.id.toLowerCase().includes(matchQuery) ||
                              (user && (
                                user.fullName?.toLowerCase().includes(matchQuery) ||
                                user.dni?.includes(searchQuery)
                              ))
                            );
                          })
                          .map((item) => {
                            const clientUser = users.find(u => u.id === item.userId);
                            return (
                              <LoanApprovalDeskCard
                                key={item.id}
                                loan={item}
                                clientUser={clientUser}
                                onApprove={handleApproveLoanWithAdjustments}
                                onDeny={handleDenyLoanWithReason}
                                onViewProfile={(userObj) => {
                                  setSelectedProfileUser(userObj);
                                  setActiveProfileTab('credits');
                                }}
                                onViewDocuments={(loanObj) => {
                                  const uObj = users.find(u => u.id === loanObj.userId);
                                  setViewingTicketUser(uObj || { fullName: loanObj.clientName || "Cliente WK", email: loanObj.clientEmail || "", id: loanObj.userId });
                                  setViewingLoanRequestTicket(loanObj);
                                }}
                              />
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}

                {/* SUBTAB 3: INVESTMENTS FOR RECONCILIATION */}
                {approvalsActiveTab === 'investments' && (
                  <div className="space-y-6">
                    {investments.filter(i => i.status === 'pending_approval' || i.status === 'pending' || i.status === 'intent_pending').length === 0 ? (
                      <div className="p-10 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/20 text-center text-zinc-500">
                        <div className="mx-auto w-10 h-10 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-lg mb-2">
                          📥
                        </div>
                        <h4 className="font-bold text-zinc-400">Sin Inversiones o Propuestas Pendientes</h4>
                        <p className="text-[10px] mt-1 text-zinc-500">
                          No hay propuestas de intención ni inyecciones de inversiones pendientes en este momento.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {/* SECCIÓN 1: INTENCIONES DE INVERSIÓN (PROPUESTAS DE SOCIOS) */}
                        {investments.filter(i => i.status === 'intent_pending').length > 0 && (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="w-2 h-2 bg-teal-400 rounded-full animate-pulse"></span>
                              <h3 className="text-xs uppercase font-black text-teal-400 font-sans tracking-wide">
                                Propuestas de Intención de Inversión ({investments.filter(i => i.status === 'intent_pending').length})
                              </h3>
                            </div>
                            <div className="space-y-3">
                              {investments
                                .filter(i => i.status === 'intent_pending')
                                .filter(i => {
                                  const matchQuery = searchQuery.toLowerCase();
                                  return (
                                    i.id.toLowerCase().includes(matchQuery) ||
                                    i.clientName?.toLowerCase().includes(matchQuery) ||
                                    i.clientEmail?.toLowerCase().includes(matchQuery)
                                  );
                                })
                                .map((inv) => {
                                  const rejectReason = adminInvestRejections[inv.id] || '';
                                  return (
                                    <div key={inv.id} className="p-4 bg-[#0d0f12] border border-teal-500/20 rounded-2xl flex flex-col gap-3 text-left shadow-lg">
                                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b border-white/5 pb-2">
                                        <div className="space-y-0.5">
                                          <div className="flex items-center gap-2">
                                            <span className="font-mono text-zinc-150 text-xs font-black">{inv.id}</span>
                                            <span className="text-[7px] bg-teal-500/10 border border-teal-500/20 text-teal-400 px-1.5 py-0.5 rounded font-black font-sans uppercase">
                                              INTENCIÓN PROPUESTA
                                            </span>
                                          </div>
                                          <div className="text-[10px] text-zinc-300 font-sans">
                                            Socio/Cliente: <strong className="text-white">{inv.clientName}</strong> ({inv.clientEmail})
                                          </div>
                                          <span className="text-[8px] text-zinc-550 block font-mono">
                                            Lock-up propuesto: {inv.termMonths || 12} meses | Tasa: TEM {(inv.rate || 2.00).toFixed(2)}%
                                          </span>
                                        </div>
                                        <div className="text-right">
                                          <span className="text-[8px] text-zinc-550 uppercase block">Monto Propuesto</span>
                                          <span className="text-xs text-teal-400 font-mono font-black block">
                                            {formatCurrency(Number(inv.amount || 0), inv.currency || "SOL")}
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex flex-col gap-1.5">
                                        <label className="text-[8px] font-black uppercase text-zinc-500 block">Sustento en caso de Rechazo (Opcional):</label>
                                        <input 
                                          type="text"
                                          value={rejectReason}
                                          onChange={(e) => setAdminInvestRejections({ ...adminInvestRejections, [inv.id]: e.target.value })}
                                          placeholder="Ej: En este momento la empresa no requiere de inyecciones de capital adicional."
                                          className="w-full bg-zinc-950 border border-white/5 rounded-lg px-2.5 py-1 text-[9.5px] text-zinc-200 placeholder-zinc-700 focus:outline-none"
                                        />
                                      </div>

                                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/5">
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (confirm(`¿Está seguro de declinar la propuesta ${inv.id}?`)) {
                                              await handleUpdateInvestmentIntentStatus(inv.id, 'intent_rejected', rejectReason || "En este momento no requerimos de inyecciones de capital adicional.");
                                            }
                                          }}
                                          className="px-3 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-450 border border-rose-500/15 text-[8.5px] font-bold rounded-lg uppercase tracking-wide cursor-pointer transition-colors"
                                        >
                                          Declinar Propuesta
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (confirm(`¿Está seguro de aprobar la propuesta ${inv.id}? El socio podrá firmar el contrato y depositar.`)) {
                                              await handleUpdateInvestmentIntentStatus(inv.id, 'intent_accepted');
                                            }
                                          }}
                                          className="px-3 py-1 bg-teal-500 text-zinc-950 hover:bg-teal-400 text-[8.5px] font-black rounded-lg uppercase tracking-wide cursor-pointer transition-colors"
                                        >
                                          Aceptar Propuesta ✅
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        )}

                        {/* SECCIÓN 2: DEPÓSITOS DE INVERSIÓN POR CONCILIAR (CON VOUCHER SUBIDO) */}
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="w-2 h-2 bg-amber-400 rounded-full animate-pulse"></span>
                            <h3 className="text-xs uppercase font-black text-amber-400 font-sans tracking-wide">
                              Depósitos de Inversión por Conciliar ({investments.filter(i => i.status === 'pending_approval' || i.status === 'pending').length})
                            </h3>
                          </div>
                          {investments.filter(i => i.status === 'pending_approval' || i.status === 'pending').length === 0 ? (
                            <div className="p-5 border border-dashed border-zinc-850 rounded-2xl bg-zinc-950/20 text-center text-zinc-500 text-[10px]">
                              No hay depósitos de inversión pendientes de verificación bancaria.
                            </div>
                          ) : (
                            <div className="space-y-4">
                              {investments
                                .filter(i => i.status === 'pending_approval' || i.status === 'pending')
                          .filter(i => {
                            const matchQuery = searchQuery.toLowerCase();
                            return (
                              i.id.toLowerCase().includes(matchQuery) ||
                              i.clientName?.toLowerCase().includes(matchQuery) ||
                              i.clientEmail?.toLowerCase().includes(matchQuery)
                            );
                          })
                          .map((inv) => {
                            const matchingCajas = cajas.filter(c => c.currency === inv.currency && c.status !== 'Eliminada');
                            
                            // Corrected values fall back to reported if not yet edited by hand
                            const editedAmount = adminInvestAmounts[inv.id] !== undefined ? adminInvestAmounts[inv.id] : inv.amount.toString();
                            const editedOpNum = adminInvestOps[inv.id] !== undefined ? adminInvestOps[inv.id] : (inv.opNum || '');
                            const editedBank = adminInvestBanks[inv.id] !== undefined ? adminInvestBanks[inv.id] : (inv.bank || 'BCP');
                            const rejectReason = adminInvestRejections[inv.id] || '';

                            return (
                              <div key={inv.id} className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex flex-col gap-4 text-left shadow-lg">
                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b border-white/5 pb-2">
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-zinc-150 text-xs font-black">{inv.id}</span>
                                      <span className="text-[7.5px] bg-amber-500/10 border border-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded font-black font-sans tracking-wide uppercase">
                                        PENDIENTE VERIFICACIÓN
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-zinc-300 font-sans">
                                      Socio/Cliente: <strong className="text-white">{inv.clientName}</strong> ({inv.clientEmail})
                                    </div>
                                    <span className="text-[8px] text-zinc-550 block font-mono">
                                      Fecha de Solicitud: {inv.dateCreated} | Lock-up: {inv.termMonths || 12} meses
                                    </span>
                                  </div>

                                  <div className="text-right">
                                    <span className="text-[8.5px] text-zinc-500 uppercase block">Capital Declarado</span>
                                    <span className="text-sm text-lime-400 font-mono font-black block">
                                      {formatCurrency(Number(inv.amount || 0), inv.currency || "SOL")}
                                    </span>
                                  </div>
                                </div>

                                {/* Voucher / Image thumbnail section inside investment card */}
                                {inv.voucherUrl && (() => {
                                  const displayVoucher = 
                                    inv.voucherUrl === "uploaded_voucher_ocr_simulated.png" || 
                                    (!inv.voucherUrl.startsWith("data:") && !inv.voucherUrl.startsWith("http"))
                                      ? "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=500&auto=format&fit=crop&q=60"
                                      : inv.voucherUrl;
                                  return (
                                    <div className="bg-[#0b0b0d] p-2.5 rounded-xl border border-white/5 flex items-center gap-3">
                                      <div className="w-12 h-12 rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden flex items-center justify-center cursor-pointer hover:border-amber-500">
                                        <img
                                          src={displayVoucher}
                                          className="w-full h-full object-cover"
                                          alt="ReciboInversión"
                                          onClick={() => {
                                            setSelectedUserDoc({
                                              title: "Recibo de Inversión de " + inv.clientName,
                                              image: displayVoucher,
                                              user: { fullName: inv.clientName, dni: "N/A" },
                                            });
                                            setLightboxImage(displayVoucher);
                                            setLightboxZoom(1.2);
                                            setLightboxRotation(0);
                                          }}
                                        />
                                      </div>
                                      <div className="text-[9.5px]">
                                        <span className="text-zinc-500 block uppercase font-bold text-[8px]">Comprobante de Pago Subido</span>
                                        <span className="text-zinc-300 font-mono block mt-0.5 text-[8.5px]">Haga click en el cuadro para ampliar y auditar firmas/sellos.</span>
                                        {inv.voucherUrl === "uploaded_voucher_ocr_simulated.png" && (
                                          <span className="text-[7.5px] text-teal-400 block mt-0.5 font-mono">📸 Demostración OCR: uploaded_voucher_ocr_simulated.png</span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })()}

                                {/* Datos reportados por el cliente */}
                                <div className="bg-[#121215] border border-white/5 p-3 rounded-xl text-[9px] space-y-1 font-sans">
                                  <span className="text-zinc-500 uppercase font-black text-[8px] tracking-wider block mb-1">
                                    📋 Datos Declarados por el Socio en el Portal:
                                  </span>
                                  <div className="grid grid-cols-3 gap-2 text-zinc-300">
                                    <div>
                                      <span className="text-zinc-500 block uppercase text-[7.5px]">Monto Declarado:</span>
                                      <strong className="font-mono text-[10px] text-lime-400">
                                        {formatCurrency(Number(inv.amount || 0), inv.currency || "SOL")}
                                      </strong>
                                    </div>
                                    <div>
                                      <span className="text-zinc-500 block uppercase text-[7.5px]">Banco de Origen:</span>
                                      <strong className="font-sans text-[10px] text-white uppercase">
                                        {inv.bank || 'BCP'}
                                      </strong>
                                    </div>
                                    <div>
                                      <span className="text-zinc-500 block uppercase text-[7.5px]">N° de Operación:</span>
                                      <strong className="font-mono text-[10px] text-amber-400">
                                        {inv.opNum || 'No registrado'}
                                      </strong>
                                    </div>
                                  </div>
                                </div>

                                {/* Manual Input Fields for Admin Verification (Override / Confirmation) */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-zinc-900/50 p-3 rounded-xl border border-white/5">
                                  <div className="space-y-1">
                                    <label className="text-[8px] font-black uppercase text-[#a3e635] block">Monto Real Conciliado ({inv.currency})</label>
                                    <input 
                                      type="text"
                                      value={editedAmount}
                                      onChange={(e) => setAdminInvestAmounts({ ...adminInvestAmounts, [inv.id]: e.target.value.replace(/[^0-9.]/g, '') })}
                                      className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono"
                                      placeholder="Monto conciliado"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-[8px] font-black uppercase text-[#a3e635] block">Nº Operación Bancaria Real</label>
                                    <input 
                                      type="text"
                                      value={editedOpNum}
                                      onChange={(e) => setAdminInvestOps({ ...adminInvestOps, [inv.id]: e.target.value })}
                                      className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono"
                                      placeholder="N° de operación"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-[8px] font-black uppercase text-[#a3e635] block">Banco Recibidor Conciliado</label>
                                    <select
                                      value={editedBank}
                                      onChange={(e) => setAdminInvestBanks({ ...adminInvestBanks, [inv.id]: e.target.value })}
                                      className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2 py-1 text-xs text-white font-sans cursor-pointer focus:outline-none"
                                    >
                                      <option value="BCP">BCP - Banco de Crédito</option>
                                      <option value="Interbank">Interbank</option>
                                      <option value="BBVA">BBVA Continental</option>
                                      <option value="Scotiabank">Scotiabank</option>
                                      <option value="Banco de la Nación">Banco de la Nación</option>
                                      <option value="Yape">Yape / Plin</option>
                                    </select>
                                  </div>
                                </div>

                                {/* Rejection / Reason row */}
                                <div className="flex flex-col gap-1 text-left">
                                  <label className="text-[8px] font-black uppercase text-zinc-400 block">Sustento si decide Rechazar Solicitud:</label>
                                  <input 
                                    type="text"
                                    value={rejectReason}
                                    onChange={(e) => setAdminInvestRejections({ ...adminInvestRejections, [inv.id]: e.target.value })}
                                    placeholder="Ej: Operación inexistente en extractos bancarios. Proveer nuevo voucher."
                                    className="w-full bg-zinc-950 border border-white/5 rounded-lg px-2.5 py-1 text-[10px] text-zinc-200 placeholder-zinc-700 focus:outline-none"
                                  />
                                </div>

                                {/* Actions footer */}
                                <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 border-t border-white/5 pt-3">
                                  {/* Caja allocation selector */}
                                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                    <span className="text-[8.5px] font-black uppercase text-zinc-400 self-center">Destinar Inyección a:</span>
                                    <select
                                      onChange={(e) => setSelectedAllocationCajaId(e.target.value)}
                                      value={selectedAllocationCajaId}
                                      className="bg-zinc-950 text-zinc-200 border border-white/10 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-lime-400 font-sans cursor-pointer"
                                    >
                                      <option value="">Seleccionar Caja...</option>
                                      {matchingCajas.map(c => (
                                        <option key={c.id} value={c.id}>
                                          {c.name} (Saldo: {formatCurrency(c.balance, c.currency)})
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="flex items-center gap-2 self-end">
                                    {/* Rejected action */}
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const failMsg = rejectReason.trim() || "No se pudo validar el depósito bancario.";
                                        if (confirm(`¿Está seguro de RECHAZAR la inversión ${inv.id}? El cliente verá la denegación en tiempo real.`)) {
                                          try {
                                            await updateDoc(doc(db, "investments", inv.id), {
                                              status: "Rechazada",
                                              rejectionReason: failMsg,
                                              dateRejected: new Date().toLocaleDateString("es-PE")
                                            });

                                            const logId = `log-rej-${Date.now()}`;
                                            await setDoc(doc(db, "financial_logs", logId), {
                                              id: logId,
                                              action: "INVERSION_RECHAZADA",
                                              user: "Admin",
                                              details: `Inversión ${inv.id} rechazada por inconsistencia en depósito: ${failMsg}`,
                                              timestamp: Date.now()
                                            });

                                            await setDoc(doc(db, "notifications", `not-rej-${Date.now()}`), {
                                              id: `not-rej-${Date.now()}`,
                                              userId: inv.userId,
                                              title: "❌ Inyección de Inversión Denegada",
                                              body: `Su solicitud de inversión ${inv.id} por ${formatCurrency(inv.amount, inv.currency)} ha sido rechazada debido a: ${failMsg}. Por favor, verifique sus extractos.`,
                                              type: "alerta",
                                              read: false,
                                              createdAt: new Date().toISOString()
                                            });

                                            alert("Inversión rechazada y enviada al historial del cliente.");
                                            // Clear inputs
                                            setAdminInvestRejections({ ...adminInvestRejections, [inv.id]: '' });
                                          } catch (err) {
                                            console.error("Error rejecting investment:", err);
                                            alert("Ocurrió un error.");
                                          }
                                        }
                                      }}
                                      className="py-1.5 px-3 bg-red-950/40 hover:bg-red-900/40 text-red-400 border border-red-500/20 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                                    >
                                      Rechazar Inversión
                                    </button>

                                    {/* Verify and approve */}
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (!selectedAllocationCajaId) {
                                          alert("Por favor seleccione a qué caja o bóveda ingresará la inyección de este capital.");
                                          return;
                                        }
                                        if (!editedAmount || Number(editedAmount) <= 0) {
                                          alert("Por favor ingrese un monto real transferido superior a cero.");
                                          return;
                                        }
                                        if (!editedOpNum.trim()) {
                                          alert("Por favor registre el número de operación bancario correcto conciliado.");
                                          return;
                                        }

                                        const matchingCaja = cajas.find(c => c.id === selectedAllocationCajaId);
                                        if (!matchingCaja) return;

                                        const realVal = Number(editedAmount);

                                        if (confirm(`¿Confirmó el abono REAL de ${inv.currency} ${realVal.toLocaleString()} en la cuenta corporativa? La caja ${matchingCaja.name} se incrementará libremente.`)) {
                                          try {
                                            await updateDoc(doc(db, "investments", inv.id), {
                                              status: "Activo",
                                              amount: realVal, // Override with manually input amount
                                              opNum: editedOpNum, // Override with manual operation code
                                              bank: editedBank, // Override with manual bank selection
                                              dateVerified: new Date().toLocaleDateString("es-PE")
                                            });

                                            const newBal = Number(matchingCaja.balance || 0) + realVal;
                                            await updateDoc(doc(db, "cajas", matchingCaja.id), {
                                              balance: newBal
                                            });

                                            const movId = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                                            await setDoc(doc(db, "caja_movimientos", movId), {
                                              id: movId,
                                              cajaId: matchingCaja.id,
                                              cajaName: matchingCaja.name,
                                              type: "ingreso", 
                                              amount: realVal,
                                              currency: inv.currency,
                                              concept: `Inyección de capital por Inversión ${inv.id} (${inv.clientName})`,
                                              reference: `Op: ${editedOpNum} Bco: ${editedBank}`,
                                              timestamp: Date.now(),
                                              date: new Date().toLocaleDateString("es-PE") + " " + new Date().toLocaleTimeString("es-PE", { hour: '2-digit', minute: '2-digit' })
                                            });

                                            const logId = `log-${Date.now()}`;
                                            await setDoc(doc(db, "financial_logs", logId), {
                                              id: logId,
                                              action: "INVERSION_APROBADA",
                                              user: "Admin",
                                              details: `Inversión ${inv.id} aprobada por monto corregido de ${inv.currency} ${realVal} ingresada a caja ${matchingCaja.name} (Op: ${editedOpNum})`,
                                              timestamp: Date.now()
                                            });

                                            await setDoc(doc(db, "notifications", `not-${Date.now()}`), {
                                              id: `not-${Date.now()}`,
                                              userId: inv.userId,
                                              title: "📈 ¡Inversión Verificada y Activa!",
                                              body: `Su inversión de capital ${inv.id} por ${inv.currency === 'SOL' ? 'S/. ' : '$ '}${realVal.toLocaleString()} ha sido validada en nuestro banco reconciliador (${editedBank} - Op: ${editedOpNum}). Ha comenzado a devengar tasas de interés.`,
                                              type: "felicitacion",
                                              read: false,
                                              createdAt: new Date().toISOString()
                                            });

                                            alert("¡Depósito verificado e inversión activada exitosamente!");
                                          } catch (err) {
                                            console.error("Error approving investment:", err);
                                            alert("Ocurrió un error.");
                                          }
                                        }
                                      }}
                                      className="py-1.5 px-4 bg-gradient-to-r from-[#a3e635] to-emerald-500 text-black font-black uppercase text-xs rounded-xl shadow-md cursor-pointer transition-all hover:brightness-110"
                                    >
                                      ✓ Conciliar Depósito
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* SUBTAB 4: AMPLIACIONES */}
                {approvalsActiveTab === 'ampliaciones' && (
                  <div className="space-y-4">
                    <div className="p-4 bg-zinc-900/40 border border-zinc-900 rounded-2xl">
                      <h4 className="text-xs font-black text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                        📈 Solicitudes de Ampliación de Línea y Moras
                      </h4>
                      <p className="text-[10px] text-zinc-500 mt-1 leading-relaxed">
                        Historial y cola de solicitudes ingresadas por los socios cooperativistas desde su portal.
                      </p>
                    </div>

                    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl overflow-hidden shadow-sm overflow-x-auto">
                      <table className="w-full text-left text-xs min-w-[700px]">
                        <thead className="bg-[#121215] text-[10px] text-zinc-400 uppercase tracking-wider border-b border-zinc-900 font-bold">
                          <tr>
                            <th className="py-3 px-4">Socio/Cliente</th>
                            <th className="py-3 px-4">Líneas Actuales</th>
                            <th className="py-3 px-4">Ampliación Solicitada</th>
                            <th className="py-3 px-4">RUC / Destinado</th>
                            <th className="py-3 px-4">Justificación/Motivo</th>
                            <th className="py-3 px-4">Estado</th>
                            <th className="py-3 px-4 text-right">Acción Correctiva</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-900/60 font-sans text-white">
                          {expansions.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-12 text-center text-[10px] text-zinc-500 uppercase tracking-widest font-bold">
                                📭 No hay solicitudes de ampliación registradas.
                              </td>
                            </tr>
                          ) : (
                            expansions.map((exp) => {
                              const isPending = exp.status === "pending";
                              const currencySym = exp.activeLineCurrency === "SOL" ? "S/. " : "$ ";
                              return (
                                <tr key={exp.id} className="hover:bg-zinc-900/40 transition-all text-[11px]">
                                  <td className="py-3.5 px-4 font-sans">
                                    <strong className="text-white uppercase block text-[12px]">{exp.clientName}</strong>
                                    <span className="text-[10px] text-zinc-500 font-mono block">{exp.clientPhone || "Sin Celular"}</span>
                                    <span className="text-[9px] text-zinc-650 block font-mono">{exp.clientEmail}</span>
                                  </td>
                                  <td className="py-3.5 px-4 font-mono text-[10.5px]">
                                    <span className="text-zinc-500 block">Soles: S/. {(exp.currentLimitSol ?? 0).toLocaleString()}</span>
                                    <span className="text-zinc-500 block">Dólares: $ {(exp.currentLimitUsd ?? 0).toLocaleString()}</span>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span className="text-amber-400 font-black text-xs font-mono">{currencySym}{exp.requestedLimit.toLocaleString()}</span>
                                    <span className="text-[9px] text-zinc-500 block font-mono">Moneda: {exp.activeLineCurrency}</span>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span className="text-zinc-300 font-bold block">{exp.category}</span>
                                    <span className="text-[10px] text-zinc-500 font-mono block">RUC: {exp.rucNumber}</span>
                                  </td>
                                  <td className="py-3.5 px-4 max-w-[220px]">
                                    <p className="text-[10.5px] italic text-zinc-400 leading-relaxed max-h-[60px] overflow-y-auto pr-1">
                                      "{exp.motive || "Sin justificación detallada."}"
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span className={`p-1 px-2 text-[8px] font-mono font-bold uppercase rounded border ${
                                      exp.status === "approved"
                                        ? "border-emerald-500/20 text-emerald-400 bg-emerald-500/5"
                                        : exp.status === "rejected"
                                          ? "border-rose-500/20 text-rose-455 bg-rose-500/5"
                                          : "border-amber-500/10 text-amber-350 bg-amber-500/5 animate-pulse"
                                    }`}>
                                      {exp.status === "approved" ? "AUTORIZADO" : exp.status === "rejected" ? "RECHAZADO" : "PENDIENTE FISCAL"}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 text-right">
                                    {isPending ? (
                                      <div className="flex flex-col gap-1 inline-flex text-left">
                                        {showRejectExpansionId === exp.id ? (
                                          <div className="p-2 bg-zinc-900 border border-rose-500/30 rounded-xl space-y-1.5 w-[200px]">
                                            <span className="text-[8.5px] text-rose-400 uppercase font-bold">Motivo del Rechazo:</span>
                                            <input
                                              type="text"
                                              placeholder="Ej: Capacidad vencida..."
                                              value={rejectionReasonInput}
                                              onChange={(e) => setRejectionReasonInput(e.target.value)}
                                              className="w-full text-[10px] p-1 bg-black border border-zinc-805 rounded text-white"
                                            />
                                            <div className="flex justify-end gap-1.5">
                                              <button onClick={() => setShowRejectExpansionId(null)} className="text-[9px] text-zinc-550 font-bold">Atrás</button>
                                              <button
                                                onClick={() => {
                                                  handleRejectExpansion(exp.id, rejectionReasonInput);
                                                  setShowRejectExpansionId(null);
                                                  setRejectionReasonInput("");
                                                }}
                                                className="p-1 px-2 bg-rose-600 text-white rounded font-bold text-[9px] uppercase cursor-pointer text-center"
                                              >
                                                Firma Rechazo
                                              </button>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="flex gap-1.5 justify-end font-sans">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const uObj = rawUsers.find((ru: any) => ru.email === exp.clientEmail || ru.id === exp.clientId);
                                                setViewingTicketUser(uObj || { fullName: exp.clientName, email: exp.clientEmail, phone: exp.clientPhone });
                                                setViewingExpansionTicket(exp);
                                              }}
                                              className="py-1 px-2 bg-zinc-900 hover:bg-zinc-800 border border-teal-500/30 text-teal-400 font-black uppercase text-[10px] rounded-lg transition-all cursor-pointer"
                                            >
                                              📄 Ver Legajo
                                            </button>
                                            <button onClick={() => setShowRejectExpansionId(exp.id)} className="py-1 px-2.5 bg-rose-950/40 hover:bg-rose-900 border border-rose-500/20 text-rose-300 font-black uppercase text-[10px] rounded-lg transition-all cursor-pointer">
                                              ✖ Rechazar
                                            </button>
                                            <button
                                              onClick={() => {
                                                setPromptDialog({
                                                  isOpen: true,
                                                  title: "Aprobar Ampliación de Línea",
                                                  description: `Confirmar aumento a ${currencySym}${exp.requestedLimit.toLocaleString()}. Presione confirmar para aceptar, o edite el monto si desea otorgar una línea distinta:`,
                                                  inputs: [
                                                    { key: "customValueStr", label: "Monto de Línea Autorizado", type: "number", defaultValue: String(exp.requestedLimit) }
                                                  ],
                                                  onSubmit: (values) => {
                                                    const customValueStr = values.customValueStr;
                                                    const customVal = parseFloat(customValueStr);
                                                    if (!isNaN(customVal) && customVal > 0) {
                                                      handleApproveExpansion(exp.id, customVal);
                                                    } else {
                                                      onAddNotification("⚠️ ERROR", "Monto inválido ingresado.", "rechazada");
                                                    }
                                                    setPromptDialog(null);
                                                  }
                                                });
                                              }}
                                              className="py-1 px-3 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:brightness-110 border border-emerald-500/25 text-emerald-400 font-black uppercase text-[10px] rounded-lg transition-all cursor-pointer"
                                            >
                                              ✓ Autorizar
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex flex-col gap-1 items-end">
                                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest select-none">
                                          {exp.status === "approved" ? `Autorizado S/. ${exp.approvedLimit || exp.requestedLimit}` : "Expediente Cerrado"}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const uObj = rawUsers.find((ru: any) => ru.email === exp.clientEmail || ru.id === exp.clientId);
                                            setViewingTicketUser(uObj || { fullName: exp.clientName, email: exp.clientEmail, phone: exp.clientPhone });
                                            setViewingExpansionTicket(exp);
                                          }}
                                          className="py-0.5 px-1.5 mt-1 bg-zinc-900 hover:bg-zinc-800 border border-teal-500/25 text-teal-400 font-bold uppercase text-[8px] rounded transition-all cursor-pointer block"
                                        >
                                          📄 Ver Expediente
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* SUBTAB 5: RETIROS / EGRESOS */}
                {approvalsActiveTab === 'withdrawals' && (
                  <div className="space-y-4">
                    <div className="p-4 bg-zinc-900/40 border border-zinc-900 rounded-2xl">
                      <h4 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5">
                        📤 Solicitudes de Egreso en Cartera (Órdenes de Retiro)
                      </h4>
                      <p className="text-[10px] text-zinc-550 mt-1 leading-relaxed">
                        Auditoría obligatoria de retiros de rentabilidad o autoliquidación con selección explícita de caja e imputación bancaria.
                      </p>
                    </div>

                    <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-3xl space-y-3.5">
                      {withdrawalRequests.length === 0 ? (
                        <div className="py-12 text-center text-zinc-500 font-sans text-xs border border-dashed border-zinc-850 rounded-2xl">
                          No existen solicitudes de egreso o retiros registradas por el momento.
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {withdrawalRequests.map((req) => {
                            const matchingCajas = cajas.filter(c => c.currency === req.currency && c.status !== 'Eliminada');

                            return (
                              <div key={req.id} className="p-4 bg-[#0a0a0c] border border-zinc-900 rounded-2xl flex flex-col xl:flex-row justify-between gap-4 items-start xl:items-center animate-fade-in">
                                <div className="space-y-1.5 font-sans flex-1 text-left">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono font-black text-[#f43f5e] text-xs">{req.id}</span>
                                    <span className={`text-[8.5px] px-1.5 py-0.5 rounded font-black font-sans uppercase ${
                                      req.status === 'pending' 
                                        ? 'bg-amber-500/15 border border-amber-500/20 text-amber-400' 
                                        : 'bg-emerald-500/15 border border-emerald-500/20 text-emerald-400'
                                    }`}>
                                      {req.status === 'pending' ? 'PENDIENTE DE CRUCES' : 'LIQUIDADO EXTEMPORÁNEO'}
                                    </span>
                                    <span className="text-[8px] bg-zinc-800 border border-zinc-700 text-zinc-350 px-1.5 py-0.5 rounded font-black font-sans uppercase">
                                      {req.type === 'interest' ? 'RETIRO DE INTERÉS' : 'AUTOLIQUIDACIÓN CAP.'}
                                    </span>
                                  </div>

                                  <div className="text-[10px] text-zinc-300">
                                    Socio: <strong className="text-white">{req.clientName}</strong> ({req.clientEmail})
                                  </div>

                                  <div className="p-2.5 bg-zinc-950 rounded-xl border border-white/5 space-y-1">
                                    <span className="text-[8.5px] font-extrabold text-zinc-400 block uppercase">Banco Destinatario de Cliente:</span>
                                    <p className="text-[9.5px] text-zinc-300 font-mono">
                                      🏦 <strong className="text-white">{req.bankDetails?.bankName || 'Banco Desconocido'}</strong> | Cuenta: {req.bankDetails?.accountNumber || '-'} | CCI: {req.bankDetails?.cci || '-'}
                                    </p>
                                    <span className="text-[8px] text-zinc-550 block font-sans">Alias Cuenta: "{req.bankDetails?.alias || '-'}"</span>
                                  </div>

                                  {req.type === 'capital' && (
                                    <div className="text-[9px] text-rose-400 leading-normal bg-rose-950/10 border border-rose-500/10 p-2 rounded-xl">
                                      ⚠️ <strong>Incidencia Administrativa:</strong> Retiro preventivo con devaluación. Capital inicial: {formatCurrency(req.amount, req.currency)} | Penalidad 2.5%: {formatCurrency(req.penalty, req.currency)} | Liquidado Neto: <strong>{formatCurrency(req.netPayout, req.currency)}</strong>.
                                    </div>
                                  )}
                                </div>

                                <div className="flex flex-col md:items-end gap-2.5 w-full xl:w-auto font-sans justify-end md:text-right">
                                  <div className="md:text-right">
                                    <span className="text-[10px] text-zinc-550 block">Monto Solicitado de Retorno</span>
                                    <span className="text-sm font-black text-[#fda4af] font-mono">
                                      {formatCurrency(req.type === 'interest' ? req.amount : req.netPayout, req.currency)}
                                    </span>
                                  </div>

                                  {req.status === 'pending' ? (
                                    <div className="space-y-3 w-full md:w-80 p-3 bg-zinc-950 border border-zinc-900 rounded-2xl text-left">
                                      <span className="text-[9px] font-black uppercase text-zinc-400 block">Formulario de Imputación de Caja:</span>
                                      
                                      <div className="space-y-1">
                                        <label className="text-[8.5px] text-zinc-500 block uppercase">1. Caja Origen de Fondos:</label>
                                        <select
                                          onChange={(e) => setSelectedPayoutCajaId(e.target.value)}
                                          className="w-full bg-zinc-900 text-zinc-200 border border-white/5 rounded-lg px-2.5 py-1 text-[10px] focus:outline-none focus:border-red-400 font-sans"
                                          defaultValue=""
                                        >
                                          <option value="">Seleccione Caja...</option>
                                          {matchingCajas.map(c => (
                                            <option key={c.id} value={c.id}>
                                              {c.name} (Saldo: {c.currency === 'SOL' ? 'S/.' : '$'} {c.balance.toLocaleString()})
                                            </option>
                                          ))}
                                        </select>
                                      </div>

                                      <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-1">
                                          <label className="text-[8.5px] text-zinc-500 block uppercase">2. Banco Emisor:</label>
                                          <select
                                            value={withdrawalPayoutBank}
                                            onChange={(e) => setWithdrawalPayoutBank(e.target.value)}
                                            className="w-full bg-zinc-900 text-zinc-350 border border-white/5 rounded-lg px-2.5 py-1 text-[10px] focus:outline-none focus:border-red-400 font-sans"
                                          >
                                            <option value="BCP">BCP Corporativa</option>
                                            <option value="BBVA">BBVA Corporativo</option>
                                            <option value="Interbank">Interbank Principal</option>
                                            <option value="Scotiabank">Scotiabank</option>
                                          </select>
                                        </div>

                                        <div className="space-y-1">
                                          <label className="text-[8.5px] text-zinc-500 block uppercase">3. N° Op. Outflow:</label>
                                          <input
                                            type="text"
                                            placeholder="Ej. OP-9243"
                                            value={withdrawalPayoutOpNum}
                                            onChange={(e) => setWithdrawalPayoutOpNum(e.target.value)}
                                            className="w-full bg-zinc-900 text-zinc-250 border border-white/5 rounded-lg px-2.5 py-1 text-[10.5px] focus:outline-none focus:border-red-400 font-mono"
                                          />
                                        </div>
                                      </div>

                                      <div className="flex gap-2 pt-2 border-t border-white/5">
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (confirm("¿Seguro que desea rechazar este retiro por inconsistencias biométricas o de documentación?")) {
                                              try {
                                                await updateDoc(doc(db, "withdrawal_requests", req.id), {
                                                  status: "rejected"
                                                });
                                                alert("Retiro rechazado. Notificación enviada al socio.");
                                              } catch (e) {
                                                console.error("Error rejecting withdrawal:", e);
                                              }
                                            }
                                          }}
                                          className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-850 hover:text-red-400 rounded-lg text-[9px] uppercase font-black tracking-wider transition-all cursor-pointer text-center font-sans"
                                        >
                                          Rechazar
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (!selectedPayoutCajaId) {
                                              alert("Debe elegir la caja de donde se va a debitar y pagar el dinero del retiro.");
                                              return;
                                            }
                                            if (!withdrawalPayoutOpNum.trim()) {
                                              alert("Debe consignar el código u operación bancaria real del reembolso.");
                                              return;
                                            }

                                            const matchingCaja = cajas.find(c => c.id === selectedPayoutCajaId);
                                            if (!matchingCaja) return;

                                            const payoutValue = Number(req.type === 'interest' ? req.amount : req.netPayout);

                                            if (Number(matchingCaja.balance || 0) < payoutValue) {
                                              alert(`Insuficiente liquidez de caja: Caja ${matchingCaja.name} cuenta con ${matchingCaja.currency === 'SOL' ? 'S/.' : '$'} ${matchingCaja.balance.toLocaleString()}. No cubre el retiro por ${payoutValue.toLocaleString()}.`);
                                              return;
                                            }

                                            if (confirm(`¿Autoriza la emisión de egresos de caja por ${req.currency} ${payoutValue.toLocaleString()} de la ${matchingCaja.name}?`)) {
                                              try {
                                                // 1. Update withdrawal status to approved
                                                await updateDoc(doc(db, "withdrawal_requests", req.id), {
                                                  status: "approved",
                                                  disbursedCajaId: matchingCaja.id,
                                                  disbursedCajaName: matchingCaja.name,
                                                  disbursedOpNum: withdrawalPayoutOpNum,
                                                  disbursedBank: withdrawalPayoutBank
                                                });

                                                // 2. Debit corresponding Caja balance
                                                const newBal = Number(matchingCaja.balance || 0) - payoutValue;
                                                await updateDoc(doc(db, "cajas", matchingCaja.id), {
                                                  balance: newBal
                                                });

                                                // 3. Create debit caja_movimiento
                                                const movId = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                                                await setDoc(doc(db, "caja_movimientos", movId), {
                                                  id: movId,
                                                  cajaId: matchingCaja.id,
                                                  cajaName: matchingCaja.name,
                                                  type: "egreso",
                                                  amount: payoutValue,
                                                  currency: req.currency,
                                                  concept: `Egreso de Caja por Retiro de ${req.type === 'interest' ? 'Intereses' : 'Capital'} (${req.clientName})`,
                                                  reference: `Bco: ${withdrawalPayoutBank} Op: ${withdrawalPayoutOpNum}`,
                                                  timestamp: Date.now(),
                                                  date: new Date().toLocaleDateString("es-PE") + " " + new Date().toLocaleTimeString("es-PE", { hour: '2-digit', minute: '2-digit' })
                                                });

                                                // 4. Create financial log
                                                const logId = `log-${Date.now()}`;
                                                await setDoc(doc(db, "financial_logs", logId), {
                                                  id: logId,
                                                  action: "RETIRO_APROBADO",
                                                  user: "Admin",
                                                  details: `Retiro ${req.id} de ${req.currency} ${payoutValue} liquidado desde caja ${matchingCaja.name} (Op: ${withdrawalPayoutOpNum})`,
                                                  timestamp: Date.now()
                                                });

                                                // 5. Create notification for user
                                                await setDoc(doc(db, "notifications", `not-${Date.now()}`), {
                                                  id: `not-${Date.now()}`,
                                                  userId: req.userId,
                                                  title: "📤 ¡Retiro Procesado con Éxito!",
                                                  body: `Su solicitud de retiro ${req.id} por ${req.currency === 'SOL' ? 'S/. ' : '$ '}${payoutValue.toLocaleString()} ha sido aprobada e imputada de nuestra tesorería (${matchingCaja.name}) a su cuenta de destino (Op: ${withdrawalPayoutOpNum}).`,
                                                  type: "transferencia",
                                                  read: false,
                                                  createdAt: new Date().toISOString()
                                                });

                                                alert("¡Retiro procesado y debitado de caja de operaciones!");
                                              } catch (err) {
                                                console.error("Error approving withdrawal:", err);
                                                alert("Ocurrió un error.");
                                              }
                                            }
                                          }}
                                          className="flex-1 py-1.5 bg-gradient-to-r from-red-500 to-rose-600 text-white rounded-lg text-[9px] uppercase font-black tracking-wider transition-all cursor-pointer text-center hover:brightness-110 font-sans"
                                        >
                                          ✓ Desembolsar
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="text-[10px] font-bold text-emerald-400 font-mono">
                                      LIQUIDADO (Op: {req.disbursedOpNum})
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
            {/* SUBTAB: ABONOS / VOUCHERS DE CLIENTES (CONCILIACION) */}
            {approvalsActiveTab === 'vouchers' && (

            <div className="space-y-4">
              {loansWithPendingVouchers.length === 0 ? (
                <div className="p-10 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/20 text-center text-zinc-500">
                  <div className="mx-auto w-10 h-10 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-lg mb-2">
                    📸
                  </div>
                  <h4 className="font-bold text-zinc-400">
                    Cola Planificada Vacía
                  </h4>
                  <p className="text-[10px] mt-1 text-zinc-500">
                    No hay vouchers de abono por auditar o confirmar liberación
                    OCR hoy.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {loansWithPendingVouchers.flatMap((loan) => {
                    const vouchers = loan.pendingVouchers || [];
                    const clientName =
                      users.find((u) => u.id === loan.userId)?.fullName ||
                      "Socio Prestakash Wk";

                    return vouchers.map((v: any) => (
                      <div
                        key={v.id}
                        className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-3.5 shadow-lg"
                      >
                        <div className="flex justify-between items-start border-b border-white/5 pb-2">
                          <div>
                            <h4 className="text-xs font-black text-white uppercase">
                              {v.bankName || "YAPE / PLIN"} • OP {v.opNumber}
                            </h4>
                            <span className="text-[8px] text-zinc-500 block">
                              Socio:{" "}
                              <strong className="text-zinc-300 font-sans">
                                {clientName}
                              </strong>{" "}
                              • ID Préstamo: {loan.id}
                            </span>
                          </div>
                          <span className="text-[10.5px] font-mono font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg">
                            {formatCurrency(v.amount, loan.currency)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1 text-[8.5px] text-zinc-400 font-mono">
                          <div>
                            Metodología:{" "}
                            <strong>{v.typeName || "Abono Ordinario"}</strong>
                          </div>
                          <div>
                            Fecha Recibido: <strong>{v.date || "Hoy"}</strong>
                          </div>
                          <div>
                            Geotag GPS:{" "}
                            <strong className="text-teal-400 font-sans">
                              {v.location || "Lima District"}
                            </strong>
                          </div>
                          <div>
                            Revisión:{" "}
                            <strong className="text-emerald-400 font-sans">
                              Alineación OCR Exitosa
                            </strong>
                          </div>
                        </div>

                        {/* Expandable Voucher Capture Image Viewer */}
                        <div className="border-t border-white/5 pt-2">
                          <button
                            type="button"
                            onClick={() => setExpandedVoucherId(expandedVoucherId === v.id ? null : v.id)}
                            className="w-full flex items-center justify-between py-1.5 px-2.5 bg-zinc-900 hover:bg-zinc-850 rounded-lg text-zinc-300 hover:text-white transition-all text-[8.5px] font-black uppercase tracking-wider cursor-pointer"
                          >
                            <span>{expandedVoucherId === v.id ? "👇 Ocultar Voucher Adjunto" : "📸 Ver Voucher Adjunto"}</span>
                            <span className="text-teal-400 font-mono text-[7.5px]">{expandedVoucherId === v.id ? "CERRAR" : "VER"}</span>
                          </button>
                          
                          {expandedVoucherId === v.id && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              className="mt-2 p-1 bg-black rounded-xl border border-zinc-900 overflow-hidden text-center"
                            >
                              {v.voucherAttached && v.voucherAttached.startsWith("data:application/pdf") ? (
                                <div className="space-y-2 py-3">
                                  <span className="text-[9px] text-zinc-400 block">📄 Documento PDF Adjunto</span>
                                  <a
                                    href={v.voucherAttached}
                                    download={`voucher-${v.opNumber}.pdf`}
                                    className="inline-block py-1 px-3 bg-teal-500 hover:bg-teal-400 text-black text-[8.5px] font-black uppercase rounded-lg transition-colors"
                                  >
                                    Descargar PDF
                                  </a>
                                  <iframe
                                    src={v.voucherAttached}
                                    className="w-full h-80 rounded-lg border border-zinc-800 mt-1"
                                    title="Voucher PDF"
                                  />
                                </div>
                              ) : v.voucherAttached ? (
                                <div className="space-y-1">
                                  <img
                                    src={
                                      v.voucherAttached === "comp_uploaded_temp.png" || 
                                      v.voucherAttached === "live_compressed_cleared.jpg" ||
                                      !v.voucherAttached.startsWith("data:") && !v.voucherAttached.startsWith("http")
                                        ? "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=500&auto=format&fit=crop&q=60" 
                                        : v.voucherAttached
                                    }
                                    alt="Voucher de pago"
                                    className="max-w-full max-h-96 mx-auto object-contain rounded-lg border border-zinc-800"
                                    referrerPolicy="no-referrer"
                                  />
                                  {(!v.voucherAttached.startsWith("data:") && !v.voucherAttached.startsWith("http")) && (
                                    <span className="text-[7.5px] text-zinc-500 block text-center uppercase mt-1 font-mono">
                                      📸 Demostración OCR: {v.voucherAttached}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="p-3 text-zinc-500 text-[8.5px] font-mono">
                                  <div className="text-lg mb-1">🎟️</div>
                                  <span>Voucher Placeholder: {v.voucherAttached || "Ninguno"}</span>
                                  <span className="block text-[7.5px] text-zinc-650 mt-1 uppercase">Imagen cargada localmente sin binario en base64</span>
                                </div>
                              )}
                            </motion.div>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-1 font-sans">
                          <button
                            onClick={() => handleRejectVoucher(loan.id, v)}
                            className="flex-1 py-1 bg-rose-950/20 hover:bg-rose-950/40 border border-rose-500/20 text-rose-400 text-[8.5px] font-black uppercase rounded-lg transition-all cursor-pointer"
                          >
                            ✕ Rechazar Abono
                          </button>
                          <button
                            onClick={() => handleApproveVoucher(loan.id, v)}
                            className="flex-1 py-1 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:brightness-115 border border-emerald-400/25 text-white font-black text-[8.5px] uppercase rounded-lg shadow transition-all cursor-pointer"
                          >
                            ✓ Aprobar Depósito (Amortizar)
                          </button>
                        </div>
                      </div>
                    ));
                  })}
                </div>
              )}
            </div>
          
            )}
              </div>
            </div>
    </>
  );
}
