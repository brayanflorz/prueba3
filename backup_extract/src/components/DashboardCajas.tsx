import React, { useState, useEffect } from "react";
import {
  Building2,
  Coins,
  History,
  Activity,
  Plus,
  RefreshCw,
  TrendingUp,
  AlertCircle,
  PiggyBank,
  CheckCircle2,
  ChevronRight,
  ShieldAlert,
  Sliders,
  DollarSign,
  Scale,
  X,
  FileText
} from "lucide-react";
import { db } from "../lib/firebase";
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  query,
  orderBy,
  limit
} from "firebase/firestore";

interface Caja {
  id: string;
  name: string;
  currency: "SOL" | "USD";
  balance: number;
  status: "Activa" | "Inactiva" | "Eliminada";
  realBalance?: number;
}

interface CajaMovimiento {
  id: string;
  cajaId: string;
  cajaName: string;
  currency: string;
  type: "INGRESO" | "EGRESO" | "INGRESÓ" | "GIRADO" | "DEVOLUCIÓN";
  amount: number;
  concept: string;
  details?: string;
  timestamp: number;
  dateStr?: string;
}

interface CajaArqueo {
  id: string;
  cajaId: string;
  cajaName: string;
  currency: string;
  expectedBalance: number;
  realBalance: number;
  discrepancy: number;
  notes: string;
  timestamp: number;
  date: string;
  auditorEmail?: string;
}

interface DashboardCajasProps {
  onAddNotification?: (title: string, body: string, type: any) => void;
}

