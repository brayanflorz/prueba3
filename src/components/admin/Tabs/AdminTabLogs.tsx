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

export function AdminTabLogs(props: any) {
  const { financialLogs, activeUsers, processedInstalments, cajaMovimientos, cajasStats, activeCaja, onAddNotification, updateCaja, addCajaMovimiento, selectedCurrency } = props;

  

  

  

  const formatMoney = (amount: number, currency: 'SOL'|'USD' = selectedCurrency) => {
    return `${currency === 'SOL' ? 'S/.' : '$'} ${amount.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  };

  return (
    <>
            <div className="p-5 bg-zinc-950 border border-zinc-900 rounded-3xl flex flex-col shadow font-mono">
              <div className="border-b border-zinc-900 pb-3 mb-4">
                <span className="text-[7.5px] font-black uppercase text-purple-400 tracking-widest block">
                  AUDITING AND SECURITY TRACE LAYER
                </span>
                <h3 className="text-xs font-black text-white uppercase tracking-wider mt-0.5">
                  📑 Bitácora Financiera y Operacional WK
                </h3>
                <p className="text-[9.5px] text-zinc-500 mt-1 leading-relaxed">
                  Sistema de logs inalterable conectado directamente a
                  Firestore. Este registro audita y certifica cada acción
                  financiera clave: solicitudes de préstamos, aprobaciones,
                  desembolsos con voucher asociado y modificaciones de tasas
                  TEM.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-zinc-900 text-[8.5px] text-zinc-500 uppercase tracking-widest">
                      <th className="pb-3 px-2">TimeStamp</th>
                      <th className="pb-3 px-2">Socio / Deudor ID</th>
                      <th className="pb-3 px-2">Categoría Acción</th>
                      <th className="pb-3 px-2">Impacto Financiero</th>
                      <th className="pb-3 px-2">
                        Detalles Auditoría Legal / Descripción de Operación
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-950 text-[10.5px]">
                    {financialLogs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-zinc-500 text-[10px] font-bold uppercase tracking-wider font-sans"
                        >
                          🍃 No hay registros registrados en la bitácora
                          de esta sesión.
                        </td>
                      </tr>
                    ) : (
                      financialLogs.map((log) => {
                        const isDesembolso = log.operationType === "DESEMBOLSO";
                        const isAjuste = log.operationType === "AJUSTE_TASA";
                        const isSolicitud =
                          log.operationType === "SOLICITUD_PRESTAMO";
                        const isAprobacion =
                          log.operationType === "APROBACION_CREDITO";

                        let catColor =
                          "border-purple-500/20 text-purple-400 bg-purple-500/5";
                        if (isDesembolso)
                          catColor =
                            "border-amber-500/20 text-amber-400 bg-amber-500/5";
                        if (isAjuste)
                          catColor =
                            "border-rose-500/20 text-rose-450 bg-rose-500/5";
                        if (isAprobacion)
                          catColor =
                            "border-emerald-500/20 text-emerald-400 bg-emerald-500/5";

                        return (
                          <tr
                            key={log.id}
                            className="hover:bg-zinc-900/30 text-[10px]"
                          >
                            <td className="py-3 px-2 text-[8.5px] text-zinc-400 font-mono whitespace-nowrap">
                              {new Date(log.timestamp).toLocaleDateString(
                                "es-PE",
                              )}{" "}
                              {new Date(log.timestamp).toLocaleTimeString(
                                "es-PE",
                                {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  second: "2-digit",
                                },
                              )}
                            </td>
                            <td className="py-3 px-2">
                              <span className="font-bold text-white uppercase select-all font-mono text-[9px] block">
                                {log.userId?.slice(0, 10).toUpperCase()}...
                              </span>
                              <span className="text-[7px] text-zinc-550 block font-mono">
                                ID OPERACIÓN: {log.operationId?.slice(0, 12)}
                              </span>
                            </td>
                            <td className="py-3 px-2">
                              <span
                                className={`p-0.5 px-2 text-[7.5px] font-black uppercase rounded border ${catColor}`}
                              >
                                {log.operationType || "SISTEMA"}
                              </span>
                            </td>
                            <td className="py-3 px-2 font-black text-white text-[11px] whitespace-nowrap font-mono text-emerald-450">
                              {log.amountFormatted === "S/. 0.00" ||
                              log.amountFormatted === "$ 0.00" ||
                              !log.amountFormatted ? (
                                <span className="text-zinc-550 italic font-normal text-[9px]">
                                  S/ Impacto
                                </span>
                              ) : (
                                log.amountFormatted
                              )}
                            </td>
                            <td className="py-3 px-2 text-[9.5px] text-zinc-300 font-sans leading-relaxed select-all">
                              {log.details}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
    </>
  );
}
