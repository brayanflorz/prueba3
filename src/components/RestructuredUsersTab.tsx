import React, { useState, useMemo } from "react";
import { doc, updateDoc, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  Search,
  ChevronRight,
  CreditCard,
  User,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  CheckCircle2,
  Trash2,
  Lock,
  Unlock,
  Phone,
  Mail,
  UserCheck,
  Plus,
  XCircle,
  Check,
  FileText
} from "lucide-react";

interface RestructuredUsersTabProps {
  users: any[];
  loans: any[];
  investments: any[];
  searchQuery: string;
  usersSubTab: 'validated' | 'leads' | 'evaluating' | 'profile_requests';
  setUsersSubTab: (val: 'validated' | 'leads' | 'evaluating' | 'profile_requests') => void;
  setSelectedProfileUser: (user: any) => void;
  setActiveProfileTab: (tab: 'dossier' | 'credits' | 'investments' | 'limits') => void;
  setSelectedUserDoc: (doc: any) => void;
  handleToggleBlockUser: (userId: string, currentBlocked: boolean) => Promise<void>;
  handleDeleteUserDoc: (userId: string, userName: string) => Promise<void>;
  handleApproveCompliance?: (userId: string, limitSol: number, limitUsd: number, rate: number) => Promise<void>;
  handleRejectCompliance?: (userId: string, reason: string) => Promise<void>;
  profileChangeRequests?: any[];
}

