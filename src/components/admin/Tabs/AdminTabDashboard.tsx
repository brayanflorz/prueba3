import { FileCheck, Coins, Sliders } from 'lucide-react';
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

export function AdminTabDashboard(props: any) {
  const { loans, cajas, withdrawalRequests, profileChangeRequests, limitExpansions, referrals, financialLogs, notifications, userBinaries, systemSettings, currentUserProfile, isAdminDataLoading, isClientDataLoading } = useAppStore();

  const [selectedCurrency, setSelectedCurrency] = useState<'SOL'|'USD'>('SOL');
  
  // Try to use props passed from AdminDashboard if they exist, otherwise use our own logic
  const { cronStatus, setCronStatus, cobranzasActiveTab, setCobranzasActiveTab, setActiveCallLoan, setCompromisoFecha, setCompromisoNota, searchQuery, setSearchQuery, users, geofencingAlerts, rawUsers, setSelectedProfileUser, setAdminTab, compliancePendingUsers, totalCajasSoles, totalAtrasadosCount, setApprovalsActiveTab, setCajasActiveTab, settingsSuccessMessage, setBypassLocation, bypassLocation, setBypassNotifications, bypassNotifications, isSavingSettings, handleSaveSystemSettings } = props;

  const formatMoney = (amount: number, currency: 'SOL'|'USD' = selectedCurrency) => {
    return `${currency === 'SOL' ? 'S/.' : '$'} ${amount.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  };

  return (
    <>
            <div className="space-y-6">
              {/* Main Welcome & Status Pill */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4.5 bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-950 border border-white/5 rounded-2xl gap-3">
                <div className="text-left">
                  <h3 className="text-sm font-black text-white uppercase tracking-tight flex items-center gap-1.5">
                    👋 ¡Bienvenido al Centro de Control, Administrador!
                  </h3>
                  <p className="text-[10px] text-zinc-400 mt-1">
                    Gestione colocaciones, analice expedientes y controle bóvedas en tiempo real desde un único tablero simplificado.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full text-emerald-400 font-bold font-mono text-[9px] uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  Sucursal Virtual Activa
                </div>
              </div>

              {/* ALERTA DE SEGURIDAD DE GEO-VALLA (GEOFENCING ALERTS) */}
              {geofencingAlerts.length > 0 && (
                <div className="p-4 bg-rose-950/25 border border-rose-500/25 rounded-2xl text-left space-y-3 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/5 rounded-full blur-2xl"></div>
                  <div className="flex items-center gap-2 text-rose-400 font-sans">
                    <AlertTriangle className="w-5 h-5 text-rose-400 animate-bounce" />
                    <h4 className="text-xs font-black uppercase tracking-wider">
                      🚨 ALERTA DE SEGURIDAD GEOGRÁFICA (GEO-VALLA SBS)
                    </h4>
                    <span className="text-[8px] font-mono bg-rose-500/20 border border-rose-500/30 text-rose-400 px-2 py-0.5 rounded-full font-black animate-pulse">
                      {geofencingAlerts.length} SOSPECHOSOS
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-snug">
                    Se han detectado accesos de deudores WK desde direcciones IP / GPS que exceden la distancia reglamentaria de <strong>50km</strong> desde su ubicación original registrada de desembolso del préstamo. Esto podría indicar suplantación de identidad, viaje no reportado o cambio repentino de domicilio laboral/personal.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {geofencingAlerts.map((alert) => (
                      <div key={alert.id} className="p-3 bg-zinc-950/80 border border-rose-500/10 rounded-xl space-y-2 relative">
                        <div className="flex justify-between items-start border-b border-white/5 pb-1.5">
                          <div>
                            <span className="text-xs text-white font-black uppercase tracking-tight block">
                              {alert.userFullName}
                            </span>
                            <span className="text-[8px] text-zinc-500 font-mono">{alert.email}</span>
                          </div>
                          <span className="text-[9px] font-mono text-rose-400 font-extrabold bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20">
                            {alert.distanceKm.toFixed(2)} km de Desvío
                          </span>
                        </div>

                        <div className="text-[8.5px] font-mono space-y-1 text-zinc-300">
                          <div className="flex justify-between">
                            <span className="text-zinc-500">📍 UBICACIÓN PRÉSTAMO:</span>
                            <span className="text-white truncate max-w-[160px]">{alert.loanLocation.address}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-zinc-500">📱 ÚLTIMO INGRESO:</span>
                            <span className="text-rose-400 truncate max-w-[160px] font-bold">{alert.loginLocation.address}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-zinc-500">MARCA DE TIEMPO:</span>
                            <span className="text-zinc-400">
                              {alert.timestamp ? new Date(alert.timestamp).toLocaleString("es-PE") : 'Reciente'}
                            </span>
                          </div>
                        </div>

                        <div className="flex gap-2 pt-1.5 border-t border-white/5">
                          <a 
                            href={`https://www.google.com/maps/dir/?api=1&origin=${alert.loanLocation.latitude},${alert.loanLocation.longitude}&destination=${alert.loginLocation.latitude},${alert.loginLocation.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 text-center py-1 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 text-rose-400 font-mono text-[8px] uppercase tracking-wider rounded-lg font-bold transition-all"
                          >
                            Trazar Ruta de Desvío 🗺️
                          </a>
                          <button
                            onClick={() => {
                              const userToSelect = rawUsers.find(x => x.id === alert.userId);
                              if (userToSelect) {
                                setSelectedProfileUser(userToSelect);
                                setAdminTab("users");
                              }
                            }}
                            className="px-2 py-1 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white font-mono text-[8px] uppercase tracking-wider rounded-lg transition-all"
                          >
                            Ver Expediente
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Grid of All Operations Modules */}
              <div className="space-y-3">
                <h4 className="text-[10px] font-mono uppercase text-zinc-500 font-extrabold tracking-widest block font-bold text-left">
                  ⚡ ACCESO RÁPIDO A MÓDULOS DE CONTROL
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  
                  {/* Module 1: Evaluaciones */}
                  <div
                    onClick={() => setAdminTab("evaluations")}
                    className="p-4 bg-zinc-950/90 border border-zinc-900 hover:border-amber-500/40 rounded-2xl text-left cursor-pointer transition-all duration-200 group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-full blur-xl group-hover:bg-amber-500/10 transition-all"></div>
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-amber-500/10 rounded-xl border border-amber-500/20 text-amber-400">
                        <FileCheck className="w-5 h-5" />
                      </div>
                      {compliancePendingUsers.length > 0 && (
                        <span className="text-[9px] font-mono bg-amber-500 border border-amber-400 text-black px-2.5 py-0.5 rounded-full font-black animate-pulse">
                          {compliancePendingUsers.length} Pendientes
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-tight mt-3 group-hover:text-amber-300 transition-colors">
                      💼 Evaluaciones y Cumplimiento
                    </h4>
                    <p className="text-[9px] text-zinc-400 mt-1 leading-snug">
                      Audite expedientes, verifique identidades, DNI/selfies y apruebe nuevas líneas de crédito cooperativo.
                    </p>
                  </div>

                  {/* Module 2: Préstamos Activos */}
                  <div
                    onClick={() => setAdminTab("loans")}
                    className="p-4 bg-zinc-950/90 border border-zinc-900 hover:border-emerald-500/40 rounded-2xl text-left cursor-pointer transition-all duration-200 group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-full blur-xl group-hover:bg-emerald-500/10 transition-all"></div>
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-emerald-500/10 rounded-xl border border-emerald-500/20 text-emerald-400">
                        <Coins className="w-5 h-5" />
                      </div>
                      <span className="text-[9px] font-mono bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 px-2.5 py-0.5 rounded-full font-black">
                        {loans.length} Colocados
                      </span>
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-tight mt-3 group-hover:text-emerald-300 transition-colors">
                      🪙 Préstamos Colocados
                    </h4>
                    <p className="text-[9px] text-zinc-400 mt-1 leading-snug">
                      Monitoree la cartera activa de créditos vigentes, cuotas cobradas, saldos restantes y cronogramas de socios.
                    </p>
                  </div>

                  {/* Module 3: Abonos / Vouchers */}
                  <div
                    onClick={() => setAdminTab("vouchers")}
                    className="p-4 bg-zinc-950/90 border border-zinc-900 hover:border-teal-500/40 rounded-2xl text-left cursor-pointer transition-all duration-200 group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-teal-500/5 rounded-full blur-xl group-hover:bg-teal-500/10 transition-all"></div>
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-teal-500/10 rounded-xl border border-teal-500/20 text-teal-400">
                        <FileText className="w-5 h-5" />
                      </div>
                      <span className="text-[9px] font-mono bg-teal-500/15 border border-teal-500/20 text-teal-400 px-2.5 py-0.5 rounded-full font-black">
                        Conciliación
                      </span>
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-tight mt-3 group-hover:text-teal-300 transition-colors">
                      📄 Depósitos y Abonos (Vouchers)
                    </h4>
                    <p className="text-[9px] text-zinc-400 mt-1 leading-snug">
                      Valide y asocie vouchers de pago subidos por socios a sus cuotas o pagos extraordinarios de préstamos.
                    </p>
                  </div>

                  {/* Module 4: Padrón de Socios */}
                  <div
                    onClick={() => setAdminTab("users")}
                    className="p-4 bg-zinc-950/90 border border-zinc-900 hover:border-sky-500/40 rounded-2xl text-left cursor-pointer transition-all duration-200 group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-sky-500/5 rounded-full blur-xl group-hover:bg-sky-500/10 transition-all"></div>
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-sky-500/10 rounded-xl border border-sky-500/20 text-sky-400">
                        <Users className="w-5 h-5" />
                      </div>
                      <span className="text-[9px] font-mono bg-sky-500/15 border border-sky-500/20 text-sky-400 px-2.5 py-0.5 rounded-full font-black">
                        Directorio
                      </span>
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-tight mt-3 group-hover:text-sky-300 transition-colors">
                      👥 Padrón General de Socios
                    </h4>
                    <p className="text-[9px] text-zinc-400 mt-1 leading-snug">
                      Verifique la información personal, estado de cuenta, historial financiero y perfiles socioeconómicos completos.
                    </p>
                  </div>

                  {/* Module 5: Bóvedas / Cajas */}
                  <div
                    onClick={() => setAdminTab("cajas")}
                    className="p-4 bg-zinc-950/90 border border-zinc-900 hover:border-indigo-500/40 rounded-2xl text-left cursor-pointer transition-all duration-200 group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-indigo-500/5 rounded-full blur-xl group-hover:bg-indigo-500/10 transition-all"></div>
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-indigo-500/10 rounded-xl border border-indigo-500/20 text-indigo-400">
                        <Building className="w-5 h-5" />
                      </div>
                      <span className="text-[9px] font-mono bg-indigo-500/15 border border-indigo-500/20 text-indigo-400 px-2.5 py-0.5 rounded-full font-black">
                        S/. {totalCajasSoles.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-tight mt-3 group-hover:text-indigo-300 transition-colors">
                      🏦 Bóvedas, Bancos y Cajas
                    </h4>
                    <p className="text-[9px] text-zinc-400 mt-1 leading-snug">
                      Controle saldos líquidos, depósitos a bancos cooperativos, egresos manuales e ingresos directos de efectivo.
                    </p>
                  </div>

                  {/* Module 6: Cobranza Activa */}
                  <div
                    onClick={() => setAdminTab("cobranzas")}
                    className="p-4 bg-zinc-950/90 border border-zinc-900 hover:border-rose-500/40 rounded-2xl text-left cursor-pointer transition-all duration-200 group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-rose-500/5 rounded-full blur-xl group-hover:bg-rose-500/10 transition-all"></div>
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-rose-500/10 rounded-xl border border-rose-500/20 text-rose-400">
                        <Phone className="w-5 h-5" />
                      </div>
                      {totalAtrasadosCount > 0 && (
                        <span className="text-[9px] font-mono bg-rose-500 border border-rose-400 text-white px-2.5 py-0.5 rounded-full font-black animate-pulse">
                          {totalAtrasadosCount} Críticos
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-tight mt-3 group-hover:text-rose-300 transition-colors">
                      📞 Cobranza Activa e In-App
                    </h4>
                    <p className="text-[9px] text-zinc-400 mt-1 leading-snug">
                      Contacte socios atrasados, genere alertas pre-diseñadas para copiar a WhatsApp, y despache notificaciones in-app.
                    </p>
                  </div>

                  {/* Module 7: Ampliaciones */}
                  <div
                    onClick={() => {
                      setAdminTab("evaluations");
                      setApprovalsActiveTab("ampliaciones");
                    }}
                    className="p-4 bg-zinc-950/90 border border-zinc-900 hover:border-cyan-500/40 rounded-2xl text-left cursor-pointer transition-all duration-200 group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-cyan-500/5 rounded-full blur-xl group-hover:bg-cyan-500/10 transition-all"></div>
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-cyan-500/10 rounded-xl border border-cyan-500/20 text-cyan-400">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                      <span className="text-[9px] font-mono bg-cyan-500/15 border border-cyan-500/20 text-cyan-400 px-2.5 py-0.5 rounded-full font-black">
                        Líneas +
                      </span>
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-tight mt-3 group-hover:text-cyan-300 transition-colors">
                      📈 Ampliaciones de Crédito
                    </h4>
                    <p className="text-[9px] text-zinc-400 mt-1 leading-snug">
                      Revise peticiones de incremento de capital y ampliación de líneas de crédito de socios con excelente comportamiento.
                    </p>
                  </div>

                  {/* Module 8: Reportes & Kardex */}
                  <div
                    onClick={() => {
                      setAdminTab("cajas");
                      setCajasActiveTab("reportes");
                    }}
                    className="p-4 bg-zinc-950/90 border border-zinc-900 hover:border-violet-500/40 rounded-2xl text-left cursor-pointer transition-all duration-200 group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-violet-500/5 rounded-full blur-xl group-hover:bg-violet-500/10 transition-all"></div>
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-violet-500/10 rounded-xl border border-violet-500/20 text-violet-400">
                        <Activity className="w-5 h-5" />
                      </div>
                      <span className="text-[9px] font-mono bg-violet-500/15 border border-violet-500/20 text-violet-400 px-2.5 py-0.5 rounded-full font-black">
                        Kardex / SBS
                      </span>
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-tight mt-3 group-hover:text-violet-300 transition-colors">
                      📊 Reportes Contables y Kardex
                    </h4>
                    <p className="text-[9px] text-zinc-400 mt-1 leading-snug">
                      Genere reportes consolidados del libro mayor, estado de flujos, y extraiga el historial de caja.
                    </p>
                  </div>

                  {/* Module 9: Bitácora de Auditoría */}
                  <div
                    onClick={() => setAdminTab("logs")}
                    className="p-4 bg-zinc-950/90 border border-zinc-900 hover:border-stone-500/40 rounded-2xl text-left cursor-pointer transition-all duration-200 group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-stone-500/5 rounded-full blur-xl group-hover:bg-stone-500/10 transition-all"></div>
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-stone-500/10 rounded-xl border border-stone-500/20 text-stone-400">
                        <Sliders className="w-5 h-5" />
                      </div>
                      <span className="text-[9px] font-mono bg-stone-500/15 border border-stone-500/20 text-stone-400 px-2.5 py-0.5 rounded-full font-black">
                        Logs
                      </span>
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-tight mt-3 group-hover:text-stone-300 transition-colors">
                      ⚡ Bitácora de Auditoría Técnica
                    </h4>
                    <p className="text-[9px] text-zinc-400 mt-1 leading-snug">
                      Supervise acciones operativas realizadas por directores de sucursal, cierres de arqueo, conciliaciones e inscripciones.
                    </p>
                  </div>

                </div>

                {/* GLOBAL DEVELOPMENT BYPASS CONTROLS (GEMINI STUDIO IFRAME BYPASS) */}
                <div className="mt-6 p-6 bg-zinc-950/80 border border-zinc-900 rounded-3xl text-left relative overflow-hidden shadow-xl">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl"></div>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-900 pb-4 mb-4">
                    <div>
                      <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                        🔧 Ajustes de Simulación (Bypass para Pruebas en AI Studio)
                      </h4>
                      <p className="text-[10px] text-zinc-400 mt-1 leading-snug max-w-2xl">
                        Debido a que el simulador de AI Studio opera dentro de un iframe seguro, algunas APIs nativas del navegador (como Geolocalización por GPS o Notificaciones de Escritorio) son bloqueadas por políticas del navegador o por el host. Estos interruptores permiten omitir esos requisitos obligatorios en la aplicación del cliente para que pueda probar la plataforma sin trabas.
                      </p>
                    </div>
                    <span className="text-[9px] font-mono bg-amber-500/10 border border-amber-500/20 text-amber-400 px-3 py-1 rounded-full font-black uppercase tracking-wider shrink-0 self-start md:self-center">
                      Entorno de Pruebas
                    </span>
                  </div>

                  {settingsSuccessMessage && (
                    <div className="mb-4 p-3 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-xl text-[11px] font-medium flex items-center gap-2 animate-fade-in">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      {settingsSuccessMessage}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Bypass 1: GPS */}
                    <div className="p-4 bg-zinc-900/40 border border-zinc-900/80 rounded-2xl flex items-start justify-between gap-4 hover:border-zinc-800 transition-colors">
                      <div className="space-y-1">
                        <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">📍 Geolocalización / GPS</span>
                        <h5 className="text-xs font-bold text-white">Desactivar verificación de ubicación obligatoria</h5>
                        <p className="text-[9px] text-zinc-500 leading-snug">
                          Cuando esté activo, los clientes omitirán el escudo de GPS y recibirán coordenadas de prueba preestablecidas de Lima, Perú.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBypassLocation(!bypassLocation)}
                        className={`w-11 h-6 rounded-full p-1 transition-colors duration-200 focus:outline-none shrink-0 ${
                          bypassLocation ? "bg-amber-500" : "bg-zinc-800"
                        }`}
                      >
                        <div
                          className={`bg-black w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ${
                            bypassLocation ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>

                    {/* Bypass 2: Notifications */}
                    <div className="p-4 bg-zinc-900/40 border border-zinc-900/80 rounded-2xl flex items-start justify-between gap-4 hover:border-zinc-800 transition-colors">
                      <div className="space-y-1">
                        <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">🔔 Notificaciones Push</span>
                        <h5 className="text-xs font-bold text-white">Desactivar bloqueo de notificaciones</h5>
                        <p className="text-[9px] text-zinc-500 leading-snug">
                          Cuando esté activo, se desactivará el escudo que obliga al usuario a habilitar notificaciones push de escritorio antes de ingresar.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBypassNotifications(!bypassNotifications)}
                        className={`w-11 h-6 rounded-full p-1 transition-colors duration-200 focus:outline-none shrink-0 ${
                          bypassNotifications ? "bg-amber-500" : "bg-zinc-800"
                        }`}
                      >
                        <div
                          className={`bg-black w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ${
                            bypassNotifications ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="mt-5 flex justify-end">
                    <button
                      type="button"
                      disabled={isSavingSettings}
                      onClick={() => handleSaveSystemSettings(bypassLocation, bypassNotifications)}
                      className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-500/50 text-black text-[11px] font-black uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
                    >
                      {isSavingSettings ? (
                        <>
                          <span className="w-3 h-3 border-2 border-black border-t-transparent rounded-full animate-spin"></span>
                          Guardando cambios...
                        </>
                      ) : (
                        "Aplicar y Guardar Ajustes de Desarrollo"
                      )}
                    </button>
                  </div>
                </div>

              </div>
            </div>
    </>
  );
}
