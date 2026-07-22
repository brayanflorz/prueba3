import React, { useState, useMemo } from "react";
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
  usersSubTab: 'validated' | 'leads' | 'evaluating';
  setUsersSubTab: (val: 'validated' | 'leads' | 'evaluating') => void;
  setSelectedProfileUser: (user: any) => void;
  setActiveProfileTab: (tab: 'dossier' | 'credits' | 'investments' | 'limits') => void;
  setSelectedUserDoc: (doc: any) => void;
  handleToggleBlockUser: (userId: string, currentBlocked: boolean) => Promise<void>;
  handleDeleteUserDoc: (userId: string, userName: string) => Promise<void>;
  handleApproveCompliance?: (userId: string, limitSol: number, limitUsd: number, rate: number) => Promise<void>;
  handleRejectCompliance?: (userId: string, reason: string) => Promise<void>;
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
    return users.map((user) => {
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
      // 2. Evaluating / Pending Compliance: !isCompliant && has uploaded both selfie and DNI front
      // 3. Lead: !isCompliant && has NOT uploaded both selfie and DNI front
      let workflowCategory: 'validated' | 'evaluating' | 'lead' = 'lead';
      if (user.isCompliant) {
        workflowCategory = 'validated';
      } else if (!user.isAdmin && selfieOk && dniFrontOk) {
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
                ({users.length})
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
          onClick={() => setUsersSubTab('leads')}
          className={`px-3 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col md:flex-row items-center justify-center gap-1.5 ${
            usersSubTab === 'leads'
              ? 'bg-amber-500/10 border border-amber-500/25 text-amber-400 font-extrabold shadow-sm shadow-amber-500/5'
              : 'text-zinc-400 hover:text-zinc-200 bg-transparent border border-transparent'
          }`}
        >
          <User className="w-3.5 h-3.5 shrink-0" />
          <span>📍 1. Leads / Prospectos ({stats.leads})</span>
        </button>

        <button
          onClick={() => setUsersSubTab('evaluating')}
          className={`px-3 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col md:flex-row items-center justify-center gap-1.5 ${
            usersSubTab === 'evaluating'
              ? 'bg-sky-500/10 border border-sky-500/25 text-sky-400 font-extrabold shadow-sm shadow-sky-500/5'
              : 'text-zinc-400 hover:text-zinc-200 bg-transparent border border-transparent'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span className="flex items-center gap-1">
            <span>📋 2. En Evaluación ({stats.evaluating})</span>
            {stats.evaluating > 0 && (
              <span className="bg-sky-500 text-black text-[8px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center animate-pulse">
                {stats.evaluating}
              </span>
            )}
          </span>
        </button>

        <button
          onClick={() => setUsersSubTab('validated')}
          className={`px-3 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col md:flex-row items-center justify-center gap-1.5 ${
            usersSubTab === 'validated'
              ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-extrabold shadow-sm shadow-emerald-500/5'
              : 'text-zinc-400 hover:text-zinc-200 bg-transparent border border-transparent'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0" />
          <span>👥 3. Socios Validados ({stats.validated})</span>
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
                          type="number"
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
                          type="number"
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
                          type="number"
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

      </div>

    </div>
  );
};
