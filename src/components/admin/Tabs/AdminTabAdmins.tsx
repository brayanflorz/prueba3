import React, { useState } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { ShieldCheck, ShieldAlert, UserPlus, Save, X, Search, CheckCircle2, Lock } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../../lib/firebase';

export function AdminTabAdmins({ currentUserEmail }: { currentUserEmail: string }) {
  const { users } = useAppStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [tempPermissions, setTempPermissions] = useState<any>({});
  const [isSaving, setIsSaving] = useState(false);

  // Only Super Admin can access this fully, but we assume the wrapper handles it.
  const isSuperAdmin = currentUserEmail === 'prestakashwk@gmail.com';

  const adminUsers = users.filter(u => u.isAdmin);
  
  // Search for regular users to promote
  const searchResults = searchTerm.length > 2 
    ? users.filter(u => !u.isAdmin && (u.email?.toLowerCase().includes(searchTerm.toLowerCase()) || u.fullName?.toLowerCase().includes(searchTerm.toLowerCase())))
    : [];

  const defaultPermissions = {
    dashboard: true,
    evaluations: false,
    users: false,
    cobranzas: false,
    cajas: false,
    comisiones: false,
    admins: false
  };

  const handlePromoteUser = async (userId: string) => {
    if (!window.confirm('¿Estás seguro de ascender a este usuario a Administrador?')) return;
    try {
      setIsSaving(true);
      await updateDoc(doc(db, 'users', userId), {
        isAdmin: true,
        permissions: defaultPermissions
      });
      setSearchTerm('');
    } catch (error) {
      console.error("Error promoting user:", error);
      alert("Error al ascender usuario.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRevokeAdmin = async (userId: string) => {
    if (!window.confirm('¿Estás seguro de revocar el acceso de administrador? El usuario volverá a ser un cliente normal.')) return;
    try {
      setIsSaving(true);
      await updateDoc(doc(db, 'users', userId), {
        isAdmin: false,
        permissions: {}
      });
    } catch (error) {
      console.error("Error revoking admin:", error);
      alert("Error al revocar acceso.");
    } finally {
      setIsSaving(false);
    }
  };

  const startEditingPermissions = (user: any) => {
    setEditingUserId(user.id);
    setTempPermissions(user.permissions || defaultPermissions);
  };

  const savePermissions = async (userId: string) => {
    try {
      setIsSaving(true);
      await updateDoc(doc(db, 'users', userId), {
        permissions: tempPermissions
      });
      setEditingUserId(null);
    } catch (error) {
      console.error("Error saving permissions:", error);
      alert("Error al guardar permisos.");
    } finally {
      setIsSaving(false);
    }
  };

  const togglePermission = (key: string) => {
    setTempPermissions((prev: any) => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const permissionLabels: Record<string, string> = {
    dashboard: "📊 Tablero (Dashboard)",
    evaluations: "📥 Evaluaciones",
    users: "👥 Clientes y Socios",
    cobranzas: "📞 Cobranzas",
    cajas: "🏦 Cajas",
    comisiones: "🤝 Comisiones",
    admins: "🛡️ Admins (Super)"
  };

  if (!isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <ShieldAlert className="w-16 h-16 text-rose-500 mb-4 opacity-80" />
        <h2 className="text-xl font-bold text-white mb-2">Acceso Restringido</h2>
        <p className="text-zinc-400">Solo el Super Administrador puede gestionar roles y permisos.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-blue-400" />
            Gestión de Administradores
          </h2>
          <p className="text-zinc-400 text-sm mt-1">
            Asigna roles y restringe el acceso a módulos específicos para tu equipo.
          </p>
        </div>
      </div>

      {/* SEARCH AND ADD NEW ADMIN */}
      <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-zinc-400" />
          Añadir Nuevo Administrador
        </h3>
        <p className="text-xs text-zinc-500 mb-4">
          Busca a un usuario registrado por correo o nombre para ascenderlo a administrador.
        </p>
        
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            type="text"
            placeholder="Buscar por correo o nombre..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
          />
        </div>

        {searchResults.length > 0 && (
          <div className="mt-4 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/50">
            {searchResults.map(u => (
              <div key={u.id} className="flex items-center justify-between p-3 border-b border-zinc-800/50 last:border-0 hover:bg-zinc-900/50 transition-colors">
                <div>
                  <div className="text-sm font-medium text-white">{u.fullName || 'Sin nombre'}</div>
                  <div className="text-xs text-zinc-500">{u.email}</div>
                </div>
                <button
                  onClick={() => handlePromoteUser(u.id)}
                  disabled={isSaving}
                  className="px-3 py-1.5 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 rounded-lg text-xs font-bold transition-colors disabled:opacity-50"
                >
                  Ascender
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ACTIVE ADMINS LIST */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Lock className="w-4 h-4 text-zinc-400" />
          Administradores Activos ({adminUsers.length})
        </h3>

        <div className="grid gap-4">
          {adminUsers.map(admin => {
            const isEditing = editingUserId === admin.id;
            const currentPerms = isEditing ? tempPermissions : (admin.permissions || defaultPermissions);
            const isSuper = admin.email === 'prestakashwk@gmail.com';

            return (
              <div key={admin.id} className={`bg-zinc-900/40 border ${isSuper ? 'border-amber-500/30' : 'border-zinc-800'} rounded-2xl p-5 transition-all`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-bold text-white">{admin.fullName || 'Admin'}</h4>
                      {isSuper && (
                        <span className="text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full border border-amber-500/30">
                          SUPER ADMIN
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-zinc-400">{admin.email}</div>
                  </div>

                  {!isSuper && (
                    <div className="flex items-center gap-2">
                      {isEditing ? (
                        <>
                          <button
                            onClick={() => savePermissions(admin.id)}
                            disabled={isSaving}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 rounded-lg text-xs font-bold transition-colors disabled:opacity-50"
                          >
                            <Save className="w-3.5 h-3.5" />
                            Guardar
                          </button>
                          <button
                            onClick={() => setEditingUserId(null)}
                            disabled={isSaving}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startEditingPermissions(admin)}
                            className="px-3 py-1.5 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 rounded-lg text-xs font-medium transition-colors"
                          >
                            Editar Permisos
                          </button>
                          <button
                            onClick={() => handleRevokeAdmin(admin.id)}
                            className="px-3 py-1.5 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 rounded-lg text-xs font-medium transition-colors"
                          >
                            Revocar
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="bg-zinc-950/50 rounded-xl p-4 border border-zinc-800/50">
                  <h5 className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-3">Permisos de Módulos</h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {Object.keys(defaultPermissions).map(key => (
                      <label 
                        key={key} 
                        className={`flex items-center justify-between p-2.5 rounded-lg border transition-all ${
                          isSuper 
                            ? 'bg-amber-500/5 border-amber-500/20 opacity-80 cursor-not-allowed' 
                            : isEditing
                              ? 'bg-zinc-900 border-zinc-700 cursor-pointer hover:border-blue-500/50'
                              : 'bg-zinc-900/50 border-zinc-800/50 opacity-80 cursor-default'
                        }`}
                      >
                        <span className="text-xs font-medium text-zinc-300">
                          {permissionLabels[key] || key}
                        </span>
                        <div className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          (isSuper || currentPerms[key]) ? 'bg-blue-500' : 'bg-zinc-700'
                        }`}>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={isSuper ? true : !!currentPerms[key]}
                            onChange={() => {
                              if (isEditing && !isSuper) togglePermission(key);
                            }}
                            disabled={!isEditing || isSuper}
                          />
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                              (isSuper || currentPerms[key]) ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
