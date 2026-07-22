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

export function AdminTabComisiones(props: any) {
  const { loans, cajas, withdrawalRequests, profileChangeRequests, limitExpansions, referrals, financialLogs, notifications, userBinaries, systemSettings, currentUserProfile, isAdminDataLoading, isClientDataLoading } = useAppStore();

  const [selectedCurrency, setSelectedCurrency] = useState<'SOL'|'USD'>('SOL');
  
  // Try to use props passed from AdminDashboard if they exist, otherwise use our own logic
  const { cronStatus, setCronStatus, cobranzasActiveTab, setCobranzasActiveTab, setActiveCallLoan, setCompromisoFecha, setCompromisoNota, searchQuery, setSearchQuery, users, handleRegisterManualReferral, manualReferrerId, setManualReferrerId, manualReferredName, setManualReferredName, manualReferredPhone, setManualReferredPhone, setPromptDialog, handleLinkReferralToUser, onAddNotification, handleLiquidateReferralCommission } = props;

  const formatMoney = (amount: number, currency: 'SOL'|'USD' = selectedCurrency) => {
    return `${currency === 'SOL' ? 'S/.' : '$'} ${amount.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  };

  return (
    <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans">
              {/* Left Column: Register Referral */}
              <div className="lg:col-span-1 p-5 bg-zinc-950/70 border border-zinc-805 rounded-3xl flex flex-col space-y-4 shadow-sm h-fit">
                <div className="border-b border-zinc-900 pb-2">
                  <h3 className="text-xs font-black text-purple-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Users className="w-5 h-5 text-purple-400" />
                    Enrolar Afiliado Manual
                  </h3>
                  <p className="text-[9.5px] text-zinc-500 mt-1 leading-relaxed">
                    Registre manualmente un amigo en la red de un Socio
                    Cooperativo. El Socio Padrino recibirá el 10% del interés
                    total pagado una vez el afiliado liquide su primera cuota de
                    amortización.
                  </p>
                </div>

                <form
                  onSubmit={handleRegisterManualReferral}
                  className="space-y-3"
                >
                  <div className="flex flex-col space-y-1">
                    <label className="text-[9px] font-bold text-zinc-400 uppercase">
                      Socio Padrino (Referente)
                    </label>
                    <select
                      value={manualReferrerId}
                      onChange={(e) => setManualReferrerId(e.target.value)}
                      className="bg-zinc-900 border border-white/5 p-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-purple-450"
                    >
                      <option value="">-- Seleccionar Socio Padrino --</option>
                      {users
                        .filter((u) => !u.isAdmin)
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.fullName} (DNI: {u.dni || "Sin DNI"})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="flex flex-col space-y-1">
                    <label className="text-[9px] font-bold text-zinc-400 uppercase">
                      Nombre Amigo Referido
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Juan Quispe"
                      value={manualReferredName}
                      onChange={(e) => setManualReferredName(e.target.value)}
                      className="bg-zinc-900 border border-white/5 p-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-purple-450"
                    />
                  </div>

                  <div className="flex flex-col space-y-1">
                    <label className="text-[9px] font-bold text-zinc-400 uppercase">
                      Teléfono / WhatsApp Referido
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: +51 987 654 321"
                      value={manualReferredPhone}
                      onChange={(e) => setManualReferredPhone(e.target.value)}
                      className="bg-zinc-900 border border-white/5 p-2 rounded-xl text-xs text-white focus:outline-none focus:ring-purple-450"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#4F46E5] hover:brightness-110 text-white font-extrabold text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow"
                  >
                    ➕ Vincular en Red de Socios
                  </button>
                </form>
              </div>

              {/* Right Column: List and Management */}
              <div className="lg:col-span-2 p-5 bg-zinc-950/70 border border-zinc-805 rounded-3xl flex flex-col space-y-4 shadow-sm">
                <div className="border-b border-zinc-900 pb-2">
                  <h3 className="text-xs font-black text-amber-400 uppercase tracking-widest">
                    Control General de Red de Afiliados y Comisiones Activas
                  </h3>
                  <p className="text-[9.5px] text-zinc-550 mt-1">
                    Listado de recomendaciones telemáticas. Las liquidaciones se
                    abonan de forma irreversible directamente al balance
                    retirable del Socio Padrino.
                  </p>
                </div>

                <div className="overflow-x-auto border border-zinc-900 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#121215] text-[10px] text-zinc-400 uppercase tracking-wider border-b border-zinc-900 font-bold">
                      <tr>
                        <th className="py-2.5 px-3">Socio Padrino</th>
                        <th className="py-2.5 px-3">Amigo Invitado</th>
                        <th className="py-2.5 px-3">Estado</th>
                        <th className="py-2.5 px-3">Comisión</th>
                        <th className="py-2.5 px-3 text-right font-bold">
                          Liquidar / Cerrar
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900 font-sans text-white">
                      {referrals.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-10 text-center text-[10px] text-zinc-500 uppercase tracking-widest font-black"
                          >
                            📭 No hay afiliados en red registrados todavía.
                          </td>
                        </tr>
                      ) : (
                        referrals.map((ref) => {
                          const isLiquidated =
                            ref.status === "Comisión Liquidada";
                          return (
                            <tr
                              key={ref.id}
                              className="hover:bg-zinc-900/40 text-[10.5px]"
                            >
                              <td className="py-3 px-3">
                                <strong className="text-white uppercase block">
                                  {ref.referrerName}
                                </strong>
                                <span className="text-[8px] text-zinc-500 font-mono block">
                                  ID: {ref.referrerId?.slice(0, 8)}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <strong className="text-zinc-350 uppercase block">
                                  {ref.name}
                                </strong>
                                <span className="text-[8.5px] text-zinc-500 font-mono block">
                                  {ref.phone}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`p-0.5 px-1.5 text-[7.5px] font-mono font-bold uppercase rounded border ${
                                    isLiquidated
                                      ? "border-emerald-500/20 text-emerald-400 bg-emerald-500/5"
                                      : ref.status === "Crédito Activo"
                                        ? "border-amber-500/20 text-amber-400 bg-amber-500/5"
                                        : "border-zinc-805 text-zinc-500"
                                  }`}
                                >
                                  {ref.status || "Registrado"}
                                </span>
                              </td>
                              <td className="py-3 px-3 font-mono font-black text-emerald-400 text-[11px]">
                                S/.{" "}
                                {(ref.earned ?? 0).toLocaleString(undefined, {
                                  minimumFractionDigits: 1,
                                })}
                              </td>
                              <td className="py-3 px-3 text-right">
                                {isLiquidated ? (
                                  <span className="text-[8.5px] font-bold text-zinc-500 uppercase tracking-wider">
                                    💰 Liquidado OK
                                  </span>
                                ) : (
                                  <div className="flex justify-end gap-1 font-sans">
                                    {!ref.referredUserId && (
                                      <button
                                        onClick={() => {
                                          setPromptDialog({
                                            isOpen: true,
                                            title: "Vincular Recomendado",
                                            description: "Ingrese la identificación del usuario (User ID) registrado en la base de datos de Prestakash Wk para este recomendado:",
                                            inputs: [
                                              { key: "targetUserId", label: "User ID", type: "text", defaultValue: "" }
                                            ],
                                            onSubmit: (values) => {
                                              const targetUserId = values.targetUserId?.trim();
                                              if (targetUserId) {
                                                handleLinkReferralToUser(
                                                  ref.id,
                                                  targetUserId,
                                                );
                                              }
                                              setPromptDialog(null);
                                            }
                                          });
                                        }}
                                        className="py-1 px-2 bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white text-[8.5px] uppercase font-bold rounded cursor-pointer transition-all"
                                        title="Vincular con un cliente registrado"
                                      >
                                        🔗 Vincular
                                      </button>
                                    )}

                                    <button
                                      onClick={() => {
                                        setPromptDialog({
                                          isOpen: true,
                                          title: "Liquidar Comisión de Socio",
                                          description: `Liquidar comisión para ${ref.referrerName || "Recomendador"} por recomendación de ${ref.name}. Ingrese el monto de S/. de comisión (Sugerido 10% del interés cobrado):`,
                                          inputs: [
                                            { key: "promptVal", label: "Monto Comisión (S/.)", type: "number", defaultValue: "80" }
                                          ],
                                          onSubmit: (values) => {
                                            const promptVal = values.promptVal;
                                            const amount = parseFloat(promptVal);
                                            if (!amount || isNaN(amount) || amount < 0) {
                                              onAddNotification("⚠️ ERROR", "Monto de comisión inválido.", "rechazada");
                                            } else {
                                              handleLiquidateReferralCommission(
                                                ref.id,
                                                amount,
                                              );
                                            }
                                            setPromptDialog(null);
                                          }
                                        });
                                      }}
                                      className="py-1 px-2.5 bg-purple-950/20 hover:bg-purple-900/40 border border-purple-500/20 text-purple-300 hover:text-purple-200 text-[8.5px] uppercase font-extrabold rounded-lg transition-all cursor-pointer"
                                    >
                                      💸 Liquidar S/.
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
            </div>
    </>
  );
}