export default function DashboardCajas({ onAddNotification }: DashboardCajasProps) {
  // DB States
  const [cajas, setCajas] = useState<Caja[]>([]);
  const [movimientos, setMovimientos] = useState<CajaMovimiento[]>([]);
  const [arqueos, setArqueos] = useState<CajaArqueo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // New Caja form states
  const [newCajaName, setNewCajaName] = useState("");
  const [newCajaCurrency, setNewCajaCurrency] = useState<"SOL" | "USD">("SOL");
  const [newCajaBalance, setNewCajaBalance] = useState("");

  // Fondeo Modal states
  const [isFondeoOpen, setIsFondeoOpen] = useState(false);
  const [fondeoCaja, setFondeoCaja] = useState<Caja | null>(null);
  const [fondeoAmount, setFondeoAmount] = useState("");
  const [fondeoConcept, setFondeoConcept] = useState("");
  const [isFondeoSaving, setIsFondeoSaving] = useState(false);

  // Arqueo Modal states
  const [isArqueoOpen, setIsArqueoOpen] = useState(false);
  const [arqueoCaja, setArqueoCaja] = useState<Caja | null>(null);
  const [arqueoRealBalance, setArqueoRealBalance] = useState("");
  const [arqueoNotes, setArqueoNotes] = useState("");
  const [isArqueoSaving, setIsArqueoSaving] = useState(false);

  // Subscription setup
  useEffect(() => {
    setLoading(true);

    const unsubCajas = onSnapshot(
      collection(db, "cajas"),
      (snapshot) => {
        const list: Caja[] = [];
        snapshot.forEach((snapDoc) => {
          list.push({ id: snapDoc.id, ...snapDoc.data() } as Caja);
        });
        setCajas(list.filter((c) => c.status !== "Eliminada"));
        setLoading(false);
      },
      (err) => console.error("Error loading cajas in DashboardCajas:", err)
    );

    const unsubMovimientos = onSnapshot(
      collection(db, "caja_movimientos"),
      (snapshot) => {
        const list: CajaMovimiento[] = [];
        snapshot.forEach((snapDoc) => {
          list.push({ id: snapDoc.id, ...snapDoc.data() } as CajaMovimiento);
        });
        // Sort newest first
        list.sort((a, b) => b.timestamp - a.timestamp);
        setMovimientos(list);
      },
      (err) => console.error("Error loading movements:", err)
    );

    const unsubArqueos = onSnapshot(
      collection(db, "caja_arqueos"),
      (snapshot) => {
        const list: CajaArqueo[] = [];
        snapshot.forEach((snapDoc) => {
          list.push({ id: snapDoc.id, ...snapDoc.data() } as CajaArqueo);
        });
        list.sort((a, b) => b.timestamp - a.timestamp);
        setArqueos(list);
      },
      (err) => console.error("Error loading audits:", err)
    );

    return () => {
      unsubCajas();
      unsubMovimientos();
      unsubArqueos();
    };
  }, []);

  // Handlers
  const handleCreateCaja = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCajaName.trim()) {
      alert("Por favor, ingrese el nombre o alias de la caja.");
      return;
    }
    const initialAmt = parseFloat(newCajaBalance) || 0;
    const newId = `caja-${Date.now()}-${Math.floor(Math.random() * 9000)}`;

    try {
      await setDoc(doc(db, "cajas", newId), {
        id: newId,
        name: newCajaName.trim(),
        currency: newCajaCurrency,
        balance: initialAmt,
        realBalance: initialAmt,
        status: "Activa",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      if (initialAmt > 0) {
        const movId = `mov-init-${Date.now()}`;
        await setDoc(doc(db, "caja_movimientos", movId), {
          id: movId,
          cajaId: newId,
          cajaName: newCajaName.trim(),
          currency: newCajaCurrency,
          type: "INGRESO",
          amount: initialAmt,
          concept: "Consolidación de Capital Inicial",
          details: `Inyección originaria para la creación del registro financiero de la bóveda "${newCajaName.trim()}".`,
          timestamp: Date.now()
        });
      }

      setNewCajaName("");
      setNewCajaBalance("");
      alert("✅ Caja corporativa registrada con éxito en Firestore.");
    } catch (err) {
      console.error(err);
      alert("Error al registrar la caja corporativa.");
    }
  };

  const handleToggleStatus = async (caja: Caja) => {
    const nextStatus = caja.status === "Activa" ? "Inactiva" : "Activa";
    try {
      await updateDoc(doc(db, "cajas", caja.id), {
        status: nextStatus,
        updatedAt: new Date().toISOString()
      });
      if (onAddNotification) {
        onAddNotification(
          `Caja marcada como ${nextStatus}`,
          `La bóveda "${caja.name}" ha sido suspendida de operaciones de tesorería de inmediato.`,
          "revision"
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenFondeo = (caja: Caja) => {
    setFondeoCaja(caja);
    setFondeoAmount("");
    setFondeoConcept("Fondeo de Capital Líquido");
    setIsFondeoOpen(true);
  };

  const handleExecuteFondeo = async () => {
    if (!fondeoCaja) return;
    const amount = parseFloat(fondeoAmount);
    if (isNaN(amount) || amount <= 0) {
      alert("Ingrese un monto de fondeo superior a cero.");
      return;
    }

    setIsFondeoSaving(true);
    try {
      const oldBalance = fondeoCaja.balance || 0;
      const newBalance = oldBalance + amount;

      await updateDoc(doc(db, "cajas", fondeoCaja.id), {
        balance: newBalance,
        realBalance: newBalance,
        updatedAt: new Date().toISOString()
      });

      const movId = `mov-fond-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      await setDoc(doc(db, "caja_movimientos", movId), {
        id: movId,
        cajaId: fondeoCaja.id,
        cajaName: fondeoCaja.name,
        currency: fondeoCaja.currency,
        type: "INGRESO",
        amount: amount,
        concept: fondeoConcept.trim() || "Fondeo rápido de capital",
        details: `Capital inyectado a la caja. Saldo anterior: ${fondeoCaja.currency === "SOL" ? "S/. " : "$ "}${oldBalance.toLocaleString()} -> Nuevo saldo: ${fondeoCaja.currency === "SOL" ? "S/. " : "$ "}${newBalance.toLocaleString()}`,
        timestamp: Date.now()
      });

      if (onAddNotification) {
        onAddNotification(
          "FONDEO DE CAJA PROCESADO 💰",
          `Se inyectaron ${fondeoCaja.currency === "SOL" ? "S/. " : "USD "}${amount.toLocaleString()} en la caja "${fondeoCaja.name}".`,
          "aprobada"
        );
      }

      setIsFondeoOpen(false);
      setFondeoCaja(null);
      alert("✅ Fondeo rápido procesado con éxito.");
    } catch (err: any) {
      console.error(err);
      alert("Error al procesar fondeo: " + err.message);
    } finally {
      setIsFondeoSaving(false);
    }
  };

  const handleOpenArqueo = (caja: Caja) => {
    setArqueoCaja(caja);
    setArqueoRealBalance("");
    setArqueoNotes("Presencia de billetes contados.");
    setIsArqueoOpen(true);
  };

  const handleExecuteArqueo = async () => {
    if (!arqueoCaja) return;
    const realVal = parseFloat(arqueoRealBalance);
    if (isNaN(realVal) || realVal < 0) {
      alert("Ingrese un monto físico verificado válido.");
      return;
    }

    setIsArqueoSaving(true);
    try {
      const expectedVal = arqueoCaja.balance || 0;
      const discrepancy = realVal - expectedVal;
      const arqId = `arq-${Date.now()}-${Math.floor(Math.random() * 9000)}`;

      // 1. Write the arqueo audit record
      await setDoc(doc(db, "caja_arqueos", arqId), {
        id: arqId,
        cajaId: arqueoCaja.id,
        cajaName: arqueoCaja.name,
        currency: arqueoCaja.currency,
        expectedBalance: expectedVal,
        realBalance: realVal,
        discrepancy: discrepancy,
        notes: arqueoNotes.trim() || "Conciliación física en caja.",
        timestamp: Date.now(),
        date: new Date().toLocaleDateString("es-PE") + " " + new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }),
        auditorEmail: "prestakashwk@gmail.com",
        auditorName: "Administrador WK Pro"
      });

      // 2. Adjust core box balance to matches physical counting
      await updateDoc(doc(db, "cajas", arqueoCaja.id), {
        balance: realVal,
        realBalance: realVal,
        updatedAt: new Date().toISOString()
      });

      // 3. Log discrepancies in transaction logs if any adjustment is needed
      if (discrepancy !== 0) {
        const movId = `mov-arq-adj-${arqId}`;
        await setDoc(doc(db, "caja_movimientos", movId), {
          id: movId,
          cajaId: arqueoCaja.id,
          cajaName: arqueoCaja.name,
          currency: arqueoCaja.currency,
          type: discrepancy > 0 ? "INGRESO" : "EGRESO",
          amount: Math.abs(discrepancy),
          concept: "Diferencia de Arqueo Físico",
          details: `Ajuste contable tras balance de arqueo en caja. Físicamente contado: ${arqueoCaja.currency === "SOL" ? "S/. " : "$ "}${realVal.toLocaleString()} contra saldo sistémico de ${arqueoCaja.currency === "SOL" ? "S/. " : "$ "}${expectedVal.toLocaleString()}. Discrepancia: ${discrepancy > 0 ? "+" : ""}${discrepancy.toLocaleString()}`,
          timestamp: Date.now()
        });
      }

      if (onAddNotification) {
        onAddNotification(
          "CONCILIACIÓN DE CAJA REALIZADA ⚖️",
          `Arqueo de "${arqueoCaja.name}" listo. Conciliación de ${arqueoCaja.currency === "SOL" ? "S/. " : "$ "}${discrepancy.toLocaleString()}`,
          discrepancy === 0 ? "aprobada" : "rechazada"
        );
      }

      setIsArqueoOpen(false);
      setArqueoCaja(null);
      alert("✅ Balance de arqueo de caja registrado correctamente en base de datos.");
    } catch (err: any) {
      console.error(err);
      alert("Error al procesar el arqueo: " + err.message);
    } finally {
      setIsArqueoSaving(false);
    }
  };

  return (
    <div id="dashboard_cajas" className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans">
      {/* Left side: Create / Register box form */}
      <div className="lg:col-span-1 space-y-6 animate-fade-in">
        <div className="p-6 bg-zinc-950/70 border border-zinc-800 rounded-3xl flex flex-col space-y-4 shadow-sm backdrop-blur-md">
          <div className="border-b border-zinc-900 pb-2 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-black text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-amber-500" />
                Registrar Caja
              </h3>
              <p className="text-[10px] text-zinc-500 mt-1">
                Añade bóvedas corporativas de tesorería para girar créditos.
              </p>
            </div>
            <Activity className="w-4 h-4 text-emerald-450 animate-pulse" />
          </div>

          <form onSubmit={handleCreateCaja} className="space-y-3.5 text-xs">
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-zinc-400 uppercase">
                Nombre / Alias de la Caja
              </label>
              <input
                type="text"
                required
                value={newCajaName}
                onChange={(e) => setNewCajaName(e.target.value)}
                placeholder="Ej. Bóveda Central Lima, Caja Norte Chiclayo"
                className="p-3 bg-black border border-zinc-850 rounded-xl focus:border-amber-400 text-white focus:outline-none transition-all placeholder:text-zinc-650"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-zinc-400 uppercase">
                Divisa / Moneda Operacional
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewCajaCurrency("SOL")}
                  className={`py-2 px-3 text-[10px] font-black tracking-wide uppercase rounded-xl border transition-all cursor-pointer ${
                    newCajaCurrency === "SOL"
                      ? "border-amber-400 text-amber-400 bg-amber-500/10"
                      : "border-zinc-850 text-zinc-400 hover:bg-zinc-905"
                  }`}
                >
                  Soles (S/.)
                </button>
                <button
                  type="button"
                  onClick={() => setNewCajaCurrency("USD")}
                  className={`py-2 px-3 text-[10px] font-black tracking-wide uppercase rounded-xl border transition-all cursor-pointer ${
                    newCajaCurrency === "USD"
                      ? "border-teal-400 text-teal-400 bg-teal-500/10"
                      : "border-zinc-850 text-zinc-400 hover:bg-zinc-905"
                  }`}
                >
                  Dólares ($)
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-zinc-400 uppercase">
                Capital Líquido Inicial
              </label>
              <input
                type="number"
                value={newCajaBalance}
                onChange={(e) => setNewCajaBalance(e.target.value)}
                placeholder="Ej. 15000"
                className="p-3 bg-black border border-zinc-850 rounded-xl focus:border-amber-400 text-white focus:outline-none font-mono transition-all placeholder:text-zinc-650"
              />
            </div>

            <button
              type="submit"
              className="w-full mt-4 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 border border-white/5 text-black font-black uppercase text-[10px] tracking-wider rounded-xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Crear Caja de Operaciones
            </button>
          </form>
        </div>
      </div>

      {/* Right side: Boxes table list & highlights */}
      <div className="lg:col-span-2 space-y-6">
        {/* Statistics highlights bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 animate-fade-in">
          <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-2xl flex flex-col justify-between">
            <span className="text-[8px] font-bold text-zinc-500 uppercase flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-400" />
              Total Soles Disponibles
            </span>
            <strong className="text-sm font-black text-white font-mono mt-1">
              S/.{" "}
              {cajas
                .filter((c) => c.status === "Activa" && c.currency === "SOL")
                .reduce((acc, c) => acc + (c.balance || 0), 0)
                .toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}
            </strong>
          </div>

          <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-2xl flex flex-col justify-between">
            <span className="text-[8px] font-bold text-zinc-500 uppercase flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-teal-400" />
              Total USD Disponibles
            </span>
            <strong className="text-sm font-black text-teal-400 font-mono mt-1">
              ${" "}
              {cajas
                .filter((c) => c.status === "Activa" && c.currency === "USD")
                .reduce((acc, c) => acc + (c.balance || 0), 0)
                .toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}{" "}
              USD
            </strong>
          </div>

          <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-2xl flex flex-col justify-between">
            <span className="text-[8px] font-bold text-zinc-500 uppercase flex items-center gap-1">
              <Building2 className="w-3 h-3 text-amber-500" />
              Bóvedas Activas
            </span>
            <strong className="text-sm font-black text-amber-400 font-mono mt-1">
              {cajas.filter((c) => c.status === "Activa").length} Cajas Conectadas
            </strong>
          </div>
        </div>

        {/* Core Ledgers Panel */}
        <div className="p-5 bg-zinc-950 border border-zinc-900 rounded-3xl shadow-sm text-left">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-zinc-900 pb-3 mb-4">
            <div>
              <h3 className="font-display font-black text-xs uppercase tracking-wide text-white">
                Bóvedas de Tesorería Activas (Tiempo Real)
              </h3>
              <p className="text-[9px] text-zinc-500 mt-0.5">
                Operaciones exclusivas de fondeo rápido regulatorio y arqueo para balances SBS.
              </p>
            </div>
            {loading && (
              <span className="text-[8px] font-mono font-bold text-amber-400 uppercase flex items-center gap-1 mt-2 sm:mt-0 animate-pulse bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Sincronizando...
              </span>
            )}
          </div>

          {cajas.length === 0 ? (
            <div className="p-8 text-center bg-zinc-905 border border-zinc-850 rounded-2xl">
              <PiggyBank className="w-8 h-8 text-zinc-650 mx-auto mb-2" />
              <p className="text-xs font-bold text-zinc-400 uppercase">Sin Cajas Activas</p>
              <p className="text-[10px] text-zinc-600 mt-1">
                La base de datos real se encuentra vacía. Regístrese una caja en el panel lateral para iniciar.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse select-none whitespace-nowrap">
                <thead>
                  <tr className="border-b border-zinc-900 text-[8.5px] uppercase text-zinc-400 font-bold font-mono">
                    <th className="py-2.5">Indicador / Nombre</th>
                    <th>Estado</th>
                    <th>Moneda</th>
                    <th>Saldo en Sistema</th>
                    <th className="text-right">Operaciones de Caja</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900 text-xs text-white">
                  {cajas.map((c) => (
                    <tr key={c.id} className="hover:bg-zinc-900/10 transition-all">
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-2">
                          <div className={`p-1.5 rounded-lg border ${c.currency === "SOL" ? "bg-amber-500/5 border-amber-500/10 text-amber-500" : "bg-teal-500/5 border-teal-500/10 text-teal-550"}`}>
                            <Building2 className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <span className="font-bold text-white block">{c.name}</span>
                            <span className="text-[8px] text-zinc-550 font-mono uppercase block">ID: {c.id.slice(0, 12)}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(c)}
                          className={`px-2 py-0.5 text-[8px] font-mono font-bold uppercase rounded border transition-colors cursor-pointer ${
                            c.status === "Activa"
                              ? "border-emerald-500/20 text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/20"
                              : "border-rose-500/20 text-rose-450 bg-rose-500/5 hover:bg-rose-500/20"
                          }`}
                        >
                          {c.status}
                        </button>
                      </td>
                      <td className="font-mono text-zinc-400">{c.currency}</td>
                      <td className="font-mono font-black text-white text-sm pr-4">
                        {c.currency === "SOL" ? "S/. " : "$ "}
                        {c.balance.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenFondeo(c)}
                            className="px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold uppercase text-[9px] tracking-wider rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Coins className="w-3 h-3" />
                            Fondeo Rápido
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenArqueo(c)}
                            className="px-2.5 py-1.5 bg-zinc-800 border border-zinc-700 hover:border-zinc-550 hover:bg-zinc-700/60 text-zinc-200 font-bold uppercase text-[9px] tracking-wider rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Scale className="w-3 h-3" />
                            Arqueo de Caja
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Tab of historical balances or audits */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Recent movements */}
          <div className="p-4 bg-zinc-950 hover:bg-zinc-950/90 border border-zinc-900 rounded-2xl flex flex-col text-left">
            <h4 className="text-[10px] uppercase font-black tracking-widest text-[#a3e635] flex items-center gap-1.5 mb-3">
              <History className="w-4 h-4 text-lime-400" />
              Movimientos Recientes
            </h4>
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1 text-[11px] scrollbar-hidden">
              {movimientos.slice(0, 8).map((m) => (
                <div key={m.id} className="p-2 border border-white/5 rounded-xl bg-zinc-905 flex justify-between items-center">
                  <div>
                    <span className="font-bold text-white block">{m.concept}</span>
                    <span className="text-[8px] text-zinc-550 block font-mono">ID: {m.cajaName}</span>
                  </div>
                  <div className="text-right">
                    <span className={`font-mono font-black text-xs block ${m.type === "INGRESO" || m.type === "INGRESÓ" ? "text-emerald-400" : "text-rose-400"}`}>
                      {m.type === "INGRESO" || m.type === "INGRESÓ" ? "+" : "-"} {m.currency === "SOL" ? "S/. " : "$"}
                      {m.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              ))}
              {movimientos.length === 0 && (
                <p className="text-[10px] text-zinc-500 italic text-center py-4">No se registran movimientos.</p>
              )}
            </div>
          </div>

          {/* Recent audits */}
          <div className="p-4 bg-zinc-950 hover:bg-zinc-950/90 border border-zinc-900 rounded-2xl flex flex-col text-left">
            <h4 className="text-[10px] uppercase font-black tracking-widest text-amber-500 flex items-center gap-1.5 mb-3">
              <Scale className="w-4 h-4 text-amber-500" />
              Historial de Arqueos SBS
            </h4>
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1 text-[11px] scrollbar-hidden">
              {arqueos.slice(0, 8).map((a) => (
                <div key={a.id} className="p-2 border border-white/5 rounded-xl bg-zinc-905">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-white uppercase text-[9px]">{a.cajaName}</span>
                    <span className="text-[8px] text-zinc-550 font-mono">{a.date}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[9px] text-zinc-400 font-mono mb-1">
                    <div>
                      <span>Esperado:</span>
                      <strong className="block text-zinc-300">{a.currency === "SOL" ? "S/." : "$"} {a.expectedBalance.toLocaleString()}</strong>
                    </div>
                    <div>
                      <span>Físico:</span>
                      <strong className="block text-zinc-200">{a.currency === "SOL" ? "S/." : "$"} {a.realBalance.toLocaleString()}</strong>
                    </div>
                    <div>
                      <span>Discrepancia:</span>
                      <strong className={`block font-black ${a.discrepancy === 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {a.discrepancy > 0 ? "+" : ""}{a.discrepancy.toLocaleString()}
                      </strong>
                    </div>
                  </div>
                  {a.notes && <p className="text-[8px] text-zinc-500 italic bg-black/50 p-1 rounded">Nota: {a.notes}</p>}
                </div>
              ))}
              {arqueos.length === 0 && (
                <p className="text-[10px] text-zinc-500 italic text-center py-4">No se registran auditorías de arqueo.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* FONDEO MODAL */}
      {isFondeoOpen && fondeoCaja && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-scale-up text-left">
            <div className="p-4 border-b border-zinc-900 flex justify-between items-center">
              <span className="text-[10px] uppercase font-black tracking-widest text-emerald-400 flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-emerald-500 animate-pulse" />
                Fondeo Rápido de Bóveda
              </span>
              <button
                type="button"
                onClick={() => setIsFondeoOpen(false)}
                className="w-7 h-7 bg-zinc-900 border border-white/5 text-zinc-400 rounded-full flex items-center justify-center hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-zinc-905 p-3.5 border border-white/5 rounded-2xl flex justify-between items-center">
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold">Caja a Fondear</span>
                  <strong className="text-white text-xs">{fondeoCaja.name}</strong>
                </div>
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold text-right font-mono">Saldo Actual</span>
                  <strong className="text-emerald-400 text-xs block text-right font-mono">
                    {fondeoCaja.currency === "SOL" ? "S/. " : "$ "}
                    {fondeoCaja.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>

              <div className="flex flex-col gap-1 text-xs">
                <label className="text-[9px] font-bold text-zinc-400 uppercase">Monto a Inyectar ({fondeoCaja.currency === "SOL" ? "S/." : "$"})</label>
                <input
                  type="number"
                  required
                  autoFocus
                  placeholder="Ej. 10000"
                  value={fondeoAmount}
                  onChange={(e) => setFondeoAmount(e.target.value)}
                  className="p-3 bg-black border border-zinc-850 rounded-xl focus:border-emerald-450 text-white font-mono focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1 text-xs">
                <label className="text-[9px] font-bold text-zinc-400 uppercase">Concepto / Detalle de Inyección</label>
                <input
                  type="text"
                  placeholder="Ej. Fondeo operacional diario"
                  value={fondeoConcept}
                  onChange={(e) => setFondeoConcept(e.target.value)}
                  className="p-3 bg-black border border-zinc-850 rounded-xl focus:border-emerald-450 text-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={isFondeoSaving}
                onClick={handleExecuteFondeo}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-404 text-black font-black uppercase text-[10px] tracking-wide rounded-xl cursor-pointer disabled:opacity-40 transition-all flex items-center justify-center gap-1.5"
              >
                {isFondeoSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Procesando Fondeo...
                  </>
                ) : (
                  <>Inyectar Capital Liquidar 💰</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ARQUEO MODAL */}
      {isArqueoOpen && arqueoCaja && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-scale-up text-left">
            <div className="p-4 border-b border-zinc-900 flex justify-between items-center">
              <span className="text-[10px] uppercase font-black tracking-widest text-amber-500 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-amber-500" />
                Arqueo de Auditoría Física (SBS)
              </span>
              <button
                type="button"
                onClick={() => setIsArqueoOpen(false)}
                className="w-7 h-7 bg-zinc-900 border border-white/5 text-zinc-400 rounded-full flex items-center justify-center hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-zinc-905 p-3.5 border border-white/5 rounded-2xl flex justify-between items-center">
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold">Caja Ajustable</span>
                  <strong className="text-white text-xs">{arqueoCaja.name}</strong>
                </div>
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold text-right font-mono">Saldo Sistémico</span>
                  <strong className="text-white text-xs block text-right font-mono">
                    {arqueoCaja.currency === "SOL" ? "S/. " : "$ "}
                    {arqueoCaja.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>

              <div className="flex flex-col gap-1 text-xs">
                <label className="text-[9px] font-bold text-zinc-400 uppercase">Dinero Físico Contado Reales ({arqueoCaja.currency === "SOL" ? "S/." : "$"})</label>
                <input
                  type="number"
                  required
                  autoFocus
                  placeholder="Ej. 14850"
                  value={arqueoRealBalance}
                  onChange={(e) => setArqueoRealBalance(e.target.value)}
                  className="p-3 bg-black border border-zinc-850 rounded-xl focus:border-amber-455 text-white font-mono focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1 text-xs">
                <label className="text-[9px] font-bold text-zinc-400 uppercase">Observación / Notas de Auditoría</label>
                <textarea
                  placeholder="Ej. Sencillo verificado"
                  rows={2}
                  value={arqueoNotes}
                  onChange={(e) => setArqueoNotes(e.target.value)}
                  className="p-3 bg-black border border-zinc-850 rounded-xl focus:border-amber-455 text-white focus:outline-none resize-none"
                />
              </div>

              {arqueoRealBalance && !isNaN(parseFloat(arqueoRealBalance)) && (
                <div className={`p-3 border rounded-xl text-center font-mono text-[10px] ${
                  parseFloat(arqueoRealBalance) - (arqueoCaja.balance || 0) === 0
                    ? "border-emerald-500/20 text-emerald-400 bg-emerald-500/5"
                    : "border-rose-500/20 text-rose-400 bg-rose-500/5"
                }`}>
                  Discrepancia contable calculada:{" "}
                  <strong>
                    {parseFloat(arqueoRealBalance) - (arqueoCaja.balance || 0) > 0 ? "+" : ""}
                    {(parseFloat(arqueoRealBalance) - (arqueoCaja.balance || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              )}

              <button
                type="button"
                disabled={isArqueoSaving}
                onClick={handleExecuteArqueo}
                className="w-full py-3 bg-amber-500 hover:bg-amber-404 text-black font-black uppercase text-[10px] tracking-wide rounded-xl cursor-pointer disabled:opacity-40 transition-all flex items-center justify-center gap-1.5"
              >
                {isArqueoSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Auditando Caja...
                  </>
                ) : (
                  <>Guardar Arqueo y Conciliar Saldo ⚖️</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
