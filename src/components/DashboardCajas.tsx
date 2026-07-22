import React, { useState, useEffect, useMemo } from "react";
import {
  Building2,
  Coins,
  History,
  Activity,
  Plus,
  RefreshCw,
  TrendingUp,
  PiggyBank,
  Scale,
  X,
  ArrowDownCircle,
  Filter,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Eye,
  ChevronRight,
} from "lucide-react";
import { db } from "../lib/firebase";
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";

/* ─── Types ─────────────────────────────────────────── */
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

/* ─── Helpers ───────────────────────────────────────── */
const fmtMoney = (n: number) =>
  n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sym = (c: string) => (c === "SOL" ? "S/." : "$");
const isIngreso = (t: string) => t === "INGRESO" || t === "INGRESÓ" || t === "DEVOLUCIÓN";

/* ─── Component ─────────────────────────────────────── */
export default function DashboardCajas({ onAddNotification }: DashboardCajasProps) {
  /* ── Data states ── */
  const [cajas, setCajas] = useState<Caja[]>([]);
  const [movimientos, setMovimientos] = useState<CajaMovimiento[]>([]);
  const [arqueos, setArqueos] = useState<CajaArqueo[]>([]);
  const [loading, setLoading] = useState(true);

  /* ── Create Caja modal ── */
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCurrency, setNewCurrency] = useState<"SOL" | "USD">("SOL");
  const [newBalance, setNewBalance] = useState("");

  /* ── Fondeo modal ── */
  const [isFondeoOpen, setIsFondeoOpen] = useState(false);
  const [fondeoCaja, setFondeoCaja] = useState<Caja | null>(null);
  const [fondeoAmount, setFondeoAmount] = useState("");
  const [fondeoConcept, setFondeoConcept] = useState("");
  const [isFondeoSaving, setIsFondeoSaving] = useState(false);

  /* ── Gasto (Egreso) modal ── */
  const [isGastoOpen, setIsGastoOpen] = useState(false);
  const [gastoCaja, setGastoCaja] = useState<Caja | null>(null);
  const [gastoAmount, setGastoAmount] = useState("");
  const [gastoConcept, setGastoConcept] = useState("");
  const [gastoDetails, setGastoDetails] = useState("");
  const [isGastoSaving, setIsGastoSaving] = useState(false);

  /* ── Arqueo modal ── */
  const [isArqueoOpen, setIsArqueoOpen] = useState(false);
  const [arqueoCaja, setArqueoCaja] = useState<Caja | null>(null);
  const [arqueoRealBalance, setArqueoRealBalance] = useState("");
  const [arqueoNotes, setArqueoNotes] = useState("");
  const [isArqueoSaving, setIsArqueoSaving] = useState(false);

  /* ── Historial filter ── */
  const [histFilter, setHistFilter] = useState("all");

  /* ── Detail modal ── */
  const [detailCaja, setDetailCaja] = useState<Caja | null>(null);
  const [detailTab, setDetailTab] = useState<"movimientos" | "arqueos">("movimientos");

  /* ═══════════════════════════════════════════════════
     Firebase subscriptions
     ═══════════════════════════════════════════════════ */
  useEffect(() => {
    setLoading(true);

    const unsubCajas = onSnapshot(
      collection(db, "cajas"),
      (snap) => {
        const list: Caja[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as Caja));
        setCajas(list.filter((c) => c.status !== "Eliminada"));
        setLoading(false);
      },
      (err) => console.error("Error loading cajas:", err)
    );

    const unsubMov = onSnapshot(
      collection(db, "caja_movimientos"),
      (snap) => {
        const list: CajaMovimiento[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as CajaMovimiento));
        list.sort((a, b) => b.timestamp - a.timestamp);
        setMovimientos(list);
      },
      (err) => console.error("Error loading movements:", err)
    );

    const unsubArq = onSnapshot(
      collection(db, "caja_arqueos"),
      (snap) => {
        const list: CajaArqueo[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as CajaArqueo));
        list.sort((a, b) => b.timestamp - a.timestamp);
        setArqueos(list);
      },
      (err) => console.error("Error loading audits:", err)
    );

    return () => { unsubCajas(); unsubMov(); unsubArq(); };
  }, []);

  /* ═══════════════════════════════════════════════════
     Computed values
     ═══════════════════════════════════════════════════ */
  const totalSoles = useMemo(
    () => cajas.filter((c) => c.status === "Activa" && c.currency === "SOL").reduce((s, c) => s + (c.balance || 0), 0),
    [cajas]
  );
  const totalUsd = useMemo(
    () => cajas.filter((c) => c.status === "Activa" && c.currency === "USD").reduce((s, c) => s + (c.balance || 0), 0),
    [cajas]
  );
  const activeCajas = cajas.filter((c) => c.status === "Activa").length;

  const filteredMov = useMemo(
    () => (histFilter === "all" ? movimientos : movimientos.filter((m) => m.cajaId === histFilter)),
    [movimientos, histFilter]
  );
  const filteredArq = useMemo(
    () => (histFilter === "all" ? arqueos : arqueos.filter((a) => a.cajaId === histFilter)),
    [arqueos, histFilter]
  );

  /* ═══════════════════════════════════════════════════
     Handlers
     ═══════════════════════════════════════════════════ */

  // ── Create Caja ──
  const handleCreateCaja = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) { alert("Ingrese un nombre para la bóveda."); return; }
    const amt = parseFloat(newBalance) || 0;
    const id = `caja-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
    try {
      await setDoc(doc(db, "cajas", id), {
        id, name: newName.trim(), currency: newCurrency, balance: amt, realBalance: amt,
        status: "Activa", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      });
      if (amt > 0) {
        await setDoc(doc(db, "caja_movimientos", `mov-init-${Date.now()}`), {
          id: `mov-init-${Date.now()}`, cajaId: id, cajaName: newName.trim(), currency: newCurrency,
          type: "INGRESO", amount: amt, concept: "Capital Inicial",
          details: `Inyección inicial al crear la bóveda "${newName.trim()}".`, timestamp: Date.now(),
        });
      }
      setNewName(""); setNewBalance(""); setIsCreateOpen(false);
      onAddNotification?.("BÓVEDA CREADA ✅", `Se registró "${newName.trim()}" con ${sym(newCurrency)} ${fmtMoney(amt)}.`, "aprobada");
    } catch (err: any) {
      console.error(err); alert("Error: " + err.message);
    }
  };

  // ── Toggle Status ──
  const handleToggleStatus = async (caja: Caja) => {
    const next = caja.status === "Activa" ? "Inactiva" : "Activa";
    try {
      await updateDoc(doc(db, "cajas", caja.id), { status: next, updatedAt: new Date().toISOString() });
      onAddNotification?.(`Caja ${next}`, `"${caja.name}" marcada como ${next}.`, "revision");
    } catch (err) { console.error(err); }
  };

  // ── Fondeo ──
  const openFondeo = (c: Caja) => { setFondeoCaja(c); setFondeoAmount(""); setFondeoConcept("Fondeo de Capital"); setIsFondeoOpen(true); };
  const execFondeo = async () => {
    if (!fondeoCaja) return;
    const amt = parseFloat(fondeoAmount);
    if (isNaN(amt) || amt <= 0) { alert("Monto inválido."); return; }
    setIsFondeoSaving(true);
    try {
      const oldBal = fondeoCaja.balance || 0;
      const newBal = oldBal + amt;
      await updateDoc(doc(db, "cajas", fondeoCaja.id), { balance: newBal, realBalance: newBal, updatedAt: new Date().toISOString() });
      await setDoc(doc(db, "caja_movimientos", `mov-fond-${Date.now()}-${Math.floor(Math.random() * 9000)}`), {
        id: `mov-fond-${Date.now()}`, cajaId: fondeoCaja.id, cajaName: fondeoCaja.name, currency: fondeoCaja.currency,
        type: "INGRESO", amount: amt, concept: fondeoConcept.trim() || "Fondeo rápido",
        details: `Saldo: ${sym(fondeoCaja.currency)} ${fmtMoney(oldBal)} → ${sym(fondeoCaja.currency)} ${fmtMoney(newBal)}`, timestamp: Date.now(),
      });
      onAddNotification?.("FONDEO PROCESADO 💰", `+${sym(fondeoCaja.currency)} ${fmtMoney(amt)} en "${fondeoCaja.name}".`, "aprobada");
      setIsFondeoOpen(false); setFondeoCaja(null);
    } catch (err: any) { console.error(err); alert("Error: " + err.message); }
    finally { setIsFondeoSaving(false); }
  };

  // ── Gasto (Egreso) ── NEW
  const openGasto = (c: Caja) => { setGastoCaja(c); setGastoAmount(""); setGastoConcept(""); setGastoDetails(""); setIsGastoOpen(true); };
  const execGasto = async () => {
    if (!gastoCaja) return;
    const amt = parseFloat(gastoAmount);
    if (isNaN(amt) || amt <= 0) { alert("Monto inválido."); return; }
    if (!gastoConcept.trim()) { alert("Ingrese un concepto para el gasto."); return; }
    if (amt > (gastoCaja.balance || 0)) { alert("Fondos insuficientes en esta caja."); return; }
    setIsGastoSaving(true);
    try {
      const oldBal = gastoCaja.balance || 0;
      const newBal = oldBal - amt;
      await updateDoc(doc(db, "cajas", gastoCaja.id), { balance: newBal, realBalance: newBal, updatedAt: new Date().toISOString() });
      await setDoc(doc(db, "caja_movimientos", `mov-gasto-${Date.now()}-${Math.floor(Math.random() * 9000)}`), {
        id: `mov-gasto-${Date.now()}`, cajaId: gastoCaja.id, cajaName: gastoCaja.name, currency: gastoCaja.currency,
        type: "EGRESO", amount: amt, concept: gastoConcept.trim(),
        details: gastoDetails.trim() || `Egreso registrado. Saldo: ${sym(gastoCaja.currency)} ${fmtMoney(oldBal)} → ${sym(gastoCaja.currency)} ${fmtMoney(newBal)}`,
        timestamp: Date.now(),
      });
      onAddNotification?.("GASTO REGISTRADO 📤", `-${sym(gastoCaja.currency)} ${fmtMoney(amt)} de "${gastoCaja.name}": ${gastoConcept.trim()}`, "rechazada");
      setIsGastoOpen(false); setGastoCaja(null);
    } catch (err: any) { console.error(err); alert("Error: " + err.message); }
    finally { setIsGastoSaving(false); }
  };

  // ── Arqueo ──
  const openArqueo = (c: Caja) => { setArqueoCaja(c); setArqueoRealBalance(""); setArqueoNotes(""); setIsArqueoOpen(true); };
  const execArqueo = async () => {
    if (!arqueoCaja) return;
    const realVal = parseFloat(arqueoRealBalance);
    if (isNaN(realVal) || realVal < 0) { alert("Monto físico inválido."); return; }
    setIsArqueoSaving(true);
    try {
      const expected = arqueoCaja.balance || 0;
      const disc = realVal - expected;
      const arqId = `arq-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      await setDoc(doc(db, "caja_arqueos", arqId), {
        id: arqId, cajaId: arqueoCaja.id, cajaName: arqueoCaja.name, currency: arqueoCaja.currency,
        expectedBalance: expected, realBalance: realVal, discrepancy: disc,
        notes: arqueoNotes.trim() || "Conciliación física.", timestamp: Date.now(),
        date: new Date().toLocaleDateString("es-PE") + " " + new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }),
        auditorEmail: "prestakashwk@gmail.com", auditorName: "Administrador WK Pro",
      });
      await updateDoc(doc(db, "cajas", arqueoCaja.id), { balance: realVal, realBalance: realVal, updatedAt: new Date().toISOString() });
      if (disc !== 0) {
        await setDoc(doc(db, "caja_movimientos", `mov-arq-adj-${arqId}`), {
          id: `mov-arq-adj-${arqId}`, cajaId: arqueoCaja.id, cajaName: arqueoCaja.name, currency: arqueoCaja.currency,
          type: disc > 0 ? "INGRESO" : "EGRESO", amount: Math.abs(disc), concept: "Ajuste por Arqueo",
          details: `Físico: ${sym(arqueoCaja.currency)} ${fmtMoney(realVal)} vs Sistema: ${sym(arqueoCaja.currency)} ${fmtMoney(expected)}. Desviación: ${disc > 0 ? "+" : ""}${fmtMoney(disc)}`,
          timestamp: Date.now(),
        });
      }
      onAddNotification?.("ARQUEO CONCILIADO ⚖️", `"${arqueoCaja.name}" — Desvío: ${disc === 0 ? "0 (perfecto)" : `${disc > 0 ? "+" : ""}${fmtMoney(disc)}`}`, disc === 0 ? "aprobada" : "rechazada");
      setIsArqueoOpen(false); setArqueoCaja(null);
    } catch (err: any) { console.error(err); alert("Error: " + err.message); }
    finally { setIsArqueoSaving(false); }
  };

  /* ═══════════════════════════════════════════════════
     Derived: mini-historial per caja (last 3 movements)
     ═══════════════════════════════════════════════════ */
  const movsByCaja = useMemo(() => {
    const map: Record<string, CajaMovimiento[]> = {};
    movimientos.forEach((m) => {
      if (!map[m.cajaId]) map[m.cajaId] = [];
      if (map[m.cajaId].length < 3) map[m.cajaId].push(m);
    });
    return map;
  }, [movimientos]);

  /* Derived: ALL movements & arqueos for the detail modal */
  const detailMovs = useMemo(
    () => (detailCaja ? movimientos.filter((m) => m.cajaId === detailCaja.id) : []),
    [movimientos, detailCaja]
  );
  const detailArqs = useMemo(
    () => (detailCaja ? arqueos.filter((a) => a.cajaId === detailCaja.id) : []),
    [arqueos, detailCaja]
  );
  const detailIngresos = useMemo(
    () => detailMovs.filter((m) => isIngreso(m.type)).reduce((s, m) => s + m.amount, 0),
    [detailMovs]
  );
  const detailEgresos = useMemo(
    () => detailMovs.filter((m) => !isIngreso(m.type)).reduce((s, m) => s + m.amount, 0),
    [detailMovs]
  );

  const openDetail = (c: Caja) => { setDetailCaja(c); setDetailTab("movimientos"); };

  /* ═══════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════ */
  return (
    <div id="dashboard_cajas" className="flex flex-col gap-6 font-sans pb-10">

      {/* ─── HEADER ─── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl font-black text-white uppercase flex items-center gap-2">
            <Building2 className="w-5 h-5 text-amber-500" />
            Bóvedas y Cajas
            {loading && <RefreshCw className="w-4 h-4 text-amber-400 animate-spin ml-1" />}
          </h2>
          <p className="text-xs text-zinc-500 mt-1">Gestiona saldos, fondeos, gastos y conciliaciones de tus cajas operativas.</p>
        </div>
        <button type="button" onClick={() => setIsCreateOpen(true)}
          className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 text-black font-black uppercase text-[11px] tracking-wider rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer">
          <Plus className="w-4 h-4" /> Nueva Bóveda
        </button>
      </div>

      {/* ─── STATS BAR ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: "Total Soles", value: `S/. ${fmtMoney(totalSoles)}`, icon: <Wallet className="w-4 h-4" />, color: "text-amber-500", border: "border-amber-500/20", bg: "bg-amber-500/5" },
          { label: "Total Dólares", value: `$ ${fmtMoney(totalUsd)}`, icon: <TrendingUp className="w-4 h-4" />, color: "text-teal-400", border: "border-teal-500/20", bg: "bg-teal-500/5" },
          { label: "Cajas Conectadas", value: `${activeCajas} activas`, icon: <Activity className="w-4 h-4 animate-pulse" />, color: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5" },
        ].map((s, i) => (
          <div key={i} className={`p-4 rounded-2xl border ${s.border} ${s.bg} flex items-center gap-3`}>
            <div className={`p-2 rounded-xl bg-black/40 ${s.color}`}>{s.icon}</div>
            <div>
              <span className="text-[9px] font-bold text-zinc-500 uppercase block">{s.label}</span>
              <strong className={`text-lg font-black font-mono ${s.color}`}>{s.value}</strong>
            </div>
          </div>
        ))}
      </div>

      {/* ─── CAJA CARDS (Single unified grid) ─── */}
      {cajas.length === 0 ? (
        <div className="p-12 text-center bg-zinc-950/50 border border-zinc-900 rounded-3xl">
          <PiggyBank className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
          <p className="text-sm font-bold text-zinc-400 uppercase">Sin Cajas Activas</p>
          <p className="text-xs text-zinc-600 mt-2">Haz clic en "Nueva Bóveda" para registrar una.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {cajas.map((c) => (
            <div key={c.id} className="bg-zinc-950 border border-zinc-900 rounded-3xl flex flex-col relative group transition-all hover:border-zinc-700 hover:shadow-lg overflow-hidden cursor-pointer" onClick={() => openDetail(c)}>

              {/* Card header */}
              <div className="p-5 pb-0">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-2xl border ${c.currency === "SOL" ? "bg-amber-500/10 border-amber-500/20 text-amber-500" : "bg-teal-500/10 border-teal-500/20 text-teal-400"}`}>
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="font-black text-white block text-sm">{c.name}</span>
                      <span className="text-[9px] text-zinc-500 font-mono uppercase">Moneda: {c.currency}</span>
                    </div>
                  </div>
                  <button type="button" onClick={() => handleToggleStatus(c)}
                    className={`px-2.5 py-1 text-[9px] font-mono font-bold uppercase rounded-lg border transition-all cursor-pointer ${
                      c.status === "Activa"
                        ? "border-emerald-500/20 text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20"
                        : "border-rose-500/20 text-rose-400 bg-rose-500/10 hover:bg-rose-500/20"
                    }`}>
                    {c.status}
                  </button>
                </div>

                {/* Balance */}
                <div className="mb-5">
                  <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Saldo Líquido</span>
                  <div className="text-3xl font-black font-mono text-white mt-1">
                    {sym(c.currency)} {fmtMoney(c.balance)}
                  </div>
                </div>
              </div>

              {/* Action bar */}
              <div className="grid grid-cols-3 gap-px bg-zinc-900 border-t border-zinc-900">
                <button type="button" onClick={(e) => { e.stopPropagation(); openFondeo(c); }}
                  className="py-3 bg-zinc-950 hover:bg-emerald-500/10 text-zinc-400 hover:text-emerald-400 font-bold uppercase text-[9px] tracking-wider transition-all flex flex-col items-center gap-1 cursor-pointer">
                  <ArrowDownCircle className="w-4 h-4" />
                  Fondeo
                </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); openGasto(c); }}
                  className="py-3 bg-zinc-950 hover:bg-rose-500/10 text-zinc-400 hover:text-rose-400 font-bold uppercase text-[9px] tracking-wider transition-all flex flex-col items-center gap-1 cursor-pointer">
                  <ArrowUpRight className="w-4 h-4" />
                  Gasto
                </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); openArqueo(c); }}
                  className="py-3 bg-zinc-950 hover:bg-amber-500/10 text-zinc-400 hover:text-amber-400 font-bold uppercase text-[9px] tracking-wider transition-all flex flex-col items-center gap-1 cursor-pointer">
                  <Scale className="w-4 h-4" />
                  Arqueo
                </button>
              </div>

              {/* "Ver detalle" hint */}
              <div className="px-4 py-2 bg-zinc-900/40 border-t border-zinc-900/50 flex items-center justify-center gap-1.5 text-[9px] text-zinc-500 group-hover:text-amber-400 transition-colors">
                <Eye className="w-3 h-3" /> Clic para ver detalle completo <ChevronRight className="w-3 h-3" />
              </div>

              {/* Mini-historial (last 3 movements of this caja) */}
              {(movsByCaja[c.id]?.length ?? 0) > 0 && (
                <div className="px-4 py-3 border-t border-zinc-900/50 bg-black/30">
                  <span className="text-[8px] font-bold text-zinc-600 uppercase tracking-widest mb-2 block">Últimos movimientos</span>
                  <div className="space-y-1.5">
                    {movsByCaja[c.id]?.map((m) => (
                      <div key={m.id} className="flex justify-between items-center text-[10px]">
                        <span className="text-zinc-400 truncate max-w-[60%]">{m.concept}</span>
                        <span className={`font-mono font-bold ${isIngreso(m.type) ? "text-emerald-400" : "text-rose-400"}`}>
                          {isIngreso(m.type) ? "+" : "-"}{sym(m.currency)} {fmtMoney(m.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ─── HISTORIAL SECTION ─── */}
      <div>
        {/* Filter bar */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-black text-zinc-300 uppercase tracking-wide flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-400" />
            Historial de Operaciones
          </h3>
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-zinc-500" />
            <select value={histFilter} onChange={(e) => setHistFilter(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 text-zinc-300 text-[10px] font-bold uppercase rounded-lg px-3 py-1.5 focus:outline-none focus:border-amber-500 cursor-pointer">
              <option value="all">Todas las cajas</option>
              {cajas.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Movimientos */}
          <div className="p-5 bg-zinc-950/70 border border-zinc-900 rounded-3xl backdrop-blur-sm">
            <h4 className="text-[11px] uppercase font-black tracking-widest text-emerald-400 flex items-center gap-2 mb-4">
              <Coins className="w-4 h-4" />
              Movimientos Operativos
            </h4>
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 scrollbar-hidden">
              {filteredMov.length === 0 ? (
                <p className="text-[11px] text-zinc-500 italic text-center py-8">No hay movimientos{histFilter !== "all" ? " para esta caja" : ""}.</p>
              ) : (
                filteredMov.slice(0, 15).map((m) => (
                  <div key={m.id} className="p-3 bg-zinc-900/50 border border-zinc-800/50 rounded-2xl flex justify-between items-center transition-all hover:bg-zinc-900">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`p-1.5 rounded-lg ${isIngreso(m.type) ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                        {isIngreso(m.type) ? <ArrowDownRight className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-white text-xs block truncate">{m.concept}</span>
                        <span className="text-[9px] text-zinc-500 block uppercase mt-0.5">{m.cajaName}</span>
                      </div>
                    </div>
                    <span className={`font-mono font-black text-sm whitespace-nowrap ml-3 ${isIngreso(m.type) ? "text-emerald-400" : "text-rose-400"}`}>
                      {isIngreso(m.type) ? "+" : "-"} {sym(m.currency)} {fmtMoney(m.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Arqueos */}
          <div className="p-5 bg-zinc-950/70 border border-zinc-900 rounded-3xl backdrop-blur-sm">
            <h4 className="text-[11px] uppercase font-black tracking-widest text-amber-500 flex items-center gap-2 mb-4">
              <Scale className="w-4 h-4" />
              Auditorías / Arqueos
            </h4>
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 scrollbar-hidden">
              {filteredArq.length === 0 ? (
                <p className="text-[11px] text-zinc-500 italic text-center py-8">No hay arqueos{histFilter !== "all" ? " para esta caja" : ""}.</p>
              ) : (
                filteredArq.slice(0, 15).map((a) => (
                  <div key={a.id} className="p-3 bg-zinc-900/50 border border-zinc-800/50 rounded-2xl transition-all hover:bg-zinc-900">
                    <div className="flex justify-between items-center mb-2 border-b border-zinc-800/50 pb-2">
                      <span className="font-black text-white uppercase text-[10px]">{a.cajaName}</span>
                      <span className="text-[9px] text-zinc-500 font-mono bg-black/40 px-2 py-0.5 rounded-md">{a.date}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10px] text-zinc-400 font-mono">
                      <div>
                        <span className="block text-[8px] uppercase text-zinc-500 mb-0.5">Libro</span>
                        <strong className="text-zinc-300">{sym(a.currency)} {a.expectedBalance.toLocaleString()}</strong>
                      </div>
                      <div>
                        <span className="block text-[8px] uppercase text-zinc-500 mb-0.5">Físico</span>
                        <strong className="text-white">{sym(a.currency)} {a.realBalance.toLocaleString()}</strong>
                      </div>
                      <div>
                        <span className="block text-[8px] uppercase text-zinc-500 mb-0.5">Desvío</span>
                        <strong className={a.discrepancy === 0 ? "text-emerald-400" : "text-amber-400"}>
                          {a.discrepancy > 0 ? "+" : ""}{a.discrepancy.toLocaleString()}
                        </strong>
                      </div>
                    </div>
                    {a.notes && <div className="mt-2 text-[9px] text-zinc-500 italic bg-black/30 p-1.5 rounded-lg border border-white/5">✏️ {a.notes}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
         MODALS
         ═══════════════════════════════════════════════════ */}

      {/* ── CREATE CAJA MODAL ── */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setIsCreateOpen(false)}>
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl text-left" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-zinc-900 flex justify-between items-center">
              <h3 className="text-[11px] font-black text-amber-500 uppercase tracking-widest flex items-center gap-2">
                <Building2 className="w-4 h-4" /> Registrar Bóveda
              </h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-zinc-500 hover:text-white transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCaja} className="p-6 space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Nombre</label>
                <input type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ej. Bóveda Central"
                  className="p-3 bg-black border border-zinc-800 rounded-xl focus:border-amber-500 text-white focus:outline-none text-sm" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Moneda</label>
                <div className="grid grid-cols-2 gap-3">
                  {(["SOL", "USD"] as const).map((cur) => (
                    <button key={cur} type="button" onClick={() => setNewCurrency(cur)}
                      className={`py-2.5 px-3 text-xs font-black tracking-wide uppercase rounded-xl border transition-all cursor-pointer ${
                        newCurrency === cur
                          ? cur === "SOL" ? "border-amber-500 text-amber-500 bg-amber-500/10" : "border-teal-500 text-teal-400 bg-teal-500/10"
                          : "border-zinc-800 text-zinc-400 hover:bg-zinc-900"
                      }`}>
                      {cur === "SOL" ? "Soles (S/.)" : "Dólares ($)"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Capital Inicial</label>
                <input type="number" step="any" value={newBalance} onChange={(e) => setNewBalance(e.target.value)} placeholder="Ej. 10000"
                  className="p-3 bg-black border border-zinc-800 rounded-xl focus:border-amber-500 text-white font-mono focus:outline-none text-sm" />
              </div>
              <button type="submit"
                className="w-full mt-2 py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 text-black font-black uppercase text-[11px] tracking-wider rounded-xl transition-all shadow-md cursor-pointer">
                Crear Bóveda
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── FONDEO MODAL ── */}
      {isFondeoOpen && fondeoCaja && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setIsFondeoOpen(false)}>
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl text-left" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-zinc-900 flex justify-between items-center">
              <span className="text-[11px] uppercase font-black tracking-widest text-emerald-400 flex items-center gap-2">
                <Coins className="w-4 h-4 animate-pulse" /> Fondeo — {fondeoCaja.name}
              </span>
              <button onClick={() => setIsFondeoOpen(false)} className="text-zinc-500 hover:text-white transition-colors cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-5">
              <div className="bg-black/50 p-4 border border-zinc-800/50 rounded-2xl flex justify-between items-center">
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold mb-1">Caja</span>
                  <strong className="text-white text-sm">{fondeoCaja.name}</strong>
                </div>
                <div className="text-right">
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold mb-1 font-mono">Saldo Actual</span>
                  <strong className="text-emerald-400 text-sm block font-mono">{sym(fondeoCaja.currency)} {fmtMoney(fondeoCaja.balance)}</strong>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Monto a Inyectar</label>
                <input type="number" step="any" required autoFocus placeholder="Ej. 5000" value={fondeoAmount} onChange={(e) => setFondeoAmount(e.target.value)}
                  className="p-3 bg-black border border-zinc-800 rounded-xl focus:border-emerald-500 text-white font-mono focus:outline-none text-sm" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Concepto</label>
                <input type="text" placeholder="Ej. Fondeo diario" value={fondeoConcept} onChange={(e) => setFondeoConcept(e.target.value)}
                  className="p-3 bg-black border border-zinc-800 rounded-xl focus:border-emerald-500 text-white focus:outline-none text-sm" />
              </div>
              <button type="button" disabled={isFondeoSaving} onClick={execFondeo}
                className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-[11px] tracking-wide rounded-xl cursor-pointer disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-md">
                {isFondeoSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Inyectar Capital 💰"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── GASTO (EGRESO) MODAL ── NEW */}
      {isGastoOpen && gastoCaja && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setIsGastoOpen(false)}>
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl text-left" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-zinc-900 flex justify-between items-center">
              <span className="text-[11px] uppercase font-black tracking-widest text-rose-400 flex items-center gap-2">
                <ArrowUpRight className="w-4 h-4" /> Registrar Gasto — {gastoCaja.name}
              </span>
              <button onClick={() => setIsGastoOpen(false)} className="text-zinc-500 hover:text-white transition-colors cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-5">
              <div className="bg-black/50 p-4 border border-zinc-800/50 rounded-2xl flex justify-between items-center">
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold mb-1">Caja</span>
                  <strong className="text-white text-sm">{gastoCaja.name}</strong>
                </div>
                <div className="text-right">
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold mb-1 font-mono">Disponible</span>
                  <strong className="text-amber-400 text-sm block font-mono">{sym(gastoCaja.currency)} {fmtMoney(gastoCaja.balance)}</strong>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Monto del Gasto</label>
                <input type="number" step="any" required autoFocus placeholder="Ej. 500" value={gastoAmount} onChange={(e) => setGastoAmount(e.target.value)}
                  className="p-3 bg-black border border-zinc-800 rounded-xl focus:border-rose-500 text-white font-mono focus:outline-none text-sm" />
                {gastoAmount && parseFloat(gastoAmount) > (gastoCaja.balance || 0) && (
                  <span className="text-[9px] text-rose-400 font-bold">⚠ Excede el saldo disponible</span>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Concepto *</label>
                <input type="text" required placeholder="Ej. Pago de servicios, compra de suministros" value={gastoConcept} onChange={(e) => setGastoConcept(e.target.value)}
                  className="p-3 bg-black border border-zinc-800 rounded-xl focus:border-rose-500 text-white focus:outline-none text-sm" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Detalles (opcional)</label>
                <textarea placeholder="Notas adicionales..." rows={2} value={gastoDetails} onChange={(e) => setGastoDetails(e.target.value)}
                  className="p-3 bg-black border border-zinc-800 rounded-xl focus:border-rose-500 text-white focus:outline-none resize-none text-sm" />
              </div>
              <button type="button" disabled={isGastoSaving} onClick={execGasto}
                className="w-full py-3.5 bg-rose-500 hover:bg-rose-400 text-white font-black uppercase text-[11px] tracking-wide rounded-xl cursor-pointer disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-md">
                {isGastoSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Registrar Gasto 📤"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── ARQUEO MODAL ── */}
      {isArqueoOpen && arqueoCaja && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setIsArqueoOpen(false)}>
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl text-left" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-zinc-900 flex justify-between items-center">
              <span className="text-[11px] uppercase font-black tracking-widest text-amber-500 flex items-center gap-2">
                <Scale className="w-4 h-4" /> Arqueo — {arqueoCaja.name}
              </span>
              <button onClick={() => setIsArqueoOpen(false)} className="text-zinc-500 hover:text-white transition-colors cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-5">
              <div className="bg-black/50 p-4 border border-zinc-800/50 rounded-2xl flex justify-between items-center">
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold mb-1">Caja</span>
                  <strong className="text-white text-sm">{arqueoCaja.name}</strong>
                </div>
                <div className="text-right">
                  <span className="text-[9px] text-zinc-500 uppercase block font-bold mb-1 font-mono">Saldo Sistema</span>
                  <strong className="text-white text-sm block font-mono">{sym(arqueoCaja.currency)} {fmtMoney(arqueoCaja.balance)}</strong>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Efectivo Físico</label>
                <input type="number" step="any" required autoFocus placeholder="Ej. 14850" value={arqueoRealBalance} onChange={(e) => setArqueoRealBalance(e.target.value)}
                  className="p-3 bg-black border border-zinc-800 rounded-xl focus:border-amber-500 text-white font-mono focus:outline-none text-sm" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Observaciones</label>
                <textarea placeholder="Notas de auditoría..." rows={2} value={arqueoNotes} onChange={(e) => setArqueoNotes(e.target.value)}
                  className="p-3 bg-black border border-zinc-800 rounded-xl focus:border-amber-500 text-white focus:outline-none resize-none text-sm" />
              </div>
              {arqueoRealBalance && !isNaN(parseFloat(arqueoRealBalance)) && (() => {
                const diff = parseFloat(arqueoRealBalance) - (arqueoCaja.balance || 0);
                return (
                  <div className={`p-3 border rounded-xl text-center font-mono text-[11px] ${
                    diff === 0 ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/10" : "border-amber-500/30 text-amber-400 bg-amber-500/10"
                  }`}>
                    {diff === 0 ? "✅ Sin desviación" : `Desviación: ${diff > 0 ? "+" : ""}${fmtMoney(diff)}`}
                  </div>
                );
              })()}
              <button type="button" disabled={isArqueoSaving} onClick={execArqueo}
                className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-black font-black uppercase text-[11px] tracking-wide rounded-xl cursor-pointer disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-md">
                {isArqueoSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Conciliar y Guardar ⚖️"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
         DETAIL MODAL — Full caja view with all movements
         ══════════════════════════════════════════════════════ */}
      {detailCaja && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-start justify-center p-4 pt-8 overflow-y-auto" onClick={() => setDetailCaja(null)}>
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl text-left mb-8" onClick={(e) => e.stopPropagation()}>

            {/* Detail Header */}
            <div className="p-5 border-b border-zinc-900 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`p-3 rounded-2xl border ${detailCaja.currency === "SOL" ? "bg-amber-500/10 border-amber-500/20 text-amber-500" : "bg-teal-500/10 border-teal-500/20 text-teal-400"}`}>
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">{detailCaja.name}</h3>
                  <span className="text-[10px] text-zinc-500 font-mono uppercase">ID: {detailCaja.id} · {detailCaja.currency} · {detailCaja.status}</span>
                </div>
              </div>
              <button onClick={() => setDetailCaja(null)} className="text-zinc-500 hover:text-white transition-colors cursor-pointer p-1">
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Balance + Summary stats */}
            <div className="p-5 bg-black/30 border-b border-zinc-900">
              <div className="text-center mb-4">
                <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Saldo Actual</span>
                <div className="text-4xl font-black font-mono text-white mt-1">
                  {sym(detailCaja.currency)} {fmtMoney(detailCaja.balance)}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10 text-center">
                  <span className="text-[8px] font-bold text-zinc-500 uppercase block">Total Ingresos</span>
                  <strong className="text-emerald-400 font-mono text-sm">+{sym(detailCaja.currency)} {fmtMoney(detailIngresos)}</strong>
                </div>
                <div className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/10 text-center">
                  <span className="text-[8px] font-bold text-zinc-500 uppercase block">Total Egresos</span>
                  <strong className="text-rose-400 font-mono text-sm">-{sym(detailCaja.currency)} {fmtMoney(detailEgresos)}</strong>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/10 text-center">
                  <span className="text-[8px] font-bold text-zinc-500 uppercase block">Operaciones</span>
                  <strong className="text-amber-400 font-mono text-sm">{detailMovs.length}</strong>
                </div>
              </div>
            </div>

            {/* Quick actions */}
            <div className="grid grid-cols-3 gap-px bg-zinc-900">
              <button type="button" onClick={() => { setDetailCaja(null); openFondeo(detailCaja); }}
                className="py-3.5 bg-zinc-950 hover:bg-emerald-500/10 text-zinc-400 hover:text-emerald-400 font-bold uppercase text-[10px] tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer">
                <ArrowDownCircle className="w-4 h-4" /> Fondeo
              </button>
              <button type="button" onClick={() => { setDetailCaja(null); openGasto(detailCaja); }}
                className="py-3.5 bg-zinc-950 hover:bg-rose-500/10 text-zinc-400 hover:text-rose-400 font-bold uppercase text-[10px] tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer">
                <ArrowUpRight className="w-4 h-4" /> Registrar Gasto
              </button>
              <button type="button" onClick={() => { setDetailCaja(null); openArqueo(detailCaja); }}
                className="py-3.5 bg-zinc-950 hover:bg-amber-500/10 text-zinc-400 hover:text-amber-400 font-bold uppercase text-[10px] tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer">
                <Scale className="w-4 h-4" /> Arqueo
              </button>
            </div>

            {/* Tabs: Movimientos / Arqueos */}
            <div className="flex border-b border-zinc-900">
              {(["movimientos", "arqueos"] as const).map((tab) => (
                <button key={tab} onClick={() => setDetailTab(tab)}
                  className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                    detailTab === tab
                      ? tab === "movimientos" ? "text-emerald-400 border-b-2 border-emerald-400 bg-emerald-500/5" : "text-amber-400 border-b-2 border-amber-400 bg-amber-500/5"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}>
                  {tab === "movimientos" ? `Movimientos (${detailMovs.length})` : `Arqueos (${detailArqs.length})`}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="max-h-[400px] overflow-y-auto scrollbar-hidden">
              {detailTab === "movimientos" ? (
                <div className="p-4 space-y-2">
                  {detailMovs.length === 0 ? (
                    <p className="text-[11px] text-zinc-500 italic text-center py-10">No hay movimientos registrados en esta caja.</p>
                  ) : (
                    detailMovs.map((m) => (
                      <div key={m.id} className="p-3 bg-zinc-900/50 border border-zinc-800/50 rounded-2xl flex justify-between items-start transition-all hover:bg-zinc-900">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <div className={`p-1.5 rounded-lg mt-0.5 shrink-0 ${isIngreso(m.type) ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                            {isIngreso(m.type) ? <ArrowDownRight className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-white text-xs block">{m.concept}</span>
                            {m.details && <span className="text-[9px] text-zinc-500 block mt-0.5 leading-relaxed">{m.details}</span>}
                            <span className="text-[8px] text-zinc-600 block mt-1 font-mono">
                              {new Date(m.timestamp).toLocaleDateString("es-PE")} {new Date(m.timestamp).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                        </div>
                        <span className={`font-mono font-black text-sm whitespace-nowrap ml-3 ${isIngreso(m.type) ? "text-emerald-400" : "text-rose-400"}`}>
                          {isIngreso(m.type) ? "+" : "-"} {sym(m.currency)} {fmtMoney(m.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="p-4 space-y-2">
                  {detailArqs.length === 0 ? (
                    <p className="text-[11px] text-zinc-500 italic text-center py-10">No hay arqueos registrados en esta caja.</p>
                  ) : (
                    detailArqs.map((a) => (
                      <div key={a.id} className="p-3 bg-zinc-900/50 border border-zinc-800/50 rounded-2xl transition-all hover:bg-zinc-900">
                        <div className="flex justify-between items-center mb-2 border-b border-zinc-800/50 pb-2">
                          <span className="font-black text-white uppercase text-[10px]">{a.cajaName}</span>
                          <span className="text-[9px] text-zinc-500 font-mono bg-black/40 px-2 py-0.5 rounded-md">{a.date}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[10px] text-zinc-400 font-mono">
                          <div>
                            <span className="block text-[8px] uppercase text-zinc-500 mb-0.5">Libro</span>
                            <strong className="text-zinc-300">{sym(a.currency)} {a.expectedBalance.toLocaleString()}</strong>
                          </div>
                          <div>
                            <span className="block text-[8px] uppercase text-zinc-500 mb-0.5">Físico</span>
                            <strong className="text-white">{sym(a.currency)} {a.realBalance.toLocaleString()}</strong>
                          </div>
                          <div>
                            <span className="block text-[8px] uppercase text-zinc-500 mb-0.5">Desvío</span>
                            <strong className={a.discrepancy === 0 ? "text-emerald-400" : "text-amber-400"}>
                              {a.discrepancy > 0 ? "+" : ""}{a.discrepancy.toLocaleString()}
                            </strong>
                          </div>
                        </div>
                        {a.notes && <div className="mt-2 text-[9px] text-zinc-500 italic bg-black/30 p-1.5 rounded-lg border border-white/5">✏️ {a.notes}</div>}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
