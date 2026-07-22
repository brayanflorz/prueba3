import React from "react";
import { LayoutDashboard, Building, Sliders, XCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export function AdminSidebar(props: any) {
  const { isMobileMenuOpen, setIsMobileMenuOpen, adminTab, setAdminTab, compliancePendingUsers, onLogout, currentUserEmail } = props;
  const { loans, investments, users, cajas, referrals } = useAppStore();

  const activeAdminProfile = users.find((u: any) => u.email === currentUserEmail) || null;
  const isSuperAdmin = currentUserEmail === 'prestakashwk@gmail.com' || activeAdminProfile?.email === 'prestakashwk@gmail.com';
  const permissions = activeAdminProfile?.permissions || {};
  
  const canViewDashboard = isSuperAdmin || permissions.dashboard;
  const canViewEvaluations = isSuperAdmin || permissions.evaluations;
  const canViewUsers = isSuperAdmin || permissions.users;
  const canViewCobranzas = isSuperAdmin || permissions.cobranzas;
  const canViewCajas = isSuperAdmin || permissions.cajas;
  const canViewComisiones = isSuperAdmin || permissions.comisiones;
  const canViewAdmins = isSuperAdmin || permissions.admins;

  return (
    <>
      {/* SWISS FINTECH LEFT CONTROL SIDEBAR (collapsible on mobile/tablet) */}
              <aside className={`transition-all duration-300 ${
                isMobileMenuOpen
                  ? "fixed inset-x-0 top-0 bottom-[64px] z-[110] bg-[#09090b]/98 backdrop-blur-2xl p-6 pb-20 overflow-y-auto block lg:relative lg:inset-auto lg:z-auto lg:bg-zinc-950/85 lg:border lg:border-zinc-900 lg:rounded-2xl lg:p-4.5 lg:space-y-5.5 lg:w-[260px] lg:block lg:shadow-2xl"
                  : "hidden lg:block lg:relative lg:bg-zinc-950/85 lg:border lg:border-zinc-900 lg:rounded-2xl lg:p-4.5 lg:space-y-5.5 lg:w-[260px] lg:shadow-2xl"
              }`}>
                <div>
                  <div className="flex justify-between items-center lg:hidden mb-5 border-b border-zinc-900 pb-3">
                    <span className="text-xs font-black text-amber-500 uppercase tracking-widest font-mono">
                      🗂️ Módulos de Operación
                    </span>
                    <button
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="p-1 text-zinc-400 hover:text-white"
                    >
                      ✕
                    </button>
                  </div>
      
                  <div className="space-y-4.5">
      
                    {/* CORE OPERATIONS */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 px-1 text-zinc-400">
                        <LayoutDashboard className="w-4 h-4 text-amber-500" />
                        <span className="text-[10px] font-mono font-black uppercase tracking-wider text-amber-500/95">Operación Core</span>
                      </div>
                      <div className="flex flex-col gap-1.5 pl-0.5">
                        {canViewDashboard && (
                        <button
                          onClick={() => {
                            setAdminTab("dashboard");
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                            adminTab === "dashboard"
                              ? "bg-amber-500/10 border-amber-500/35 text-amber-300 shadow-md shadow-amber-500/5 font-black"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span>📊 Tablero Principal</span>
                          </span>
                          <span className="text-[8px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded-full">
                            HOME
                          </span>
                        </button>
                        )}
      
                        {canViewEvaluations && (
                        <button
                          onClick={() => {
                            setAdminTab("evaluations");
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                            adminTab === "evaluations"
                              ? "bg-amber-500/10 border-amber-500/35 text-amber-300 shadow-md font-black"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <span>📥 Mesa de Aprobaciones</span>
                          </span>
                          <span className="text-[9px] font-mono bg-amber-500/15 border border-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full font-black animate-pulse">
                            {compliancePendingUsers.length + 
                             loans.filter(l => l.status === 'pendiente_revision' || l.status === 'Pendiente').length + 
                             investments.filter(i => i.status === 'pending_approval' || i.status === 'pending' || i.status === 'intent_pending').length}
                          </span>
                        </button>
                        )}
      
                        {canViewUsers && (
                        <button
                          onClick={() => {
                            setAdminTab("users");
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                            adminTab === "users"
                              ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300 shadow-md font-black"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <span>👥 Clientes y Socios</span>
                          </span>
                          <div className="flex items-center gap-1">
                            {compliancePendingUsers.length > 0 && (
                              <span className="text-[8px] font-mono bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded-full font-black animate-pulse">
                                {compliancePendingUsers.length} Eval
                              </span>
                            )}
                            <span className="text-[9px] font-mono bg-zinc-800 border border-zinc-700 text-zinc-350 px-2 py-0.5 rounded-full font-black">
                              {users.filter(u => !u.isAdmin).length}
                            </span>
                          </div>
                        </button>
                        )}
      
                        {canViewCobranzas && (
                        <button
                          onClick={() => {
                            setAdminTab("cobranzas");
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                            adminTab === "cobranzas"
                              ? "bg-red-500/10 border-red-500/35 text-red-300 shadow-md font-black"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                          }`}
                        >
                          <span className="truncate">📞 Gestión de Cobranzas</span>
                          <span className="text-[9px] font-mono bg-red-500/15 border border-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-black animate-pulse">
                            {loans.filter(l => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)).length}
                          </span>
                        </button>
                        )}
                      </div>
                    </div>
      
                    {/* CASH AND TREASURY */}
                    <div className="space-y-2 pt-2 border-t border-zinc-900">
                      <div className="flex items-center gap-2 px-1 text-zinc-400">
                        <Building className="w-4 h-4 text-teal-400" />
                        <span className="text-[10px] font-mono font-black uppercase tracking-wider text-teal-400/90">Tesorería & Fondos</span>
                      </div>
                      <div className="flex flex-col gap-1.5 pl-0.5">
                        {canViewCajas && (
                        <button
                          onClick={() => {
                            setAdminTab("cajas");
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                            adminTab === "cajas"
                              ? "bg-teal-500/10 border-teal-500/35 text-teal-300 shadow-md font-black"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                          }`}
                        >
                          <span className="truncate">🏦 Bóvedas / Cajas</span>
                          <span className="text-[9px] font-mono bg-teal-500/15 border border-teal-500/20 text-teal-400 px-2 py-0.5 rounded-full font-black">
                            {cajas.filter((c) => c.status !== "Eliminada").length}
                          </span>
                        </button>
                        )}
                      </div>
                    </div>
      
                    {/* AUXILIARY MODULES */}
                    <div className="space-y-2 pt-2 border-t border-zinc-900">
                      <div className="flex items-center gap-2 px-1 text-zinc-400">
                        <Sliders className="w-4 h-4 text-zinc-400" />
                        <span className="text-[10px] font-mono font-black uppercase tracking-wider text-zinc-400/90">Gestión Auxiliar</span>
                      </div>
                      <div className="flex flex-col gap-1.5 pl-0.5">
                        {canViewComisiones && (
                        <button
                          onClick={() => {
                            setAdminTab("comisiones");
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                            adminTab === "comisiones"
                              ? "bg-purple-500/10 border-purple-500/35 text-purple-300 shadow-md"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                          }`}
                        >
                          <span className="truncate">🤝 Socios de Enlace</span>
                          <span className="text-[9px] font-mono bg-purple-500/15 border border-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full font-black">
                            {referrals.length}
                          </span>
                        </button>
                        )}
      
                        {isSuperAdmin && (
                        <button
                          onClick={() => {
                            setAdminTab("logs");
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                            adminTab === "logs"
                              ? "bg-violet-500/10 border-violet-500/35 text-violet-350 shadow-md"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                          }`}
                        >
                          <span className="truncate">⚡ Bitácora</span>
                        </button>
                        )}
                        
                        {canViewAdmins && (
                        <button
                          onClick={() => {
                            setAdminTab("admins");
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                            adminTab === "admins"
                              ? "bg-blue-500/10 border-blue-500/35 text-blue-300 shadow-md font-black"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                          }`}
                        >
                          <span className="truncate">🛡️ Administradores</span>
                        </button>
                        )}
                      </div>
                    </div>
      
                    {/* LOGOUT EXIT BUTTON INSIDE SIDEBAR */}
                    <div className="pt-3 border-t border-zinc-900">
                      <button
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          if (onLogout) onLogout();
                        }}
                        className="w-full text-left px-3 py-2 text-[11px] font-black uppercase tracking-wide flex items-center justify-between rounded-xl border border-rose-500/15 bg-rose-500/5 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-all cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                          <span>🚪 Salir del Panel</span>
                        </span>
                        <span className="text-[8px] font-mono bg-rose-500/15 border border-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded-full font-black">
                          EXIT
                        </span>
                      </button>
                    </div>
      
                  </div>
                </div>
              </aside>
    </>
  );
}
