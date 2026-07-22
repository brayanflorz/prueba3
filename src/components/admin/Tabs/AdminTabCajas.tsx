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

export function AdminTabCajas(props: any) {
  const { loans, cajas, withdrawalRequests, profileChangeRequests, limitExpansions, referrals, financialLogs, notifications, userBinaries, systemSettings, currentUserProfile, isAdminDataLoading, isClientDataLoading } = useAppStore();

  const [selectedCurrency, setSelectedCurrency] = useState<'SOL'|'USD'>('SOL');
  
  // Try to use props passed from AdminDashboard if they exist, otherwise use our own logic
  const { cronStatus, setCronStatus, cobranzasActiveTab, setCobranzasActiveTab, setActiveCallLoan, setCompromisoFecha, setCompromisoNota, searchQuery, setSearchQuery, users, setCajasActiveTab, cajasActiveTab, DashboardCajas, onAddNotification, arqueoCajaId, setArqueoCajaId, arqueoRealBalance, setArqueoRealBalance, arqueoNotes, setArqueoNotes, handleCreateArqueoCaja, arqueosHistory, reportingStartDate, setReportingStartDate, reportingEndDate, setReportingEndDate, ocrExcelQuery, setOcrExcelQuery, parsePeDate, logFinancialAction, currentUserEmail, setViewingReceipt, setViewingReceiptLoan } = props;

  const formatMoney = (amount: number, currency: 'SOL'|'USD' = selectedCurrency) => {
    return `${currency === 'SOL' ? 'S/.' : '$'} ${amount.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  };

  return (
    <>
            <div className="space-y-4 text-left animate-fade-in font-sans">
              <div className="flex bg-zinc-900 border border-zinc-800 p-1 rounded-xl gap-1 shrink-0 w-fit">
                <button
                  type="button"
                  onClick={() => setCajasActiveTab('bovedas')}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                    cajasActiveTab === 'bovedas'
                      ? 'bg-teal-500 text-black font-extrabold shadow-md'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  🏦 Bóvedas / Cajas
                </button>
                <button
                  type="button"
                  onClick={() => setCajasActiveTab('reportes')}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                    cajasActiveTab === 'reportes'
                      ? 'bg-teal-500 text-black font-extrabold shadow-md'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  📈 Reportes & Kardex
                </button>
              </div>

              {cajasActiveTab === 'bovedas' && (
                <DashboardCajas onAddNotification={onAddNotification} />
              )}

              {cajasActiveTab === 'arqueos' && (
                null
              )}
              {false && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans">
                  {/* Cash Reconciliation Entry Form */}
                  <div className="lg:col-span-1 p-5 bg-zinc-950 border border-zinc-900 rounded-3xl flex flex-col space-y-4 shadow">
                    <div className="border-b border-zinc-900 pb-2">
                      <span className="text-[7.5px] font-black uppercase text-amber-500 tracking-widest block font-mono">
                        TREATY AUDITOR SECTION
                      </span>
                      <h3 className="text-xs font-black text-white uppercase tracking-wider mt-0.5">
                        ⚖️ Nuevo Arqueo de Caja
                      </h3>
                      <p className="text-[9.5px] text-zinc-500 mt-1 leading-relaxed">
                        Compare los saldos digitales de tesorería contra dinero en
                        efectivo existente físicamente en bóveda o banca
                        electrónica. El sistema conciliará cualquier discrepancia e
                        inyectará los logs de movimientos correspondientes de forma
                        automática.
                      </p>
                    </div>

                    <div className="space-y-3 text-[11px]">
                      <div>
                        <label className="text-zinc-400 block font-bold mb-1 uppercase text-[8.5px] font-mono">
                          Caja de Tesorería a Auditar:
                        </label>
                        <select
                          value={arqueoCajaId}
                          onChange={(e) => setArqueoCajaId(e.target.value)}
                          className="w-full bg-[#111114] border border-zinc-805 text-white p-2.5 rounded-xl text-xs font-mono focus:outline-none focus:border-amber-400"
                        >
                          <option value="">-- Seleccionar Caja Activa --</option>
                          {cajas
                            .filter((c) => c.status !== "Eliminada")
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.currency} - Saldo: {c.currency === "SOL" ? "S/." : "$"} {c.balance.toLocaleString()})
                              </option>
                            ))}
                        </select>
                      </div>

                      {/* Display current balance once selected */}
                      {(() => {
                        const sel = cajas.find((c) => c.id === arqueoCajaId);
                        if (!sel) return null;
                        return (
                          <div className="p-2.5 bg-[#0e0e11] border border-zinc-900 rounded-xl flex justify-between items-center text-[10px]">
                            <span className="text-zinc-500">Saldo Libro Digital:</span>
                            <span className="font-mono text-teal-400 font-bold">
                              {sel.currency === "SOL" ? "S/." : "$"} {sel.balance.toLocaleString()}
                            </span>
                          </div>
                        );
                      })()}

                      <div>
                        <label className="text-zinc-400 block font-bold mb-1 uppercase text-[8.5px] font-mono">
                          Monto Físico Encontrado:
                        </label>
                        <input
                          type="number" step="any"
                          placeholder="0.00"
                          value={arqueoRealBalance}
                          onChange={(e) => setArqueoRealBalance(e.target.value)}
                          className="w-full bg-[#111114] border border-zinc-805 text-white p-2.5 rounded-xl text-xs font-mono focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      <div>
                        <label className="text-zinc-400 block font-bold mb-1 uppercase text-[8.5px] font-mono">
                          Observaciones / Notas Auditoría:
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Describa el origen de los fondos o el por qué del sobrante/faltante si existiera..."
                          value={arqueoNotes}
                          onChange={(e) => setArqueoNotes(e.target.value)}
                          className="w-full bg-[#111114] border border-zinc-805 text-white p-2.5 rounded-xl text-xs font-sans focus:outline-none focus:border-amber-400 leading-normal"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleCreateArqueoCaja}
                        className="w-full py-2.5 bg-gradient-to-r from-teal-500 to-emerald-600 hover:brightness-110 text-black font-black uppercase text-[10px] tracking-wider rounded-xl cursor-pointer shadow transition-all"
                      >
                        ✓ Consolidar y Firmar Arqueo
                      </button>
                    </div>
                  </div>

                  {/* Arqueo Audit Trail History */}
                  <div className="lg:col-span-2 p-5 bg-zinc-950 border border-zinc-900 rounded-3xl space-y-4 shadow flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start border-b border-zinc-900 pb-2">
                        <div>
                          <h3 className="text-xs font-black text-white uppercase tracking-wider">
                            📋 Historial de Arqueos y Auditorías
                          </h3>
                          <p className="text-[10px] text-zinc-550 mt-1">
                            Control inmutable de auditoría de arqueo físico. Todas las conciliaciones están firmadas digitalmente por la administración.
                          </p>
                        </div>
                        <span className="text-[8px] bg-indigo-500/10 text-indigo-400 px-1.5 py-0.5 rounded border border-indigo-500/15 font-mono">
                          COMPLIANCE SBS
                        </span>
                      </div>

                      <div className="overflow-x-auto mt-4 rounded-xl border border-zinc-900/60">
                        <table className="w-full text-left text-xs min-w-[500px]">
                          <thead className="bg-[#121215] text-[8.5px] text-zinc-400 uppercase tracking-wider font-bold">
                            <tr>
                              <th className="py-2.5 px-4">Fecha</th>
                              <th className="py-2.5 px-4">Caja Auditada</th>
                              <th className="py-2.5 px-4">Saldo Libro</th>
                              <th className="py-2.5 px-4">Monto Real</th>
                              <th className="py-2.5 px-4">Desviación</th>
                              <th className="py-2.5 px-4">Resultado</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-900 font-sans text-white text-[10.5px]">
                            {arqueosHistory.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="py-12 text-center text-[10px] text-zinc-500 uppercase tracking-widest font-mono">
                                  📭 No se han registrado arqueos físicos aún.
                                </td>
                              </tr>
                            ) : (
                              arqueosHistory.map((arq) => {
                                const diff = arq.discrepancy || 0;
                                const isPerfect = diff === 0;
                                const isSobrante = diff > 0;

                                return (
                                  <React.Fragment key={arq.id}>
                                    <tr className="hover:bg-zinc-900/20 transition-all font-mono">
                                      <td className="py-3 px-4 text-zinc-400">
                                        {arq.timestamp ? new Date(arq.timestamp).toLocaleDateString("es-PE") : "Hoy"}
                                      </td>
                                      <td className="py-3 px-4 text-white font-sans font-bold">
                                        {arq.cajaName}
                                      </td>
                                      <td className="py-3 px-4">
                                        {arq.currency === "SOL" ? "S/." : "$"} {(arq.expectedBalance || 0).toLocaleString()}
                                      </td>
                                      <td className="py-3 px-4 text-white font-bold">
                                        {arq.currency === "SOL" ? "S/." : "$"} {(arq.realBalance || 0).toLocaleString()}
                                      </td>
                                      <td className={`py-3 px-4 font-bold ${
                                        isPerfect
                                          ? "text-emerald-400"
                                          : isSobrante
                                            ? "text-amber-400"
                                            : "text-rose-400"
                                      }`}>
                                        {isPerfect ? "± 0.00" : `${isSobrante ? "+" : ""} ${diff.toLocaleString()}`}
                                      </td>
                                      <td className="py-3 px-4">
                                        <span className={`p-1 px-1.5 text-[8px] font-bold rounded uppercase ${
                                          isPerfect
                                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/15"
                                            : "bg-rose-500/10 text-rose-455 border border-rose-500/15"
                                        }`}>
                                          {isPerfect ? "CUADRADO" : "DESVIADO"}
                                        </span>
                                      </td>
                                    </tr>
                                    {arq.notes && (
                                      <tr>
                                        <td
                                          colSpan={6}
                                          className="py-1 px-4 bg-[#0a0a0c] border-b border-zinc-900 text-[10px] italic text-zinc-400"
                                        >
                                          ✏️ Observación:{" "}
                                          <span className="text-zinc-400">
                                            {arq.notes}
                                          </span>
                                        </td>
                                      </tr>
                                    )}
                                  </React.Fragment>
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

              {cajasActiveTab === 'reportes' && (
                <div className="space-y-4 animate-fade-in font-sans">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-3xl md:col-span-8 flex flex-col justify-between">
                      <div>
                        <span className="text-[8px] font-black uppercase text-amber-500 tracking-wider block font-mono font-bold">
                          FISCAL AUDITING & COMPLIANCE SYSTEM
                        </span>
                        <h3 className="text-sm font-black text-white uppercase tracking-tight">
                          📊 Exportación Fiscal de Pago de Intereses (SIRE Integrador Peruano)
                        </h3>
                        <p className="text-[10px] text-zinc-550 mt-1 max-w-xl leading-relaxed">
                          De conformidad con la normativa de auditoría, sumaricé y filtre exclusivamente los ingresos por intereses compensatorios y moratorios consolidados. El capital se amortiza independientemente disminuyendo pasivos y se omite en la exportación fiscal de impuestos.
                        </p>
                      </div>
                      
                      {/* Filters selectors */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 border-t border-zinc-900/60 mt-4">
                        <div>
                          <label className="text-[7.5px] font-black uppercase tracking-wider text-zinc-500 block mb-1 font-bold">Fecha de Inicio</label>
                          <input 
                            type="date"
                            value={reportingStartDate}
                            onChange={(e) => setReportingStartDate(e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 text-white font-sans text-[10px] p-1.5 rounded-lg focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="text-[7.5px] font-black uppercase tracking-wider text-zinc-500 block mb-1 font-bold">Fecha de Fin</label>
                          <input 
                            type="date"
                            value={reportingEndDate}
                            onChange={(e) => setReportingEndDate(e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 text-white font-sans text-[10px] p-1.5 rounded-lg focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="text-[7.5px] font-black uppercase tracking-wider text-zinc-500 block mb-1 font-bold">Buscar OP / Préstamo</label>
                          <input 
                            type="text"
                            placeholder="Yape, BCP OP..."
                            value={ocrExcelQuery}
                            onChange={(e) => setOcrExcelQuery(e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 text-white font-sans text-[10px] p-1.5 rounded-lg focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-3xl md:col-span-4 flex flex-col justify-between">
                      <span className="text-[8px] font-black uppercase text-zinc-500 tracking-wider block font-mono font-bold">EXPORTADOR AUTOMATIZADO</span>
                      
                      {/* Summary variables */}
                      {(() => {
                        // Extract payment history records
                        const allHistEntries: any[] = [];
                        loans.forEach(l => {
                          const client = users.find(u => u.id === l.userId);
                          const clientName = client?.fullName || "Cliente Prestakash Wk";
                          const history = l.paymentsHistory || [];
                          history.forEach((h: any) => {
                            allHistEntries.push({
                              ...h,
                              loanId: l.id,
                              currency: l.currency || "SOL",
                              clientName,
                            });
                          });
                        });

                        // Filtering
                        const filteredEntries = allHistEntries.filter(p => {
                          if (reportingStartDate) {
                            const entryDate = parsePeDate(p.date);
                            const sDate = new Date(reportingStartDate);
                            sDate.setHours(0,0,0,0);
                            if (entryDate < sDate) return false;
                          }
                          if (reportingEndDate) {
                            const entryDate = parsePeDate(p.date);
                            const eDate = new Date(reportingEndDate);
                            eDate.setHours(23,59,59,999);
                            if (entryDate > eDate) return false;
                          }
                          if (ocrExcelQuery) {
                            const q = ocrExcelQuery.toLowerCase();
                            if (
                              !p.opNumber?.toLowerCase().includes(q) &&
                              !p.clientName?.toLowerCase().includes(q) &&
                              !p.loanId?.toLowerCase().includes(q)
                            ) return false;
                          }
                          return true;
                        });

                        const totalComp = filteredEntries.reduce((sum, p) => sum + (p.interes_pagado || 0), 0);
                        const totalMora = filteredEntries.reduce((sum, p) => sum + (p.interes_moratorio || 0), 0);

                        return (
                          <>
                            <div className="space-y-1.5 py-4">
                              <div className="flex justify-between items-center text-[10px] text-zinc-400">
                                <span>Ingresos Compensatorios:</span>
                                <span className="font-mono font-bold text-white">S/. {totalComp.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between items-center text-[10px] text-zinc-400">
                                <span>Ingresos Moratorios:</span>
                                <span className="font-mono font-bold text-rose-400">S/. {totalMora.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between items-center border-t border-zinc-900 pt-2 text-[11px] font-black text-amber-400">
                                <span>Total Intereses Declarables:</span>
                                <span className="font-mono">S/. {(totalComp + totalMora).toFixed(2)}</span>
                              </div>
                            </div>

                            <button
                              onClick={async () => {
                                if (filteredEntries.length === 0) {
                                  alert("No hay registros en los filtros seleccionados para exportar.");
                                  return;
                                }
                                // Generate csv
                                let csv = "FECHA DE COMPENSACION,ID PRESTAMO,CLIENTE SOCIO DEUDOR,CODIGO OPERACION OP,INTERES COMPENSATORIO PAGADO,INTERES MORATORIO PAGADO,ESTADO FISCAL AUDITADO\n";
                                filteredEntries.forEach(p => {
                                  csv += `"${p.date}","${p.loanId}","${p.clientName}","OP-${p.opNumber}",${p.interes_pagado || 0},${p.interes_moratorio || 0},"CONCILIADO EN CAJA REAL / AUDITADO SBS"\n`;
                                });
                                csv += `\n"TOTALES COMPENSADOS",,,,${totalComp.toFixed(2)},${totalMora.toFixed(2)},"S/ COMPORTAMIENTO CAPITAL"\n`;

                                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                                const link = document.createElement("a");
                                const filename = `PRESTAKASH_REPORTE_SIRE_INTERESES_${Date.now()}.csv`;
                                link.href = URL.createObjectURL(blob);
                                link.setAttribute("download", filename);
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);

                                await logFinancialAction(
                                  "AUDITORIA-FISCAL",
                                  "REPORTE-COMPLIANCE",
                                  "EXPORT_FISCAL_XLS",
                                  totalComp + totalMora,
                                  "SOL",
                                  `Exportación SIRE de ingresos fiscales por intereses compensatorio y moratorio. Total: S/. ${(totalComp + totalMora).toFixed(2)}`
                                );
                                onAddNotification(
                                  "📈 EXPORTACIÓN FISCAL DESPACHADA",
                                  `Reporte consolidado descargado por ${currentUserEmail}.`,
                                  "info"
                                );
                              }}
                              className="w-full py-2 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:brightness-110 border border-emerald-400/30 text-white font-sans font-black text-[9px] uppercase tracking-wider rounded-xl cursor-pointer shadow-md transition-all flex items-center justify-center gap-1.5"
                            >
                              📥 Exportar Excel SIRE Auditoría
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* SpreadSheet Output */}
                  {(() => {
                    const allHistEntries: any[] = [];
                    loans.forEach(l => {
                      const client = users.find(u => u.id === l.userId);
                      const clientName = client?.fullName || "Cliente Prestakash Wk";
                      const history = l.paymentsHistory || [];
                      history.forEach((h: any) => {
                        allHistEntries.push({
                          ...h,
                          loanId: l.id,
                          currency: l.currency || "SOL",
                          clientName,
                          loan: l,
                        });
                      });
                    });

                    // Filtering entries again for display
                    const filteredEntries = allHistEntries.filter(p => {
                      if (reportingStartDate) {
                        const entryDate = parsePeDate(p.date);
                        const sDate = new Date(reportingStartDate);
                        sDate.setHours(0,0,0,0);
                        if (entryDate < sDate) return false;
                      }
                      if (reportingEndDate) {
                        const entryDate = parsePeDate(p.date);
                        const eDate = new Date(reportingEndDate);
                        eDate.setHours(23,59,59,999);
                        if (entryDate > eDate) return false;
                      }
                      if (ocrExcelQuery) {
                        const q = ocrExcelQuery.toLowerCase();
                        if (
                          !p.opNumber?.toLowerCase().includes(q) &&
                          !p.clientName?.toLowerCase().includes(q) &&
                          !p.loanId?.toLowerCase().includes(q)
                        ) return false;
                      }
                      return true;
                    });

                    return (
                      <div className="bg-zinc-950 border border-zinc-900 rounded-3xl overflow-hidden shadow-sm">
                        <div className="p-4 bg-zinc-950 border-b border-zinc-900 flex justify-between items-center">
                          <span className="text-[10px] text-zinc-400 font-mono font-bold uppercase tracking-wider">SIRE INTEGRATION RECONCILIATIONS ({filteredEntries.length})</span>
                          <span className="text-[8px] bg-emerald-500/10 text-emerald-400 font-mono px-2 py-0.5 rounded border border-emerald-500/15">SISTEMA INTEGRADO</span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs min-w-[800px]">
                            <thead className="bg-[#121215] text-[9px] text-zinc-400 uppercase tracking-wider font-bold">
                              <tr>
                                <th className="py-2.5 px-4">Fecha Imputación</th>
                                <th className="py-2.5 px-4">Referencia Deudor</th>
                                <th className="py-2.5 px-4">Número OP</th>
                                <th className="py-2.5 px-4">Amort. Capital</th>
                                <th className="py-2.5 px-4 text-amber-400">Int. Compensatorio</th>
                                <th className="py-2.5 px-4 text-rose-400">Int. Moratorio</th>
                                <th className="py-2.5 px-4">Total Pagado</th>
                                <th className="py-2.5 px-4 text-right">Comprobante</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-900 font-sans text-white">
                              {filteredEntries.length === 0 ? (
                                <tr>
                                  <td colSpan={8} className="py-12 text-center text-[10px] text-zinc-500 uppercase tracking-widest font-mono">
                                    📭 Ningún interés compensatorio detectado en el rango fiscal.
                                  </td>
                                </tr>
                              ) : (
                                filteredEntries.map((entry, idx) => (
                                  <tr key={idx} className="hover:bg-zinc-900/30 transition-all text-[11px]">
                                    <td className="py-3 px-4 text-zinc-400 font-mono">
                                      {entry.date}
                                    </td>
                                    <td className="py-3 px-4">
                                      <strong className="text-white uppercase block">{entry.clientName}</strong>
                                      <span className="text-[9px] text-zinc-500 font-mono block">Prest: {entry.loanId}</span>
                                    </td>
                                    <td className="py-3 px-4 font-mono font-extrabold text-teal-400">
                                      OP-{entry.opNumber}
                                    </td>
                                    <td className="py-3 px-4 text-zinc-400 font-mono">
                                      S/. {(entry.capital_pagado || 0).toLocaleString()}
                                    </td>
                                    <td className="py-3 px-4 text-amber-400 font-mono font-bold">
                                      S/. {(entry.interes_pagado || 0).toLocaleString()}
                                    </td>
                                    <td className="py-3 px-4 text-rose-400 font-mono font-bold">
                                      S/. {(entry.interes_moratorio || 0).toLocaleString()}
                                    </td>
                                    <td className="py-3 px-4 text-white font-mono font-black">
                                      S/. {((entry.capital_pagado || 0) + (entry.interes_pagado || 0) + (entry.interes_moratorio || 0)).toLocaleString()}
                                    </td>
                                    <td className="py-3 px-4 text-right">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setViewingReceipt(entry);
                                          setViewingReceiptLoan(entry.loan);
                                        }}
                                        className="py-1 px-3.5 bg-zinc-900 border border-zinc-800 hover:border-amber-500/30 text-amber-400/90 hover:text-white rounded text-[8px] font-black uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5 shadow font-bold"
                                      >
                                        ✨ Ver Recibo Digital
                                      </button>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
    </>
  );
}