export const RestructuredUsersTab: React.FC<RestructuredUsersTabProps> = ({
  users,
  loans,
  investments,
  searchQuery,
  usersSubTab,
  setUsersSubTab,
  setSelectedProfileUser,
  setActiveProfileTab,
  setSelectedUserDoc,
  handleToggleBlockUser,
  handleDeleteUserDoc,
  handleApproveCompliance,
  handleRejectCompliance,
  profileChangeRequests = [],
}) => {
  // Mobile Quick Filter state
  const [activeFilter, setActiveFilter] = useState<'all' | 'paid_today' | 'pay_today' | 'active_credit' | 'no_credit'>('all');

  // Inline forms state for Compliance / Evaluation Tab
  const [limitsInput, setLimitsInput] = useState<{ [userId: string]: { sol: number; usd: number; rate: number } }>({});
  const [rejectionReasonInput, setRejectionReasonInput] = useState<{ [userId: string]: string }>({});
  const [showRejectForm, setShowRejectForm] = useState<{ [userId: string]: boolean }>({});
  const [isComplianceRunning, setIsComplianceRunning] = useState<{ [userId: string]: boolean }>({});

  // Inline Quick Tag adding state
  const [showQuickTagInput, setShowQuickTagInput] = useState<{ [userId: string]: boolean }>({});
  const [quickTagText, setQuickTagText] = useState<{ [userId: string]: string }>({});

  // Profile change requests states
  const [profileRequestFilter, setProfileRequestFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [runningActions, setRunningActions] = useState<Record<string, boolean>>({});

  // Parse today's date in Peruvian format & variations for smart filtering
  const today = new Date();
  const dayNum = today.getDate();
  const monthsEs = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SET", "OCT", "NOV", "DIC"];
  const currentMonthEs = monthsEs[today.getMonth()];
  const currentYear = today.getFullYear();
  
  const formattedTodaySimple = `${dayNum} ${currentMonthEs}`; // e.g. "24 JUN"
  const formattedTodaySlash = today.toLocaleDateString("es-PE"); // e.g. "24/06/2026"

  // Process and compute dynamic statuses for each user
  const processedUsers = useMemo(() => {
    return users.filter(u => !u.isAdmin).map((user) => {
      const userLoans = loans.filter((l) => l.userId === user.id);
      const activeLoans = userLoans.filter((l) => l.status !== "Pagado");
      const userInvestments = investments.filter(
        (i) => i.userId === user.id || i.clientEmail?.toLowerCase() === user.email?.toLowerCase()
      );

      // Status Badge logic
      let mainBadge = "Cliente Nuevo";
      let badgeColor = "bg-purple-500/10 border-purple-500/20 text-purple-400";
      
      const hasLateLoan = activeLoans.some((l) => l.status === "Atrasado");
      const isBlocked = !!user.isBlocked;

      if (isBlocked) {
        mainBadge = "Caído";
        badgeColor = "bg-zinc-800 border-zinc-700 text-zinc-400";
      } else if (hasLateLoan) {
        mainBadge = "Retraso grave";
        badgeColor = "bg-rose-500/10 border-rose-500/20 text-rose-400 animate-pulse";
      } else if (activeLoans.length > 0) {
        mainBadge = "Puntual";
        badgeColor = "bg-emerald-500/10 border-emerald-500/20 text-emerald-400";
      } else if (userLoans.length > 0) {
        mainBadge = "No Activo";
        badgeColor = "bg-sky-500/10 border-sky-500/20 text-sky-400";
      }

      // Check if they paid today
      const paidToday = activeLoans.some((l) => 
        l.schedule?.some((inst: any) => {
          const isPaid = inst.status === "Pagado";
          const paymentMatch = inst.paymentDate?.includes(formattedTodaySlash) || inst.dueDate?.includes(formattedTodaySlash);
          return isPaid && paymentMatch;
        })
      ) || userLoans.some(l => l.status === "Pagado" && l.updatedAt?.includes(formattedTodaySlash));

      // Check if they have an installment due today
      const dueToday = activeLoans.some((l) => 
        l.schedule?.some((inst: any) => {
          const isPending = inst.status !== "Pagado";
          const isDueToday = inst.dueDate?.includes(formattedTodaySimple) || 
                             inst.dueDate?.includes(formattedTodaySlash) ||
                             (inst.dueDate && inst.dueDate.toLowerCase().includes(currentMonthEs.toLowerCase()) && inst.dueDate.includes(String(dayNum)));
          return isPending && isDueToday;
        })
      );

      // Document checklist counts
      const docs = user.documents || {};
      const selfieOk = !!docs.selfie;
      const dniFrontOk = !!docs.dniFront;
      const dniBackOk = !!docs.dniBack;
      const billOk = !!docs.utilityBill;
      const docsCount = [selfieOk, dniFrontOk, dniBackOk, billOk].filter(Boolean).length;

      // Classify according to user's real business flow
      // 1. Validated Partner (isCompliant === true)
      // 2. Evaluating / Pending Compliance: !isCompliant && has submitted compliance dossier
      // 3. Lead: !isCompliant && has NOT submitted compliance dossier
      let workflowCategory: 'validated' | 'evaluating' | 'lead' = 'lead';
      if (user.isCompliant) {
        workflowCategory = 'validated';
      } else if (!user.isAdmin && (user.complianceStatus === 'pendiente_revision' || user.complianceStatus === 'pending')) {
        workflowCategory = 'evaluating';
      } else if (!user.isAdmin) {
        workflowCategory = 'lead';
      }

      return {
        ...user,
        userLoans,
        activeLoans,
        userInvestments,
        mainBadge,
        badgeColor,
        paidToday,
        dueToday,
        docsCount,
        selfieOk,
        dniFrontOk,
        dniBackOk,
        billOk,
        workflowCategory,
        isRecurrent: userLoans.length > 1
      };
    });
  }, [users, loans, investments, formattedTodaySlash, formattedTodaySimple, currentMonthEs, dayNum]);

  // Compute stats/counts for subtabs
  const stats = useMemo(() => {
    return {
      validated: processedUsers.filter(u => u.workflowCategory === 'validated').length,
      evaluating: processedUsers.filter(u => u.workflowCategory === 'evaluating').length,
      leads: processedUsers.filter(u => u.workflowCategory === 'lead').length,
      paidToday: processedUsers.filter(u => u.workflowCategory === 'validated' && u.paidToday).length,
      dueToday: processedUsers.filter(u => u.workflowCategory === 'validated' && u.dueToday).length,
      activeCredit: processedUsers.filter(u => u.workflowCategory === 'validated' && u.activeLoans.length > 0).length,
      noCredit: processedUsers.filter(u => u.workflowCategory === 'validated' && u.activeLoans.length === 0).length,
    };
  }, [processedUsers]);

  // Filters according to search and selected subtab
  const filteredUsers = useMemo(() => {
    return processedUsers
      .filter((u) => {
        // Map tab selection to user classification
        if (usersSubTab === 'validated') return u.workflowCategory === 'validated';
        if (usersSubTab === 'evaluating') return u.workflowCategory === 'evaluating';
        if (usersSubTab === 'leads') return u.workflowCategory === 'lead';
        return true;
      })
      .filter((u) => {
        if (!searchQuery) return true;
        const q = searchQuery.toLowerCase();
        return (
          u.fullName?.toLowerCase().includes(q) ||
          u.dni?.includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.phone?.includes(q) ||
          (u.customTags && u.customTags.some((t: string) => t.toLowerCase().includes(q)))
        );
      })
      .filter((u) => {
        // Quick active filters apply to validated tab only
        if (usersSubTab !== 'validated' || activeFilter === 'all') return true;
        if (activeFilter === 'paid_today') return u.paidToday;
        if (activeFilter === 'pay_today') return u.dueToday;
        if (activeFilter === 'active_credit') return u.activeLoans.length > 0;
        if (activeFilter === 'no_credit') return u.activeLoans.length === 0;
        return true;
      })
      .sort((a, b) => {
        if (usersSubTab === 'validated') {
          return (a.fullName || '').localeCompare(b.fullName || '');
        }
        // Leads and evaluations sorted by registration date descending
        const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tB - tA;
      });
  }, [processedUsers, searchQuery, usersSubTab, activeFilter]);

  // Quick Inline compliance approvals
  const handleInlineApprove = async (userId: string) => {
    if (!handleApproveCompliance) return;
    const userInputs = limitsInput[userId] || { sol: 500, usd: 150, rate: 20 };
    setIsComplianceRunning(prev => ({ ...prev, [userId]: true }));
    try {
      await handleApproveCompliance(userId, userInputs.sol, userInputs.usd, userInputs.rate);
    } catch (err) {
      console.error(err);
    } finally {
      setIsComplianceRunning(prev => ({ ...prev, [userId]: false }));
    }
  };

  const handleInlineReject = async (userId: string) => {
    if (!handleRejectCompliance) return;
    const reason = rejectionReasonInput[userId]?.trim() || "Documentos borrosos o inconsistentes";
    setIsComplianceRunning(prev => ({ ...prev, [userId]: true }));
    try {
      await handleRejectCompliance(userId, reason);
      setShowRejectForm(prev => ({ ...prev, [userId]: false }));
    } catch (err) {
      console.error(err);
    } finally {
      setIsComplianceRunning(prev => ({ ...prev, [userId]: false }));
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-left font-sans pb-12">
      
      {/* 1. PREMIUM COHESIVE GRADIENT HEADER */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#0a382c] to-[#125845] border border-emerald-500/15 rounded-3xl p-6 shadow-xl text-white">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff02_1px,transparent_1px),linear-gradient(to_bottom,#ffffff02_1px,transparent_1px)] bg-[size:14px_24px]" />
        <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-emerald-400/5 blur-2xl" />
        <div className="absolute -left-10 -top-10 w-32 h-32 rounded-full bg-teal-400/5 blur-2xl" />

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-black tracking-wider flex items-baseline gap-2 font-sans uppercase">
              Clientes y Socios
              <span className="text-[10px] font-bold text-teal-200/80 font-mono bg-black/25 px-2 py-0.5 rounded-md border border-white/5">
                ({processedUsers.length})
              </span>
            </h2>
            <p className="text-[10px] text-teal-100/70 font-medium max-w-xl">
              Gestione todo el embudo del socio en una sola pantalla: de Leads a Evaluaciones, hasta Socios Validados activos.
            </p>
          </div>
        </div>
      </div>

      {/* 2. THREE-STAGE WORKFLOW SUBCATEGORIES SWITCHER */}
      <div className="grid grid-cols-3 gap-1.5 bg-zinc-950 p-1.5 border border-zinc-900 rounded-2xl">
        <button
          type="button"
          onClick={() => setUsersSubTab('leads')}
          className={`px-3 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col md:flex-row items-center justify-center gap-1.5 ${
            usersSubTab === 'leads'
              ? 'bg-amber-500/10 border border-amber-500/25 text-amber-400 font-extrabold shadow-sm shadow-amber-500/5'
              : 'text-zinc-400 hover:text-zinc-200 bg-transparent border border-transparent'
          }`}
        >
          <User className="w-3.5 h-3.5 shrink-0" />
          <span>📍 Leads ({stats.leads})</span>
        </button>

        <button
          type="button"
          onClick={() => setUsersSubTab('validated')}
          className={`px-3 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col md:flex-row items-center justify-center gap-1.5 ${
            usersSubTab === 'validated'
              ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-extrabold shadow-sm shadow-emerald-500/5'
              : 'text-zinc-400 hover:text-zinc-200 bg-transparent border border-transparent'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0" />
          <span>👥 Validados ({stats.validated})</span>
        </button>

        <button
          type="button"
          onClick={() => setUsersSubTab('profile_requests')}
          className={`px-3 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col md:flex-row items-center justify-center gap-1.5 relative ${
            usersSubTab === 'profile_requests'
              ? 'bg-teal-500/10 border border-teal-500/25 text-teal-400 font-extrabold shadow-sm shadow-teal-500/5'
              : 'text-zinc-400 hover:text-zinc-200 bg-transparent border border-transparent'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>⚙️ Solicitudes ({profileChangeRequests.filter(r => r.status === 'pending').length})</span>
        </button>
      </div>

      {/* 3. DYNAMIC QUICK FILTER PILLS (Only for Validated Partners) */}
      {usersSubTab === 'validated' && (
        <div className="flex flex-wrap gap-2 py-1 items-center overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3.5 py-2 rounded-full text-[10px] font-extrabold transition-all cursor-pointer flex items-center gap-1.5 border ${
              activeFilter === 'all'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-black'
                : 'bg-zinc-950 border-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            👥 Todo ({stats.validated})
          </button>

          <button
            onClick={() => setActiveFilter('paid_today')}
            className={`px-3.5 py-2 rounded-full text-[10px] font-extrabold transition-all cursor-pointer flex items-center gap-1.5 border ${
              activeFilter === 'paid_today'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400 font-black'
                : 'bg-zinc-950 border-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            ✓ Pagaron hoy ({stats.paidToday})
          </button>

          <button
            onClick={() => setActiveFilter('pay_today')}
            className={`px-3.5 py-2 rounded-full text-[10px] font-extrabold transition-all cursor-pointer flex items-center gap-1.5 border ${
              activeFilter === 'pay_today'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 font-black animate-pulse'
                : 'bg-zinc-950 border-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            ⚠ Pagan hoy {stats.dueToday > 0 && <span className="bg-rose-500 text-black text-[8px] font-black px-1.5 py-0.2 rounded-full ml-1 font-mono">{stats.dueToday}</span>}
          </button>

          <button
            onClick={() => setActiveFilter('active_credit')}
            className={`px-3.5 py-2 rounded-full text-[10px] font-extrabold transition-all cursor-pointer flex items-center gap-1.5 border ${
              activeFilter === 'active_credit'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 font-black'
                : 'bg-zinc-950 border-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            💳 Con crédito activo ({stats.activeCredit})
          </button>

          <button
            onClick={() => setActiveFilter('no_credit')}
            className={`px-3.5 py-2 rounded-full text-[10px] font-extrabold transition-all cursor-pointer flex items-center gap-1.5 border ${
              activeFilter === 'no_credit'
                ? 'bg-sky-500/10 border-sky-500/30 text-sky-400 font-black'
                : 'bg-zinc-950 border-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            💸 Sin crédito activo ({stats.noCredit})
          </button>
        </div>
      )}

      {/* 4. MAIN USERS LISTS CONTAINER */}
      <div className="space-y-3">
        
        {/* Helper status summary banner */}
        <div className="flex items-center justify-between p-3.5 bg-zinc-950 border border-zinc-900 rounded-2xl">
          <span className="text-[9.5px] text-zinc-400 font-mono font-medium">
            Mostrando <strong className="text-white">{filteredUsers.length}</strong> de {
              usersSubTab === 'validated' ? stats.validated : usersSubTab === 'evaluating' ? stats.evaluating : stats.leads
            } socios en categoría.
          </span>
          <span className="hidden sm:inline text-[8.5px] font-mono text-zinc-500 uppercase font-black tracking-wider">
            {usersSubTab === 'validated' ? "Pulse sobre un socio para abrir su expediente de gestión" : "Gestione el dossier del socio directamente"}
          </span>
        </div>

        {/* -------------------- 1. STAGE: LEADS VIEW -------------------- */}
        {usersSubTab === 'leads' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredUsers.map((user) => (
              <div
                key={user.id}
                className="p-4 bg-zinc-950 border border-zinc-900 hover:border-zinc-800 rounded-2xl flex flex-col justify-between gap-4 transition-all relative overflow-hidden group shadow-sm text-left"
              >
                <div className="flex justify-between items-start gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/25 flex items-center justify-center font-black font-sans text-sm uppercase">
                      {user.fullName ? user.fullName[0].toUpperCase() : 'L'}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-white uppercase tracking-tight truncate leading-snug">
                        {user.fullName || "Lead sin Nombre"}
                      </h4>
                      <span className="text-[9.5px] text-zinc-550 font-mono block mt-0.5">DNI: {user.dni || 'Sin declarar'}</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[7px] font-mono font-bold bg-amber-500/10 border border-amber-500/15 text-amber-400 rounded-md uppercase shrink-0">
                    Lead
                  </span>
                </div>

                {/* Lead context panel */}
                <div className="space-y-1 bg-black/35 p-2.5 rounded-xl border border-zinc-900/60 text-[10.5px]">
                  <div className="flex justify-between items-center text-zinc-400">
                    <span>Email:</span>
                    <a href={`mailto:${user.email}`} className="text-zinc-300 hover:underline truncate max-w-[150px] font-mono">
                      {user.email}
                    </a>
                  </div>
                  <div className="flex justify-between items-center text-zinc-400">
                    <span>Celular:</span>
                    <span className="text-zinc-300 font-mono font-bold">{user.phone || 'No registrado'}</span>
                  </div>
                  <div className="flex justify-between items-center text-zinc-400">
                    <span>Registrado:</span>
                    <span className="text-zinc-400 font-mono">{user.createdAt ? new Date(user.createdAt).toLocaleDateString("es-PE") : "No s/r"}</span>
                  </div>
                </div>

                {/* Display custom tags for leads */}
                {user.customTags && user.customTags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {user.customTags.map((tag: string, idx: number) => (
                      <span key={idx} className="px-1.5 py-0.5 text-[8px] rounded bg-emerald-500/5 border border-emerald-500/10 text-emerald-400 font-mono uppercase font-bold">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Action panel for leads */}
                <div className="flex gap-2 border-t border-zinc-900/50 pt-3 text-[9px] font-black uppercase tracking-wider">
                  {user.phone ? (
                    <a
                      href={`https://api.whatsapp.com/send?phone=${user.phone.replace(/\+/g, "").replace(/\s+/g, "").replace(/-/g, "")}&text=Hola%20${encodeURIComponent(user.fullName || "")},%20te%20saluda%20el%20comit%C3%A9%20de%20fianza%20de%20Prestakash%20Wk.%20Vemos%20que%20creaste%20tu%20usuario%20pero%20a%C3%BAn%20no%20has%20cargado%20tus%20documentos.%20¿Te%20ayudamos%20a%20subirlos%20para%20activar%20tu%20cr%C3%A9dito?`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 py-2 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/35 text-[#25D366] rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold font-sans"
                    >
                      💬 WhatsApp
                    </a>
                  ) : (
                    <div className="flex-1 text-center py-2 bg-zinc-900/30 text-zinc-600 rounded-xl border border-zinc-900 font-mono text-[8px]">
                      SIN TELÉFONO
                    </div>
                  )}
                  <button
                    onClick={() => handleDeleteUserDoc(user.id, user.fullName || user.email || "")}
                    className="py-2 px-3.5 bg-red-500/5 hover:bg-red-500/15 border border-red-500/15 text-red-400 rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold"
                    title="Purgar Lead Inactivo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Purgar</span>
                  </button>
                </div>
              </div>
            ))}

            {filteredUsers.length === 0 && (
              <div className="col-span-full py-16 text-center border border-dashed border-zinc-850 rounded-3xl text-zinc-500 text-xs font-mono">
                No se encontraron leads o prospectos nuevos.
              </div>
            )}
          </div>
        )}

        {/* -------------------- 2. STAGE: EVALUATIONS (IN REVIEW) -------------------- */}
        {usersSubTab === 'evaluating' && (
          <div className="space-y-4">
            {filteredUsers.map((user) => {
              const userInputs = limitsInput[user.id] || { sol: 500, usd: 150, rate: 20 };
              const currentRejectionReason = rejectionReasonInput[user.id] || "";
              const activeRejectForm = !!showRejectForm[user.id];
              const running = !!isComplianceRunning[user.id];

              return (
                <div
                  key={user.id}
                  className="p-5 bg-zinc-950 border border-zinc-900 rounded-2xl flex flex-col gap-4 transition-all relative overflow-hidden group shadow-sm text-left"
                >
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/25 flex items-center justify-center font-black font-sans text-base uppercase">
                        {user.fullName ? user.fullName[0].toUpperCase() : 'E'}
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-white uppercase tracking-tight">
                          {user.fullName || "Socio por Validar"}
                        </h4>
                        <span className="text-[10px] text-zinc-400 font-mono block mt-0.5">DNI: <strong className="text-white">{user.dni || '-'}</strong></span>
                      </div>
                    </div>

                    <span className="p-0.5 px-2 text-[8px] rounded-md border border-sky-500/20 text-sky-400 bg-sky-500/5 font-mono font-black uppercase tracking-wider animate-pulse shrink-0">
                      EN EVALUACIÓN
                    </span>
                  </div>

                  {/* Document Grid for Quick Audit */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-black/45 p-3 rounded-xl border border-zinc-900/60">
                    {[
                      { key: "selfie", label: "Selfie", url: user.documents?.selfie },
                      { key: "dniFront", label: "DNI-A", url: user.documents?.dniFront },
                      { key: "dniBack", label: "DNI-R", url: user.documents?.dniBack },
                      { key: "utilityBill", label: "Recibo", url: user.documents?.utilityBill }
                    ].map((docItem) => (
                      <div
                        key={docItem.key}
                        onClick={() => {
                          if (docItem.url) {
                            setSelectedUserDoc({
                              title: `Dossier: ${user.fullName} (${docItem.label})`,
                              image: docItem.url,
                              user: user
                            });
                          }
                        }}
                        className={`p-2 rounded-lg border text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1 ${
                          docItem.url
                            ? 'bg-emerald-500/5 hover:bg-emerald-500/10 border-emerald-500/15 text-emerald-400'
                            : 'bg-rose-500/5 border-rose-500/10 text-rose-400'
                        }`}
                      >
                        <span className="text-[8px] font-bold uppercase font-mono">{docItem.label}</span>
                        {docItem.url ? (
                          <div className="w-10 h-7 rounded overflow-hidden border border-zinc-900">
                            <img src={docItem.url} alt={docItem.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <span className="text-[7.5px] italic text-rose-500">Ilegible</span>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Audit details info */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px] text-zinc-400 border-t border-zinc-900/60 pt-3">
                    <div>Email: <strong className="text-zinc-200 select-all font-mono">{user.email}</strong></div>
                    <div>Teléfono: <strong className="text-zinc-200 font-mono">{user.phone || "No registrado"}</strong></div>
                    <div>Fecha Registro: <strong className="text-zinc-300 font-mono">{user.createdAt ? new Date(user.createdAt).toLocaleDateString("es-PE") : "No s/r"}</strong></div>
                  </div>

                  {/* INLINE FORM: Limit Setting & Interest rates */}
                  <div className="bg-black/45 p-3.5 border border-zinc-900 rounded-xl space-y-3">
                    <span className="text-[8.5px] font-mono font-black text-emerald-400 uppercase tracking-widest block border-b border-zinc-900/60 pb-1.5">
                      🪙 Asignación de Cupos y Tasa TEM aprobada
                    </span>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="text-[7.5px] text-zinc-500 uppercase font-bold block mb-1">Línea Soles (PEN)</label>
                        <input
                          type="number" step="any"
                          value={userInputs.sol}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setLimitsInput(prev => ({
                              ...prev,
                              [user.id]: { ...userInputs, sol: val }
                            }));
                          }}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white font-mono font-bold focus:outline-none focus:border-emerald-500/40"
                        />
                      </div>
                      <div>
                        <label className="text-[7.5px] text-zinc-500 uppercase font-bold block mb-1">Línea Dólares (USD)</label>
                        <input
                          type="number" step="any"
                          value={userInputs.usd}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setLimitsInput(prev => ({
                              ...prev,
                              [user.id]: { ...userInputs, usd: val }
                            }));
                          }}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white font-mono font-bold focus:outline-none focus:border-emerald-500/40"
                        />
                      </div>
                      <div>
                        <label className="text-[7.5px] text-zinc-500 uppercase font-bold block mb-1">Tasa Interés TEM %</label>
                        <input
                          type="number" step="any"
                          value={userInputs.rate}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setLimitsInput(prev => ({
                              ...prev,
                              [user.id]: { ...userInputs, rate: val }
                            }));
                          }}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white font-mono font-bold focus:outline-none focus:border-emerald-500/40"
                        />
                      </div>
                    </div>
                  </div>

                  {/* APPROVE / REJECT COMPLIANCE OPERATIONS BUTTONS */}
                  <div className="space-y-3 pt-1">
                    {!activeRejectForm ? (
                      <div className="flex gap-2 text-[9px] font-black uppercase tracking-wider">
                        {user.phone && (
                          <a
                            href={`https://api.whatsapp.com/send?phone=${user.phone.replace(/\+/g, "").replace(/\s+/g, "").replace(/-/g, "")}&text=Hola%20${encodeURIComponent(user.fullName || "")},%20te%20saluda%20el%20comit%C3%A9%20de%20fianza%20de%20Prestakash%20Wk.%20Estamos%20revisando%20tu%20expediente%20para%20la%20aprobaci%C3%B3n%20de%20tu%20cr%C3%A9dito.`}
                            target="_blank"
                            rel="noreferrer"
                            className="py-2.5 px-4 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/35 text-[#25D366] rounded-xl transition-all cursor-pointer font-bold flex items-center justify-center gap-1 font-sans"
                          >
                            💬 WhatsApp
                          </a>
                        )}

                        <button
                          onClick={() => handleInlineApprove(user.id)}
                          disabled={running}
                          className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl transition-all cursor-pointer font-black tracking-wide text-center flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/10 disabled:opacity-45"
                        >
                          <Check className="w-4 h-4 text-black shrink-0" />
                          <span>{running ? "Aprobando..." : "Legalizar e Iniciar Línea"}</span>
                        </button>

                        <button
                          onClick={() => setShowRejectForm(prev => ({ ...prev, [user.id]: true }))}
                          disabled={running}
                          className="py-2.5 px-4 bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/15 text-rose-450 hover:text-rose-400 rounded-xl transition-all cursor-pointer font-bold flex items-center justify-center gap-1"
                        >
                          ✕ Rechazar Dossier
                        </button>
                      </div>
                    ) : (
                      <div className="bg-rose-500/5 border border-rose-500/15 p-3.5 rounded-xl space-y-3">
                        <span className="text-[8px] font-mono font-black text-rose-400 uppercase tracking-widest block mb-1">
                          Motivo de Rechazo (Se enviará notificación automática)
                        </span>
                        <input
                          type="text"
                          placeholder="Ej: Selfie borrosa o DNI recortado, por favor vuelva a cargar..."
                          value={currentRejectionReason}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRejectionReasonInput(prev => ({
                              ...prev,
                              [user.id]: val
                            }));
                          }}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-rose-500/30 placeholder-zinc-650"
                        />
                        <div className="flex gap-2 justify-end text-[8.5px] font-black uppercase tracking-wider font-sans">
                          <button
                            onClick={() => setShowRejectForm(prev => ({ ...prev, [user.id]: false }))}
                            className="px-3.5 py-1.5 bg-zinc-900 border border-zinc-800 text-zinc-400 rounded-lg hover:text-white transition cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            onClick={() => handleInlineReject(user.id)}
                            disabled={running}
                            className="px-4 py-1.5 bg-rose-500 hover:bg-rose-400 text-black rounded-lg transition-all cursor-pointer font-black"
                          >
                            {running ? "Rechazando..." : "Confirmar Rechazo"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredUsers.length === 0 && (
              <div className="col-span-full py-16 text-center border border-dashed border-zinc-850 rounded-3xl text-zinc-500 text-xs font-mono">
                No hay expedientes pendientes de validación compliance.
              </div>
            )}
          </div>
        )}

        {/* -------------------- 3. STAGE: VALIDATED PARTNERS LIST -------------------- */}
        {usersSubTab === 'validated' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredUsers.map((user) => {
              const activeLoansCount = user.activeLoans.length;
              const hasTagInputOpen = !!showQuickTagInput[user.id];
              const tagText = quickTagText[user.id] || "";

              return (
                <div
                  key={user.id}
                  className={`p-4 bg-zinc-950 border rounded-2xl flex flex-col justify-between gap-3.5 transition-all hover:border-emerald-500/30 cursor-pointer hover:bg-zinc-900/30 relative overflow-hidden group ${
                    user.isBlocked
                      ? 'border-rose-500/20 bg-rose-950/5'
                      : 'border-zinc-900'
                  }`}
                >
                  {/* Click trigger for modal profile view */}
                  <div
                    onClick={() => {
                      setSelectedProfileUser(user);
                      setActiveProfileTab('dossier');
                    }}
                    className="flex items-start justify-between gap-4"
                  >
                    {/* Left: Avatar & Name */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        {user.documents?.selfie ? (
                          <img
                            src={user.documents.selfie}
                            alt={user.fullName}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-full object-cover border border-zinc-850"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#116a54]/30 to-[#0d4f3d]/30 text-[#4ade80] border border-emerald-500/20 flex items-center justify-center font-black text-sm uppercase">
                            {user.fullName ? user.fullName[0].toUpperCase() : 'S'}
                          </div>
                        )}
                        <span className={`absolute bottom-0 right-0 block h-3 w-3 rounded-full ring-2 ring-zinc-950 ${
                          user.isBlocked ? 'bg-zinc-500' : 'bg-emerald-500'
                        }`} />
                      </div>

                      <div className="text-left min-w-0">
                        <h4 className="text-xs font-black text-white uppercase tracking-tight truncate group-hover:text-emerald-400 transition-colors leading-snug">
                          {user.fullName}
                        </h4>
                        
                        <div className="flex items-center gap-1 mt-0.5 text-[9.5px] text-zinc-400 font-mono font-medium">
                          <span>DNI: {user.dni || "SIN DNI"}</span>
                          {user.isRecurrent && (
                            <span className="text-emerald-500/75 text-[8.5px] font-bold">({user.userLoans.length} créditos)</span>
                          )}
                        </div>

                        {/* Automatic Badges & custom tags display */}
                        <div className="flex flex-wrap gap-1 mt-2">
                          <span className={`px-1.5 py-0.5 text-[7px] font-black uppercase rounded border font-mono tracking-wider ${user.badgeColor}`}>
                            {user.mainBadge}
                          </span>
                          {user.paidToday && (
                            <span className="px-1.5 py-0.5 text-[7px] font-black uppercase rounded border border-emerald-400/25 text-emerald-300 bg-emerald-400/5 font-mono tracking-wider">
                              PAGÓ HOY
                            </span>
                          )}
                          {user.dueToday && (
                            <span className="px-1.5 py-0.5 text-[7px] font-black uppercase rounded border border-rose-500/25 text-rose-300 bg-rose-500/5 font-mono tracking-wider animate-pulse">
                              PAGA HOY
                            </span>
                          )}

                          {/* Render custom tags on cards */}
                          {user.customTags && user.customTags.map((tag: string, idx: number) => (
                            <span key={idx} className="px-1.5 py-0.5 text-[7px] font-black uppercase rounded border border-teal-500/20 text-teal-350 bg-teal-500/5 font-mono tracking-wider">
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right active credits indicators */}
                    <div className="flex items-center gap-2 shrink-0">
                      {activeLoansCount > 0 && (
                        <div className="flex items-center gap-1 bg-[#116a54]/15 border border-[#1b856b]/25 text-emerald-300 text-[9px] font-black font-mono px-2 py-1 rounded-lg">
                          <CreditCard className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span>{activeLoansCount}</span>
                        </div>
                      )}
                      <div className="w-6.5 h-6.5 rounded-full bg-zinc-900 border border-zinc-850 flex items-center justify-center text-zinc-500 group-hover:text-emerald-400 group-hover:border-emerald-500/25 transition-all">
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>

                  {/* Inline Tag management on validated card */}
                  <div className="flex items-center justify-between border-t border-zinc-900/60 pt-2.5 text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowQuickTagInput(prev => ({ ...prev, [user.id]: !hasTagInputOpen }));
                        }}
                        className="p-1 px-2.5 text-[8.5px] font-bold bg-zinc-900/60 border border-zinc-850 hover:border-zinc-750 text-zinc-400 hover:text-zinc-200 rounded-lg flex items-center gap-1 cursor-pointer transition-all shrink-0"
                      >
                        <Plus className="w-2.5 h-2.5" />
                        <span>Etiquetar</span>
                      </button>

                      {hasTagInputOpen && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (tagText.trim() && user.customTags ? !user.customTags.includes(tagText.trim()) : true) {
                              const originalUser = users.find(u => u.id === user.id);
                              const current = originalUser?.customTags || [];
                              const updated = [...current, tagText.trim()];
                              // Since we can write inside db doc we can call updateDoc inside AdminDashboard by invoking window callback or similar if available, or just use input onKeyDown handler inside the profile modal!
                              // As a safer UX, we notify them that they can type inside the input, but let's provide a direct input where they can add it via standard trigger:
                              const customEvent = new CustomEvent('add-quick-tag', { detail: { userId: user.id, tag: tagText.trim() } });
                              window.dispatchEvent(customEvent);
                              // Trigger state update
                              setQuickTagText(prev => ({ ...prev, [user.id]: "" }));
                              setShowQuickTagInput(prev => ({ ...prev, [user.id]: false }));
                            }
                          }}
                          className="flex gap-1.5 items-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            placeholder="Etiqueta"
                            value={tagText}
                            onChange={(e) => setQuickTagText(prev => ({ ...prev, [user.id]: e.target.value }))}
                            className="bg-zinc-900 border border-zinc-850 rounded-lg px-2 py-0.5 text-[10px] text-white focus:outline-none focus:border-emerald-500/30 font-bold w-24 placeholder-zinc-650"
                          />
                          <button
                            type="submit"
                            className="p-0.5 px-2 bg-emerald-500 text-black text-[9px] font-black rounded-lg cursor-pointer"
                          >
                            OK
                          </button>
                        </form>
                      )}
                    </div>

                    {/* Block/Unblock toggle */}
                    <div className="flex gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleBlockUser(user.id, !!user.isBlocked);
                        }}
                        className={`p-1 px-2 text-[8.5px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                          user.isBlocked
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                            : 'bg-rose-500/5 border-rose-500/15 text-rose-450'
                        }`}
                      >
                        {user.isBlocked ? <Unlock className="w-2.5 h-2.5 shrink-0" /> : <Lock className="w-2.5 h-2.5 shrink-0" />}
                        <span>{user.isBlocked ? "Activar" : "Bloquear"}</span>
                      </button>
                    </div>
                  </div>

                </div>
              );
            })}

            {filteredUsers.length === 0 && (
              <div className="col-span-full py-16 text-center border border-dashed border-zinc-850 rounded-3xl text-zinc-500 text-xs font-mono bg-zinc-950/10">
                Ningún socio validado coincide con el filtro seleccionado.
              </div>
            )}
          </div>
        )}

      {/* ========= PROFILE CHANGE REQUESTS AUDITING PORTAL ========= */}
      {usersSubTab === 'profile_requests' && (() => {
            const getChangedFields = (req: any) => {
              const diffs: { section: string; field: string; oldVal: any; newVal: any }[] = [];
              const changes = req.requestedChanges || {};
              const oldVal = req.oldValues || {};

              // 1. Email & Phone & Identity
              if (changes.fullName !== undefined && changes.fullName !== oldVal.fullName) {
                diffs.push({ section: "Identidad", field: "Nombre Completo", oldVal: oldVal.fullName, newVal: changes.fullName });
              }
              if (changes.dni !== undefined && changes.dni !== oldVal.dni) {
                diffs.push({ section: "Identidad", field: "DNI / Documento", oldVal: oldVal.dni, newVal: changes.dni });
              }
              if (changes.email !== oldVal.email) {
                diffs.push({ section: "Contacto", field: "Correo Electrónico", oldVal: oldVal.email, newVal: changes.email });
              }
              if (changes.phone !== oldVal.phone) {
                diffs.push({ section: "Contacto", field: "Teléfono", oldVal: oldVal.phone, newVal: changes.phone });
              }

              // 2. Academic
              const acNew = changes.academic || {};
              const acOld = oldVal.academic || {};
              if (acNew.degreeLevel !== acOld.degreeLevel) {
                diffs.push({ section: "Estudios", field: "Grado de Instrucción", oldVal: acOld.degreeLevel, newVal: acNew.degreeLevel });
              }
              if (acNew.status !== acOld.status) {
                diffs.push({ section: "Estudios", field: "Estado de Estudios", oldVal: acOld.status, newVal: acNew.status });
              }
              if (acNew.institution !== acOld.institution) {
                diffs.push({ section: "Estudios", field: "Institución Educativa", oldVal: acOld.institution, newVal: acNew.institution });
              }
              if (acNew.careerName !== acOld.careerName) {
                diffs.push({ section: "Estudios", field: "Especialidad / Carrera", oldVal: acOld.careerName, newVal: acNew.careerName });
              }

              // 3. Family
              const fmNew = changes.family || {};
              const fmOld = oldVal.family || {};
              if (fmNew.maritalStatus !== fmOld.maritalStatus) {
                diffs.push({ section: "Familia", field: "Estado Civil", oldVal: fmOld.maritalStatus, newVal: fmNew.maritalStatus });
              }
              if (fmNew.dependentsCount !== fmOld.dependentsCount) {
                diffs.push({ section: "Familia", field: "Personas a Cargo", oldVal: fmOld.dependentsCount, newVal: fmNew.dependentsCount });
              }
              if (fmNew.spouseFullName !== fmOld.spouseFullName) {
                diffs.push({ section: "Familia", field: "Nombre Cónyuge", oldVal: fmOld.spouseFullName, newVal: fmNew.spouseFullName });
              }
              if (fmNew.spousePhone !== fmOld.spousePhone) {
                diffs.push({ section: "Familia", field: "Celular Cónyuge", oldVal: fmOld.spousePhone, newVal: fmNew.spousePhone });
              }

              // 4. Economic
              const ecNew = changes.economic || {};
              const ecOld = oldVal.economic || {};
              if (ecNew.employmentType !== ecOld.employmentType) {
                diffs.push({ section: "Económico", field: "Situación Laboral", oldVal: ecOld.employmentType, newVal: ecNew.employmentType });
              }
              if (ecNew.monthlyIncome !== ecOld.monthlyIncome) {
                diffs.push({ section: "Económico", field: "Ingresos Estimados", oldVal: ecOld.monthlyIncome ? `S/. ${Number(ecOld.monthlyIncome).toLocaleString()}` : '0', newVal: ecNew.monthlyIncome ? `S/. ${Number(ecNew.monthlyIncome).toLocaleString()}` : '0' });
              }
              if (ecNew.monthlyExpenses !== ecOld.monthlyExpenses) {
                diffs.push({ section: "Económico", field: "Egresos Estimados", oldVal: ecOld.monthlyExpenses ? `S/. ${Number(ecOld.monthlyExpenses).toLocaleString()}` : '0', newVal: ecNew.monthlyExpenses ? `S/. ${Number(ecNew.monthlyExpenses).toLocaleString()}` : '0' });
              }
              if (ecNew.employerName !== ecOld.employerName) {
                diffs.push({ section: "Económico", field: "Nombre del Empleador/Empresa", oldVal: ecOld.employerName, newVal: ecNew.employerName });
              }
              if (ecNew.occupation !== ecOld.occupation) {
                diffs.push({ section: "Económico", field: "Cargo ocupado", oldVal: ecOld.occupation, newVal: ecNew.occupation });
              }

              // 5. Housing
              const hsNew = changes.housing || {};
              const hsOld = oldVal.housing || {};
              if (hsNew.housingType !== hsOld.housingType) {
                diffs.push({ section: "Vivienda", field: "Tipo de Vivienda", oldVal: hsOld.housingType, newVal: hsNew.housingType });
              }
              if (hsNew.monthlyPayment !== hsOld.monthlyPayment) {
                diffs.push({ section: "Vivienda", field: "Pago Mensual de Alquiler", oldVal: hsOld.monthlyPayment ? `S/. ${Number(hsOld.monthlyPayment).toLocaleString()}` : '0', newVal: hsNew.monthlyPayment ? `S/. ${Number(hsNew.monthlyPayment).toLocaleString()}` : '0' });
              }
              if (hsNew.yearsLivingThere !== hsOld.yearsLivingThere) {
                diffs.push({ section: "Vivienda", field: "Años Viviendo Ahí", oldVal: hsOld.yearsLivingThere, newVal: hsNew.yearsLivingThere });
              }
              if (hsNew.city !== hsOld.city) {
                diffs.push({ section: "Vivienda", field: "Ciudad / Ubicación", oldVal: hsOld.city, newVal: hsNew.city });
              }
              if (hsNew.address !== hsOld.address) {
                diffs.push({ section: "Vivienda", field: "Dirección", oldVal: hsOld.address, newVal: hsNew.address });
              }

              // 6. References
              const refPNew = changes.personalReference || {};
              const refPOld = oldVal.personalReference || {};
              if (refPNew.fullName !== refPOld.fullName) {
                diffs.push({ section: "Referencias", field: "Ref. Personal Nombre", oldVal: refPOld.fullName, newVal: refPNew.fullName });
              }
              if (refPNew.phone !== refPOld.phone) {
                diffs.push({ section: "Referencias", field: "Ref. Personal Teléfono", oldVal: refPOld.phone, newVal: refPNew.phone });
              }

              const refFNew = changes.familyReference || {};
              const refFOld = oldVal.familyReference || {};
              if (refFNew.fullName !== refFOld.fullName) {
                diffs.push({ section: "Referencias", field: "Ref. Familiar Nombre", oldVal: refFOld.fullName, newVal: refFNew.fullName });
              }
              if (refFNew.phone !== refFOld.phone) {
                diffs.push({ section: "Referencias", field: "Ref. Familiar Teléfono", oldVal: refFOld.phone, newVal: refFNew.phone });
              }

              return diffs;
            };

            const filteredRequests = profileChangeRequests.filter(req => 
              profileRequestFilter === 'all' ? true : req.status === profileRequestFilter
            );

            return (
              <div className="space-y-4 animate-fade-in font-sans text-left">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-850 pb-3">
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <span className="p-1.5 bg-teal-500/10 rounded-lg border border-teal-500/25 text-teal-400">⚙️</span>
                      Auditoría y Validación de Fichas de Perfil
                    </h3>
                    <p className="text-[10px] text-zinc-550">
                      Evalúe, contraste y apruebe las solicitudes de modificación de datos personales, laborales, habitacionales y socioeconómicos presentados por los socios.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-auto">
                    {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
                      <button
                        key={f}
                        onClick={() => setProfileRequestFilter(f)}
                        className={`px-3 py-1 text-[9px] font-black uppercase tracking-wider rounded-lg border transition-all cursor-pointer ${
                          profileRequestFilter === f
                            ? "bg-teal-500/15 border-teal-500/35 text-teal-400 font-bold"
                            : "bg-zinc-950/60 border-zinc-900 text-zinc-500 hover:text-zinc-300"
                        }`}
                      >
                        {f === 'pending' && `Pendientes (${profileChangeRequests.filter(r => r.status === 'pending').length})`}
                        {f === 'approved' && "Aprobadas"}
                        {f === 'rejected' && "Rechazadas"}
                        {f === 'all' && "Todas"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* List of Requests */}
                {filteredRequests.length === 0 ? (
                  <div className="p-12 text-center border border-zinc-900 bg-zinc-950/30 rounded-3xl flex flex-col items-center justify-center space-y-3">
                    <div className="p-4 bg-zinc-900/60 rounded-full border border-zinc-850 text-zinc-650">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-xs font-black text-white uppercase tracking-wider">Sin Solicitudes</h4>
                      <p className="text-[10px] text-zinc-550 max-w-sm mx-auto leading-relaxed">
                        No se encontraron solicitudes de cambio de perfil con el estado seleccionado. Todo se encuentra al día.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {filteredRequests.map((req) => {
                      const diffs = getChangedFields(req);
                      const isPending = req.status === "pending";

                      return (
                        <div
                          key={req.id}
                          className={`p-5 bg-zinc-950/90 border rounded-3xl transition-all duration-300 relative overflow-hidden ${
                            isPending
                              ? "border-zinc-900 hover:border-teal-500/20"
                              : req.status === "approved"
                              ? "border-emerald-950/40 bg-emerald-950/5"
                              : "border-red-950/40 bg-red-950/5"
                          }`}
                        >
                          {/* Top Card Info Bar */}
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-zinc-900/60 pb-3 mb-4">
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-extrabold text-white tracking-tight">
                                  {req.userName}
                                </h4>
                                <span className="text-[8px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full">
                                  Socio ID: {req.userId}
                                </span>
                              </div>
                              <p className="text-[9.5px] text-zinc-500 font-mono mt-0.5 flex items-center gap-2">
                                <span>✉ {req.userEmail || 'Socio Cliente'}</span>
                                <span className="text-zinc-700">•</span>
                                <span>📅 {new Date(req.createdAt).toLocaleString()}</span>
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              {req.status === "pending" ? (
                                <span className="text-[8.5px] font-mono font-bold uppercase text-teal-400 bg-teal-500/10 border border-teal-500/20 px-2.5 py-0.5 rounded-full animate-pulse">
                                  Pendiente Auditoría
                                </span>
                              ) : req.status === "approved" ? (
                                <span className="text-[8.5px] font-mono font-bold uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                                  ✓ Aprobado y Aplicado
                                </span>
                              ) : (
                                <div className="text-right">
                                  <span className="text-[8.5px] font-mono font-bold uppercase text-red-400 bg-red-500/10 border border-red-500/20 px-2.5 py-0.5 rounded-full">
                                    ✗ Rechazado / Observado
                                  </span>
                                  {req.rejectionReason && (
                                    <p className="text-[8.5px] text-red-400 italic mt-1 font-sans">
                                      Obs: {req.rejectionReason}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Diffs Side-by-Side Comparison */}
                          <div className="space-y-4">
                            <h5 className="text-[9px] text-zinc-400 font-extrabold uppercase tracking-widest">
                              Comparativa de Datos Modificados
                            </h5>

                            {diffs.length === 0 ? (
                              <p className="text-[10px] text-zinc-550 italic">
                                No se detectaron diferencias con los datos anteriores. El socio envió el formulario sin realizar modificaciones sustanciales.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {diffs.map((diff, idx) => (
                                  <div
                                    key={idx}
                                    className="p-3 bg-zinc-900/45 border border-zinc-900/60 rounded-2xl flex flex-col justify-between"
                                  >
                                    <div className="flex items-center justify-between border-b border-zinc-900/40 pb-1.5 mb-2">
                                      <span className="text-[9.5px] font-bold text-teal-450 tracking-tight">
                                        {diff.field}
                                      </span>
                                      <span className="text-[8px] font-mono bg-zinc-950/60 text-zinc-500 border border-zinc-900 px-1.5 py-0.2 rounded uppercase">
                                        {diff.section}
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                                      <div className="space-y-1 bg-zinc-950/30 p-2 rounded-xl border border-zinc-900/20">
                                        <span className="text-[8px] text-zinc-550 block uppercase tracking-wider">Original:</span>
                                        <span className="text-zinc-400 line-through truncate block">
                                          {diff.oldVal === undefined || diff.oldVal === "" ? "(Vacío)" : String(diff.oldVal)}
                                        </span>
                                      </div>

                                      <div className="space-y-1 bg-emerald-950/5 p-2 rounded-xl border border-emerald-950/10">
                                        <span className="text-[8px] text-emerald-500/70 block uppercase tracking-wider">Propuesto:</span>
                                        <span className="text-emerald-300 font-extrabold truncate block">
                                          {diff.newVal === undefined || diff.newVal === "" ? "(Vacío)" : String(diff.newVal)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Action Buttons for Pending Requests */}
                          {isPending && (
                            <div className="mt-5 pt-4 border-t border-zinc-900/60 flex flex-col md:flex-row items-end gap-3 justify-between">
                              <div className="w-full md:max-w-md space-y-1 text-left">
                                <label className="text-[8.5px] text-zinc-550 uppercase tracking-wider block">
                                  Motivo de Observación / Rechazo:
                                </label>
                                <input
                                  type="text"
                                  placeholder="Escriba el motivo si va a observar o rechazar..."
                                  value={rejectionReasons[req.id] || ""}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setRejectionReasons((prev) => ({
                                      ...prev,
                                      [req.id]: val,
                                    }));
                                  }}
                                  className="w-full bg-zinc-950 text-zinc-300 border border-zinc-900 rounded-xl px-3 py-1.5 text-[10.5px] focus:outline-none focus:border-teal-500 transition-all font-sans"
                                />
                              </div>

                              <div className="flex gap-2 w-full md:w-auto">
                                <button
                                  type="button"
                                  disabled={runningActions[req.id]}
                                  onClick={async () => {
                                    if (confirm(`¿Seguro que desea RECHAZAR la solicitud de ${req.userName}?`)) {
                                      setRunningActions((prev) => ({ ...prev, [req.id]: true }));
                                      try {
                                        const reason = rejectionReasons[req.id]?.trim() || "Por favor verifique sus ingresos y sustentos.";
                                        
                                        // Update request
                                        await updateDoc(doc(db, "profile_change_requests", req.id), {
                                          status: "rejected",
                                          rejectionReason: reason,
                                          auditedAt: new Date().toISOString(),
                                          auditor: "Admin"
                                        });

                                        // Audit log
                                        const logId = `log-${Date.now()}`;
                                        await setDoc(doc(db, "financial_logs", logId), {
                                          id: logId,
                                          action: "PERFIL_ACTUALIZACION_RECHAZADA",
                                          user: "Admin",
                                          details: `Se rechazó la solicitud de actualización de perfil para ${req.userName}. Motivo: ${reason}`,
                                          timestamp: Date.now()
                                        });

                                        // Notification
                                        await setDoc(doc(db, "notifications", `not-${Date.now()}`), {
                                          id: `not-${Date.now()}`,
                                          userId: req.userId,
                                          title: "❌ Solicitud de Perfil Observada",
                                          body: `Tu solicitud de actualización de datos de perfil ha sido rechazada por el área de auditoría. Razón: ${reason}`,
                                          type: "vencimiento",
                                          read: false,
                                          createdAt: new Date().toISOString()
                                        });

                                        alert("Solicitud rechazada y notificada con éxito.");
                                      } catch (err) {
                                        console.error("Error rejecting profile request:", err);
                                        alert("Error al rechazar la solicitud.");
                                      } finally {
                                        setRunningActions((prev) => ({ ...prev, [req.id]: false }));
                                      }
                                    }
                                  }}
                                  className="flex-1 md:flex-initial px-4 py-2 bg-zinc-900 hover:bg-zinc-850 hover:text-red-400 rounded-xl text-[10px] uppercase tracking-wider font-extrabold border border-zinc-850 transition-all cursor-pointer disabled:opacity-50"
                                >
                                  {runningActions[req.id] ? "Procesando..." : "Rechazar / Observar"}
                                </button>

                                <button
                                  type="button"
                                  disabled={runningActions[req.id]}
                                  onClick={async () => {
                                    if (confirm(`¿Seguro que desea APROBAR y aplicar los cambios propuestos para ${req.userName}?`)) {
                                      setRunningActions((prev) => ({ ...prev, [req.id]: true }));
                                      try {
                                        // Apply to user document
                                        const userRef = doc(db, "users", req.userId);
                                        const updatePayload: Record<string, any> = {};
                                        
                                        if (req.requestedChanges.fullName !== undefined) updatePayload.fullName = req.requestedChanges.fullName;
                                        if (req.requestedChanges.dni !== undefined) updatePayload.dni = req.requestedChanges.dni;
                                        if (req.requestedChanges.email !== undefined) updatePayload.email = req.requestedChanges.email;
                                        if (req.requestedChanges.phone !== undefined) updatePayload.phone = req.requestedChanges.phone;
                                        if (req.requestedChanges.academic && Object.keys(req.requestedChanges.academic).length > 0) {
                                          updatePayload.academic = req.requestedChanges.academic;
                                        }
                                        if (req.requestedChanges.family && Object.keys(req.requestedChanges.family).length > 0) {
                                          updatePayload.family = req.requestedChanges.family;
                                        }
                                        if (req.requestedChanges.economic && Object.keys(req.requestedChanges.economic).length > 0) {
                                          updatePayload.economic = req.requestedChanges.economic;
                                        }
                                        if (req.requestedChanges.housing && Object.keys(req.requestedChanges.housing).length > 0) {
                                          updatePayload.housing = req.requestedChanges.housing;
                                        }
                                        if (req.requestedChanges.personalReference && Object.keys(req.requestedChanges.personalReference).length > 0) {
                                          updatePayload.personalReference = req.requestedChanges.personalReference;
                                        }
                                        if (req.requestedChanges.familyReference && Object.keys(req.requestedChanges.familyReference).length > 0) {
                                          updatePayload.familyReference = req.requestedChanges.familyReference;
                                        }
                                        
                                        if (Object.keys(updatePayload).length > 0) {
                                          await updateDoc(userRef, updatePayload);
                                        }

                                        // Update request
                                        await updateDoc(doc(db, "profile_change_requests", req.id), {
                                          status: "approved",
                                          auditedAt: new Date().toISOString(),
                                          auditor: "Admin"
                                        });

                                        // Audit log
                                        const logId = `log-${Date.now()}`;
                                        await setDoc(doc(db, "financial_logs", logId), {
                                          id: logId,
                                          action: "PERFIL_ACTUALIZACION_APROBADA",
                                          user: "Admin",
                                          details: `Se aprobó y aplicó con éxito la actualización de perfil para ${req.userName}.`,
                                          timestamp: Date.now()
                                        });

                                        // Notification
                                        await setDoc(doc(db, "notifications", `not-${Date.now()}`), {
                                          id: `not-${Date.now()}`,
                                          userId: req.userId,
                                          title: "⚙️ ¡Tu Perfil ha sido Actualizado!",
                                          body: `El área de auditoría ha aprobado tu solicitud de actualización de datos de perfil. Tu ficha socioeconómica ha sido actualizada con éxito.`,
                                          type: "felicitacion",
                                          read: false,
                                          createdAt: new Date().toISOString()
                                        });

                                        alert("Solicitud aprobada y aplicados todos los cambios en el expediente del socio con éxito.");
                                      } catch (err) {
                                        console.error("Error approving profile request:", err);
                                        alert("Error al aprobar la solicitud.");
                                      } finally {
                                        setRunningActions((prev) => ({ ...prev, [req.id]: false }));
                                      }
                                    }
                                  }}
                                  className="flex-1 md:flex-initial px-5 py-2 bg-teal-500 hover:bg-teal-600 rounded-xl text-[10px] uppercase tracking-wider font-extrabold text-black hover:text-white transition-all cursor-pointer disabled:opacity-50"
                                >
                                  {runningActions[req.id] ? "Aplicando..." : "✓ Aprobar y Aplicar"}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
      </div>

    </div>
  );
};
