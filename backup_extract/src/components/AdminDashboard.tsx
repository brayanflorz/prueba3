/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import {
  Users,
  Coins,
  TrendingUp,
  ShieldCheck,
  FileCheck,
  MapPin,
  Mail,
  Phone,
  Calendar,
  CheckCircle2,
  XCircle,
  Sliders,
  RefreshCw,
  Lock,
  Unlock,
  Building,
  Activity,
  ChevronRight,
  Search,
  Eye,
  CreditCard,
  Check,
  AlertCircle,
  FileText,
  DollarSign,
  Briefcase,
  Menu,
  X,
  Clock,
  AlertTriangle,
  Sparkles,
  LayoutDashboard,
} from "lucide-react";
import { db } from "../lib/firebase";
import { RestructuredUsersTab } from "./RestructuredUsersTab";
import { ValidatedClientProfileModal } from "./ValidatedClientProfileModal";
import { LoanApprovalDeskCard } from "./LoanApprovalDeskCard";
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  writeBatch,
} from "firebase/firestore";
import { useCajaArqueo } from "../hooks/useCajaArqueo";
import { NotificationType } from "../types";
import { formatCurrency, formatPercentage } from "../utils/formatter";
import DashboardCajas from "./DashboardCajas";
import { DocumentManagerModal } from "./DocumentManagerModal";
import { motion, AnimatePresence } from "motion/react";

interface AdminDashboardProps {
  onAddNotification: (
    title: string,
    body: string,
    type: NotificationType,
  ) => void;
  currentUserEmail: string;
  onLogout?: () => void;
}

const formatMoneyDecimal = (val: number): string => {
  return (val || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatMoneySymbol = (val: number, currency: string): string => {
  const sym = currency === "SOL" ? "S/. " : "$ ";
  return `${sym}${formatMoneyDecimal(val)}`;
};

export default function AdminDashboard({
  onAddNotification,
  currentUserEmail,
  onLogout,
}: AdminDashboardProps) {
  const [rawUsers, setUsers] = useState<any[]>([]);
  const [userBinaries, setUserBinaries] = useState<Record<string, any>>({});

  const users = useMemo(() => {
    return rawUsers.map((u) => {
      const binaries = userBinaries[u.id];
      const docSelfie = u.documents?.selfie;
      const docDniFront = u.documents?.dniFront;
      const docDniBack = u.documents?.dniBack;
      const docUtilityBill = u.documents?.utilityBill;

      const mergedSelfie = (binaries?.selfie && binaries.selfie !== "uploaded_selfie_placeholder") ? binaries.selfie : docSelfie;
      const mergedDniFront = (binaries?.dniFront && binaries.dniFront !== "uploaded_dnifront_placeholder") ? binaries.dniFront : docDniFront;
      const mergedDniBack = (binaries?.dniBack && binaries.dniBack !== "uploaded_dniback_placeholder") ? binaries.dniBack : docDniBack;
      const mergedUtilityBill = (binaries?.utilityBill && binaries.utilityBill !== "uploaded_utilitybill_placeholder") ? binaries.utilityBill : docUtilityBill;

      return {
        ...u,
        documents: {
          ...u.documents,
          selfie: mergedSelfie,
          dniFront: mergedDniFront,
          dniBack: mergedDniBack,
          utilityBill: mergedUtilityBill,
        },
      };
    });
  }, [rawUsers, userBinaries]);
  const [loans, setLoans] = useState<any[]>([]);

  // --- REAL-TIME GEOFENCING (GEO-VALLA) ALERTS COMPUTATION ---
  const geofencingAlerts = useMemo(() => {
    const alerts: any[] = [];
    users.forEach((u) => {
      // Find the user's latest loan with coordinates
      const userLoans = loans.filter(l => l.userId === u.id);
      if (userLoans.length === 0) return;
      
      const sortedLoans = [...userLoans].sort((a, b) => {
        const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return db - da; // newest first
      });
      
      const latestLoan = sortedLoans[0];
      const loanLoc = latestLoan.coordinates;
      const loginLoc = u.lastLoginLocation;
      
      if (loanLoc && loanLoc.latitude && loanLoc.longitude && loginLoc && loginLoc.latitude && loginLoc.longitude) {
        const lat1 = Number(loanLoc.latitude);
        const lon1 = Number(loanLoc.longitude);
        const lat2 = Number(loginLoc.latitude);
        const lon2 = Number(loginLoc.longitude);
        
        const R = 6371; // Earth's radius in km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = 
          Math.sin(dLat/2) * Math.sin(dLat/2) +
          Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
          Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;
        
        if (distance > 50) {
          alerts.push({
            id: `geo-${u.id}-${latestLoan.id}`,
            userId: u.id,
            userFullName: u.fullName || "Socio WK",
            email: u.email,
            distanceKm: distance,
            loanId: latestLoan.id,
            loanLocation: {
              latitude: lat1,
              longitude: lon1,
              address: latestLoan.location || "Dirección de Solicitud"
            },
            loginLocation: {
              latitude: lat2,
              longitude: lon2,
              address: loginLoc.address || "Ubicación Sesión"
            },
            timestamp: loginLoc.timestamp || latestLoan.createdAt
          });
        }
      }
    });
    return alerts;
  }, [users, loans]);

  const [investments, setInvestments] = useState<any[]>([]);
  const [withdrawalRequests, setWithdrawalRequests] = useState<any[]>([]);
  const [profileChangeRequests, setProfileChangeRequests] = useState<any[]>([]);
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [profileRequestFilter, setProfileRequestFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [selectedAllocationCajaId, setSelectedAllocationCajaId] = useState<string>('');
  const [selectedPayoutCajaId, setSelectedPayoutCajaId] = useState<string>('');
  const [withdrawalPayoutOpNum, setWithdrawalPayoutOpNum] = useState<string>('');
  const [withdrawalPayoutBank, setWithdrawalPayoutBank] = useState<string>('BCP');
  const [cajas, setCajas] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [runningActions, setRunningActions] = useState<Record<string, boolean>>({});
  const [showClearDbModal, setShowClearDbModal] = useState<boolean>(false);
  const [isClearingProgress, setIsClearingProgress] = useState<string>("");
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const [promptDialog, setPromptDialog] = useState<{
    isOpen: boolean;
    title: string;
    description?: string;
    inputs: Array<{
      key: string;
      label: string;
      type: 'text' | 'number';
      defaultValue: string;
      placeholder?: string;
    }>;
    onSubmit: (values: Record<string, string>) => void | Promise<void>;
  } | null>(null);
  const [aiInsightUser, setAiInsightUser] = useState<any | null>(null);
  const [aiInsightText, setAiInsightText] = useState<string>("");
  const [loadingInsight, setLoadingInsight] = useState<boolean>(false);

  // Tab control: 'dashboard' | 'evaluations' | 'loans' | 'vouchers' | 'users' | 'cajas' | 'vencimientos' | 'ampliaciones' | 'comisiones' | 'arqueos' | 'logs' | 'cobranzas' | 'reportes' | 'investments' | 'withdrawals'
  const [adminTab, setAdminTab] = useState<
    | "dashboard"
    | "evaluations"
    | "loans"
    | "vouchers"
    | "users"
    | "cajas"
    | "vencimientos"
    | "ampliaciones"
    | "comisiones"
    | "arqueos"
    | "logs"
    | "cobranzas"
    | "reportes"
    | "investments"
    | "withdrawals"
  >("dashboard");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loanStatusFilter, setLoanStatusFilter] = useState<string>("Todos");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  // Selected user for dossier inspection modal
  const [selectedUserDoc, setSelectedUserDoc] = useState<any | null>(null);
  const [expandedUserTableId, setExpandedUserTableId] = useState<string | null>(
    null,
  );

  // Restructured client management states
  const [usersSubTab, setUsersSubTab] = useState<'validated' | 'leads' | 'evaluating'>('validated');
  const [selectedProfileUser, setSelectedProfileUser] = useState<any | null>(null);

  // Sync selectedProfileUser with the live users state when users collection changes
  useEffect(() => {
    if (selectedProfileUser && users && users.length > 0) {
      const liveUserObj = users.find(u => u.id === selectedProfileUser.id);
      if (liveUserObj) {
        // Only update if there is an actual difference to avoid infinite re-renders
        if (JSON.stringify(liveUserObj) !== JSON.stringify(selectedProfileUser)) {
          setSelectedProfileUser(liveUserObj);
        }
      }
    }
  }, [users, selectedProfileUser?.id]);

  const [activeProfileTab, setActiveProfileTab] = useState<'dossier' | 'credits' | 'investments' | 'lines'>('dossier');
  const [collectorNoteInput, setCollectorNoteInput] = useState<string>("");
  const [approvalsActiveTab, setApprovalsActiveTab] = useState<'compliance' | 'loans' | 'investments' | 'ampliaciones' | 'withdrawals'>('compliance');
  const [cajasActiveTab, setCajasActiveTab] = useState<'bovedas' | 'arqueos' | 'reportes'>('bovedas');
  const [selectedProfileLoanId, setSelectedProfileLoanId] = useState<string | null>(null);

  // Editing credit limits state
  const [editingLimitUserId, setEditingLimitUserId] = useState<string | null>(
    null,
  );
  const [limitSolInput, setLimitSolInput] = useState<number>(0);
  const [limitUsdInput, setLimitUsdInput] = useState<number>(0);
  const [interestRateInput, setInterestRateInput] = useState<number>(20);

  // New Caja form states
  const [newCajaName, setNewCajaName] = useState<string>("");
  const [newCajaCurrency, setNewCajaCurrency] = useState<"SOL" | "USD">("SOL");
  const [newCajaBalance, setNewCajaBalance] = useState<string>("10000");

  // Interactive Auditing and Counter-Offer States
  const [expandedLoanId, setExpandedLoanId] = useState<string | null>(null);
  const [counterAmount, setCounterAmount] = useState<string>("");
  const [counterTerm, setCounterTerm] = useState<string>("");
  const [counterFrequency, setCounterFrequency] = useState<
    "semanal" | "quincenal" | "mensual"
  >("mensual");
  const [counterRate, setCounterRate] = useState<string>("");
  const [counterSystem, setCounterSystem] = useState<"francés" | "americano">(
    "francés",
  );

  // New states for Ampliaciones and Referrals
  const [expansions, setExpansions] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [rejectionReasonInput, setRejectionReasonInput] = useState<string>("");
  const [expandedVoucherId, setExpandedVoucherId] = useState<string | null>(null);
  const [showRejectExpansionId, setShowRejectExpansionId] = useState<
    string | null
  >(null);

  // CRM & Reporting collections states
  const [activeCallLoan, setActiveCallLoan] = useState<any | null>(null);
  const [compromisoFecha, setCompromisoFecha] = useState<string>("");
  const [compromisoNota, setCompromisoNota] = useState<string>("");
  const [reportingStartDate, setReportingStartDate] = useState<string>("");
  const [reportingEndDate, setReportingEndDate] = useState<string>("");
  const [ocrExcelQuery, setOcrExcelQuery] = useState<string>("");
  const [viewingReceipt, setViewingReceipt] = useState<any | null>(null);
  const [viewingReceiptLoan, setViewingReceiptLoan] = useState<any | null>(null);
  const [viewingExpansionTicket, setViewingExpansionTicket] = useState<any | null>(null);
  const [viewingLoanRequestTicket, setViewingLoanRequestTicket] = useState<any | null>(null);
  const [viewingInvestmentRequestTicket, setViewingInvestmentRequestTicket] = useState<any | null>(null);
  const [viewingTicketUser, setViewingTicketUser] = useState<any | null>(null);
  const [cronStatus, setCronStatus] = useState<{ loading: boolean; message: string; results?: any } | null>(null);


  // Manual Referral Register form states
  const [manualReferrerId, setManualReferrerId] = useState<string>("");
  const [manualReferredName, setManualReferredName] = useState<string>("");
  const [manualReferredPhone, setManualReferredPhone] = useState<string>("");

  // Custom states for security bypass controls (Gemini Studio iframe testing)
  const [bypassLocation, setBypassLocation] = useState<boolean>(false);
  const [bypassNotifications, setBypassNotifications] = useState<boolean>(false);
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [settingsSuccessMessage, setSettingsSuccessMessage] = useState<string | null>(null);

  // Load current system controls from Firestore on mount
  useEffect(() => {
    const unsubControls = onSnapshot(doc(db, "system_settings", "controls"), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setBypassLocation(!!data.bypassLocation);
        setBypassNotifications(!!data.bypassNotifications);
      }
    }, (err) => {
      console.warn("Could not subscribe to system settings in AdminDashboard:", err);
    });
    return () => unsubControls();
  }, []);

  const handleSaveSystemSettings = async (locBypass: boolean, notifBypass: boolean) => {
    setIsSavingSettings(true);
    setSettingsSuccessMessage(null);
    try {
      const docRef = doc(db, 'system_settings', 'controls');
      await setDoc(docRef, {
        bypassLocation: locBypass,
        bypassNotifications: notifBypass,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      localStorage.setItem('bypass_location_local', locBypass ? 'true' : 'false');
      localStorage.setItem('bypass_notifications_local', notifBypass ? 'true' : 'false');

      setSettingsSuccessMessage("¡Ajustes de seguridad del sistema actualizados con éxito!");
      setTimeout(() => setSettingsSuccessMessage(null), 4000);
    } catch (err: any) {
      console.error("Error saving system settings:", err);
      alert("Error al actualizar ajustes: " + err.message);
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Custom states for global collections and mobile UI
  const [isNavOpen, setIsNavOpen] = useState<boolean>(false);
  const [filterVencimiento, setFilterVencimiento] = useState<
    "todos" | "vencidos" | "proximos"
  >("todos");

  // Extra filters for the consolidated cobro portfolio
  const [filterVencimientoDate, setFilterVencimientoDate] =
    useState<string>("");
  const [filterAmountMin, setFilterAmountMin] = useState<string>("");
  const [filterAmountMax, setFilterAmountMax] = useState<string>("");
  const [filterPaymentState, setFilterPaymentState] = useState<
    "all" | "pending" | "overdue" | "upcoming" | "paid"
  >("all");

  // Collapsible detailed dossier view
  const [expandedUserDossierId, setExpandedUserDossierId] = useState<
    string | null
  >(null);

  // States for dossier collapsible cards
  const [dossierSections, setDossierSections] = useState({
    personal: true,
    academic: true,
    economic: true,
    family: true,
    references: true,
  });

  // Client dossier image zoom & rotation controllers
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotationAngle, setRotationAngle] = useState<number>(0);

  // Fullscreen Lightbox state
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState<number>(1);
  const [lightboxRotation, setLightboxRotation] = useState<number>(0);

  // Editing client dossier modal state
  const [isEditingDossier, setIsEditingDossier] = useState<boolean>(false);
  const [editDossierForm, setEditDossierForm] = useState<any>({});

  // Dummy variables to satisfy dead legacy blocks
  const arqueoCajaId = "";
  const setArqueoCajaId = (_val: string) => {};
  const arqueoRealBalance = "";
  const setArqueoRealBalance = (_val: string) => {};
  const arqueoNotes = "";
  const setArqueoNotes = (_val: string) => {};
  const handleCreateArqueoCaja = () => {};
  const arqueosHistory: any[] = [];
  const fondeoCajaId = "";
  const setFondeoCajaId = (_val: string) => {};
  const fondeoAmount = "";
  const setFondeoAmount = (_val: string) => {};
  const fondeoConcept = "";
  const setFondeoConcept = (_val: string) => {};
  const handleFondeoCaja = () => {};
  const cajaMovimientos: any[] = [];



  // Financial Logs state
  const [adminDisburseVouchers, setAdminDisburseVouchers] = useState<Record<string, string>>({});
  const [adminDisburseOps, setAdminDisburseOps] = useState<Record<string, string>>({});
  const [adminInvestAmounts, setAdminInvestAmounts] = useState<Record<string, string>>({});
  const [adminInvestOps, setAdminInvestOps] = useState<Record<string, string>>({});
  const [adminInvestBanks, setAdminInvestBanks] = useState<Record<string, string>>({});
  const [adminInvestRejections, setAdminInvestRejections] = useState<Record<string, string>>({});
  const [financialLogs, setFinancialLogs] = useState<any[]>([]);

  const handleClearDatabase = async () => {
    try {
      setLoading(true);
      setIsClearingProgress("Iniciando purga de datos...");
      // 1. Clear local storage but preserve the administrator session to avoid logout confusion
      const currentSession = localStorage.getItem("wk_usersession");
      localStorage.clear();
      if (currentSession) {
        localStorage.setItem("wk_usersession", currentSession);
      }
      localStorage.setItem("wk_approved_interest_rate", "20");

      console.log("Starting secure client-side complete database wipe...");
      
      const collectionsToClear = [
        "users",
        "loans",
        "investments",
        "cajas",
        "caja_movimientos",
        "limit_expansions",
        "referrals",
        "notifications",
        "financial_logs",
        "caja_arqueos",
      ];

      for (const colName of collectionsToClear) {
        try {
          setIsClearingProgress(`Vaciando colección: "${colName.toUpperCase()}"...`);
          console.log(`Clearing collection: ${colName}...`);
          const querySnapshot = await getDocs(collection(db, colName));
          let batch = writeBatch(db);
          let opsCount = 0;

          for (const docSnap of querySnapshot.docs) {
            // If deleting from users table, preserve the root admin account
            if (colName === "users") {
              const docData = docSnap.data();
              const isAdminEmail = docData?.email?.toLowerCase().trim() === "prestakashwk@gmail.com";
              const isAdminFlag = docData?.isAdmin === true;
              const isRootId = docSnap.id === "admin_wk_root";
              
              if (isRootId || isAdminEmail || isAdminFlag) {
                // Keep admin with clean details
                batch.set(doc(db, "users", docSnap.id), {
                  uid: docSnap.id,
                  email: "prestakashwk@gmail.com",
                  fullName: "Administrador Principal WK",
                  names: "Administrador",
                  lastNames: "Principal WK",
                  dni: "10203040",
                  phone: "999888777",
                  isAdmin: true,
                  isCompliant: true,
                  creditLimitSol: 50000,
                  creditLimitUsd: 15000,
                  bankAccounts: [],
                  evaluationResult: null,
                  passwordHashSimulated: "admin123",
                  family: { maritalStatus: "Soltero(a)", dependentsCount: 0 },
                  academic: { degreeLevel: "Administrador" },
                  economic: { monthlyIncome: 0, monthlyExpenses: 0, existingDebts: 0 },
                  createdAt: new Date().toISOString()
                });
                opsCount++;
                if (opsCount >= 300) {
                  await batch.commit();
                  batch = writeBatch(db);
                  opsCount = 0;
                }
                continue;
              }
            }

            // Otherwise, delete completely
            batch.delete(doc(db, colName, docSnap.id));
            opsCount++;
            if (opsCount >= 300) {
              await batch.commit();
              batch = writeBatch(db);
              opsCount = 0;
            }
          }

          if (opsCount > 0) {
            await batch.commit();
          }
          console.log(`Collection ${colName} successfully cleared.`);
        } catch (collectionError: any) {
          console.warn(`Non-blocking warning: Failed to clear collection "${colName}". Skipping to next...`, collectionError);
        }
      }

      setIsClearingProgress("Re-verificando cuenta administradora...");
      // 3. Re-verify root admin documentation is created cleanly on client-side
      await setDoc(doc(db, "users", "admin_wk_root"), {
        uid: "admin_wk_root",
        email: "prestakashwk@gmail.com",
        fullName: "Administrador Principal WK",
        names: "Administrador",
        lastNames: "Principal WK",
        dni: "10203040",
        phone: "999888777",
        isAdmin: true,
        isCompliant: true,
        creditLimitSol: 50000,
        creditLimitUsd: 15000,
        bankAccounts: [],
        passwordHashSimulated: "admin123",
        family: { maritalStatus: "Soltero(a)", dependentsCount: 0 },
        academic: { degreeLevel: "Administrador" },
        economic: { monthlyIncome: 0, monthlyExpenses: 0, existingDebts: 0 },
        createdAt: new Date().toISOString()
      }, { merge: true });

      setIsClearingProgress("¡Completado!");
      alert(
        "✅ ¡BASE DE DATOS LIMPIADA CON ÉXITO!\n\nSe removieron por completo todas las cajas, cartera, historial de abonos, notificaciones, ampliaciones y socios ficticios de todas las colecciones. La plataforma informática ahora está 100% limpia y en S/. 0 del sistema para que lleves un control real desde el inicio."
      );
      setShowClearDbModal(false);
      setIsClearingProgress("");
      window.location.reload();
    } catch (err: any) {
      console.error("Error clearing database completely:", err);
      alert("Error al limpiar la base de datos: " + err.message);
      setIsClearingProgress("");
      setLoading(false);
    }
  };

  // AI-powered and Governance actions for Padrón de Socios (Partner Registry)
  const handleGenerateUserInsight = async (user: any) => {
    try {
      setAiInsightUser(user);
      setLoadingInsight(true);
      setAiInsightText("");
      const response = await fetch("/api/admin/user-insight", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ user }),
      });
      const data = await response.json();
      if (data.success) {
        setAiInsightText(data.insight);
      } else {
        setAiInsightText("⚠️ Error al generar el informe de riesgo: " + data.error);
      }
    } catch (e: any) {
      console.error(e);
      setAiInsightText("⚠️ Error de comunicación del motor de IA: " + e.message);
    } finally {
      setLoadingInsight(false);
    }
  };

  const handleToggleBlockUser = async (userId: string, currentBlocked: boolean) => {
    if (userId === "admin_wk_root" || userId === "prestakashwk@gmail.com") {
      alert("❌ Por razones de gobernanza de la plataforma, está prohibido autosuspender o bloquear la cuenta del Administrador Principal.");
      return;
    }
    setConfirmDialog({
      isOpen: true,
      title: currentBlocked ? "🔓 Levantar Suspensión/Bloqueo" : "🔒 Suspender Acceso - Bloqueo",
      description: currentBlocked 
        ? "¿Está seguro de desbloquear la ficha de este socio? Volverá a recuperar el acceso ordinario inmediato."
        : "¿Está absolutamente seguro de suspender y bloquear a este socio? Se le impedirá de forma inmediata el inicio de sesión y la visualización de sus líneas u operaciones activas.",
      confirmLabel: currentBlocked ? "Sí, Desbloquear Socio" : "Sí, Suspender Acceso",
      onConfirm: async () => {
        try {
          await updateDoc(doc(db, "users", userId), {
            isBlocked: !currentBlocked,
            updatedAt: new Date().toISOString()
          });
          onAddNotification(
            currentBlocked ? "🔓 ACCESO RESTABLECIDO" : "🔒 SOCIO SUSPENDIDO/BLOQUEADO",
            `La cuenta del socio ha sido ${currentBlocked ? 'desbloqueada' : 'bloqueada'} exitosamente.`,
            "info"
          );
          setConfirmDialog(null);
        } catch (err: any) {
          console.error(err);
          alert("Error de gobernanza al suspender cuenta: " + err.message);
        }
      }
    });
  };

  const handleToggleAdminUser = async (userId: string, currentAdmin: boolean) => {
    if (userId === "admin_wk_root") {
      alert("❌ No se pueden revocar los permisos de administración a la cuenta raíz de soporte corporativo.");
      return;
    }
    setConfirmDialog({
      isOpen: true,
      title: currentAdmin ? "🛡️ Degradar Cuenta Administradora" : "🔑 Convertir en Administrador del Sistema",
      description: currentAdmin
        ? "¿Está seguro de quitar las credenciales de administración de este socio? Retornará de inmediato a la categoría de socio ordinario sin privilegios de tesorería y bovedas de las cajas."
        : "¿Está absolutamente seguro de promover a este socio a Administrador Principal? Se le concederá pleno acceso de control sobre todas las cajas bovedas, préstamos y purga de base de datos.",
      confirmLabel: currentAdmin ? "Sí, Degradar Cuenta" : "Sí, Promover a Admin",
      onConfirm: async () => {
        try {
          await updateDoc(doc(db, "users", userId), {
            isAdmin: !currentAdmin,
            updatedAt: new Date().toISOString()
          });
          onAddNotification(
            currentAdmin ? "🛡️ ADMINISTRADOR REMOVIDO" : "🔑 ADMINISTRADOR ESTABLECIDO",
            `El usuario ha sido ${currentAdmin ? 'removido' : 'promovido'} como administrador del sistema Prestakash Wk.`,
            "aprobada"
          );
          setConfirmDialog(null);
        } catch (err: any) {
          console.error(err);
          alert("Error de gobernanza de roles: " + err.message);
        }
      }
    });
  };

  const handleDeleteUserDoc = async (userId: string, userName: string) => {
    if (userId === "admin_wk_root" || userId === "prestakashwk@gmail.com") {
      alert("❌ No es posible eliminar definitivamente al administrador principal de la base de datos.");
      return;
    }
    setConfirmDialog({
      isOpen: true,
      title: "🗑️ Eliminar Socio Definitivamente",
      description: `¿Está seguro de eliminar definitivamente a "${userName}" del padrón de socios? Esta operación es una eliminación permanente en la nube Firestore y se perderán todos sus datos y expedientes de solvencia.`,
      confirmLabel: "Eliminar Definitivamente",
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, "users", userId));
          onAddNotification(
            "🗑️ SOCIO PURGADO",
            `El socio "${userName}" ha sido eliminado con éxito de las bases de datos de Prestakash Wk.`,
            "info"
          );
          setConfirmDialog(null);
        } catch (err: any) {
          console.error(err);
          alert("Error al eliminar socio: " + err.message);
        }
      }
    });
  };

  const handleAddCollectorNote = async (userId: string, noteText: string) => {
    if (!noteText.trim()) return;
    try {
      const userRef = doc(db, "users", userId);
      const originalUser = users.find((u) => u.id === userId);
      const currentNotes = originalUser?.collectorNotes || [];
      const newNote = {
        id: `note-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date: new Date().toLocaleDateString("es-PE") + " " + new Date().toLocaleTimeString("es-PE"),
        text: noteText.trim(),
        author: currentUserEmail || "Administrador",
      };
      const updatedNotes = [newNote, ...currentNotes];
      await updateDoc(userRef, { collectorNotes: updatedNotes });
      setCollectorNoteInput("");
      
      // Update the local modal user state immediately
      if (selectedProfileUser && selectedProfileUser.id === userId) {
        setSelectedProfileUser({
          ...selectedProfileUser,
          collectorNotes: updatedNotes
        });
      }

      onAddNotification(
        "📞 SEGUIMIENTO DE COBRANZA",
        `Se registró la bitácora de contacto para el socio con éxito.`,
        "info"
      );
    } catch (e: any) {
      console.error(e);
      alert("Error al registrar comentario de seguimiento: " + e.message);
    }
  };

  const handleAddCustomTag = async (userId: string, tag: string) => {
    if (!tag.trim()) return;
    try {
      const userRef = doc(db, "users", userId);
      const originalUser = users.find((u) => u.id === userId);
      const currentTags = originalUser?.customTags || [];
      if (currentTags.includes(tag.trim())) return;
      const updatedTags = [...currentTags, tag.trim()];
      await updateDoc(userRef, { customTags: updatedTags });

      if (selectedProfileUser && selectedProfileUser.id === userId) {
        setSelectedProfileUser({
          ...selectedProfileUser,
          customTags: updatedTags
        });
      }
      onAddNotification(
        "🏷️ ETIQUETA AÑADIDA",
        `Se ha asignado la etiqueta "${tag}" al socio con éxito.`,
        "info"
      );
    } catch (err: any) {
      console.error(err);
      alert("Error al añadir etiqueta personalizada: " + err.message);
    }
  };

  const handleRemoveCustomTag = async (userId: string, tag: string) => {
    try {
      const userRef = doc(db, "users", userId);
      const originalUser = users.find((u) => u.id === userId);
      const currentTags = originalUser?.customTags || [];
      const updatedTags = currentTags.filter((t: string) => t !== tag);
      await updateDoc(userRef, { customTags: updatedTags });

      if (selectedProfileUser && selectedProfileUser.id === userId) {
        setSelectedProfileUser({
          ...selectedProfileUser,
          customTags: updatedTags
        });
      }
      onAddNotification(
        "🗑️ ETIQUETA ELIMINADA",
        `Se ha removido la etiqueta "${tag}" del socio con éxito.`,
        "info"
      );
    } catch (err: any) {
      console.error(err);
      alert("Error al remover etiqueta personalizada: " + err.message);
    }
  };

  // Subscribe to real-time collections
  useEffect(() => {
    setLoading(true);

    // 1. Users snapshot
    const unsubUsers = onSnapshot(
      collection(db, "users"),
      (snapshot) => {
        const uList: any[] = [];
        snapshot.forEach((snapDoc) => {
          uList.push({ id: snapDoc.id, ...snapDoc.data() });
        });
        setUsers(uList);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching users snapshot in admin:", err);
      },
    );

    // 1b. User Binaries snapshot
    const unsubBinaries = onSnapshot(
      collection(db, "user_binaries"),
      (snapshot) => {
        const binMap: Record<string, any> = {};
        snapshot.forEach((snapDoc) => {
          binMap[snapDoc.id] = snapDoc.data();
        });
        setUserBinaries(binMap);
      },
      (err) => {
        console.error("Error fetching user binaries snapshot in admin:", err);
      }
    );

    // 2. Loans snapshot
    const unsubLoans = onSnapshot(collection(db, "loans"), (snapshot) => {
      const lList: any[] = [];
      snapshot.forEach((snapDoc) => {
        lList.push({ id: snapDoc.id, ...snapDoc.data() });
      });
      setLoans(lList);
    });

    // 3. Investments snapshot
    const unsubInvestments = onSnapshot(
      collection(db, "investments"),
      (snapshot) => {
        const iList: any[] = [];
        snapshot.forEach((snapDoc) => {
          iList.push({ id: snapDoc.id, ...snapDoc.data() });
        });
        setInvestments(iList);
      },
    );

    // 3b. Withdrawal Requests snapshot
    const unsubWithdrawals = onSnapshot(
      collection(db, "withdrawal_requests"),
      (snapshot) => {
        const wList: any[] = [];
        snapshot.forEach((snapDoc) => {
          wList.push({ id: snapDoc.id, ...snapDoc.data() });
        });
        wList.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setWithdrawalRequests(wList);
      },
    );

    // 3c. Profile Change Requests snapshot
    const unsubProfileRequests = onSnapshot(
      collection(db, "profile_change_requests"),
      (snapshot) => {
        const pList: any[] = [];
        snapshot.forEach((snapDoc) => {
          pList.push({ id: snapDoc.id, ...snapDoc.data() });
        });
        pList.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setProfileChangeRequests(pList);
      },
    );

    // 4. Cajas snapshot
    const unsubCajas = onSnapshot(
      collection(db, "cajas"),
      (snapshot) => {
        const cList: any[] = [];
        snapshot.forEach((snapDoc) => {
          cList.push({ id: snapDoc.id, ...snapDoc.data() });
        });
        setCajas(cList);
      },
      (err) => {
        console.error("Error fetching cajas snapshot in admin:", err);
      },
    );

    // 5. Expansions snapshot
    const unsubExpansions = onSnapshot(
      collection(db, "limit_expansions"),
      (snapshot) => {
        const eList: any[] = [];
        snapshot.forEach((snapDoc) => {
          eList.push({ id: snapDoc.id, ...snapDoc.data() });
        });
        // Sort: pending first, then by date descending
        eList.sort((a, b) => {
          if (a.status === "pending" && b.status !== "pending") return -1;
          if (a.status !== "pending" && b.status === "pending") return 1;
          return (
            new Date(b.createdAt || "").getTime() -
            new Date(a.createdAt || "").getTime()
          );
        });
        setExpansions(eList);
      },
      (err) => {
        console.error("Error fetching expansions snapshot in admin:", err);
      },
    );

    // 6. Referrals snapshot
    const unsubReferrals = onSnapshot(
      collection(db, "referrals"),
      (snapshot) => {
        const rList: any[] = [];
        snapshot.forEach((snapDoc) => {
          rList.push({ id: snapDoc.id, ...snapDoc.data() });
        });
        setReferrals(rList);
      },
      (err) => {
        console.error("Error fetching referrals snapshot in admin:", err);
      },
    );

    // 8. Financial logs snapshot
    const unsubLogs = onSnapshot(
      collection(db, "financial_logs"),
      (snapshot) => {
        const lList: any[] = [];
        snapshot.forEach((snapDoc) => {
          lList.push({ id: snapDoc.id, ...snapDoc.data() });
        });
        // Sort: timestamp descending (newest first)
        lList.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        setFinancialLogs(lList);
      },
      (err) => {
        console.error("Error fetching financial_logs snapshot in admin:", err);
      },
    );

    return () => {
      unsubUsers();
      unsubBinaries();
      unsubLoans();
      unsubInvestments();
      unsubWithdrawals();
      unsubProfileRequests();
      unsubCajas();
      unsubExpansions();
      unsubReferrals();
      unsubLogs();
    };
  }, []);

  // Listen for quick tag events dispatched from user cards
  useEffect(() => {
    const handleQuickTagEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail && customEvent.detail.userId && customEvent.detail.tag) {
        handleAddCustomTag(customEvent.detail.userId, customEvent.detail.tag);
      }
    };
    window.addEventListener("add-quick-tag", handleQuickTagEvent);
    return () => {
      window.removeEventListener("add-quick-tag", handleQuickTagEvent);
    };
  }, [users]);

  // Filter clients requiring document/compliance evaluation (including those with status 'pending' or active uploads, or any registered profile)
  const compliancePendingUsers = users.filter(
    (u) =>
      !u.isAdmin &&
      !u.isCompliant &&
      (u.complianceStatus === "pendiente_revision" ||
        u.complianceStatus === "pending" ||
        u.documents?.selfie ||
        u.documents?.dniFront ||
        u.documents?.dniBack ||
        u.documents?.utilityBill ||
        u.fullName),
  );

  // Filter loans that have pending payment clearing requests
  const loansWithPendingVouchers = loans.filter(
    (l) => l.pendingVouchers && l.pendingVouchers.length > 0,
  );

  // Action: Approve compliance and set limits
  // Generic real-time auditing and logging recorder for critical financial events
  const logFinancialAction = async (
    userId: string,
    operationId: string,
    operationType: string,
    amount: number,
    currency: string,
    details: string,
  ) => {
    try {
      const formattedAmt = formatCurrency(amount, currency);
      const logId = `fin-log-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      await setDoc(doc(db, "financial_logs", logId), {
        id: logId,
        timestamp: Date.now(),
        userId,
        operationId,
        operationType, // "SOLICITUD_PRESTAMO" | "APROBACION_CREDITO" | "DESEMBOLSO" | "AJUSTE_TASA"
        amountFormatted: formattedAmt,
        details,
      });
    } catch (err) {
      console.error("Error logging financial action:", err);
    }
  };

  const handleApproveCompliance = async (
    userId: string,
    limitsol: number,
    limitusd: number,
    interestRate?: number,
  ) => {
    const actionKey = `approve-${userId}`;
    if (runningActions[actionKey]) return;
    setRunningActions((prev) => ({ ...prev, [actionKey]: true }));
    try {
      const userRef = doc(db, "users", userId);
      const userObj = users.find((u) => u.id === userId);
      const name = userObj?.fullName || "Cliente Prestakash Wk";
      const finalInterestRate =
        interestRate !== undefined && !isNaN(interestRate) ? interestRate : 20;

      await updateDoc(userRef, {
        isCompliant: true,
        complianceStatus: "approved",
        creditLimitSol: limitsol,
        creditLimitUsd: limitusd,
        approvedInterestRate: finalInterestRate,
      });

      // Log financial action automatically in Firestore
      await logFinancialAction(
        userId,
        userId,
        "APROBACION_CREDITO",
        limitsol,
        "SOL",
        `Aprobación de expediente de socio. Línea del socio habilitada con un cupo asignado de S/ ${limitsol.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} PEN y $ ${limitusd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD, tasa fijada en ${finalInterestRate.toFixed(2)}% TEM.`,
      );

      // Send persistent user notification
      const item = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
        title: "🎉 ¡LÍNEA DE CRÉDITO ACTIVADA!",
        body: `Hola ${name}, su dossier legal ha sido aprobado. Se habilitó una línea autorizada de S/ ${limitsol.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} y $ ${limitusd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} con una tasa de interés de ${finalInterestRate.toFixed(2)}% TEM.`,
        type: "aprobada" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: userId,
        read: false,
      };
      await setDoc(doc(db, "notifications", item.id), item);

      onAddNotification(
        "📂 EXPEDIENTE APROBADO",
        `Se ha habilitado legalmente la cuenta de ${name} con líneas de S/.${limitsol} / $${limitusd} USD y tasa de ${finalInterestRate}% mensual.`,
        "aprobada",
      );

      if (selectedUserDoc?.id === userId) {
        setSelectedUserDoc(null);
      }
    } catch (e) {
      console.error(e);
      alert("Error al aprobar expediente compliance.");
    } finally {
      setRunningActions((prev) => ({ ...prev, [actionKey]: false }));
    }
  };

  // Action: Approve Limit Expansion Request
  const handleApproveExpansion = async (
    expId: string,
    customApprovedAmount?: number,
  ) => {
    try {
      const expObj = expansions.find((e) => e.id === expId);
      if (!expObj) return;

      const requested = expObj.requestedLimit;
      const approvedAmount =
        customApprovedAmount !== undefined ? customApprovedAmount : requested;

      // 1. Update the limit_expansions document
      await updateDoc(doc(db, "limit_expansions", expId), {
        status: "approved",
        approvedLimit: approvedAmount,
        processedAt: new Date().toISOString(),
      });

      // 2. Update the user document based on correct currency
      const userRef = doc(db, "users", expObj.userId);
      const isSol = expObj.activeLineCurrency === "SOL";

      const updatePayload: any = {};
      if (isSol) {
        updatePayload.creditLimitSol = approvedAmount;
      } else {
        updatePayload.creditLimitUsd = approvedAmount;
      }

      await updateDoc(userRef, updatePayload);

      // 3. Send Notification to the client
      const notId = `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      const item = {
        id: notId,
        title: "🎉 ¡AMPLIACIÓN DE LÍNEA APROBADA!",
        body: `Excelente noticia: su solicitud de ampliación de línea de crédito ha sido evaluada y APROBADA por el monto de ${isSol ? "S/. " : "$ "}${approvedAmount.toLocaleString("es-PE")}. Su saldo ya se encuentra disponible para giros inmediatos.`,
        type: "aprobada" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: expObj.userId,
        read: false,
      };
      await setDoc(doc(db, "notifications", notId), item);

      onAddNotification(
        "📈 AMPLIACIÓN AUTORIZADA",
        `Se aprobó la ampliación del cliente ${expObj.clientName} a un límite de ${isSol ? "S/." : "$"}${approvedAmount.toLocaleString()}`,
        "aprobada",
      );
    } catch (e) {
      console.error("Error approving expansion:", e);
      alert("Error técnico al aprobar la ampliación.");
    }
  };

  // Action: Reject Limit Expansion Request
  const handleRejectExpansion = async (expId: string, reason: string) => {
    try {
      const expObj = expansions.find((e) => e.id === expId);
      if (!expObj) return;

      // Update expansion doc
      await updateDoc(doc(db, "limit_expansions", expId), {
        status: "rejected",
        rejectionReason: reason || "Políticas de Riesgo y Capacidad de Pago",
        processedAt: new Date().toISOString(),
      });

      // Send Notification to client
      const notId = `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      const item = {
        id: notId,
        title: "❌ AMPLIACIÓN DENEGADA",
        body: `Su solicitud de incremento de línea por ${expObj.activeLineCurrency === "SOL" ? "S/. " : "$ "}${expObj.requestedLimit.toLocaleString()} fue evaluada de forma desfavorable en esta oportunidad debido a: ${reason || "Políticas de riesgo crediticio."} Mantenga sus pagos puntuales para reevaluaciones futuras.`,
        type: "rechazada" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: expObj.userId,
        read: false,
      };
      await setDoc(doc(db, "notifications", notId), item);

      onAddNotification(
        "⚡ EXPEDIENTE DENEGADO",
        `Se denegó la ampliación de ${expObj.clientName} por motivo: ${reason}`,
        "rechazada",
      );
    } catch (e) {
      console.error("Error rejecting expansion:", e);
      alert("Error técnico al rechazar.");
    }
  };

  // Action: Manual Referral creation inside back-office
  const handleRegisterManualReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !manualReferrerId ||
      !manualReferredName.trim() ||
      !manualReferredPhone.trim()
    ) {
      alert("Por favor complete todos los datos del formulario de referidos.");
      return;
    }

    const referrerObj = users.find((u) => u.id === manualReferrerId);
    if (!referrerObj) {
      alert("Socio padrino inválido o no encontrado.");
      return;
    }

    try {
      const refId = `ref-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      const item = {
        id: refId,
        referrerId: manualReferrerId,
        referrerName: referrerObj.fullName || "Socio Recurrente",
        name: manualReferredName.trim(),
        phone: manualReferredPhone.trim(),
        status: "Registrado",
        earned: 0,
        date: new Date().toLocaleDateString("es-PE", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, "referrals", refId), item);

      onAddNotification(
        "👥 ADICIÓN MANUAL DE SOCIO",
        `Se registró de forma manual el referido ${manualReferredName} para el Socio Padrino: ${referrerObj.fullName}`,
        "info",
      );

      // Reset
      setManualReferredName("");
      setManualReferredPhone("");
      alert("¡Socio enrolado con éxito en la red de comisiones!");
    } catch (err) {
      console.error(err);
      alert("Error al registrar afiliado.");
    }
  };

  // Action: Liquidate/Pay commission manually to the referrer
  const handleLiquidateReferralCommission = async (
    referralId: string,
    comAmount: number,
  ) => {
    try {
      const refObj = referrals.find((r) => r.id === referralId);
      if (!refObj) {
        alert("No se encontró el registro de referido.");
        return;
      }

      const referrerId = refObj.referrerId;
      if (!referrerId) {
        alert("El registro de referido no contiene un ID de padrino válido.");
        return;
      }

      // Update the referral document in Firestore
      await updateDoc(doc(db, "referrals", referralId), {
        status: "Comisión Liquidada",
        earned: Number(comAmount),
        liquidatedAt: new Date().toISOString(),
      });

      // Update the referrer's total earnings in their user document!
      const userRef = doc(db, "users", referrerId);
      const referrerUser = users.find((u) => u.id === referrerId);
      const currentEarned = referrerUser?.referralEarnings || 0;
      const newEarned = currentEarned + Number(comAmount);

      await updateDoc(userRef, {
        referralEarnings: newEarned,
      });

      // Send persistent notification to referrer
      const item = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
        title: "💰 COMISIÓN DE SOCIOS COBRADA",
        body: `¡Felicidades! Se ha liquidado una comisión de S/. ${comAmount.toLocaleString()} de tu referido ${refObj.name} por liquidar sus obligaciones a tiempo. El abono ya figura en tu saldo de comisiones retirables.`,
        type: "aprobada" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: referrerId,
        read: false,
      };
      await setDoc(doc(db, "notifications", item.id), item);

      onAddNotification(
        "💵 COMISIÓN DE REFERIDO LIQUIDADA",
        `Se transfirió S/. ${comAmount} a la cuenta del Socio Padrino: ${refObj.referrerName || "Socio"}. Estado cambiado a Comisión Liquidada.`,
        "aprobada",
      );
    } catch (e) {
      console.error("Error liquidating referral commission:", e);
      alert("Error técnico al liquidar la comisión.");
    }
  };

  // Action: Link referral friend to a loan or Client
  const handleLinkReferralToUser = async (
    referralId: string,
    referredUserId: string,
  ) => {
    try {
      const linkedUser = users.find((u) => u.id === referredUserId);
      if (!linkedUser) return;

      await updateDoc(doc(db, "referrals", referralId), {
        referredUserId: referredUserId,
        referredUserName: linkedUser.fullName || "",
        status: "Crédito Activo", // Change status when active
      });

      onAddNotification(
        "🔗 REFERIDO VINCULADO",
        `Se vinculó la cuenta de ${linkedUser.fullName} con el referido registrado.`,
        "info",
      );
    } catch (e) {
      console.error(e);
      alert("Error al vincular referido.");
    }
  };

  const parseNumberRobust = (input: string | number): number => {
    if (typeof input === "number") return input;
    if (!input) return 0;
    let clean = input.trim();
    if (clean.includes(".") && clean.includes(",")) {
      if (clean.indexOf(".") < clean.indexOf(",")) {
        clean = clean.replace(/\./g, "").replace(/,/g, ".");
      } else {
        clean = clean.replace(/,/g, "");
      }
    } else {
      if (clean.includes(",")) {
        const lastCommaIndex = clean.lastIndexOf(",");
        if (
          lastCommaIndex === clean.length - 3 ||
          lastCommaIndex === clean.length - 2
        ) {
          clean = clean.replace(/,/g, ".");
        } else {
          clean = clean.replace(/,/g, "");
        }
      }
    }
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  // Cajas custom management operations
  const handleCreateCaja = async (
    name: string,
    currency: "SOL" | "USD",
    initialBalanceVal: string | number,
  ) => {
    try {
      if (!name) {
        alert("Ingrese el nombre o alias de la caja.");
        return;
      }
      const initialBalance = parseNumberRobust(initialBalanceVal);
      const newId = `caja-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      const item = {
        id: newId,
        name,
        currency,
        balance: initialBalance,
        status: "Activa" as "Activa" | "Inactiva",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "cajas", newId), item);
      onAddNotification(
        "🏦 CAJA REGISTRADA",
        `Se ha creado la Caja "${name}" (${currency}) con un saldo inicial de ${currency === "SOL" ? "S/. " : "$ "}${initialBalance}.`,
        "aprobada",
      );
    } catch (e) {
      console.error(e);
      alert("Error al registrar caja en la nube.");
    }
  };

  // Sends a counter-offer to the client
  const handleSendCounterOffer = async (
    loanId: string,
    customAmount?: number,
    customTerm?: number,
    customRate?: number,
    customFreq?: string,
    customSys?: string
  ) => {
    try {
      const amt = customAmount !== undefined ? customAmount : Number(counterAmount);
      const term = customTerm !== undefined ? customTerm : Number(counterTerm);
      const rateVal = customRate !== undefined ? customRate : (Number(counterRate) || 3.5);
      const freq = customFreq !== undefined ? customFreq : counterFrequency;
      const sys = customSys !== undefined ? customSys : counterSystem;

      if (!amt || !term) {
        alert(
          "Por favor complete el monto y el plazo propuestos para la contra-oferta.",
        );
        return;
      }

      if (
        isNaN(amt) ||
        amt <= 0 ||
        isNaN(term) ||
        term <= 0 ||
        isNaN(rateVal) ||
        rateVal <= 0
      ) {
        alert("Valores de monto, tasa (TEM) o plazo inválidos.");
        return;
      }

      await updateDoc(doc(db, "loans", loanId), {
        status: "pending_client_acceptance",
        counterProposedAmount: amt,
        counterProposedTermMonths: term,
        counterProposedFrequency: freq,
        counterProposedInterestRate: rateVal,
        counterProposedSystem: sys,
        updatedAt: new Date().toISOString(),
      });

      // Fetch user ID to write an in-app notification
      try {
        const loanSnap = await getDoc(doc(db, "loans", loanId));
        if (loanSnap.exists()) {
          const lData = loanSnap.data();
          if (lData?.userId) {
            const notifId = `not-counter-${Date.now()}`;
            await setDoc(doc(db, "notifications", notifId), {
              id: notifId,
              userId: lData.userId,
              title: "💬 Nueva Propuesta Crediticia Recibida",
              body: `El comité de riesgo ha enviado una propuesta alternativa para su crédito ${loanId} por ${lData.currency === 'SOL' ? 'S/.' : '$'} ${amt.toLocaleString()} a ${term} meses (${freq}). Por favor ingrese al portal para aceptarla o rechazarla.`,
              type: "info",
              read: false,
              createdAt: new Date().toISOString()
            });
          }
        }
      } catch (err) {
        console.error("Error creating notifications:", err);
      }

      onAddNotification(
        "💬 CONTRA-OFERTA ENVIADA",
        `Se ha enviado una propuesta de contra-oferta de S/. ${amt.toLocaleString()} (${freq}) al deudor para el crédito #${loanId} con TEM ${rateVal}%.`,
        "info",
      );

      setExpandedLoanId(null);
      setCounterAmount("");
      setCounterTerm("");
      setCounterRate("");
    } catch (e) {
      console.error(e);
      alert("Error al registrar contra-oferta.");
    }
  };

  const logCajaMovimiento = async (
    cajaId: string,
    cajaName: string,
    currency: string,
    type: "INGRESO" | "EGRESO",
    amount: number,
    concept: string,
    details?: string,
  ) => {
    try {
      const id = `mov-${Date.now()}-${Math.floor(Math.random() * 8999 + 1000)}`;
      await setDoc(doc(db, "caja_movimientos", id), {
        id,
        cajaId,
        cajaName,
        currency,
        type,
        amount: Number(amount),
        concept,
        details: details || "",
        timestamp: Date.now(),
        date:
          new Date().toLocaleDateString("es-PE") +
          " " +
          new Date().toLocaleTimeString("es-PE", {
            hour: "2-digit",
            minute: "2-digit",
          }),
      });
    } catch (e) {
      console.error("Error logging caja movement:", e);
    }
  };

  const handleAdjustCajaBalance = async (
    cajaId: string,
    depositAmt: number,
  ) => {
    try {
      const caja = cajas.find((c) => c.id === cajaId);
      if (!caja) return;

      const newBalance = Math.max(0, caja.balance + depositAmt);
      await updateDoc(doc(db, "cajas", cajaId), {
        balance: newBalance,
        updatedAt: new Date().toISOString(),
      });

      const label =
        depositAmt >= 0 ? "Inyección de Capital" : "Retiro de Ajuste";
      const movementType = depositAmt >= 0 ? "INGRESO" : "EGRESO";
      await logCajaMovimiento(
        cajaId,
        caja.name,
        caja.currency,
        movementType,
        Math.abs(depositAmt),
        label,
        "Ajuste de balances manual realizado por superintendencia de tesorería.",
      );

      onAddNotification(
        "💰 AJUSTE DE CAJA",
        `Caja "${caja.name}" ajustada (${label}). Nuevo Saldo: ${caja.currency === "SOL" ? "S/. " : "$ "}${newBalance}`,
        "info",
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleCajaStatus = async (cajaId: string) => {
    try {
      const caja = cajas.find((c) => c.id === cajaId);
      if (!caja) return;
      const nextStatus = caja.status === "Activa" ? "Inactiva" : "Activa";
      await updateDoc(doc(db, "cajas", cajaId), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      onAddNotification(
        "🔒 STATUS DE CAJA ACTUALIZADO",
        `La Caja "${caja.name}" ha sido marcada como "${nextStatus}".`,
        "info",
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteCaja = async (cajaId: string) => {
    try {
      const caja = cajas.find((c) => c.id === cajaId);
      if (!caja) return;
      if (caja.balance > 0) {
        alert(
          "No se puede eliminar una caja activa que aún posee fondos. Retire o transfiera el capital primero.",
        );
        return;
      }
      setConfirmDialog({
        isOpen: true,
        title: "🗑️ Eliminar Caja Corporativa",
        description: `¿Está seguro de eliminar de forma irrevocable la caja de operaciones "${caja.name}"? Esta acción desactivará la bóveda y registrará el retiro del sistema.`,
        confirmLabel: "Eliminar Caja",
        onConfirm: async () => {
          try {
            await updateDoc(doc(db, "cajas", cajaId), {
              status: "Eliminada",
              updatedAt: new Date().toISOString(),
            });
            onAddNotification(
              "🗑️ CAJA ELIMINADA",
              `La Caja "${caja.name}" ha sido desactivada y removida del sistema de forma segura.`,
              "info",
            );
            setConfirmDialog(null);
          } catch (err: any) {
            console.error("Error al eliminar caja:", err);
            alert("No se pudo eliminar la caja: " + err.message);
          }
        }
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Action: Disburse a pending loan using a selected Active Caja with a compulsory Voucher/Comprobante ID
  const handleDisburseLoanWithCaja = async (
    loan: any,
    selectedCajaId: string,
    voucherId: string,
    voucherImage?: string,
  ) => {
    try {
      if (!selectedCajaId) {
        alert(
          "Debe seleccionar una Caja activa con fondos suficientes para el desembolso.",
        );
        return;
      }

      if (!voucherId || !voucherId.trim()) {
        alert(
          '🚫 Error de Validación: El "ID de comprobante/voucher" es estrictamente OBLIGATORIO para registrar la salida fiscal de Tesorería.',
        );
        return;
      }

      const caja = cajas.find((c) => c.id === selectedCajaId);
      if (!caja) {
        alert("La Caja seleccionada no existe o no se encuentra disponible.");
        return;
      }

      if (caja.currency !== loan.currency) {
        alert(
          `Moneda incompatible: La caja está en ${caja.currency} pero el préstamo requiere ${loan.currency}.`,
        );
        return;
      }

      if (caja.balance < loan.amount) {
        const symb = loan.currency === "SOL" ? "S/." : "$";
        onAddNotification(
          "❌ ERROR DE TRANSFERENCIA - CAJA SIN LIQUIDEZ",
          `No se pudo girar ${symb} ${loan.amount.toLocaleString()} de la Caja "${caja.name}" por saldo insuficiente.`,
          "rechazada",
        );
        alert(
          `Fondos insuficientes en la Caja "${caja.name}": El saldo actual es ${caja.currency === "SOL" ? "S/. " : "$ "}${caja.balance.toFixed(2)}, pero el préstamo solicita ${caja.currency === "SOL" ? "S/. " : "$ "}${loan.amount.toFixed(2)}.`,
        );
        return;
      }

      // Subtract Balance
      const newBalance = caja.balance - loan.amount;

      // Update Caja Balance in Firestore
      await updateDoc(doc(db, "cajas", selectedCajaId), {
        balance: newBalance,
        updatedAt: new Date().toISOString(),
      });

      // Log the movement inside caja_movimientos
      const movId = `mov-disb-${loan.id}-${Date.now()}`;
      await setDoc(doc(db, "caja_movimientos", movId), {
        id: movId,
        cajaId: selectedCajaId,
        cajaName: caja.name,
        currency: caja.currency,
        type: "EGRESO",
        amount: Number(loan.amount),
        concept: `Desembolso Crédito ${loan.id}`,
        details: `Debito para abonar préstamo. Voucher de transferencia bancaria de egreso: ${voucherId}`,
        timestamp: Date.now(),
        date:
          new Date().toLocaleDateString("es-PE") +
          " " +
          new Date().toLocaleTimeString("es-PE", {
            hour: "2-digit",
            minute: "2-digit",
          }),
      });

      // Update Loan status to 'Al día'
      await updateDoc(doc(db, "loans", loan.id), {
        status: "Al día",
        disbursedFromCajaId: selectedCajaId,
        outTransferVoucherId: voucherId,
        outTransferVoucherImage: voucherImage || "",
        dateDisbursed: new Date().toLocaleDateString("es-PE", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
      });

      // Audit Tracing Logs
      await logFinancialAction(
        loan.userId,
        loan.id,
        "DESEMBOLSO",
        loan.amount,
        loan.currency,
        `Giro de desembolso debitado de la Caja "${caja.name}". El comprobante/voucher asignado es "${voucherId}". Se requiere verificación física.`,
      );

      const symb = loan.currency === "SOL" ? "S/." : "$";

      // Send persistent notification for active loan info to the user
      const item = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
        title: "💵 DESEMBOLSO EN TRÁMITE DE VERIFICACIÓN",
        body: `Su solicitud crediticia ${loan.id} por ${symb} ${loan.amount.toLocaleString()} ha sido emitida de Tesorería por la caja ${caja.name} (Voucher: ${voucherId}). Los fondos están pendientes de conciliación bancaria final.`,
        type: "info" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: loan.userId,
        read: false,
      };
      await setDoc(doc(db, "notifications", item.id), item);

      onAddNotification(
        "💵 DESEMBOLSO EMITIDO",
        `Se debitaron ${symb}${loan.amount} de la Caja "${caja.name}" (Comprobante: ${voucherId}). Préstamo asignado como "Pendiente de Validación".`,
        "info",
      );
    } catch (e) {
      console.error("Error disbursing loan from caja:", e);
      alert("Error técnico al desembolsar de caja.");
    }
  };

  const handleVerifyDisbursementVoucher = async (loan: any) => {
    try {
      // 1. Update status to 'Al día'
      await updateDoc(doc(db, "loans", loan.id), {
        status: "Al día",
        voucherVerified: true,
        dateVerified: new Date().toLocaleDateString("es-PE"),
      });

      // 2. Log financial action
      await logFinancialAction(
        loan.userId,
        loan.id,
        "APROBACION_CREDITO",
        loan.amount,
        loan.currency,
        `Voucher ID "${loan.outTransferVoucherId}" verificado por auditoría y aprobado correctamente. Crédito oficialmente marcado "Al día".`,
      );

      // 3. Send Success Notification to user
      const symb = loan.currency === "SOL" ? "S/." : "$";
      const item = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
        title: "💵 ¡VOUCHER VERIFICADO Y CRÉDITO ACTIVO!",
        body: `Felicidades, su solicitud crediticia ${loan.id} por ${symb} ${loan.amount.toLocaleString()} ha sido aprobada. El comprobante de transferencia ${loan.outTransferVoucherId} fue validado correctamente por administración.`,
        type: "aprobada" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: loan.userId,
        read: false,
      };
      await setDoc(doc(db, "notifications", item.id), item);

      onAddNotification(
        "👑 COMPROBANTE VERIFICADO",
        `El voucher ${loan.outTransferVoucherId} del crédito ${loan.id} fue verificado. El préstamo ha sido habilitado como "Al día" y se notificó al cliente.`,
        "aprobada",
      );
    } catch (err) {
      console.error("Error verifying disbursement voucher:", err);
      alert("Error al verificar el comprobante.");
    }
  };



  const handleUpdateDossierFields = async (userId: string, fields: any) => {
    try {
      const userRef = doc(db, "users", userId);
      await updateDoc(userRef, {
        fullName: fields.fullName || "",
        dni: fields.dni || "",
        phone: fields.phone || "",
        academic: {
          degreeLevel: fields.academicDegree || "Profesional",
          careerName: fields.careerName || "",
          institution: fields.institution || "",
          status: fields.academicStatus || "",
        },
        family: {
          maritalStatus: fields.maritalStatus || "Soltero(a)",
          dependentsCount: Number(fields.dependentsCount || 0),
          spouseFullName: fields.spouseFullName || "",
          spouseDni: fields.spouseDni || "",
          spouseWorkplace: fields.spouseWorkplace || "",
          spouseMonthlyIncome: Number(fields.spouseMonthlyIncome || 0),
        },
        economic: {
          monthlyIncome: Number(fields.monthlyIncome || 0),
          additionalIncome: Number(fields.additionalIncome || 0),
          monthlyExpenses: Number(fields.monthlyExpenses || 0),
          existingDebts: Number(fields.existingDebts || 0),
          employmentType: fields.employmentType || "Otros",
          rucNumber: fields.rucNumber || "",
          occupation: fields.occupation || "",
          businessSector: fields.businessSector || "",
          companyName: fields.companyName || "",
          workAddress: fields.workAddress || "",
          workPhone: fields.workPhone || "",
          businessYears: Number(fields.businessYears || 0),
        },
        housing: {
          address: fields.address || "",
          district: fields.district || "",
          city: fields.city || "",
          housingType: fields.housingType || "",
          province: fields.province || "",
          department: fields.department || "",
          monthlyRent: Number(fields.monthlyRent || 0),
          timeLiving: fields.timeLiving || "",
        },
        personalReference: {
          fullName: fields.personalRefName || "",
          phone: fields.personalRefPhone || "",
          relationship: fields.personalRefRel || "",
        },
        familyReference: {
          fullName: fields.familyRefName || "",
          phone: fields.familyRefPhone || "",
          relationship: fields.familyRefRel || "",
        },
      });

      // Update selectedUserDoc locally to update the modal UI instantly!
      setSelectedUserDoc((prev: any) => {
        if (!prev) return null;
        return {
          ...prev,
          user: {
            ...prev.user,
            fullName: fields.fullName,
            dni: fields.dni,
            phone: fields.phone,
            academic: {
              degreeLevel: fields.academicDegree,
              careerName: fields.careerName,
              institution: fields.institution,
              status: fields.academicStatus,
            },
            family: {
              maritalStatus: fields.maritalStatus,
              dependentsCount: Number(fields.dependentsCount || 0),
              spouseFullName: fields.spouseFullName,
              spouseDni: fields.spouseDni,
              spouseWorkplace: fields.spouseWorkplace,
              spouseMonthlyIncome: Number(fields.spouseMonthlyIncome || 0),
            },
            economic: {
              monthlyIncome: Number(fields.monthlyIncome || 0),
              additionalIncome: Number(fields.additionalIncome || 0),
              monthlyExpenses: Number(fields.monthlyExpenses || 0),
              existingDebts: Number(fields.existingDebts || 0),
              employmentType: fields.employmentType,
              rucNumber: fields.rucNumber,
              occupation: fields.occupation,
              businessSector: fields.businessSector,
              companyName: fields.companyName,
              workAddress: fields.workAddress,
              workPhone: fields.workPhone,
              businessYears: Number(fields.businessYears || 0),
            },
            housing: {
              address: fields.address,
              district: fields.district,
              city: fields.city,
              housingType: fields.housingType,
              province: fields.province,
              department: fields.department,
              monthlyRent: Number(fields.monthlyRent || 0),
              timeLiving: fields.timeLiving,
            },
            personalReference: {
              fullName: fields.personalRefName,
              phone: fields.personalRefPhone,
              relationship: fields.personalRefRel,
            },
            familyReference: {
              fullName: fields.familyRefName,
              phone: fields.familyRefPhone,
              relationship: fields.familyRefRel,
            },
          },
        };
      });

      // Also update selectedProfileUser so ValidatedClientProfileModal refreshes reactively!
      if (selectedProfileUser && selectedProfileUser.id === userId) {
        setSelectedProfileUser((prev: any) => {
          if (!prev) return null;
          return {
            ...prev,
            fullName: fields.fullName,
            dni: fields.dni,
            phone: fields.phone,
            academic: {
              ...prev.academic,
              degreeLevel: fields.academicDegree,
              careerName: fields.careerName,
              institution: fields.institution,
              status: fields.academicStatus,
            },
            family: {
              ...prev.family,
              maritalStatus: fields.maritalStatus,
              dependentsCount: Number(fields.dependentsCount || 0),
              spouseFullName: fields.spouseFullName,
              spouseDni: fields.spouseDni,
              spouseWorkplace: fields.spouseWorkplace,
              spouseMonthlyIncome: Number(fields.spouseMonthlyIncome || 0),
            },
            economic: {
              ...prev.economic,
              monthlyIncome: Number(fields.monthlyIncome || 0),
              additionalIncome: Number(fields.additionalIncome || 0),
              monthlyExpenses: Number(fields.monthlyExpenses || 0),
              existingDebts: Number(fields.existingDebts || 0),
              employmentType: fields.employmentType,
              rucNumber: fields.rucNumber,
              occupation: fields.occupation,
              businessSector: fields.businessSector,
              companyName: fields.companyName,
              workAddress: fields.workAddress,
              workPhone: fields.workPhone,
              businessYears: Number(fields.businessYears || 0),
            },
            housing: {
              ...prev.housing,
              address: fields.address,
              district: fields.district,
              city: fields.city,
              housingType: fields.housingType,
              province: fields.province,
              department: fields.department,
              monthlyRent: Number(fields.monthlyRent || 0),
              timeLiving: fields.timeLiving,
            },
            personalReference: {
              ...prev.personalReference,
              fullName: fields.personalRefName,
              phone: fields.personalRefPhone,
              relationship: fields.personalRefRel,
            },
            familyReference: {
              ...prev.familyReference,
              fullName: fields.familyRefName,
              phone: fields.familyRefPhone,
              relationship: fields.familyRefRel,
            },
          };
        });
      }

      setIsEditingDossier(false);
      onAddNotification(
        "📝 EXPEDIENTE CORREGIDO",
        `Se guardaron las correcciones del dossier de ${fields.fullName} con éxito.`,
        "info",
      );
      alert("✅ Cambios guardados con éxito en la ficha del deudor.");
    } catch (err: any) {
      console.error("Error updating dossier fields:", err);
      alert("Error técnico al guardar correcciones: " + err.message);
    }
  };

  // Action: Reject compliance and reset documents
  const handleRejectCompliance = async (userId: string, reason: string) => {
    const actionKey = `reject-${userId}`;
    if (runningActions[actionKey]) return;
    setRunningActions((prev) => ({ ...prev, [actionKey]: true }));
    try {
      const userRef = doc(db, "users", userId);
      const userObj = users.find((u) => u.id === userId);
      const name = userObj?.fullName || "Cliente Prestakash Wk";

      await updateDoc(userRef, {
        isCompliant: false,
        complianceStatus: "rejected",
        documents: {
          selfie: null,
          dniFront: null,
          dniBack: null,
          utilityBill: null,
        },
      });

      // Send notification
      const item = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
        title: "⚠️ EXPEDIENTE RECHAZADO",
        body: `Su dossier ha sido denegado por políticas de riesgo: ${reason || "Documentos DNI ilegibles o cortados"}. Por favor suba nuevamente sus fotos.`,
        type: "rechazada" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: userId,
        read: false,
      };
      await setDoc(doc(db, "notifications", item.id), item);

      onAddNotification(
        "⚠️ EXPEDIENTE RECHAZADO",
        `Se ha descartado el dossier de ${name} y se le solicitó re-subir capturas.`,
        "rechazada",
      );

      if (selectedUserDoc?.id === userId) {
        setSelectedUserDoc(null);
      }
    } catch (e) {
      console.error(e);
      alert("Error al rechazar expediente.");
    } finally {
      setRunningActions((prev) => ({ ...prev, [actionKey]: false }));
    }
  };

  // Action: Modify credit limits directly
  const handleUpdateLimits = async (
    userId: string,
    limitsol: number,
    limitusd: number,
    interestRate?: number,
  ) => {
    try {
      const userRef = doc(db, "users", userId);
      const originalUser = users.find((u) => u.id === userId);

      const updateData: any = {
        creditLimitSol: Number(limitsol),
        creditLimitUsd: Number(limitusd),
      };
      if (interestRate !== undefined && !isNaN(interestRate)) {
        updateData.approvedInterestRate = Number(interestRate);
      }
      await updateDoc(userRef, updateData);

      // Determine if a rate adjustment has taken place to log it correctly
      const oldRate = originalUser?.approvedInterestRate ?? 20;
      const newRate =
        interestRate !== undefined && !isNaN(interestRate)
          ? Number(interestRate)
          : oldRate;
      if (oldRate !== newRate) {
        await logFinancialAction(
          userId,
          userId,
          "AJUSTE_TASA",
          0,
          "SOL",
          `Ajuste de tasa de interés pactada para el socio. Tasa modificada de ${oldRate.toFixed(2)}% TEM a ${newRate.toFixed(2)}% TEM.`,
        );
      }

      setEditingLimitUserId(null);
      onAddNotification(
        "💰 LÍNEA Y TASA AJUSTADA",
        `Se modificó la línea de crédito y tasa pactada del cliente ID: ${userId} de forma directa.`,
        "info",
      );
    } catch (e) {
      console.error(e);
    }
  };

  // Action: Approve voucher payment
  const handleApproveVoucher = async (loanId: string, voucher: any) => {
    try {
      const loanObj = loans.find((l) => l.id === loanId);
      if (!loanObj) return;

      setPromptDialog({
        isOpen: true,
        title: "Conciliación de Abono (Auditoría Fiscal)",
        description: `Revise o modifique los datos declarados por el cliente antes de la conciliación fiscal y amortización.`,
        inputs: [
          { key: "realAmount", label: "Monto Real Recibido", type: "number", defaultValue: String(voucher.amount) },
          { key: "realOpNum", label: "N° de Operación Real", type: "text", defaultValue: String(voucher.opNumber) },
          { key: "realBankName", label: "Banco de Destino Real", type: "text", defaultValue: String(voucher.bankName || "YAPE / PLIN") },
          { key: "compVal", label: "Interés Compensatorio Imputado (Opcional)", type: "number", defaultValue: "0.00" },
          { key: "moraVal", label: "Interés Moratorio Imputado (Opcional)", type: "number", defaultValue: "0.00" }
        ],
        onSubmit: async (values) => {
          try {
            const compVal = values.compVal || "0.00";
            const moraVal = values.moraVal || "0.00";
            const amountVal = Number(values.realAmount) || Number(voucher.amount) || 0;
            const opNumVal = values.realOpNum || voucher.opNumber;
            const bankNameVal = values.realBankName || voucher.bankName || "Pago Movil";
            
            const interes_pagado = Number(compVal) || 0;
            const interes_moratorio = Number(moraVal) || 0;
            const capital_pagado = Math.max(0, amountVal - (interes_pagado + interes_moratorio));

            const remainingVouchers = (loanObj.pendingVouchers || []).filter(
              (v: any) => v.id !== voucher.id,
            );
            
            // Check if the payment type is an installment payment
            const isInstallment = voucher.type === "installment" || String(voucher.typeName || "").toLowerCase().includes("cuota") || String(voucher.type || "").toLowerCase().includes("installment");
            const nextPaidCount = (loanObj.installmentsPaid || 0) + (isInstallment ? 1 : 0);

            // Update the installment status in the schedule array from 'En revisión' to 'Pagado'
            let updatedSchedule = [...(loanObj.schedule || [])];
            if (isInstallment) {
              const reviewIdx = updatedSchedule.findIndex((s: any) => s.status === "En revisión");
              if (reviewIdx !== -1) {
                updatedSchedule[reviewIdx] = {
                  ...updatedSchedule[reviewIdx],
                  status: "Pagado",
                };
              } else {
                const pendIdx = updatedSchedule.findIndex((s: any) => s.status === "Pendiente");
                if (pendIdx !== -1) {
                  updatedSchedule[pendIdx] = {
                    ...updatedSchedule[pendIdx],
                    status: "Pagado",
                  };
                }
              }
            }

            const updatedHistory = [
              {
                id: `pay-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
                date: voucher.date || new Date().toLocaleDateString("es-PE"),
                amount: amountVal,
                interes_pagado: interes_pagado,
                interes_moratorio: interes_moratorio,
                capital_pagado: capital_pagado,
                bankName: bankNameVal,
                opNumber: opNumVal,
                type: voucher.typeName || "Amortización de Cuota SBS",
                voucherAttached: voucher.voucherAttached || "live_compressed_cleared.jpg",
                adminEmail: currentUserEmail,
              },
              ...(loanObj.paymentsHistory || []),
            ];

            const currentRemaining = loanObj.remainingPrincipal || loanObj.amount;
            const newRemaining = Math.max(
              0,
              currentRemaining - capital_pagado,
            );
            const newStatus = newRemaining === 0 ? "Pagado" : "Al día";

            await updateDoc(doc(db, "loans", loanId), {
              pendingVouchers: remainingVouchers,
              paymentsHistory: updatedHistory,
              remainingPrincipal: newRemaining,
              status: newStatus,
              installmentsPaid: nextPaidCount,
              schedule: updatedSchedule,
            });

            // Log financial audit action in firestore collection
            await logFinancialAction(
              loanObj.userId,
              loanId,
              "CONCILIACION_PAGO",
              amountVal,
              loanObj.currency || "SOL",
              `Abono OP ${opNumVal} conciliado por admin ${currentUserEmail}. Imputable: Interés Comp: ${interes_pagado}, Interés Mora: ${interes_moratorio}, Reducción Capital: ${capital_pagado}.`
            );

            // Synchronize with active cashier boxes
            const activeCajasForCurrency = cajas.filter(
              (c) => c.status === "Activa" && c.currency === loanObj.currency,
            );
            if (activeCajasForCurrency.length > 0) {
              const targetCaja = activeCajasForCurrency[0];
              const newBalance = targetCaja.balance + amountVal;
              await updateDoc(doc(db, "cajas", targetCaja.id), {
                balance: newBalance,
                updatedAt: new Date().toISOString(),
              });

              // Write movement log entry in ledger
              await logCajaMovimiento(
                targetCaja.id,
                targetCaja.name,
                loanObj.currency,
                "INGRESO",
                amountVal,
                "Abono de Cuota SBS",
                `Pago de amortización OP-${opNumVal} liquidado para el préstamo #${loanId} (Socio: ${loanObj.fullName}).`,
              );
            }

            // Send user notification
            const userNotification = {
              id: `notif-${Date.now()}-${Math.floor(Math.random() * 9290)}`,
              title: "✅ CUOTA CONCILIADA CON ÉXITO",
              body: `Su depósito OP-${opNumVal} por ${loanObj.currency === "SOL" ? "S/." : "$"}${amountVal} ha sido liquidado por tesorería. ¡Muchas gracias!`,
              type: "aprobada" as NotificationType,
              timestamp: new Date().toLocaleTimeString("es-PE", {
                hour: "2-digit",
                minute: "2-digit",
              }),
              userId: loanObj.userId || "client_wk_1",
              read: false,
            };
            await setDoc(
              doc(db, "notifications", userNotification.id),
              userNotification,
            );

            onAddNotification(
              "🪙 ABONO CONCILIADO",
              `Se concilió el depósito OP-${opNumVal} por ${loanObj.currency === "SOL" ? "S/." : "$"}${amountVal} para el crédito ${loanId}.`,
              "aprobada",
            );
          } catch (innerError) {
            console.error("Error in voucher approval submit handling:", innerError);
          } finally {
            setPromptDialog(null);
          }
        }
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Action: Reject voucher payment
  const handleRejectVoucher = async (loanId: string, voucher: any) => {
    try {
      const loanObj = loans.find((l) => l.id === loanId);
      if (!loanObj) return;

      const remainingVouchers = (loanObj.pendingVouchers || []).filter(
        (v: any) => v.id !== voucher.id,
      );

      // Revert the amortization schedule item status back to 'Pendiente'
      let updatedSchedule = [...(loanObj.schedule || [])];
      const revIdx = updatedSchedule.findIndex((s: any) => s.status === "En revisión");
      if (revIdx !== -1) {
        updatedSchedule[revIdx] = {
          ...updatedSchedule[revIdx],
          status: "Pendiente",
        };
      }

      await updateDoc(doc(db, "loans", loanId), {
        pendingVouchers: remainingVouchers,
        schedule: updatedSchedule,
      });

      // Send alert
      const userNotification = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 9290)}`,
        title: "❌ VOUCHER PAGO EN OBSERVACIÓN",
        body: `Su pago OP-${voucher.opNumber} de ${loanObj.currency === "SOL" ? "S/." : "$"}${voucher.amount} fue rechazado por tesorería. Compruebe la captura o contacte soporte.`,
        type: "rechazada" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: loanObj.userId || "client_wk_1",
        read: false,
      };
      await setDoc(
        doc(db, "notifications", userNotification.id),
        userNotification,
      );

      onAddNotification(
        "⚠️ DEPOSIT RECHAZADO",
        `Se ha rechazado la conciliación del voucher OP-${voucher.opNumber} por Duda en Operación.`,
        "rechazada",
      );
    } catch (e) {
      console.error(e);
    }
  };

  // Action: Update loan status directly with automatic user notifications
  const handleUpdateLoanStatus = async (loanId: string, newStatus: string) => {
    try {
      const loanObj = loans.find((l) => l.id === loanId);
      if (
        loanObj &&
        newStatus === "Al día" &&
        (loanObj.status === "Pendiente de Desembolso" || loanObj.status === "pendiente_revision" || loanObj.status === "aprobado")
      ) {
        const activeCajasForCurrency = cajas.filter(
          (c) => c.status === "Activa" && c.currency === loanObj.currency,
        );
        const suitableCaja = activeCajasForCurrency.find(
          (c) => c.balance >= loanObj.amount,
        );

        if (!suitableCaja) {
          const formattedAmt =
            loanObj.currency === "SOL"
              ? `S/. ${loanObj.amount}`
              : `$ ${loanObj.amount}`;
          onAddNotification(
            "❌ INTENTO DE DESEMBOLSO RECHAZADO",
            `Falta de fondos: Ninguna caja activa en ${loanObj.currency} tiene suficiente liquidez para cubrir ${formattedAmt}.`,
            "rechazada",
          );
          alert(
            `🚫 ERROR DE TESORERÍA: Liquidez insuficiente.\nNinguna caja activa en ${loanObj.currency} cuenta con saldo suficiente (${formattedAmt}) para autorizar el desembolso de este crédito.`,
          );
          return; // Block update!
        }

        // Deduct from Caja coffer balance
        const newBalance = suitableCaja.balance - loanObj.amount;
        await updateDoc(doc(db, "cajas", suitableCaja.id), {
          balance: newBalance,
          updatedAt: new Date().toISOString(),
        });

        // Write movement log entry in ledger
        await logCajaMovimiento(
          suitableCaja.id,
          suitableCaja.name,
          loanObj.currency,
          "EGRESO",
          loanObj.amount,
          "Desembolso de Crédito",
          `Desembolso de préstamo #${loanId} a favor de deudor ${loanObj.fullName || loanObj.clientName || 'Socio Cliente'}.`,
        );
      }

      await updateDoc(doc(db, "loans", loanId), {
        status: newStatus,
      });

      // Automatically generate a user-facing notification entry in firestore directed to the borrower
      if (loanObj && (loanObj.userId || loanObj.uid)) {
        const userId = loanObj.userId || loanObj.uid;
        const item = {
          id: `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
          title: `📋 ESTADO DE CRÉDITO: ${newStatus.toUpperCase()}`,
          body: `Su solicitud de préstamo con ID ${loanId} por ${loanObj.currency === 'SOL' ? 'S/.' : '$'} ${loanObj.amount.toLocaleString('es-PE')} ha cambiado de estado a "${newStatus.toUpperCase()}" por el comité administrativo de Prestakash Wk.`,
          type: (newStatus === "denegado" || newStatus === "rechazado" || newStatus === "Rechazado") ? "rechazada" : "aprobada",
          timestamp: new Date().toLocaleTimeString("es-PE", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          userId: userId,
          read: false,
        };
        await setDoc(doc(db, "notifications", item.id), item).catch((err) => console.error("Error creating user notification:", err));
      }

      onAddNotification(
        "📋 STATUS MODIFICADO",
        `El crédito ${loanId} ha sido marcado como "${newStatus}" por tesorería directiva. Notificación enviada al deudor.`,
        "info",
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleApproveLoanWithAdjustments = async (
    loanId: string,
    adjustedAmount: number,
    adjustedRate: number,
    adjustedCreditLimit: number
  ) => {
    try {
      const loanObj = loans.find((l) => l.id === loanId);
      if (!loanObj) return;

      const userId = loanObj.userId || loanObj.uid;
      const currency = loanObj.currency || "SOL";

      // 1. Update the loan document
      await updateDoc(doc(db, "loans", loanId), {
        status: "aprobado",
        amount: adjustedAmount,
        approvedInterestRate: adjustedRate,
        interestRate: adjustedRate,
        updatedAt: new Date().toISOString(),
      });

      // 2. Update user's credit limit and rate in user document
      if (userId) {
        const userRef = doc(db, "users", userId);
        const limitField = currency === "SOL" ? "creditLimitSol" : "creditLimitUsd";
        await updateDoc(userRef, {
          [limitField]: adjustedCreditLimit,
          approvedInterestRate: adjustedRate,
        });
      }

      // 3. Log financial action in Firestore
      await logFinancialAction(
        userId,
        loanId,
        "APROBACION_CREDITO",
        adjustedAmount,
        currency,
        `Crédito aprobado con ajustes: Monto aprobado ${currency === "SOL" ? "S/." : "$"} ${adjustedAmount.toLocaleString()}, tasa de interés ${adjustedRate.toFixed(2)}% TEM, límite del socio fijado en ${currency === "SOL" ? "S/." : "$"} ${adjustedCreditLimit.toLocaleString()}.`
      );

      // 4. Send persistent notification
      const userObj = users.find((u) => u.id === userId);
      const name = userObj?.fullName || loanObj.clientName || "Socio WK";
      const symb = currency === "SOL" ? "S/. " : "$ ";
      const notifId = `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      const notifObj = {
        id: notifId,
        title: "🎉 ¡SOLICITUD DE CRÉDITO APROBADA!",
        body: `Su crédito ${loanId} ha sido aprobado con ajustes por administración: Monto de ${symb}${adjustedAmount.toLocaleString()}, tasa de ${adjustedRate.toFixed(2)}% TEM y una línea máxima actualizada de ${symb}${adjustedCreditLimit.toLocaleString()}.`,
        type: "aprobada",
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: userId,
        read: false,
      };
      await setDoc(doc(db, "notifications", notifId), notifObj);

      onAddNotification(
        "🪙 CRÉDITO APROBADO",
        `La solicitud ${loanId} de ${name} ha sido aprobada con éxito. Monto: ${symb}${adjustedAmount.toLocaleString()}, Tasa: ${adjustedRate}% TEM.`,
        "aprobada"
      );
    } catch (err) {
      console.error("Error approving loan with adjustments:", err);
      alert("Ocurrió un error al aprobar el crédito.");
    }
  };

  const handleDenyLoanWithReason = async (loanId: string, reason: string) => {
    try {
      const loanObj = loans.find((l) => l.id === loanId);
      if (!loanObj) return;

      const userId = loanObj.userId || loanObj.uid;
      const currency = loanObj.currency || "SOL";

      // 1. Update the loan document
      await updateDoc(doc(db, "loans", loanId), {
        status: "Rechazado",
        rejectReason: reason,
        dateRejected: new Date().toLocaleDateString("es-PE"),
        rejectedAt: Date.now(),
        updatedAt: new Date().toISOString(),
      });

      // 2. Log financial action
      await logFinancialAction(
        userId,
        loanId,
        "RECHAZO_CREDITO",
        loanObj.amount,
        currency,
        `Solicitud de crédito ${loanId} rechazada por administración. Motivo: ${reason}`
      );

      // 3. Send notification
      const userObj = users.find((u) => u.id === userId);
      const name = userObj?.fullName || loanObj.clientName || "Socio WK";
      const symb = currency === "SOL" ? "S/. " : "$ ";
      const notifId = `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      const notifObj = {
        id: notifId,
        title: "❌ SOLICITUD DE CRÉDITO RECHAZADA",
        body: `Su solicitud de crédito ${loanId} por ${symb}${loanObj.amount.toLocaleString()} ha sido rechazada por administración debido a: ${reason}`,
        type: "rechazada",
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: userId,
        read: false,
      };
      await setDoc(doc(db, "notifications", notifId), notifObj);

      onAddNotification(
        "❌ SOLICITUD RECHAZADA",
        `La solicitud ${loanId} de ${name} ha sido rechazada exitosamente.`,
        "rechazada"
      );
    } catch (err) {
      console.error("Error rejecting loan:", err);
      alert("Ocurrió un error al rechazar el crédito.");
    }
  };

  // Reconcile and Approve an investment (P2P capital injection)
  const handleApproveInvestment = async (
    invId: string,
    realAmount: number,
    opNum: string,
    bankName: string,
    cajaId: string
  ) => {
    try {
      const inv = investments.find(i => i.id === invId);
      if (!inv) throw new Error("Inversión no encontrada.");

      const matchingCaja = cajas.find(c => c.id === cajaId);
      if (!matchingCaja) throw new Error("Caja no encontrada.");

      await updateDoc(doc(db, "investments", inv.id), {
        status: "Activo",
        amount: realAmount,
        opNum: opNum,
        bank: bankName,
        dateVerified: new Date().toLocaleDateString("es-PE")
      });

      const newBal = Number(matchingCaja.balance || 0) + realAmount;
      await updateDoc(doc(db, "cajas", matchingCaja.id), {
        balance: newBal
      });

      const movId = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await setDoc(doc(db, "caja_movimientos", movId), {
        id: movId,
        cajaId: matchingCaja.id,
        cajaName: matchingCaja.name,
        type: "ingreso", 
        amount: realAmount,
        currency: inv.currency,
        concept: `Inyección de capital por Inversión ${inv.id} (${inv.clientName})`,
        reference: `Op: ${opNum} Bco: ${bankName}`,
        timestamp: Date.now(),
        date: new Date().toLocaleDateString("es-PE") + " " + new Date().toLocaleTimeString("es-PE", { hour: '2-digit', minute: '2-digit' })
      });

      const logId = `log-${Date.now()}`;
      await setDoc(doc(db, "financial_logs", logId), {
        id: logId,
        action: "INVERSION_APROBADA",
        user: "Admin",
        details: `Inversión ${inv.id} aprobada por monto corregido de ${inv.currency} ${realAmount} ingresada a caja ${matchingCaja.name} (Op: ${opNum})`,
        timestamp: Date.now()
      });

      await setDoc(doc(db, "notifications", `not-${Date.now()}`), {
        id: `not-${Date.now()}`,
        userId: inv.userId,
        title: "📈 ¡Inversión Verificada y Activa!",
        body: `Su inversión ${inv.id} por ${inv.currency === 'SOL' ? 'S/. ' : '$ '}${realAmount.toLocaleString()} ha sido validada en nuestro banco reconciliador (${bankName} - Op: ${opNum}). Ha comenzado a devengar tasas de interés.`,
        type: "felicitacion",
        read: false,
        createdAt: new Date().toISOString()
      });

      onAddNotification(
        "📈 INVERSIÓN ACTIVADA",
        `La inversión ${invId} de ${inv.clientName} ha sido verificada por ${inv.currency} ${realAmount.toLocaleString()}.`,
        "aprobada"
      );
    } catch (err: any) {
      console.error(err);
      alert("Error al aprobar inversión: " + err.message);
    }
  };

  // Reject and explain investment inconsistencies
  const handleRejectInvestment = async (invId: string, reason: string) => {
    try {
      const inv = investments.find(i => i.id === invId);
      if (!inv) throw new Error("Inversión no encontrada.");

      const failMsg = reason.trim() || "No se pudo validar el depósito bancario.";

      await updateDoc(doc(db, "investments", inv.id), {
        status: "Rechazada",
        rejectionReason: failMsg,
        dateRejected: new Date().toLocaleDateString("es-PE")
      });

      const logId = `log-rej-${Date.now()}`;
      await setDoc(doc(db, "financial_logs", logId), {
        id: logId,
        action: "INVERSION_RECHAZADA",
        user: "Admin",
        details: `Inversión ${inv.id} rechazada por inconsistencia en depósito: ${failMsg}`,
        timestamp: Date.now()
      });

      await setDoc(doc(db, "notifications", `not-rej-${Date.now()}`), {
        id: `not-rej-${Date.now()}`,
        userId: inv.userId,
        title: "❌ Inyección de Inversión Denegada",
        body: `Su solicitud de inversión ${inv.id} por ${inv.currency === 'SOL' ? 'S/. ' : '$ '}${inv.amount.toLocaleString()} ha sido rechazada debido a: ${failMsg}. Por favor, verifique sus extractos.`,
        type: "alerta",
        read: false,
        createdAt: new Date().toISOString()
      });

      onAddNotification(
        "❌ INVERSIÓN RECHAZADA",
        `La inversión ${invId} de ${inv.clientName} ha sido rechazada: ${failMsg}.`,
        "rechazada"
      );
    } catch (err: any) {
      console.error(err);
      alert("Error al rechazar inversión: " + err.message);
    }
  };

  // Approve or decline a client's initial investment intent (before contract / deposit)
  const handleUpdateInvestmentIntentStatus = async (invId: string, newStatus: 'intent_accepted' | 'intent_rejected', rejectionReason?: string) => {
    try {
      const inv = investments.find(i => i.id === invId);
      if (!inv) throw new Error("Inversión no encontrada.");

      const updatePayload: any = { status: newStatus };
      if (newStatus === 'intent_rejected') {
        updatePayload.rejectionReason = rejectionReason || "En este momento no requerimos de inyecciones de capital adicional.";
        updatePayload.dateRejected = new Date().toLocaleDateString("es-PE");
      }

      await updateDoc(doc(db, "investments", inv.id), updatePayload);

      // Create notification for client
      const notifId = `not-intent-${Date.now()}`;
      const isAccepted = newStatus === 'intent_accepted';
      const title = isAccepted ? "🟢 Propuesta de Inversión ACEPTADA" : "❌ Propuesta de Inversión Declinada";
      const body = isAccepted
        ? `¡Su propuesta de inversión ${inv.id} por ${inv.currency === 'SOL' ? 'S/. ' : '$ '}${inv.amount.toLocaleString()} ha sido aceptada! Por favor proceda a firmar el contrato y registrar su depósito.`
        : `Su propuesta de inversión ${inv.id} por ${inv.currency === 'SOL' ? 'S/. ' : '$ '}${inv.amount.toLocaleString()} ha sido declinada: ${updatePayload.rejectionReason}`;

      await setDoc(doc(db, "notifications", notifId), {
        id: notifId,
        userId: inv.userId,
        title: title,
        body: body,
        type: isAccepted ? "aprobada" : "alerta",
        read: false,
        createdAt: new Date().toISOString()
      });

      onAddNotification(
        isAccepted ? "🟢 PROPUESTA ACEPTADA" : "❌ PROPUESTA DECLINADA",
        `La intención de inversión ${inv.id} de ${inv.clientName} ha sido ${isAccepted ? 'aceptada' : 'declinada'} exitosamente.`,
        isAccepted ? "aprobada" : "rechazada"
      );
    } catch (err: any) {
      console.error(err);
      alert("Error al actualizar propuesta de inversión: " + err.message);
    }
  };

  // Action: Trigger a manual yield payout simulator (overnight p2p interest rate trigger)
  const triggerOvernightYieldSimulation = async () => {
    try {
      let counter = 0;
      for (const inv of investments) {
        const prevInterest = inv.accruedInterest || 0;
        const interestEarned = inv.amount * 0.015; // 1.5% override
        await updateDoc(doc(db, "investments", inv.id), {
          accruedInterest: prevInterest + interestEarned,
        });
        counter++;
      }
      onAddNotification(
        "📈 OVERNIGHT COOPERATIVO",
        `Acreditación de intereses procesada. Se inyectó +1.5% de utilidades netas a ${counter} cuentas inversoras activas en el Perú.`,
        "aprobada",
      );
    } catch (e) {
      console.error(e);
    }
  };

  // Secure Spanish custom date parser for 'es-PE' short format e.g. "14 jun 2026" or "14 de jun. de 2026"
  const parsePeDate = (dateStr: string): Date => {
    if (!dateStr) return new Date();
    let clean = dateStr
      .toLowerCase()
      .replace(/de/g, "")
      .replace(/\./g, "")
      .trim();
    clean = clean.replace(/\s+/g, " ");
    const parts = clean.split(" ");
    if (parts.length >= 3) {
      const day = parseInt(parts[0], 10);
      const monthStr = parts[1];
      const year = parseInt(parts[2], 10);
      const monthsMap: Record<string, number> = {
        ene: 0,
        feb: 1,
        mar: 2,
        abr: 3,
        may: 4,
        jun: 5,
        jul: 6,
        ago: 7,
        sep: 8,
        oct: 9,
        nov: 10,
        dic: 11,
        enero: 0,
        febrero: 1,
        marzo: 2,
        abril: 3,
        mayo: 4,
        junio: 5,
        julio: 6,
        agosto: 7,
        setiembre: 8,
        septiembre: 8,
        octubre: 9,
        noviembre: 10,
        diciembre: 11,
      };
      const month = monthsMap[monthStr] ?? 0;
      if (!isNaN(day) && !isNaN(year)) {
        return new Date(year, month, day);
      }
    }
    const fallback = Date.parse(dateStr.replace(/-/g, "/"));
    if (!isNaN(fallback)) return new Date(fallback);
    return new Date();
  };

  // Compile all instalments across all clients fiduciaries
  const allInstalments: any[] = [];
  loans.forEach((loan) => {
    const client = users.find((u) => u.id === loan.userId);
    const clientName = client?.fullName || "Socio Solicitante";
    const clientEmail = client?.email || "";
    const clientPhone = client?.phone || "";

    if (loan.schedule && Array.isArray(loan.schedule)) {
      loan.schedule.forEach((inst: any) => {
        allInstalments.push({
          num: inst.num,
          dueDate: inst.dueDate,
          payment: inst.payment || 0,
          interest: inst.interest || 0,
          principal: inst.principal || 0,
          remaining: inst.remaining || 0,
          status: inst.status || "Pendiente",
          loanId: loan.id,
          clientId: loan.userId,
          clientName,
          clientEmail,
          clientPhone,
          currency: loan.currency || "SOL",
        });
      });
    }
  });

  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);

  const processedInstalments = allInstalments.map((inst) => {
    const dueDateObj = parsePeDate(inst.dueDate);
    dueDateObj.setHours(0, 0, 0, 0);
    const diffTime = dueDateObj.getTime() - todayDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const isPaid = inst.status === "Pagado";
    const isOverdue = !isPaid && diffDays < 0;
    const isUpcoming = !isPaid && diffDays >= 0 && diffDays <= 7;

    return {
      ...inst,
      dueDateObj,
      diffDays,
      isOverdue,
      isUpcoming,
    };
  });

  const handleMarkInstalmentPaid = async (
    loanId: string,
    instNum: number,
    paymentAmount: number,
  ) => {
    try {
      const loanObj = loans.find((l) => l.id === loanId);
      if (!loanObj) return;

      const updatedSchedule = (loanObj.schedule || []).map((s: any) => {
        if (s.num === instNum) {
          return { ...s, status: "Pagado" };
        }
        return s;
      });

      const hasUnpaid = updatedSchedule.some((s: any) => s.status !== "Pagado");
      const newStatus = hasUnpaid ? "Al día" : "Pagado";

      const currentRemaining = loanObj.remainingPrincipal ?? loanObj.amount;
      const paidInst = loanObj.schedule?.find((s: any) => s.num === instNum);
      const principalPaid = paidInst ? paidInst.principal || 0 : 0;
      const nextRem = Math.max(0, currentRemaining - principalPaid);

      await updateDoc(doc(db, "loans", loanId), {
        schedule: updatedSchedule,
        remainingPrincipal: nextRem,
        status: nextRem === 0 ? "Pagado" : newStatus,
      });

      const notId = `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      const clientNotification = {
        id: notId,
        title: "✅ CUOTA REGISTRADA EN TESORERÍA",
        body: `Hola, se ha registrado y validado su pago de la cuota #${instNum} por un monto de ${loanObj.currency === "SOL" ? "S/. " : "$ "}${paymentAmount.toLocaleString()}. ¡Gracias por mantener su línea al día!`,
        type: "aprobada" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: loanObj.userId,
        read: false,
      };
      await setDoc(doc(db, "notifications", notId), clientNotification);

      onAddNotification(
        "✅ COBRO REGISTRADO",
        `Se ha marcado como PAGADA la cuota #${instNum} del crédito ${loanId} de ${users.find((u) => u.id === loanObj.userId)?.fullName || "Socio"}. Saldo conciliado.`,
        "aprobada",
      );
    } catch (e) {
      console.error("Error applying installment payment:", e);
      alert("Error técnico al conciliar cobro.");
    }
  };

  const handleCopyCobranzaAlert = (inst: any) => {
    try {
      const currencySymbol = inst.currency === "SOL" ? "S/. " : "$ ";
      const text = `Hola *${inst.clientName}*, le saludamos de *Prestakash Wk*. Le recordamos que su cuota #${inst.num} del crédito *${inst.loanId}* por un monto de *${currencySymbol} ${inst.payment.toLocaleString()}* se encuentra ${inst.isOverdue ? `VENCIDA desde el ${inst.dueDate}` : `próxima a vencer el ${inst.dueDate}`}. Agradecemos regularizar el abono para mantener su calificación legal positiva. Cuenta de abono detallada en su portal. Gracias.`;
      navigator.clipboard.writeText(text);
      onAddNotification(
        "📋 COBRANZA COPIADA",
        `Plantilla WhatsApp/SMS generada y copiada al portapapeles para ${inst.clientName}.`,
        "info",
      );
      alert(
        "Mensaje de cobranza copiado al portapapeles. ¡Listo para enviar por WhatsApp o SMS!",
      );
    } catch (e) {
      console.error(e);
      alert("Error al copiar el texto.");
    }
  };

  const handleSendInAppCobranzaNotification = async (inst: any) => {
    try {
      const currencySymbol = inst.currency === "SOL" ? "S/. " : "$ ";
      const notifId = `notif-cobranza-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
      const statusLabel = inst.isOverdue ? "VENCIDA 🚨" : "PRÓXIMA A VENCER ⏳";

      const item = {
        id: notifId,
        title: `📢 ALERTA DE PAGO ${statusLabel}`,
        body: `Estimado/a ${inst.clientName}, le notificamos que su cuota #${inst.num} por ${currencySymbol}${inst.payment.toLocaleString(undefined, { minimumFractionDigits: 1 })} vence/venció el ${inst.dueDate}. Le instamos a realizar su depósito cooperativo y registrar el voucher para evitar penalidades de mora.`,
        type: "vencida" as NotificationType,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        userId: inst.clientId,
        read: false,
        amount: inst.payment,
        dueDate: inst.dueDate,
        loanId: inst.loanId,
        num: inst.num,
        currency: inst.currency,
      };

      await setDoc(doc(db, "notifications", notifId), item);
      onAddNotification(
        "🔔 NOTIFICACIÓN ENVIADA",
        `Alerta deCobranza despachada de manera in-app a la cuenta de ${inst.clientName}.`,
        "info",
      );
      alert(
        `✅ ¡Cobranza In-App Despachada!\nSe ha insertado la notificación oficial de cobranza en el buzón de notificaciones del socio ${inst.clientName}.`,
      );
    } catch (e) {
      console.error("Error dispatching cobranza alert:", e);
      alert(
        "Ocurrió un error al despachar la notificación in-app en Firestore.",
      );
    }
  };

  // Calculations for Admin Bento Metrics
  // --- ADVANCED PORTFOLIO METRICS & AUDIT (Soles vs. Dollars) ---
  const activeLoansList = loans.filter((l) => l.status !== "Pagado" && l.status?.toLowerCase() !== "rechazado");
  const activeSolesLoans = activeLoansList.filter(l => l.currency === "SOL");
  const activeUsdLoans = activeLoansList.filter(l => l.currency === "USD");

  // Soles Active metrics
  const activeCapitalOutstandingSol = activeSolesLoans.reduce((acc, curr) => acc + (curr.remainingPrincipal !== undefined ? curr.remainingPrincipal : curr.amount), 0);
  const activeInterestPendingSol = activeSolesLoans.reduce((acc, curr) => {
    const pending = curr.schedule?.filter((s: any) => s.status === 'Pendiente' || s.status === 'En revisión')
      .reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
    return acc + pending;
  }, 0);
  const activeInterestPaidSol = activeSolesLoans.reduce((acc, curr) => {
    const paid = curr.schedule?.filter((s: any) => s.status === 'Pagado')
      .reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
    return acc + paid;
  }, 0);
  const avgActiveRateSol = activeSolesLoans.length > 0 
    ? activeSolesLoans.reduce((sum, l) => sum + (l.approvedInterestRate || l.interestRate || 15), 0) / activeSolesLoans.length 
    : 0;
  const avgActiveTicketSol = activeSolesLoans.length > 0 
    ? activeSolesLoans.reduce((sum, l) => sum + (l.amount || 0), 0) / activeSolesLoans.length 
    : 0;

  // Usd Active metrics
  const activeCapitalOutstandingUsd = activeUsdLoans.reduce((acc, curr) => acc + (curr.remainingPrincipal !== undefined ? curr.remainingPrincipal : curr.amount), 0);
  const activeInterestPendingUsd = activeUsdLoans.reduce((acc, curr) => {
    const pending = curr.schedule?.filter((s: any) => s.status === 'Pendiente' || s.status === 'En revisión')
      .reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
    return acc + pending;
  }, 0);
  const activeInterestPaidUsd = activeUsdLoans.reduce((acc, curr) => {
    const paid = curr.schedule?.filter((s: any) => s.status === 'Pagado')
      .reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
    return acc + paid;
  }, 0);
  const avgActiveRateUsd = activeUsdLoans.length > 0 
    ? activeUsdLoans.reduce((sum, l) => sum + (l.approvedInterestRate || l.interestRate || 15), 0) / activeUsdLoans.length 
    : 0;
  const avgActiveTicketUsd = activeUsdLoans.length > 0 
    ? activeUsdLoans.reduce((sum, l) => sum + (l.amount || 0), 0) / activeUsdLoans.length 
    : 0;

  // 2. CARTERA PAGADA (RECUPERADA)
  const closedLoansList = loans.filter((l) => l.status === "Pagado");
  const closedSolesLoans = closedLoansList.filter(l => l.currency === "SOL");
  const closedUsdLoans = closedLoansList.filter(l => l.currency === "USD");

  const closedCapitalPaidSol = closedSolesLoans.reduce((acc, curr) => acc + (curr.amount || 0), 0);
  const closedInterestPaidSol = closedSolesLoans.reduce((acc, curr) => {
    const totalInterest = curr.schedule?.reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
    return acc + totalInterest;
  }, 0);

  const closedCapitalPaidUsd = closedUsdLoans.reduce((acc, curr) => acc + (curr.amount || 0), 0);
  const closedInterestPaidUsd = closedUsdLoans.reduce((acc, curr) => {
    const totalInterest = curr.schedule?.reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
    return acc + totalInterest;
  }, 0);

  // Maintain compatibility aliases for existing widgets
  const portfolioSolesValue = activeCapitalOutstandingSol;
  const portfolioUsdValue = activeCapitalOutstandingUsd;

  // 3. Saldo Total en Cajas
  const totalCajasSoles = cajas
    .filter((c) => c.status === "Activa" && c.currency === "SOL")
    .reduce((sum, c) => sum + (Number(c.balance) || 0), 0);
  const totalCajasUsd = cajas
    .filter((c) => c.status === "Activa" && c.currency === "USD")
    .reduce((sum, c) => sum + (Number(c.balance) || 0), 0);

  // 4. Intereses Cobrados (Real-time Auditoría)
  const interesesCompSoles = loans.reduce((sum, l) => {
    if (l.currency !== "SOL") return sum;
    return sum + (l.paymentsHistory || []).reduce((s, p) => s + (Number(p.interes_pagado) || 0), 0);
  }, 0);
  const interesesMoraSoles = loans.reduce((sum, l) => {
    if (l.currency !== "SOL") return sum;
    return sum + (l.paymentsHistory || []).reduce((s, p) => s + (Number(p.interes_moratorio) || 0), 0);
  }, 0);

  const interesesCompUsd = loans.reduce((sum, l) => {
    if (l.currency !== "USD") return sum;
    return sum + (l.paymentsHistory || []).reduce((s, p) => s + (Number(p.interes_pagado) || 0), 0);
  }, 0);
  const interesesMoraUsd = loans.reduce((sum, l) => {
    if (l.currency !== "USD") return sum;
    return sum + (l.paymentsHistory || []).reduce((s, p) => s + (Number(p.interes_moratorio) || 0), 0);
  }, 0);

  // 5. Porcentaje de Morosidad
  const activeTrackLoans = activeLoansList.filter(
    (l) => l.status !== "En revisión" && l.status !== "Pendiente de Desembolso"
  );
  const totalAtrasadosCount = activeTrackLoans.filter(
    (l) => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)
  ).length;
  const pctMorosidad = activeTrackLoans.length > 0 ? (totalAtrasadosCount / activeTrackLoans.length) * 100 : 0;

  return (
    <div
      id="admin_full_workspace"
      className="p-1 text-left font-sans text-xs text-zinc-300 space-y-4 pb-24 lg:pb-4"
    >
      {/* 1. DYNAMIC BENTO CARDS OVERVIEW (STATE STATS) - Solo visible en Tablero Principal */}
      {adminTab === "dashboard" && (
        <>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-1">
            <h2 className="text-[10px] font-mono uppercase text-amber-500 font-extrabold tracking-widest block font-bold">
              📊 TABLERO ADMINISTRATIVO EN TIEMPO REAL (WK INVERSIONES)
            </h2>
            <button
              onClick={() => setShowClearDbModal(true)}
              className="px-3 py-1 bg-red-950/80 hover:bg-red-900/95 border border-red-800 text-red-300 hover:text-white font-mono text-[9px] font-extrabold uppercase rounded-xl shadow transition-all cursor-pointer flex items-center gap-1.5"
            >
              🗑️ REINICIAR Y LIMPIAR SISTEMA
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-8">
            {/* Metric Card 1 */}
            <div className="p-4 bg-zinc-950/80 border border-white/5 rounded-2xl flex flex-col justify-between shadow-lg relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl group-hover:bg-amber-500/10 transition-all"></div>
              <div>
                <span className="text-[9px] text-zinc-500 uppercase font-black block leading-none mb-1">
                  Capital Colocado (Cartera Activa)
                </span>
                <span className="text-sm font-mono font-black text-amber-400 block leading-tight">
                  S/. {portfolioSolesValue.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
                <span className="text-sm font-mono font-black text-white block leading-tight mt-1">
                  $ {portfolioUsdValue.toLocaleString("en-US", { minimumFractionDigits: 2 })} USD
                </span>
              </div>
              <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-white/5 text-[8.5px] text-zinc-500 font-mono">
                <span>{activeLoansList.length} Préstamos Activos</span>
                <span className="text-emerald-400 font-bold">LTV de Cartera</span>
              </div>
            </div>

            {/* Metric Card 2 */}
            <div className="p-4 bg-zinc-950/80 border border-white/5 rounded-2xl flex flex-col justify-between shadow-lg relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-teal-500/5 rounded-full blur-2xl group-hover:bg-teal-500/10 transition-all"></div>
              <div>
                <span className="text-[9px] text-zinc-500 uppercase font-black block leading-none mb-1">
                  Saldo Total en Cajas
                </span>
                <span className="text-sm font-mono font-black text-teal-400 block leading-tight">
                  S/. {totalCajasSoles.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
                <span className="text-sm font-mono font-black text-white block leading-tight mt-1">
                  $ {totalCajasUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })} USD
                </span>
              </div>
              <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-white/5 text-[8.5px] text-zinc-500 font-mono">
                <span>{cajas.filter(c => c.status === "Activa").length} Cajas Conectadas</span>
                <span className="text-teal-400 font-bold">Líquido</span>
              </div>
            </div>

            {/* Metric Card 3 */}
            <div className="p-4 bg-zinc-950/80 border border-white/5 rounded-2xl flex flex-col justify-between shadow-lg relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl group-hover:bg-emerald-500/10 transition-all"></div>
              <div>
                <span className="text-[9px] text-zinc-500 uppercase font-black block leading-none mb-1">
                  Intereses Cobrados Totales
                </span>
                <span className="text-sm font-mono font-black text-emerald-400 block leading-tight">
                  S/. {(interesesCompSoles + interesesMoraSoles).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
                <span className="text-sm font-mono font-black text-white block leading-tight mt-1">
                  $ {(interesesCompUsd + interesesMoraUsd).toLocaleString("en-US", { minimumFractionDigits: 2 })} USD
                </span>
              </div>
              <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-white/5 text-[8.5px] text-zinc-500 font-mono">
                <span>Comp: S/. {interesesCompSoles.toFixed(1)} | Mora: S/. {interesesMoraSoles.toFixed(1)}</span>
                <span className="text-emerald-400 font-sans font-black uppercase text-[7.5px] tracking-wide">SOL + USD</span>
              </div>
            </div>

            {/* Metric Card 4 */}
            <div className="p-4 bg-zinc-950/80 border border-white/5 rounded-2xl flex flex-col justify-between shadow-lg relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-full blur-2xl group-hover:bg-red-500/10 transition-all"></div>
              <div>
                <span className="text-[9px] text-zinc-500 uppercase font-black block leading-none mb-1">
                  Porcentaje de Morosidad
                </span>
                <span className="text-2xl font-mono font-black text-rose-400 block leading-tight">
                  {pctMorosidad.toFixed(1)} %
                </span>
                <span className="text-[8px] text-zinc-400 mt-1 block">
                  {totalAtrasadosCount} créditos de {activeTrackLoans.length} vigentes reportan retraso
                </span>
              </div>
              <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-white/5 text-[8.5px] text-zinc-500 font-mono">
                <span>Socio deudor congelado &gt; 3 días</span>
                <span className="text-rose-500 font-bold uppercase text-[7px]">Riesgo SBS</span>
              </div>
            </div>
          </div>

          {/* Advanced Credit Portfolio Audit (Soles vs. Dollars) */}
          <div className="space-y-3 mb-8">
            <h4 className="text-[10px] font-mono uppercase text-zinc-500 font-extrabold tracking-widest block font-bold text-left">
              📊 AUDITORÍA Y CONCILIACIÓN DE CARTERA POR MONEDA (SOLES Y DÓLARES)
            </h4>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              
              {/* SECTION A: MONEDA SOLES (PEN) */}
              <div className="p-4 bg-zinc-950/80 border border-zinc-900 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm">🇵🇪</span>
                    <div>
                      <h5 className="text-[11px] font-black uppercase text-white tracking-wide">Cartera de Crédito en Soles</h5>
                      <span className="text-[8px] text-zinc-500 font-mono">Consolidado general PEN</span>
                    </div>
                  </div>
                  <span className="text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                    S/. Activa + Cerrada
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Active Soles Loans Card */}
                  <div className="p-3 bg-[#111113]/95 border border-emerald-500/15 rounded-xl space-y-2">
                    <span className="text-[8.5px] uppercase font-black text-emerald-400 tracking-wider flex items-center gap-1">
                      🟢 Créditos Vigentes
                    </span>
                    <div className="space-y-1 text-[9.5px] text-zinc-400 font-mono">
                      <div className="flex justify-between">
                        <span>Saldos Capital:</span>
                        <span className="text-white font-bold">S/. {activeCapitalOutstandingSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Interés x Cobrar:</span>
                        <span className="text-amber-400 font-bold">S/. {activeInterestPendingSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between border-t border-zinc-900 pt-1 mt-1 font-sans">
                        <span className="text-emerald-400 font-semibold">Int. Pagado Vigente:</span>
                        <span className="text-white font-mono font-black">S/. {activeInterestPaidSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-[8px] text-zinc-500 pt-1.5 border-t border-zinc-900/60 font-sans">
                        <span>TEM Prom: {avgActiveRateSol.toFixed(2)}%</span>
                        <span>Ticket Prom: S/. {Math.round(avgActiveTicketSol).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Paid Soles Loans Card */}
                  <div className="p-3 bg-[#111113]/95 border border-zinc-800 rounded-xl space-y-2">
                    <span className="text-[8.5px] uppercase font-black text-zinc-300 tracking-wider flex items-center gap-1">
                      ⚪ Créditos Pagados (Historial)
                    </span>
                    <div className="space-y-1 text-[9.5px] text-zinc-400 font-mono font-semibold">
                      <div className="flex justify-between">
                        <span>Capital Prestado:</span>
                        <span className="text-zinc-300">S/. {closedCapitalPaidSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Capital Recuperado:</span>
                        <span className="text-emerald-400 font-bold">S/. {closedCapitalPaidSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between border-t border-zinc-900 pt-1 mt-1 font-sans">
                        <span className="text-teal-400 font-semibold">Interés Pagado Total:</span>
                        <span className="text-white font-mono font-black">S/. {closedInterestPaidSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-[8px] text-zinc-500 pt-1.5 border-t border-zinc-900/60 font-sans">
                        <span>Créditos Cerrados: {closedSolesLoans.length}</span>
                        <span>Tasa Prom: Cerrada</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION B: MONEDA DÓLARES (USD) */}
              <div className="p-4 bg-zinc-950/80 border border-zinc-900 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm">🇺🇸</span>
                    <div>
                      <h5 className="text-[11px] font-black uppercase text-white tracking-wide">Cartera de Crédito en Dólares</h5>
                      <span className="text-[8px] text-zinc-500 font-mono">Consolidado general USD</span>
                    </div>
                  </div>
                  <span className="text-[9px] font-mono font-bold text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded-md border border-sky-500/20">
                    $ Activa + Cerrada
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Active Usd Loans Card */}
                  <div className="p-3 bg-[#111113]/95 border border-emerald-500/15 rounded-xl space-y-2">
                    <span className="text-[8.5px] uppercase font-black text-emerald-400 tracking-wider flex items-center gap-1">
                      🟢 Créditos Vigentes
                    </span>
                    <div className="space-y-1 text-[9.5px] text-zinc-400 font-mono">
                      <div className="flex justify-between">
                        <span>Saldos Capital:</span>
                        <span className="text-white font-bold">$ {activeCapitalOutstandingUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Interés x Cobrar:</span>
                        <span className="text-amber-400 font-bold">$ {activeInterestPendingUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between border-t border-zinc-900 pt-1 mt-1 font-sans">
                        <span className="text-emerald-400 font-semibold">Int. Pagado Vigente:</span>
                        <span className="text-white font-mono font-black">$ {activeInterestPaidUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-[8px] text-zinc-500 pt-1.5 border-t border-zinc-900/60 font-sans">
                        <span>TEM Prom: {avgActiveRateUsd.toFixed(2)}%</span>
                        <span>Ticket Prom: $ {Math.round(avgActiveTicketUsd).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Paid Usd Loans Card */}
                  <div className="p-3 bg-[#111113]/95 border border-zinc-800 rounded-xl space-y-2">
                    <span className="text-[8.5px] uppercase font-black text-zinc-300 tracking-wider flex items-center gap-1">
                      ⚪ Créditos Pagados (Historial)
                    </span>
                    <div className="space-y-1 text-[9.5px] text-zinc-400 font-mono font-semibold">
                      <div className="flex justify-between">
                        <span>Capital Prestado:</span>
                        <span className="text-zinc-300">$ {closedCapitalPaidUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Capital Recuperado:</span>
                        <span className="text-emerald-400 font-bold">$ {closedCapitalPaidUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between border-t border-zinc-900 pt-1 mt-1 font-sans">
                        <span className="text-teal-400 font-semibold">Interés Pagado Total:</span>
                        <span className="text-white font-mono font-black">$ {closedInterestPaidUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-[8px] text-zinc-500 pt-1.5 border-t border-zinc-900/60 font-sans">
                        <span>Créditos Cerrados: {closedUsdLoans.length}</span>
                        <span>Tasa Prom: Cerrada</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </>
      )}

      {/* 2. PREMIUM DU-PANE FINTECH CONTROL DESK LAYOUT */}
      <div className="flex flex-col lg:flex-row gap-6 items-start w-full">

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
                        {users.length}
                      </span>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setAdminTab("profile_requests");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                      adminTab === "profile_requests"
                        ? "bg-teal-500/10 border-teal-500/35 text-teal-300 shadow-md font-black"
                        : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span>⚙️ Solicitudes de Perfil</span>
                    </span>
                    <span className="text-[9px] font-mono bg-teal-500/15 border border-teal-500/20 text-teal-400 px-2.5 py-0.5 rounded-full font-black">
                      {profileChangeRequests.filter(r => r.status === 'pending').length}
                    </span>
                  </button>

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
                    <span className="truncate">📞 Cuotas Vencidas / Cobros</span>
                    <span className="text-[9px] font-mono bg-red-500/15 border border-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-black animate-pulse">
                      {loans.filter(l => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)).length}
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setAdminTab("vencimientos");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                      adminTab === "vencimientos"
                        ? "bg-rose-500/10 border-rose-500/35 text-rose-300 shadow-md font-black"
                        : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                    }`}
                  >
                    <span className="truncate">📅 Agenda de Pagos</span>
                    <span className="text-[9px] font-mono bg-rose-500/15 border border-rose-500/20 text-rose-450 px-2 py-0.5 rounded-full font-black">
                      {processedInstalments.filter((i) => i.isOverdue || i.isUpcoming).length}
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setAdminTab("loans");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                      adminTab === "loans"
                        ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300 shadow-md font-black"
                        : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                    }`}
                  >
                    <span className="truncate">🪙 Préstamos Activos</span>
                    <span className="text-[9px] font-mono bg-zinc-800 border border-zinc-700 text-zinc-300 px-2 py-0.5 rounded-full font-black font-semibold">
                      {loans.length}
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setAdminTab("vouchers");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                      adminTab === "vouchers"
                        ? "bg-teal-500/10 border-teal-500/35 text-teal-300 shadow-md font-black"
                        : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                    }`}
                  >
                    <span className="truncate">📄 Abonos / Vouchers</span>
                    <span className="text-[9px] font-mono bg-teal-500/15 border border-teal-500/20 text-teal-400 px-2 py-0.5 rounded-full font-black">
                      {loansWithPendingVouchers.reduce((acc, l) => acc + l.pendingVouchers.length, 0)}
                    </span>
                  </button>
                </div>
              </div>

              {/* CASH AND TREASURY */}
              <div className="space-y-2 pt-2 border-t border-zinc-900">
                <div className="flex items-center gap-2 px-1 text-zinc-400">
                  <Building className="w-4 h-4 text-teal-400" />
                  <span className="text-[10px] font-mono font-black uppercase tracking-wider text-teal-400/90">Tesorería & Fondos</span>
                </div>
                <div className="flex flex-col gap-1.5 pl-0.5">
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

                  <button
                    onClick={() => {
                      setAdminTab("investments");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                      adminTab === "investments"
                        ? "bg-lime-500/10 border-lime-500/35 text-lime-300 shadow-md font-black"
                        : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                    }`}
                  >
                    <span className="truncate font-sans">📥 Inversiones</span>
                    <span className="text-[9px] font-mono bg-lime-500/15 border border-lime-500/20 text-lime-400 px-2 py-0.5 rounded-full font-black">
                      {investments.filter((i) => i.status === "pending_approval" || i.status === "pending" || i.status === "intent_pending").length}
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setAdminTab("withdrawals");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-wide flex items-center justify-between rounded-xl border transition-all cursor-pointer ${
                      adminTab === "withdrawals"
                        ? "bg-rose-500/10 border-rose-500/35 text-rose-300 shadow-md font-black"
                        : "bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                    }`}
                  >
                    <span className="truncate font-sans">📤 Retiros Solicitados</span>
                    <span className="text-[9px] font-mono bg-rose-500/15 border border-rose-500/20 text-rose-400 px-2 py-0.5 rounded-full font-black">
                      {withdrawalRequests.filter(w => w.status === 'pending').length}
                    </span>
                  </button>
                </div>
              </div>

              {/* AUXILIARY MODULES */}
              <div className="space-y-2 pt-2 border-t border-zinc-900">
                <div className="flex items-center gap-2 px-1 text-zinc-400">
                  <Sliders className="w-4 h-4 text-zinc-400" />
                  <span className="text-[10px] font-mono font-black uppercase tracking-wider text-zinc-400/90">Gestión Auxiliar</span>
                </div>
                <div className="flex flex-col gap-1.5 pl-0.5">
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

        {/* WORKSPACE AREA (RIGHT SIDE) */}
        <main className="flex-1 w-full space-y-5">

      {/* FILTER SEARCH BAR - Only on searchable list views and highly compact */}
      {["evaluations", "loans", "users", "cobranzas", "comisiones", "vouchers"].includes(adminTab) && (
        <div className="flex items-center gap-3 mb-4 max-w-sm w-full">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Buscar por DNI, Nombre o Email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8.5 pr-3 py-1.5 bg-zinc-900/60 border border-zinc-800/80 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-400 text-xs text-white placeholder-zinc-500 font-medium"
            />
          </div>
        </div>
      )}

      {/* 3. DYNAMIC CONTENT VIEWS */}
      {loading ? (
        <div className="py-20 text-center text-zinc-500">
          <RefreshCw className="w-8 h-8 animate-spin text-amber-400 mx-auto mb-3" />
          <span>Sincronizando con base de datos en la nube...</span>
        </div>
      ) : (
        <>
          {/* TAB HOME: DASHBOARD HOME CONTROL DESK */}
          {adminTab === "dashboard" && (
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
                            {alert.distanceKm.toFixed(1)} km de Desvío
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
                              {alert.timestamp ? new Date(alert.timestamp).toLocaleString('es-PE') : 'Reciente'}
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
          )}

          {/* TAB A: UNIFIED CONTROL CENTER & APPROVALS DESK */}
          {adminTab === "evaluations" && (
            <div className="space-y-4 text-left animate-fade-in font-sans">
              <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 space-y-4 shadow-xl">
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-zinc-900 pb-4">
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                      📥 Mesa de Control y Aprobaciones SBS
                    </h3>
                    <p className="text-[10px] text-zinc-550">
                      Mesa de decisión unificada para KYC, evaluación crediticia y conciliación de inversiones.
                    </p>
                  </div>
                  
                  {/* Tab Selector */}
                  <div className="flex bg-zinc-900/90 border border-white/5 p-1 rounded-xl gap-1 shrink-0 flex-wrap sm:flex-nowrap">
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('compliance')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'compliance'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      📂 Expedientes ({compliancePendingUsers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('loans')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'loans'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      🪙 Créditos ({loans.filter(l => l.status === "pendiente_revision" || l.status === "Pendiente").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('investments')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'investments'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      📥 Inversiones ({investments.filter(i => i.status === "pending_approval" || i.status === "pending" || i.status === "intent_pending").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('ampliaciones')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'ampliaciones'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      📈 Ampliaciones ({expansions.filter(e => e.status === "pending").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalsActiveTab('withdrawals')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                        approvalsActiveTab === 'withdrawals'
                          ? 'bg-amber-500 text-black font-extrabold shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      📤 Retiros ({withdrawalRequests.filter(w => w.status === "pending").length})
                    </button>
                  </div>
                </div>

                {/* SUBTAB 1: COMPLIANCE EXPEDIENTES */}
                {approvalsActiveTab === 'compliance' && (
                  <div className="space-y-4">
                    {compliancePendingUsers.length === 0 ? (
                      <div className="p-10 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/20 text-center text-zinc-500">
                        <div className="mx-auto w-10 h-10 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-lg mb-2">
                          📂
                        </div>
                        <h4 className="font-bold text-zinc-400">Bandeja de Entrada Vacía</h4>
                        <p className="text-[10px] mt-1 text-zinc-500">
                          No hay nuevos expedientes DNI/selfie pendientes de corroboración legal SBS en este instante.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {compliancePendingUsers
                          .filter(
                            (u) =>
                              u.fullName
                                ?.toLowerCase()
                                .includes(searchQuery.toLowerCase()) ||
                              u.dni?.includes(searchQuery),
                          )
                          .sort((a, b) => {
                            const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                            const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                            return tB - tA;
                          })
                          .map((user) => (
                            <div
                              key={user.id}
                              className="p-4 bg-zinc-950 border border-zinc-800 hover:border-zinc-750 rounded-2xl space-y-4 flex flex-col justify-between shadow-lg text-left"
                            >
                              <div className="space-y-1.5">
                                <div className="flex justify-between items-start">
                                  <div>
                                    <h3 className="text-sm font-black text-white">
                                      {user.fullName || "Cliente S/N"}
                                    </h3>
                                    <span className="text-[9px] font-mono text-zinc-500">
                                      DNI SIRE: {user.dni} • Telf: {user.phone}
                                    </span>
                                  </div>
                                  <span className="p-1 px-1.5 text-[7px] bg-amber-500/10 border border-amber-500/20 text-amber-400 font-extrabold rounded font-mono uppercase">
                                    PENDIENTE AUDITORÍA
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-[8.5px] bg-zinc-900/40 p-2 border border-white/5 rounded-xl text-zinc-400">
                                  <div>
                                    Ingresos:{" "}
                                    <strong className="text-white">
                                      S/. {user.economic?.monthlyIncome || "1,500"}
                                    </strong>
                                  </div>
                                  <div>
                                    Egresos:{" "}
                                    <strong className="text-white">
                                      S/. {user.economic?.monthlyExpenses || "600"}
                                    </strong>
                                  </div>
                                  <div>
                                    Ocupación:{" "}
                                    <strong className="text-white uppercase truncate block font-sans">
                                      {user.economic?.employmentType || "Empleado"}
                                    </strong>
                                  </div>
                                  <div>
                                    Provincia:{" "}
                                    <strong className="text-white font-sans">
                                      {user.housing?.department || "Lima"}
                                    </strong>
                                  </div>
                                </div>

                                {/* COLLAPSIBLE DETAILS FOR CLIENT INCOME, WORK OR HOME DATA */}
                                <div className="border border-white/5 bg-zinc-900/10 rounded-xl p-2 space-y-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpandedUserDossierId(
                                        expandedUserDossierId === user.id
                                          ? null
                                          : user.id,
                                      );
                                    }}
                                    className="w-full flex justify-between items-center text-[9px] uppercase font-black text-amber-500 tracking-wider hover:text-amber-400 focus:outline-none cursor-pointer"
                                  >
                                    <span>
                                      {expandedUserDossierId === user.id
                                        ? "▲ Ocultar"
                                        : "▼ Ver"}{" "}
                                      Ficha Socioeconómica Completa
                                    </span>
                                    <span className="text-[7.5px] font-mono text-zinc-550">
                                      Datos SBS
                                    </span>
                                  </button>

                                  {expandedUserDossierId === user.id && (
                                    <div className="pt-2 border-t border-white/5 grid grid-cols-2 gap-x-3 gap-y-2 text-[8.5px] text-zinc-400 animate-fade-in font-sans leading-relaxed">
                                      <div className="col-span-2 border-b border-white/5 pb-0.5 text-zinc-500 font-bold uppercase text-[7.5px] tracking-wider">
                                        💼 Perfil Laboral y Económico Detallado
                                      </div>
                                      <div>
                                        Empleo / Ocupación:{" "}
                                        <strong className="text-white uppercase truncate block font-bold">
                                          {user.economic?.employmentType || "No registrado"} {user.economic?.occupation ? `(${user.economic.occupation})` : ""}
                                        </strong>
                                      </div>
                                      {user.economic?.employmentType === "INDEPENDIENTE" && user.economic?.independentSubtype && (
                                        <div>
                                          Subtipo Laboral:{" "}
                                          <strong className="text-white uppercase block font-bold">
                                            {user.economic.independentSubtype}
                                          </strong>
                                        </div>
                                      )}
                                      <div>
                                        Ingreso Mensual Principal:{" "}
                                        <strong className="text-teal-400 font-mono font-bold">
                                          S/. {user.economic?.monthlyIncome || "No Registrado"}
                                        </strong>
                                      </div>
                                      <div>
                                        Egreso Mensual Estimado:{" "}
                                        <strong className="text-rose-400 font-mono font-bold">
                                          S/. {user.economic?.monthlyExpenses || "No Registrado"}
                                        </strong>
                                      </div>
                                      {user.economic?.additionalIncome && parseFloat(user.economic.additionalIncome) > 0 && (
                                        <div>
                                          Ingresos Adicionales:{" "}
                                          <strong className="text-emerald-400 font-mono">
                                            S/. {user.economic.additionalIncome}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.existingDebts && parseFloat(user.economic.existingDebts) > 0 && (
                                        <div>
                                          Deudas Financieras Vigentes:{" "}
                                          <strong className="text-red-400 font-mono">
                                            S/. {user.economic.existingDebts}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.companyName && (
                                        <div className="col-span-2 truncate">
                                          Empresa / Empleador:{" "}
                                          <strong className="text-white uppercase">
                                            {user.economic.companyName} {user.economic.employerName ? `(Ref: ${user.economic.employerName})` : ""}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.rucNumber && (
                                        <div>
                                          RUC Negocio:{" "}
                                          <strong className="text-amber-400 font-mono">
                                            {user.economic.rucNumber}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.businessYears && (
                                        <div>
                                          Antigüedad / Permanencia:{" "}
                                          <strong className="text-white">
                                            {user.economic.businessYears} años/meses {user.economic?.dependentDurationMonths ? `(${user.economic.dependentDurationMonths}m dependiente)` : ""}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.workAddress && (
                                        <div className="col-span-2 truncate">
                                          Dirección Laboral:{" "}
                                          <strong className="text-zinc-350 uppercase">
                                            {user.economic.workAddress}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.workPhone && (
                                        <div>
                                          Teléfono Laboral:{" "}
                                          <strong className="text-zinc-350 font-mono">
                                            {user.economic.workPhone}
                                          </strong>
                                        </div>
                                      )}
                                      {user.economic?.employmentType === "DEPENDIENTE" && user.economic?.dependentEmploymentFormality && (
                                        <div>
                                          Formalidad:{" "}
                                          <strong className="text-zinc-350 uppercase">
                                            {user.economic.dependentEmploymentFormality}
                                          </strong>
                                        </div>
                                      )}

                                      <div className="col-span-2 border-b border-white/5 pb-0.5 pt-1 text-zinc-500 font-bold uppercase text-[7.5px] tracking-wider">
                                        🏠 Ubicación y Ficha de Vivienda
                                      </div>
                                      <div className="col-span-2 truncate">
                                        Dirección Registrada:{" "}
                                        <strong className="text-white uppercase text-[8px]">
                                          {user.housing?.address || "No registrado"}
                                        </strong>
                                      </div>
                                      <div>
                                        Ubigeo:{" "}
                                        <strong className="text-white uppercase">
                                          {user.housing?.district ? `${user.housing.district}, ` : ""}{user.housing?.province ? `${user.housing.province}, ` : ""}{user.housing?.department || "Lima"}
                                        </strong>
                                      </div>
                                      <div>
                                        Tenencia Hogar:{" "}
                                        <strong className="text-white uppercase">
                                          {user.housing?.housingType || "Familiar"}
                                        </strong>
                                      </div>
                                      <div>
                                        Años en Domicilio:{" "}
                                        <strong className="text-white">
                                          {user.housing?.yearsLivingThere || "No especificado"} años
                                        </strong>
                                      </div>
                                      {user.housing?.monthlyPayment > 0 && (
                                        <div>
                                          Costo Alquiler / Hipoteca:{" "}
                                          <strong className="text-white font-mono">
                                            S/. {user.housing.monthlyPayment}
                                          </strong>
                                        </div>
                                      )}
                                      {user.housing?.housingLandmark && (
                                        <div className="col-span-2 truncate">
                                          Referencia de Ubicación:{" "}
                                          <strong className="text-amber-300/90 uppercase text-[7.5px]">
                                            {user.housing.housingLandmark}
                                          </strong>
                                        </div>
                                      )}
                                      {user.housing?.housingLandline && (
                                        <div>
                                          Teléfono Fijo Domicilio:{" "}
                                          <strong className="text-zinc-350 font-mono">
                                            {user.housing.housingLandline}
                                          </strong>
                                        </div>
                                      )}

                                      <div className="col-span-2 border-b border-white/5 pb-0.5 pt-1 text-zinc-500 font-bold uppercase text-[7.5px] tracking-wider">
                                        🎓 Educación y Vínculo Familiar
                                      </div>
                                      <div>
                                        Grado de Estudios:{" "}
                                        <strong className="text-white uppercase truncate block">
                                          {user.academic?.degreeLevel || "Secundaria"} {user.academic?.status ? `(${user.academic.status})` : ""}
                                        </strong>
                                      </div>
                                      {(user.academic?.degreeLevel === "Superior" || user.academic?.degreeLevel === "Técnico") && (
                                        <>
                                          {user.academic?.careerName && (
                                            <div>
                                              Carrera / Especialidad:{" "}
                                              <strong className="text-white uppercase truncate block">
                                                {user.academic.careerName}
                                              </strong>
                                            </div>
                                          )}
                                          {user.academic?.institution && (
                                            <div className="col-span-2 truncate">
                                              Centro Educativo:{" "}
                                              <strong className="text-white uppercase">
                                                {user.academic.institution}
                                              </strong>
                                            </div>
                                          )}
                                        </>
                                      )}
                                      <div>
                                        Estado Civil:{" "}
                                        <strong className="text-white uppercase">
                                          {user.family?.maritalStatus || "Soltero"} {user.family?.maritalRegime ? `(${user.family.maritalRegime})` : ""}
                                        </strong>
                                      </div>
                                      <div>
                                        Hijos / Carga familiar:{" "}
                                        <strong className="text-white">
                                          {user.family?.dependentsCount || 0} personas dependientes
                                        </strong>
                                      </div>
                                      {(user.family?.maritalStatus === "Casado(a)" || user.family?.maritalStatus === "Conviviente") && user.family?.spouseFullName && (
                                        <div className="col-span-2 p-1.5 bg-black/40 border border-white/5 rounded-lg space-y-1 mt-0.5">
                                          <span className="text-[7.5px] text-teal-400 font-bold block uppercase">Datos del Cónyuge:</span>
                                          <div className="text-white font-bold">{user.family.spouseFullName} {user.family.spouseDni ? `• DNI: ${user.family.spouseDni}` : ""}</div>
                                          <div className="text-zinc-400 flex justify-between">
                                            <span>Telf: <strong>{user.family.spousePhone || "No registrado"}</strong></span>
                                            <span>Centro Trabajo: <strong>{user.family.spouseWorkplace || "No registrado"}</strong></span>
                                          </div>
                                          {user.family?.spouseMonthlyIncome > 0 && (
                                            <div className="text-lime-400 font-mono text-[8px] pt-0.5 border-t border-zinc-900">
                                              Ingreso Mensual Cónyuge: S/. {user.family.spouseMonthlyIncome}
                                            </div>
                                          )}
                                        </div>
                                      )}

                                      <div className="col-span-2 border-b border-white/5 pb-0.5 pt-1 text-zinc-500 font-bold uppercase text-[7.5px] tracking-wider">
                                        📞 Contactos de Referencia (Fiador / Aval / SBS)
                                      </div>
                                      {user.personalReference ? (
                                        <div className="p-1.5 bg-black/30 border border-zinc-900 rounded-lg">
                                          <span className="text-[7.5px] text-amber-400 font-bold block uppercase">Referencia Personal (Amigo/Aval):</span>
                                          <div className="text-white font-bold text-[8px] truncate">{user.personalReference.fullName || "No registrado"}</div>
                                          <div className="text-zinc-400 text-[8px]">Telf: <strong className="text-white font-mono select-all">{user.personalReference.phone || "No registrado"}</strong></div>
                                          <div className="text-zinc-500 text-[7.5px]">Vínculo: {user.personalReference.relationship || "Conocido"}</div>
                                        </div>
                                      ) : (
                                        <div className="text-zinc-650 italic p-1 col-span-2">No hay Referencia Personal registrada</div>
                                      )}
                                      {user.familyReference ? (
                                        <div className="p-1.5 bg-black/30 border border-zinc-900 rounded-lg">
                                          <span className="text-[7.5px] text-[#a3e635] font-bold block uppercase">Referencia Familiar (Pariente Directo):</span>
                                          <div className="text-white font-bold text-[8px] truncate">{user.familyReference.fullName || "No registrado"}</div>
                                          <div className="text-zinc-400 text-[8px]">Telf: <strong className="text-white font-mono select-all">{user.familyReference.phone || "No registrado"}</strong></div>
                                          <div className="text-zinc-500 text-[7.5px]">Vínculo: {user.familyReference.relationship || "Familiar"}</div>
                                        </div>
                                      ) : (
                                        <div className="text-zinc-650 italic p-1 col-span-2">No hay Referencia Familiar registrada</div>
                                      )}

                                      {/* DECLARACIÓN JURADA DE VERACIDAD DE DATOS */}
                                      <div className="col-span-2 mt-2.5 p-3 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-1">
                                        <div className="flex items-center gap-1.5 text-amber-400 font-bold text-[8.5px] uppercase tracking-wide">
                                          <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                                          <span>📜 DECLARACIÓN JURADA DE VERACIDAD</span>
                                        </div>
                                        <p className="text-[7.5px] text-zinc-400 leading-normal">
                                          Yo, <strong className="text-white uppercase">{user.fullName}</strong>, con DNI N° <strong className="text-white font-mono">{user.dni || user.id}</strong>, declaro bajo juramento que toda la información consignada en esta ficha socioeconómica es verdadera, exacta y coincide plenamente con mi situación real actual. Autorizo expresamente la verificación de este expediente.
                                        </p>
                                        <div className="flex justify-between items-center pt-1.5 border-t border-zinc-900 text-[7px] text-zinc-500 font-mono uppercase">
                                          <span>Firma Digital Certificada por IP</span>
                                          <span>Fecha: {user.createdAt ? new Date(user.createdAt).toLocaleString("es-PE", { timeZone: "America/Lima" }) : "Fecha de Envío"}</span>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Expand Photo Previews (REAL PHOTOS COMPRESSED!) */}
                              <div className="space-y-1">
                                <span className="text-[8px] uppercase tracking-wider text-zinc-400 block font-bold">
                                  📂 Fotos del expediente físico adjunto:
                                </span>
                                <div className="grid grid-cols-4 gap-1.5">
                                  {/* Selfie thumbnail */}
                                  <div className="group relative bg-[#0d0d0f] border border-zinc-800 rounded-lg aspect-square overflow-hidden flex items-center justify-center cursor-pointer hover:border-zinc-500">
                                    {user.documents?.selfie ? (
                                      <img
                                        src={user.documents.selfie}
                                        className="w-full h-full object-cover"
                                        alt="Selfie"
                                        onClick={() => {
                                          setSelectedUserDoc({
                                            title: "Foto Selfie de " + user.fullName,
                                            image: user.documents.selfie,
                                            user,
                                          });
                                          setLightboxImage(user.documents.selfie);
                                          setLightboxZoom(1.2);
                                          setLightboxRotation(0);
                                        }}
                                      />
                                    ) : (
                                      <span className="text-[7px] text-zinc-650 font-bold uppercase font-mono">Selfie</span>
                                    )}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[7.5px] uppercase font-bold text-white transition-opacity">
                                      Ver
                                    </div>
                                  </div>

                                  {/* DNI Front thumbnail */}
                                  <div className="group relative bg-[#0d0d0f] border border-zinc-800 rounded-lg aspect-square overflow-hidden flex items-center justify-center cursor-pointer hover:border-zinc-500">
                                    {user.documents?.dniFront ? (
                                      <img
                                        src={user.documents.dniFront}
                                        className="w-full h-full object-cover"
                                        alt="Dnif"
                                        onClick={() => {
                                          setSelectedUserDoc({
                                            title: "DNI Front de " + user.fullName,
                                            image: user.documents.dniFront,
                                            user,
                                          });
                                          setLightboxImage(user.documents.dniFront);
                                          setLightboxZoom(1.2);
                                          setLightboxRotation(0);
                                        }}
                                      />
                                    ) : (
                                      <span className="text-[7px] text-zinc-650 font-bold uppercase font-mono">DNI Front</span>
                                    )}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[7.5px] uppercase font-bold text-white transition-opacity">
                                      Ver
                                    </div>
                                  </div>

                                  {/* DNI Back thumbnail */}
                                  <div className="group relative bg-[#0d0d0f] border border-zinc-800 rounded-lg aspect-square overflow-hidden flex items-center justify-center cursor-pointer hover:border-zinc-500">
                                    {user.documents?.dniBack ? (
                                      <img
                                        src={user.documents.dniBack}
                                        className="w-full h-full object-cover"
                                        alt="Dnib"
                                        onClick={() => {
                                          setSelectedUserDoc({
                                            title: "DNI Back de " + user.fullName,
                                            image: user.documents.dniBack,
                                            user,
                                          });
                                          setLightboxImage(user.documents.dniBack);
                                          setLightboxZoom(1.2);
                                          setLightboxRotation(0);
                                        }}
                                      />
                                    ) : (
                                      <span className="text-[7px] text-zinc-650 font-bold uppercase font-mono">DNI Back</span>
                                    )}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[7.5px] uppercase font-bold text-white transition-opacity">
                                      Ver
                                    </div>
                                  </div>

                                  {/* Utility Bill thumbnail */}
                                  <div className="group relative bg-[#0d0d0f] border border-zinc-800 rounded-lg aspect-square overflow-hidden flex items-center justify-center cursor-pointer hover:border-zinc-500">
                                    {user.documents?.utilityBill ? (
                                      <img
                                        src={user.documents.utilityBill}
                                        className="w-full h-full object-cover"
                                        alt="Luz"
                                        onClick={() => {
                                          setSelectedUserDoc({
                                            title: "Recibo Luz/Agua de " + user.fullName,
                                            image: user.documents.utilityBill,
                                            user,
                                          });
                                          setLightboxImage(user.documents.utilityBill);
                                          setLightboxZoom(1.2);
                                          setLightboxRotation(0);
                                        }}
                                      />
                                    ) : (
                                      <span className="text-[7px] text-zinc-650 font-bold uppercase font-mono font-bold">Servicios</span>
                                    )}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[7.5px] uppercase font-bold text-white transition-opacity">
                                      Ver
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Interactive Regulatory Decision Console */}
                              <div className="pt-2 border-t border-white/5 space-y-2 font-sans">
                                <span className="text-[8px] uppercase tracking-wider block font-black text-amber-400">
                                  ⚡ CONTROL DE RIESGOS INTEGRAL (SUCURSAL VIRTUAL):
                                </span>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUserDoc({
                                      title: "Dossier Legal: " + user.fullName,
                                      image: user.documents?.selfie || user.documents?.dniFront || "",
                                      user: user,
                                    });
                                  }}
                                  className="w-full py-2.5 px-3 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 hover:border-amber-500/40 text-amber-300 font-extrabold uppercase text-[9px] tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md mb-2"
                                >
                                  🔍 INICIAR AUDITORÍA COMPLETA E IA
                                </button>

                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={runningActions[`reject-${user.id}`] || runningActions[`approve-${user.id}`]}
                                    onClick={() => {
                                      setPromptDialog({
                                        isOpen: true,
                                        title: "Rechazar Expediente Socio",
                                        description: `Escriba el motivo técnico del rechazo del expediente de ${user.fullName || "este socio"} (se le notificará al instante):`,
                                        inputs: [
                                          { key: "reason", label: "Motivo del Rechazo", type: "text", defaultValue: "DNI borroso o cortado en las esquinas", placeholder: "Ej. DNI ilegible" }
                                        ],
                                        onSubmit: (values) => {
                                          const reason = values.reason || "Evaluación inconclusa";
                                          handleRejectCompliance(user.id, reason);
                                          setPromptDialog(null);
                                        }
                                      });
                                    }}
                                    className={`flex-1 py-1.5 px-3 ${
                                      runningActions[`reject-${user.id}`]
                                        ? "bg-rose-950/40 text-rose-500 border-rose-500/10 cursor-not-allowed"
                                        : "bg-rose-950/20 hover:bg-rose-950/40 border border-rose-500/20 hover:border-rose-500/40 text-rose-300"
                                    } font-extrabold uppercase text-[8.5px] tracking-wider rounded-xl transition-all cursor-pointer`}
                                  >
                                    {runningActions[`reject-${user.id}`] ? "✕ Rechazando..." : "✕ Rechazar Dossier"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={runningActions[`reject-${user.id}`] || runningActions[`approve-${user.id}`]}
                                    onClick={() => {
                                      setPromptDialog({
                                        isOpen: true,
                                        title: `Aprobar Socio: ${user.fullName || "Cliente"}`,
                                        description: "Asigne una línea de crédito autorizada en Soles y Dólares, junto con su correspondiente tasa de interés pactada mensual:",
                                        inputs: [
                                          { key: "sols", label: "Línea de Crédito Soles (PEN)", type: "number", defaultValue: "4000" },
                                          { key: "usds", label: "Línea de Crédito Dólares (USD)", type: "number", defaultValue: "1000" },
                                          { key: "rate", label: "Tasa de Interés Pactada (% TEM)", type: "number", defaultValue: "3.50" }
                                        ],
                                        onSubmit: (values) => {
                                          const sols = Number(values.sols) || 0;
                                          const usds = Number(values.usds) || 0;
                                          const rate = Number(values.rate) || 3.5;
                                          handleApproveCompliance(user.id, sols, usds, rate);
                                          setPromptDialog(null);
                                        }
                                      });
                                    }}
                                    className={`flex-1 py-1.5 px-3 bg-gradient-to-r ${
                                      runningActions[`approve-${user.id}`]
                                        ? "from-teal-900/40 to-emerald-900/40 border-teal-500/10 text-teal-500 cursor-not-allowed"
                                        : "from-teal-500/25 to-emerald-500/25 hover:brightness-110 border border-teal-400/25 text-white"
                                    } font-black uppercase text-[8.5px] tracking-wider rounded-xl shadow-lg transition-all cursor-pointer`}
                                  >
                                    {runningActions[`approve-${user.id}`] ? "✓ Aprobando..." : "✓ Aprobar Dossier"}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}

                {/* SUBTAB 2: LOANS FOR APPROVAL */}
                {approvalsActiveTab === 'loans' && (
                  <div className="space-y-4">
                    {loans.filter(l => l.status === "pendiente_revision" || l.status === "Pendiente").length === 0 ? (
                      <div className="p-10 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/20 text-center text-zinc-500">
                        <div className="mx-auto w-10 h-10 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-lg mb-2">
                          🪙
                        </div>
                        <h4 className="font-bold text-zinc-400">Sin Solicitudes de Crédito</h4>
                        <p className="text-[10px] mt-1 text-zinc-500">
                          No hay solicitudes de préstamo pendientes de revisión o contra-propuesta en este momento.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        {loans
                          .filter(l => l.status === "pendiente_revision" || l.status === "Pendiente")
                          .filter(l => {
                            const user = users.find(u => u.id === l.userId);
                            const matchQuery = searchQuery.toLowerCase();
                            return (
                              l.id.toLowerCase().includes(matchQuery) ||
                              (user && (
                                user.fullName?.toLowerCase().includes(matchQuery) ||
                                user.dni?.includes(searchQuery)
                              ))
                            );
                          })
                          .map((item) => {
                            const clientUser = users.find(u => u.id === item.userId);
                            return (
                              <LoanApprovalDeskCard
                                key={item.id}
                                loan={item}
                                clientUser={clientUser}
                                onApprove={handleApproveLoanWithAdjustments}
                                onDeny={handleDenyLoanWithReason}
                                onViewProfile={(userObj) => {
                                  setSelectedProfileUser(userObj);
                                  setActiveProfileTab('credits');
                                }}
                                onViewDocuments={(loanObj) => {
                                  const uObj = users.find(u => u.id === loanObj.userId);
                                  setViewingTicketUser(uObj || { fullName: loanObj.clientName || "Cliente WK", email: loanObj.clientEmail || "", id: loanObj.userId });
                                  setViewingLoanRequestTicket(loanObj);
                                }}
                              />
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}

                {/* SUBTAB 3: INVESTMENTS FOR RECONCILIATION */}
                {approvalsActiveTab === 'investments' && (
                  <div className="space-y-6">
                    {investments.filter(i => i.status === 'pending_approval' || i.status === 'pending' || i.status === 'intent_pending').length === 0 ? (
                      <div className="p-10 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/20 text-center text-zinc-500">
                        <div className="mx-auto w-10 h-10 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-lg mb-2">
                          📥
                        </div>
                        <h4 className="font-bold text-zinc-400">Sin Inversiones o Propuestas Pendientes</h4>
                        <p className="text-[10px] mt-1 text-zinc-500">
                          No hay propuestas de intención ni inyecciones de inversiones pendientes en este momento.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {/* SECCIÓN 1: INTENCIONES DE INVERSIÓN (PROPUESTAS DE SOCIOS) */}
                        {investments.filter(i => i.status === 'intent_pending').length > 0 && (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="w-2 h-2 bg-teal-400 rounded-full animate-pulse"></span>
                              <h3 className="text-xs uppercase font-black text-teal-400 font-sans tracking-wide">
                                Propuestas de Intención de Inversión ({investments.filter(i => i.status === 'intent_pending').length})
                              </h3>
                            </div>
                            <div className="space-y-3">
                              {investments
                                .filter(i => i.status === 'intent_pending')
                                .filter(i => {
                                  const matchQuery = searchQuery.toLowerCase();
                                  return (
                                    i.id.toLowerCase().includes(matchQuery) ||
                                    i.clientName?.toLowerCase().includes(matchQuery) ||
                                    i.clientEmail?.toLowerCase().includes(matchQuery)
                                  );
                                })
                                .map((inv) => {
                                  const rejectReason = adminInvestRejections[inv.id] || '';
                                  return (
                                    <div key={inv.id} className="p-4 bg-[#0d0f12] border border-teal-500/20 rounded-2xl flex flex-col gap-3 text-left shadow-lg">
                                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b border-white/5 pb-2">
                                        <div className="space-y-0.5">
                                          <div className="flex items-center gap-2">
                                            <span className="font-mono text-zinc-150 text-xs font-black">{inv.id}</span>
                                            <span className="text-[7px] bg-teal-500/10 border border-teal-500/20 text-teal-400 px-1.5 py-0.5 rounded font-black font-sans uppercase">
                                              INTENCIÓN PROPUESTA
                                            </span>
                                          </div>
                                          <div className="text-[10px] text-zinc-300 font-sans">
                                            Socio/Cliente: <strong className="text-white">{inv.clientName}</strong> ({inv.clientEmail})
                                          </div>
                                          <span className="text-[8px] text-zinc-550 block font-mono">
                                            Lock-up propuesto: {inv.termMonths || 12} meses | Tasa: TEM {(inv.rate || 2.00).toFixed(2)}%
                                          </span>
                                        </div>
                                        <div className="text-right">
                                          <span className="text-[8px] text-zinc-550 uppercase block">Monto Propuesto</span>
                                          <span className="text-xs text-teal-400 font-mono font-black block">
                                            {formatCurrency(Number(inv.amount || 0), inv.currency || "SOL")}
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex flex-col gap-1.5">
                                        <label className="text-[8px] font-black uppercase text-zinc-500 block">Sustento en caso de Rechazo (Opcional):</label>
                                        <input 
                                          type="text"
                                          value={rejectReason}
                                          onChange={(e) => setAdminInvestRejections({ ...adminInvestRejections, [inv.id]: e.target.value })}
                                          placeholder="Ej: En este momento la empresa no requiere de inyecciones de capital adicional."
                                          className="w-full bg-zinc-950 border border-white/5 rounded-lg px-2.5 py-1 text-[9.5px] text-zinc-200 placeholder-zinc-700 focus:outline-none"
                                        />
                                      </div>

                                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/5">
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (confirm(`¿Está seguro de declinar la propuesta ${inv.id}?`)) {
                                              await handleUpdateInvestmentIntentStatus(inv.id, 'intent_rejected', rejectReason || "En este momento no requerimos de inyecciones de capital adicional.");
                                            }
                                          }}
                                          className="px-3 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-450 border border-rose-500/15 text-[8.5px] font-bold rounded-lg uppercase tracking-wide cursor-pointer transition-colors"
                                        >
                                          Declinar Propuesta
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (confirm(`¿Está seguro de aprobar la propuesta ${inv.id}? El socio podrá firmar el contrato y depositar.`)) {
                                              await handleUpdateInvestmentIntentStatus(inv.id, 'intent_accepted');
                                            }
                                          }}
                                          className="px-3 py-1 bg-teal-500 text-zinc-950 hover:bg-teal-400 text-[8.5px] font-black rounded-lg uppercase tracking-wide cursor-pointer transition-colors"
                                        >
                                          Aceptar Propuesta ✅
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        )}

                        {/* SECCIÓN 2: DEPÓSITOS DE INVERSIÓN POR CONCILIAR (CON VOUCHER SUBIDO) */}
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="w-2 h-2 bg-amber-400 rounded-full animate-pulse"></span>
                            <h3 className="text-xs uppercase font-black text-amber-400 font-sans tracking-wide">
                              Depósitos de Inversión por Conciliar ({investments.filter(i => i.status === 'pending_approval' || i.status === 'pending').length})
                            </h3>
                          </div>
                          {investments.filter(i => i.status === 'pending_approval' || i.status === 'pending').length === 0 ? (
                            <div className="p-5 border border-dashed border-zinc-850 rounded-2xl bg-zinc-950/20 text-center text-zinc-500 text-[10px]">
                              No hay depósitos de inversión pendientes de verificación bancaria.
                            </div>
                          ) : (
                            <div className="space-y-4">
                              {investments
                                .filter(i => i.status === 'pending_approval' || i.status === 'pending')
                          .filter(i => {
                            const matchQuery = searchQuery.toLowerCase();
                            return (
                              i.id.toLowerCase().includes(matchQuery) ||
                              i.clientName?.toLowerCase().includes(matchQuery) ||
                              i.clientEmail?.toLowerCase().includes(matchQuery)
                            );
                          })
                          .map((inv) => {
                            const matchingCajas = cajas.filter(c => c.currency === inv.currency && c.status !== 'Eliminada');
                            
                            // Corrected values fall back to reported if not yet edited by hand
                            const editedAmount = adminInvestAmounts[inv.id] !== undefined ? adminInvestAmounts[inv.id] : inv.amount.toString();
                            const editedOpNum = adminInvestOps[inv.id] !== undefined ? adminInvestOps[inv.id] : (inv.opNum || '');
                            const editedBank = adminInvestBanks[inv.id] !== undefined ? adminInvestBanks[inv.id] : (inv.bank || 'BCP');
                            const rejectReason = adminInvestRejections[inv.id] || '';

                            return (
                              <div key={inv.id} className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex flex-col gap-4 text-left shadow-lg">
                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b border-white/5 pb-2">
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-zinc-150 text-xs font-black">{inv.id}</span>
                                      <span className="text-[7.5px] bg-amber-500/10 border border-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded font-black font-sans tracking-wide uppercase">
                                        PENDIENTE VERIFICACIÓN
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-zinc-300 font-sans">
                                      Socio/Cliente: <strong className="text-white">{inv.clientName}</strong> ({inv.clientEmail})
                                    </div>
                                    <span className="text-[8px] text-zinc-550 block font-mono">
                                      Fecha de Solicitud: {inv.dateCreated} | Lock-up: {inv.termMonths || 12} meses
                                    </span>
                                  </div>

                                  <div className="text-right">
                                    <span className="text-[8.5px] text-zinc-500 uppercase block">Capital Declarado</span>
                                    <span className="text-sm text-lime-400 font-mono font-black block">
                                      {formatCurrency(Number(inv.amount || 0), inv.currency || "SOL")}
                                    </span>
                                  </div>
                                </div>

                                {/* Voucher / Image thumbnail section inside investment card */}
                                {inv.voucherUrl && (() => {
                                  const displayVoucher = 
                                    inv.voucherUrl === "uploaded_voucher_ocr_simulated.png" || 
                                    (!inv.voucherUrl.startsWith("data:") && !inv.voucherUrl.startsWith("http"))
                                      ? "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=500&auto=format&fit=crop&q=60"
                                      : inv.voucherUrl;
                                  return (
                                    <div className="bg-[#0b0b0d] p-2.5 rounded-xl border border-white/5 flex items-center gap-3">
                                      <div className="w-12 h-12 rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden flex items-center justify-center cursor-pointer hover:border-amber-500">
                                        <img
                                          src={displayVoucher}
                                          className="w-full h-full object-cover"
                                          alt="ReciboInversión"
                                          onClick={() => {
                                            setSelectedUserDoc({
                                              title: "Recibo de Inversión de " + inv.clientName,
                                              image: displayVoucher,
                                              user: { fullName: inv.clientName, dni: "N/A" },
                                            });
                                            setLightboxImage(displayVoucher);
                                            setLightboxZoom(1.2);
                                            setLightboxRotation(0);
                                          }}
                                        />
                                      </div>
                                      <div className="text-[9.5px]">
                                        <span className="text-zinc-500 block uppercase font-bold text-[8px]">Comprobante de Pago Subido</span>
                                        <span className="text-zinc-300 font-mono block mt-0.5 text-[8.5px]">Haga click en el cuadro para ampliar y auditar firmas/sellos.</span>
                                        {inv.voucherUrl === "uploaded_voucher_ocr_simulated.png" && (
                                          <span className="text-[7.5px] text-teal-400 block mt-0.5 font-mono">📸 Demostración OCR: uploaded_voucher_ocr_simulated.png</span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })()}

                                {/* Datos reportados por el cliente */}
                                <div className="bg-[#121215] border border-white/5 p-3 rounded-xl text-[9px] space-y-1 font-sans">
                                  <span className="text-zinc-500 uppercase font-black text-[8px] tracking-wider block mb-1">
                                    📋 Datos Declarados por el Socio en el Portal:
                                  </span>
                                  <div className="grid grid-cols-3 gap-2 text-zinc-300">
                                    <div>
                                      <span className="text-zinc-500 block uppercase text-[7.5px]">Monto Declarado:</span>
                                      <strong className="font-mono text-[10px] text-lime-400">
                                        {formatCurrency(Number(inv.amount || 0), inv.currency || "SOL")}
                                      </strong>
                                    </div>
                                    <div>
                                      <span className="text-zinc-500 block uppercase text-[7.5px]">Banco de Origen:</span>
                                      <strong className="font-sans text-[10px] text-white uppercase">
                                        {inv.bank || 'BCP'}
                                      </strong>
                                    </div>
                                    <div>
                                      <span className="text-zinc-500 block uppercase text-[7.5px]">N° de Operación:</span>
                                      <strong className="font-mono text-[10px] text-amber-400">
                                        {inv.opNum || 'No registrado'}
                                      </strong>
                                    </div>
                                  </div>
                                </div>

                                {/* Manual Input Fields for Admin Verification (Override / Confirmation) */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-zinc-900/50 p-3 rounded-xl border border-white/5">
                                  <div className="space-y-1">
                                    <label className="text-[8px] font-black uppercase text-[#a3e635] block">Monto Real Conciliado ({inv.currency})</label>
                                    <input 
                                      type="text"
                                      value={editedAmount}
                                      onChange={(e) => setAdminInvestAmounts({ ...adminInvestAmounts, [inv.id]: e.target.value.replace(/[^0-9.]/g, '') })}
                                      className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono"
                                      placeholder="Monto conciliado"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-[8px] font-black uppercase text-[#a3e635] block">Nº Operación Bancaria Real</label>
                                    <input 
                                      type="text"
                                      value={editedOpNum}
                                      onChange={(e) => setAdminInvestOps({ ...adminInvestOps, [inv.id]: e.target.value })}
                                      className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono"
                                      placeholder="N° de operación"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-[8px] font-black uppercase text-[#a3e635] block">Banco Recibidor Conciliado</label>
                                    <select
                                      value={editedBank}
                                      onChange={(e) => setAdminInvestBanks({ ...adminInvestBanks, [inv.id]: e.target.value })}
                                      className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2 py-1 text-xs text-white font-sans cursor-pointer focus:outline-none"
                                    >
                                      <option value="BCP">BCP - Banco de Crédito</option>
                                      <option value="Interbank">Interbank</option>
                                      <option value="BBVA">BBVA Continental</option>
                                      <option value="Scotiabank">Scotiabank</option>
                                      <option value="Banco de la Nación">Banco de la Nación</option>
                                      <option value="Yape">Yape / Plin</option>
                                    </select>
                                  </div>
                                </div>

                                {/* Rejection / Reason row */}
                                <div className="flex flex-col gap-1 text-left">
                                  <label className="text-[8px] font-black uppercase text-zinc-400 block">Sustento si decide Rechazar Solicitud:</label>
                                  <input 
                                    type="text"
                                    value={rejectReason}
                                    onChange={(e) => setAdminInvestRejections({ ...adminInvestRejections, [inv.id]: e.target.value })}
                                    placeholder="Ej: Operación inexistente en extractos bancarios. Proveer nuevo voucher."
                                    className="w-full bg-zinc-950 border border-white/5 rounded-lg px-2.5 py-1 text-[10px] text-zinc-200 placeholder-zinc-700 focus:outline-none"
                                  />
                                </div>

                                {/* Actions footer */}
                                <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 border-t border-white/5 pt-3">
                                  {/* Caja allocation selector */}
                                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                    <span className="text-[8.5px] font-black uppercase text-zinc-400 self-center">Destinar Inyección a:</span>
                                    <select
                                      onChange={(e) => setSelectedAllocationCajaId(e.target.value)}
                                      value={selectedAllocationCajaId}
                                      className="bg-zinc-950 text-zinc-200 border border-white/10 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-lime-400 font-sans cursor-pointer"
                                    >
                                      <option value="">Seleccionar Caja...</option>
                                      {matchingCajas.map(c => (
                                        <option key={c.id} value={c.id}>
                                          {c.name} (Saldo: {formatCurrency(c.balance, c.currency)})
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="flex items-center gap-2 self-end">
                                    {/* Rejected action */}
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const failMsg = rejectReason.trim() || "No se pudo validar el depósito bancario.";
                                        if (confirm(`¿Está seguro de RECHAZAR la inversión ${inv.id}? El cliente verá la denegación en tiempo real.`)) {
                                          try {
                                            await updateDoc(doc(db, "investments", inv.id), {
                                              status: "Rechazada",
                                              rejectionReason: failMsg,
                                              dateRejected: new Date().toLocaleDateString("es-PE")
                                            });

                                            const logId = `log-rej-${Date.now()}`;
                                            await setDoc(doc(db, "financial_logs", logId), {
                                              id: logId,
                                              action: "INVERSION_RECHAZADA",
                                              user: "Admin",
                                              details: `Inversión ${inv.id} rechazada por inconsistencia en depósito: ${failMsg}`,
                                              timestamp: Date.now()
                                            });

                                            await setDoc(doc(db, "notifications", `not-rej-${Date.now()}`), {
                                              id: `not-rej-${Date.now()}`,
                                              userId: inv.userId,
                                              title: "❌ Inyección de Inversión Denegada",
                                              body: `Su solicitud de inversión ${inv.id} por ${formatCurrency(inv.amount, inv.currency)} ha sido rechazada debido a: ${failMsg}. Por favor, verifique sus extractos.`,
                                              type: "alerta",
                                              read: false,
                                              createdAt: new Date().toISOString()
                                            });

                                            alert("Inversión rechazada y enviada al historial del cliente.");
                                            // Clear inputs
                                            setAdminInvestRejections({ ...adminInvestRejections, [inv.id]: '' });
                                          } catch (err) {
                                            console.error("Error rejecting investment:", err);
                                            alert("Ocurrió un error.");
                                          }
                                        }
                                      }}
                                      className="py-1.5 px-3 bg-red-950/40 hover:bg-red-900/40 text-red-400 border border-red-500/20 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                                    >
                                      Rechazar Inversión
                                    </button>

                                    {/* Verify and approve */}
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (!selectedAllocationCajaId) {
                                          alert("Por favor seleccione a qué caja o bóveda ingresará la inyección de este capital.");
                                          return;
                                        }
                                        if (!editedAmount || Number(editedAmount) <= 0) {
                                          alert("Por favor ingrese un monto real transferido superior a cero.");
                                          return;
                                        }
                                        if (!editedOpNum.trim()) {
                                          alert("Por favor registre el número de operación bancario correcto conciliado.");
                                          return;
                                        }

                                        const matchingCaja = cajas.find(c => c.id === selectedAllocationCajaId);
                                        if (!matchingCaja) return;

                                        const realVal = Number(editedAmount);

                                        if (confirm(`¿Confirmó el abono REAL de ${inv.currency} ${realVal.toLocaleString()} en la cuenta corporativa? La caja ${matchingCaja.name} se incrementará libremente.`)) {
                                          try {
                                            await updateDoc(doc(db, "investments", inv.id), {
                                              status: "Activo",
                                              amount: realVal, // Override with manually input amount
                                              opNum: editedOpNum, // Override with manual operation code
                                              bank: editedBank, // Override with manual bank selection
                                              dateVerified: new Date().toLocaleDateString("es-PE")
                                            });

                                            const newBal = Number(matchingCaja.balance || 0) + realVal;
                                            await updateDoc(doc(db, "cajas", matchingCaja.id), {
                                              balance: newBal
                                            });

                                            const movId = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                                            await setDoc(doc(db, "caja_movimientos", movId), {
                                              id: movId,
                                              cajaId: matchingCaja.id,
                                              cajaName: matchingCaja.name,
                                              type: "ingreso", 
                                              amount: realVal,
                                              currency: inv.currency,
                                              concept: `Inyección de capital por Inversión ${inv.id} (${inv.clientName})`,
                                              reference: `Op: ${editedOpNum} Bco: ${editedBank}`,
                                              timestamp: Date.now(),
                                              date: new Date().toLocaleDateString("es-PE") + " " + new Date().toLocaleTimeString("es-PE", { hour: '2-digit', minute: '2-digit' })
                                            });

                                            const logId = `log-${Date.now()}`;
                                            await setDoc(doc(db, "financial_logs", logId), {
                                              id: logId,
                                              action: "INVERSION_APROBADA",
                                              user: "Admin",
                                              details: `Inversión ${inv.id} aprobada por monto corregido de ${inv.currency} ${realVal} ingresada a caja ${matchingCaja.name} (Op: ${editedOpNum})`,
                                              timestamp: Date.now()
                                            });

                                            await setDoc(doc(db, "notifications", `not-${Date.now()}`), {
                                              id: `not-${Date.now()}`,
                                              userId: inv.userId,
                                              title: "📈 ¡Inversión Verificada y Activa!",
                                              body: `Su inversión de capital ${inv.id} por ${inv.currency === 'SOL' ? 'S/. ' : '$ '}${realVal.toLocaleString()} ha sido validada en nuestro banco reconciliador (${editedBank} - Op: ${editedOpNum}). Ha comenzado a devengar tasas de interés.`,
                                              type: "felicitacion",
                                              read: false,
                                              createdAt: new Date().toISOString()
                                            });

                                            alert("¡Depósito verificado e inversión activada exitosamente!");
                                          } catch (err) {
                                            console.error("Error approving investment:", err);
                                            alert("Ocurrió un error.");
                                          }
                                        }
                                      }}
                                      className="py-1.5 px-4 bg-gradient-to-r from-[#a3e635] to-emerald-500 text-black font-black uppercase text-xs rounded-xl shadow-md cursor-pointer transition-all hover:brightness-110"
                                    >
                                      ✓ Conciliar Depósito
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* SUBTAB 4: AMPLIACIONES */}
                {approvalsActiveTab === 'ampliaciones' && (
                  <div className="space-y-4">
                    <div className="p-4 bg-zinc-900/40 border border-zinc-900 rounded-2xl">
                      <h4 className="text-xs font-black text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                        📈 Solicitudes de Ampliación de Línea y Moras
                      </h4>
                      <p className="text-[10px] text-zinc-500 mt-1 leading-relaxed">
                        Historial y cola de solicitudes ingresadas por los socios cooperativistas desde su portal.
                      </p>
                    </div>

                    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl overflow-hidden shadow-sm overflow-x-auto">
                      <table className="w-full text-left text-xs min-w-[700px]">
                        <thead className="bg-[#121215] text-[10px] text-zinc-400 uppercase tracking-wider border-b border-zinc-900 font-bold">
                          <tr>
                            <th className="py-3 px-4">Socio/Cliente</th>
                            <th className="py-3 px-4">Líneas Actuales</th>
                            <th className="py-3 px-4">Ampliación Solicitada</th>
                            <th className="py-3 px-4">RUC / Destinado</th>
                            <th className="py-3 px-4">Justificación/Motivo</th>
                            <th className="py-3 px-4">Estado</th>
                            <th className="py-3 px-4 text-right">Acción Correctiva</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-900/60 font-sans text-white">
                          {expansions.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-12 text-center text-[10px] text-zinc-500 uppercase tracking-widest font-bold">
                                📭 No hay solicitudes de ampliación registradas.
                              </td>
                            </tr>
                          ) : (
                            expansions.map((exp) => {
                              const isPending = exp.status === "pending";
                              const currencySym = exp.activeLineCurrency === "SOL" ? "S/. " : "$ ";
                              return (
                                <tr key={exp.id} className="hover:bg-zinc-900/40 transition-all text-[11px]">
                                  <td className="py-3.5 px-4 font-sans">
                                    <strong className="text-white uppercase block text-[12px]">{exp.clientName}</strong>
                                    <span className="text-[10px] text-zinc-500 font-mono block">{exp.clientPhone || "Sin Celular"}</span>
                                    <span className="text-[9px] text-zinc-650 block font-mono">{exp.clientEmail}</span>
                                  </td>
                                  <td className="py-3.5 px-4 font-mono text-[10.5px]">
                                    <span className="text-zinc-500 block">Soles: S/. {(exp.currentLimitSol ?? 0).toLocaleString()}</span>
                                    <span className="text-zinc-500 block">Dólares: $ {(exp.currentLimitUsd ?? 0).toLocaleString()}</span>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span className="text-amber-400 font-black text-xs font-mono">{currencySym}{exp.requestedLimit.toLocaleString()}</span>
                                    <span className="text-[9px] text-zinc-500 block font-mono">Moneda: {exp.activeLineCurrency}</span>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span className="text-zinc-300 font-bold block">{exp.category}</span>
                                    <span className="text-[10px] text-zinc-500 font-mono block">RUC: {exp.rucNumber}</span>
                                  </td>
                                  <td className="py-3.5 px-4 max-w-[220px]">
                                    <p className="text-[10.5px] italic text-zinc-400 leading-relaxed max-h-[60px] overflow-y-auto pr-1">
                                      "{exp.motive || "Sin justificación detallada."}"
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span className={`p-1 px-2 text-[8px] font-mono font-bold uppercase rounded border ${
                                      exp.status === "approved"
                                        ? "border-emerald-500/20 text-emerald-400 bg-emerald-500/5"
                                        : exp.status === "rejected"
                                          ? "border-rose-500/20 text-rose-455 bg-rose-500/5"
                                          : "border-amber-500/10 text-amber-350 bg-amber-500/5 animate-pulse"
                                    }`}>
                                      {exp.status === "approved" ? "AUTORIZADO" : exp.status === "rejected" ? "RECHAZADO" : "PENDIENTE FISCAL"}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 text-right">
                                    {isPending ? (
                                      <div className="flex flex-col gap-1 inline-flex text-left">
                                        {showRejectExpansionId === exp.id ? (
                                          <div className="p-2 bg-zinc-900 border border-rose-500/30 rounded-xl space-y-1.5 w-[200px]">
                                            <span className="text-[8.5px] text-rose-400 uppercase font-bold">Motivo del Rechazo:</span>
                                            <input
                                              type="text"
                                              placeholder="Ej: Capacidad vencida..."
                                              value={rejectionReasonInput}
                                              onChange={(e) => setRejectionReasonInput(e.target.value)}
                                              className="w-full text-[10px] p-1 bg-black border border-zinc-805 rounded text-white"
                                            />
                                            <div className="flex justify-end gap-1.5">
                                              <button onClick={() => setShowRejectExpansionId(null)} className="text-[9px] text-zinc-550 font-bold">Atrás</button>
                                              <button
                                                onClick={() => {
                                                  handleRejectExpansion(exp.id, rejectionReasonInput);
                                                  setShowRejectExpansionId(null);
                                                  setRejectionReasonInput("");
                                                }}
                                                className="p-1 px-2 bg-rose-600 text-white rounded font-bold text-[9px] uppercase cursor-pointer text-center"
                                              >
                                                Firma Rechazo
                                              </button>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="flex gap-1.5 justify-end font-sans">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const uObj = rawUsers.find((ru: any) => ru.email === exp.clientEmail || ru.id === exp.clientId);
                                                setViewingTicketUser(uObj || { fullName: exp.clientName, email: exp.clientEmail, phone: exp.clientPhone });
                                                setViewingExpansionTicket(exp);
                                              }}
                                              className="py-1 px-2 bg-zinc-900 hover:bg-zinc-800 border border-teal-500/30 text-teal-400 font-black uppercase text-[10px] rounded-lg transition-all cursor-pointer"
                                            >
                                              📄 Ver Legajo
                                            </button>
                                            <button onClick={() => setShowRejectExpansionId(exp.id)} className="py-1 px-2.5 bg-rose-950/40 hover:bg-rose-900 border border-rose-500/20 text-rose-300 font-black uppercase text-[10px] rounded-lg transition-all cursor-pointer">
                                              ✖ Rechazar
                                            </button>
                                            <button
                                              onClick={() => {
                                                setPromptDialog({
                                                  isOpen: true,
                                                  title: "Aprobar Ampliación de Línea",
                                                  description: `Confirmar aumento a ${currencySym}${exp.requestedLimit.toLocaleString()}. Presione confirmar para aceptar, o edite el monto si desea otorgar una línea distinta:`,
                                                  inputs: [
                                                    { key: "customValueStr", label: "Monto de Línea Autorizado", type: "number", defaultValue: String(exp.requestedLimit) }
                                                  ],
                                                  onSubmit: (values) => {
                                                    const customValueStr = values.customValueStr;
                                                    const customVal = parseFloat(customValueStr);
                                                    if (!isNaN(customVal) && customVal > 0) {
                                                      handleApproveExpansion(exp.id, customVal);
                                                    } else {
                                                      onAddNotification("⚠️ ERROR", "Monto inválido ingresado.", "rechazada");
                                                    }
                                                    setPromptDialog(null);
                                                  }
                                                });
                                              }}
                                              className="py-1 px-3 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:brightness-110 border border-emerald-500/25 text-emerald-400 font-black uppercase text-[10px] rounded-lg transition-all cursor-pointer"
                                            >
                                              ✓ Autorizar
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex flex-col gap-1 items-end">
                                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest select-none">
                                          {exp.status === "approved" ? `Autorizado S/. ${exp.approvedLimit || exp.requestedLimit}` : "Expediente Cerrado"}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const uObj = rawUsers.find((ru: any) => ru.email === exp.clientEmail || ru.id === exp.clientId);
                                            setViewingTicketUser(uObj || { fullName: exp.clientName, email: exp.clientEmail, phone: exp.clientPhone });
                                            setViewingExpansionTicket(exp);
                                          }}
                                          className="py-0.5 px-1.5 mt-1 bg-zinc-900 hover:bg-zinc-800 border border-teal-500/25 text-teal-400 font-bold uppercase text-[8px] rounded transition-all cursor-pointer block"
                                        >
                                          📄 Ver Expediente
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
                )}

                {/* SUBTAB 5: RETIROS / EGRESOS */}
                {approvalsActiveTab === 'withdrawals' && (
                  <div className="space-y-4">
                    <div className="p-4 bg-zinc-900/40 border border-zinc-900 rounded-2xl">
                      <h4 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5">
                        📤 Solicitudes de Egreso en Cartera (Órdenes de Retiro)
                      </h4>
                      <p className="text-[10px] text-zinc-550 mt-1 leading-relaxed">
                        Auditoría obligatoria de retiros de rentabilidad o autoliquidación con selección explícita de caja e imputación bancaria.
                      </p>
                    </div>

                    <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-3xl space-y-3.5">
                      {withdrawalRequests.length === 0 ? (
                        <div className="py-12 text-center text-zinc-500 font-sans text-xs border border-dashed border-zinc-850 rounded-2xl">
                          No existen solicitudes de egreso o retiros registradas por el momento.
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {withdrawalRequests.map((req) => {
                            const matchingCajas = cajas.filter(c => c.currency === req.currency && c.status !== 'Eliminada');

                            return (
                              <div key={req.id} className="p-4 bg-[#0a0a0c] border border-zinc-900 rounded-2xl flex flex-col xl:flex-row justify-between gap-4 items-start xl:items-center animate-fade-in">
                                <div className="space-y-1.5 font-sans flex-1 text-left">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono font-black text-[#f43f5e] text-xs">{req.id}</span>
                                    <span className={`text-[8.5px] px-1.5 py-0.5 rounded font-black font-sans uppercase ${
                                      req.status === 'pending' 
                                        ? 'bg-amber-500/15 border border-amber-500/20 text-amber-400' 
                                        : 'bg-emerald-500/15 border border-emerald-500/20 text-emerald-400'
                                    }`}>
                                      {req.status === 'pending' ? 'PENDIENTE DE CRUCES' : 'LIQUIDADO EXTEMPORÁNEO'}
                                    </span>
                                    <span className="text-[8px] bg-zinc-800 border border-zinc-700 text-zinc-350 px-1.5 py-0.5 rounded font-black font-sans uppercase">
                                      {req.type === 'interest' ? 'RETIRO DE INTERÉS' : 'AUTOLIQUIDACIÓN CAP.'}
                                    </span>
                                  </div>

                                  <div className="text-[10px] text-zinc-300">
                                    Socio: <strong className="text-white">{req.clientName}</strong> ({req.clientEmail})
                                  </div>

                                  <div className="p-2.5 bg-zinc-950 rounded-xl border border-white/5 space-y-1">
                                    <span className="text-[8.5px] font-extrabold text-zinc-400 block uppercase">Banco Destinatario de Cliente:</span>
                                    <p className="text-[9.5px] text-zinc-300 font-mono">
                                      🏦 <strong className="text-white">{req.bankDetails?.bankName || 'Banco Desconocido'}</strong> | Cuenta: {req.bankDetails?.accountNumber || '-'} | CCI: {req.bankDetails?.cci || '-'}
                                    </p>
                                    <span className="text-[8px] text-zinc-550 block font-sans">Alias Cuenta: "{req.bankDetails?.alias || '-'}"</span>
                                  </div>

                                  {req.type === 'capital' && (
                                    <div className="text-[9px] text-rose-400 leading-normal bg-rose-950/10 border border-rose-500/10 p-2 rounded-xl">
                                      ⚠️ <strong>Incidencia Administrativa:</strong> Retiro preventivo con devaluación. Capital inicial: {formatCurrency(req.amount, req.currency)} | Penalidad 2.5%: {formatCurrency(req.penalty, req.currency)} | Liquidado Neto: <strong>{formatCurrency(req.netPayout, req.currency)}</strong>.
                                    </div>
                                  )}
                                </div>

                                <div className="flex flex-col md:items-end gap-2.5 w-full xl:w-auto font-sans justify-end md:text-right">
                                  <div className="md:text-right">
                                    <span className="text-[10px] text-zinc-550 block">Monto Solicitado de Retorno</span>
                                    <span className="text-sm font-black text-[#fda4af] font-mono">
                                      {formatCurrency(req.type === 'interest' ? req.amount : req.netPayout, req.currency)}
                                    </span>
                                  </div>

                                  {req.status === 'pending' ? (
                                    <div className="space-y-3 w-full md:w-80 p-3 bg-zinc-950 border border-zinc-900 rounded-2xl text-left">
                                      <span className="text-[9px] font-black uppercase text-zinc-400 block">Formulario de Imputación de Caja:</span>
                                      
                                      <div className="space-y-1">
                                        <label className="text-[8.5px] text-zinc-500 block uppercase">1. Caja Origen de Fondos:</label>
                                        <select
                                          onChange={(e) => setSelectedPayoutCajaId(e.target.value)}
                                          className="w-full bg-zinc-900 text-zinc-200 border border-white/5 rounded-lg px-2.5 py-1 text-[10px] focus:outline-none focus:border-red-400 font-sans"
                                          defaultValue=""
                                        >
                                          <option value="">Seleccione Caja...</option>
                                          {matchingCajas.map(c => (
                                            <option key={c.id} value={c.id}>
                                              {c.name} (Saldo: {c.currency === 'SOL' ? 'S/.' : '$'} {c.balance.toLocaleString()})
                                            </option>
                                          ))}
                                        </select>
                                      </div>

                                      <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-1">
                                          <label className="text-[8.5px] text-zinc-500 block uppercase">2. Banco Emisor:</label>
                                          <select
                                            value={withdrawalPayoutBank}
                                            onChange={(e) => setWithdrawalPayoutBank(e.target.value)}
                                            className="w-full bg-zinc-900 text-zinc-350 border border-white/5 rounded-lg px-2.5 py-1 text-[10px] focus:outline-none focus:border-red-400 font-sans"
                                          >
                                            <option value="BCP">BCP Corporativa</option>
                                            <option value="BBVA">BBVA Corporativo</option>
                                            <option value="Interbank">Interbank Principal</option>
                                            <option value="Scotiabank">Scotiabank</option>
                                          </select>
                                        </div>

                                        <div className="space-y-1">
                                          <label className="text-[8.5px] text-zinc-500 block uppercase">3. N° Op. Outflow:</label>
                                          <input
                                            type="text"
                                            placeholder="Ej. OP-9243"
                                            value={withdrawalPayoutOpNum}
                                            onChange={(e) => setWithdrawalPayoutOpNum(e.target.value)}
                                            className="w-full bg-zinc-900 text-zinc-250 border border-white/5 rounded-lg px-2.5 py-1 text-[10.5px] focus:outline-none focus:border-red-400 font-mono"
                                          />
                                        </div>
                                      </div>

                                      <div className="flex gap-2 pt-2 border-t border-white/5">
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (confirm("¿Seguro que desea rechazar este retiro por inconsistencias biométricas o de documentación?")) {
                                              try {
                                                await updateDoc(doc(db, "withdrawal_requests", req.id), {
                                                  status: "rejected"
                                                });
                                                alert("Retiro rechazado. Notificación enviada al socio.");
                                              } catch (e) {
                                                console.error("Error rejecting withdrawal:", e);
                                              }
                                            }
                                          }}
                                          className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-850 hover:text-red-400 rounded-lg text-[9px] uppercase font-black tracking-wider transition-all cursor-pointer text-center font-sans"
                                        >
                                          Rechazar
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (!selectedPayoutCajaId) {
                                              alert("Debe elegir la caja de donde se va a debitar y pagar el dinero del retiro.");
                                              return;
                                            }
                                            if (!withdrawalPayoutOpNum.trim()) {
                                              alert("Debe consignar el código u operación bancaria real del reembolso.");
                                              return;
                                            }

                                            const matchingCaja = cajas.find(c => c.id === selectedPayoutCajaId);
                                            if (!matchingCaja) return;

                                            const payoutValue = Number(req.type === 'interest' ? req.amount : req.netPayout);

                                            if (Number(matchingCaja.balance || 0) < payoutValue) {
                                              alert(`Insuficiente liquidez de caja: Caja ${matchingCaja.name} cuenta con ${matchingCaja.currency === 'SOL' ? 'S/.' : '$'} ${matchingCaja.balance.toLocaleString()}. No cubre el retiro por ${payoutValue.toLocaleString()}.`);
                                              return;
                                            }

                                            if (confirm(`¿Autoriza la emisión de egresos de caja por ${req.currency} ${payoutValue.toLocaleString()} de la ${matchingCaja.name}?`)) {
                                              try {
                                                // 1. Update withdrawal status to approved
                                                await updateDoc(doc(db, "withdrawal_requests", req.id), {
                                                  status: "approved",
                                                  disbursedCajaId: matchingCaja.id,
                                                  disbursedCajaName: matchingCaja.name,
                                                  disbursedOpNum: withdrawalPayoutOpNum,
                                                  disbursedBank: withdrawalPayoutBank
                                                });

                                                // 2. Debit corresponding Caja balance
                                                const newBal = Number(matchingCaja.balance || 0) - payoutValue;
                                                await updateDoc(doc(db, "cajas", matchingCaja.id), {
                                                  balance: newBal
                                                });

                                                // 3. Create debit caja_movimiento
                                                const movId = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                                                await setDoc(doc(db, "caja_movimientos", movId), {
                                                  id: movId,
                                                  cajaId: matchingCaja.id,
                                                  cajaName: matchingCaja.name,
                                                  type: "egreso",
                                                  amount: payoutValue,
                                                  currency: req.currency,
                                                  concept: `Egreso de Caja por Retiro de ${req.type === 'interest' ? 'Intereses' : 'Capital'} (${req.clientName})`,
                                                  reference: `Bco: ${withdrawalPayoutBank} Op: ${withdrawalPayoutOpNum}`,
                                                  timestamp: Date.now(),
                                                  date: new Date().toLocaleDateString("es-PE") + " " + new Date().toLocaleTimeString("es-PE", { hour: '2-digit', minute: '2-digit' })
                                                });

                                                // 4. Create financial log
                                                const logId = `log-${Date.now()}`;
                                                await setDoc(doc(db, "financial_logs", logId), {
                                                  id: logId,
                                                  action: "RETIRO_APROBADO",
                                                  user: "Admin",
                                                  details: `Retiro ${req.id} de ${req.currency} ${payoutValue} liquidado desde caja ${matchingCaja.name} (Op: ${withdrawalPayoutOpNum})`,
                                                  timestamp: Date.now()
                                                });

                                                // 5. Create notification for user
                                                await setDoc(doc(db, "notifications", `not-${Date.now()}`), {
                                                  id: `not-${Date.now()}`,
                                                  userId: req.userId,
                                                  title: "📤 ¡Retiro Procesado con Éxito!",
                                                  body: `Su solicitud de retiro ${req.id} por ${req.currency === 'SOL' ? 'S/. ' : '$ '}${payoutValue.toLocaleString()} ha sido aprobada e imputada de nuestra tesorería (${matchingCaja.name}) a su cuenta de destino (Op: ${withdrawalPayoutOpNum}).`,
                                                  type: "transferencia",
                                                  read: false,
                                                  createdAt: new Date().toISOString()
                                                });

                                                alert("¡Retiro procesado y debitado de caja de operaciones!");
                                              } catch (err) {
                                                console.error("Error approving withdrawal:", err);
                                                alert("Ocurrió un error.");
                                              }
                                            }
                                          }}
                                          className="flex-1 py-1.5 bg-gradient-to-r from-red-500 to-rose-600 text-white rounded-lg text-[9px] uppercase font-black tracking-wider transition-all cursor-pointer text-center hover:brightness-110 font-sans"
                                        >
                                          ✓ Desembolsar
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="text-[10px] font-bold text-emerald-400 font-mono">
                                      LIQUIDADO (Op: {req.disbursedOpNum})
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB B: ACTIVE LOANS OPERATIONS */}
          {adminTab === "loans" && (
            <div className="space-y-4">
              {/* FILTRADO DE ESTADO - PIPELINE MUTUALISTA PASO A PASO */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono font-black text-lime-400 tracking-wider uppercase">
                      📊 FLUJO DE CRÉDITO MUTUALISTA (PIP-LINE DE CONTROL)
                    </span>
                    <span className="text-[8px] bg-lime-400/10 text-lime-400 font-extrabold px-1.5 py-0.5 rounded-full font-mono uppercase">
                      SBS compliance
                    </span>
                  </div>
                  <span className="text-[8px] text-zinc-550 font-mono">
                    Seleccione un paso del embudo para gestionar
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {[
                    {
                      id: "Todos",
                      label: "🔍 Mostrar Todo",
                      desc: "Consolidado total",
                      color: "text-zinc-400",
                      borderColor: "border-zinc-800",
                      bgActive: "bg-zinc-800 text-white border-zinc-700",
                      count: loans.length
                    },
                    {
                      id: "pendiente_revision",
                      label: "⏳ 1. Solicitudes",
                      desc: "Evaluar Riesgo",
                      color: "text-amber-400",
                      borderColor: "border-amber-400/20",
                      bgActive: "bg-amber-400/10 text-amber-300 border-amber-400/40 shadow-sm shadow-amber-400/5",
                      count: loans.filter(l => l.status === "pendiente_revision" || l.status === "Pendiente").length
                    },
                    {
                      id: "pending_client_acceptance",
                      label: "⚡ 2. Contra-Ofertas",
                      desc: "Espera de Cliente",
                      color: "text-purple-400",
                      borderColor: "border-purple-400/20",
                      bgActive: "bg-purple-400/10 text-purple-300 border-purple-400/40 shadow-sm shadow-purple-400/5",
                      count: loans.filter(l => l.status === "pending_client_acceptance" || l.status === "Contra-ofertado").length
                    },
                    {
                      id: "Pendiente de Desembolso",
                      label: "✍️ 3. Firmados/Aprobados",
                      desc: "Girar Fianza/Fondos",
                      color: "text-sky-400",
                      borderColor: "border-sky-400/20",
                      bgActive: "bg-sky-400/10 text-sky-300 border-sky-400/40 shadow-sm shadow-sky-400/5",
                      count: loans.filter(l => l.status === "Pendiente de Desembolso" || l.status === "aprobado").length
                    },
                    {
                      id: "Activos",
                      label: "🟢 4. Créditos Activos",
                      desc: "Gestión de Cuotas",
                      color: "text-emerald-400",
                      borderColor: "border-emerald-400/20",
                      bgActive: "bg-emerald-400/10 text-emerald-300 border-emerald-400/40 shadow-sm shadow-emerald-400/5",
                      count: loans.filter(l => l.status === "Al día" || l.status === "Atrasado" || l.status === "En revisión").length
                    },
                    {
                      id: "Pagado",
                      label: "🏆 5. Liquidados",
                      desc: "Cerrados y Cancelados",
                      color: "text-[#a3e635]",
                      borderColor: "border-[#a3e635]/20",
                      bgActive: "bg-[#a3e635]/10 text-[#a3e635] border-[#a3e635]/40 shadow-sm shadow-[#a3e635]/5",
                      count: loans.filter(l => l.status === "Pagado").length
                    }
                  ].map((step) => {
                    const isActive = loanStatusFilter === step.id;
                    return (
                      <button
                        key={step.id}
                        onClick={() => setLoanStatusFilter(step.id)}
                        className={`p-2 rounded-xl border text-left flex flex-col justify-between transition-all duration-200 cursor-pointer ${
                          isActive
                            ? `${step.bgActive} scale-[1.02]`
                            : `bg-black/45 hover:bg-zinc-900/60 text-zinc-400 hover:text-white ${step.borderColor}`
                        }`}
                      >
                        <div className="flex items-start justify-between w-full">
                          <span className="font-mono text-[9px] font-black uppercase tracking-wider">
                            {step.label}
                          </span>
                          <span className={`text-[9.5px] font-bold font-mono px-1.5 py-0.5 rounded-md ${isActive ? 'bg-black/50 text-white' : 'bg-zinc-900 text-zinc-400'}`}>
                            {step.count}
                          </span>
                        </div>
                        <span className="text-[7.5px] text-zinc-500 font-sans mt-1">
                          {step.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl overflow-x-auto shadow-md">
                <table className="w-full text-left border-collapse select-none">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[8.5px] uppercase text-zinc-400 font-bold font-mono">
                      <th className="py-2.5">ID Crédito</th>
                      <th>Socio / Persona</th>
                      <th>Moneda</th>
                      <th>Financiamiento</th>
                      <th>Plazo</th>
                      <th>Cuota Mensual</th>
                      <th>Capital Restante</th>
                      <th>Estado de Pago</th>
                      <th className="text-right">Herramientas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900 text-xs">
                    {loans
                      .filter((l) => {
                        const matchesSearch =
                          l.id
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          l.userId
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase());
                        
                        let matchesStatus = false;
                        if (loanStatusFilter === "Todos") {
                          matchesStatus = true;
                        } else if (loanStatusFilter === "pendiente_revision") {
                          matchesStatus = l.status === "pendiente_revision" || l.status === "Pendiente";
                        } else if (loanStatusFilter === "pending_client_acceptance") {
                          matchesStatus = l.status === "pending_client_acceptance" || l.status === "Contra-ofertado";
                        } else if (loanStatusFilter === "Pendiente de Desembolso") {
                          matchesStatus = l.status === "Pendiente de Desembolso" || l.status === "aprobado";
                        } else if (loanStatusFilter === "Activos") {
                          matchesStatus = l.status === "Al día" || l.status === "Atrasado" || l.status === "En revisión";
                        } else if (loanStatusFilter === "Pagado") {
                          matchesStatus = l.status === "Pagado";
                        } else {
                          matchesStatus = l.status === loanStatusFilter;
                        }

                        return matchesSearch && matchesStatus;
                      })
                      .map((item) => {
                        const client = users.find((u) => u.id === item.userId);
                        const clientName =
                          client?.fullName || "Socio Solicitante";
                        const initialCap = item.amount || 0;
                        const remCap = item.remainingPrincipal ?? initialCap;
                        const clientAccount =
                          client?.bankAccounts?.find(
                            (a: any) => a.currency === item.currency,
                          ) || client?.bankAccounts?.[0];
                        const displayAccountNumber =
                          item.accountNumber ||
                          clientAccount?.accountNumber ||
                          "No registrada";
                        const displayCci =
                          item.cci || clientAccount?.cci || "No registrada";
                        const displayBankName =
                          item.bankName ||
                          clientAccount?.bankName ||
                          "Prestakash Wk Bank";

                        return (
                          <tr
                            key={item.id}
                            className="hover:bg-zinc-900/30 transition-colors"
                          >
                            <td className="py-3 font-mono text-left">
                              <span className="font-bold text-amber-400 block">{item.id}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const uObj = users.find((u) => u.id === item.userId);
                                  setViewingTicketUser(uObj || { fullName: item.clientName || "Cliente WK", email: item.clientEmail || "", id: item.userId });
                                  setViewingLoanRequestTicket(item);
                                }}
                                className="mt-1 py-0.5 px-1 bg-zinc-900 hover:bg-zinc-800 border border-teal-500/25 text-teal-400 font-bold uppercase text-[7.5px] rounded transition-all cursor-pointer block text-center w-fit"
                              >
                                📄 Expediente
                              </button>
                            </td>
                            <td>
                              <div className="flex flex-col gap-0.5">
                                <span className="font-bold text-white uppercase">
                                  {clientName}
                                </span>
                                <span className="text-[8.5px] text-zinc-400 font-mono">
                                  DNI: {client?.dni || "No registrado"}
                                </span>
                                <span className="text-[8px] text-zinc-550">
                                  ID: {item.userId}
                                </span>
                                {item.status === "Pendiente de Desembolso" && (
                                  <div className="text-[9px] text-teal-400 font-sans mt-1 p-2 bg-zinc-950 border border-zinc-90 w-fit max-w-[210px] rounded-xl space-y-0.5">
                                    <div className="text-[7.5px] font-black uppercase text-amber-500 tracking-wider">
                                      Ruta de Abono Destino:
                                    </div>
                                    <div>
                                      Banco:{" "}
                                      <strong className="text-white text-[9.5px]">
                                        {displayBankName}
                                      </strong>
                                    </div>
                                    <div>
                                      Cta:{" "}
                                      <strong className="text-yellow-400 font-mono text-[9.5px] select-all">
                                        {displayAccountNumber}
                                      </strong>
                                    </div>
                                    <div>
                                      CCI:{" "}
                                      <strong className="text-teal-300 font-mono text-[9.5px] select-all">
                                        {displayCci}
                                      </strong>
                                    </div>
                                    <div>
                                      Tasa:{" "}
                                      <strong className="text-[#a3e635]">
                                        {(
                                          client?.approvedInterestRate || 15
                                        ).toFixed(2)}
                                        % TEM
                                      </strong>
                                    </div>
                                  </div>
                                )}

                                {/* FIRMA DIGITAL Y GEOLOCALIZACIÓN DEL CLIENTE (AUDITORÍA SBS) */}
                                {(item.contractSigned || item.disbursementRequestLocation || client?.lastLoginLocation) && (
                                  <div className="mt-1.5 p-2 bg-zinc-950 border border-zinc-850 rounded-xl space-y-1 text-[8.5px] max-w-[210px] text-left">
                                    {item.contractSigned && (
                                      <div className="border-b border-zinc-900 pb-1 select-none">
                                        <span className="text-[7px] font-black uppercase text-amber-500 tracking-wider block">✍️ Firma Digital Registrada:</span>
                                        <div className="text-white font-bold text-[9px] mt-0.5">{item.contractSigned.signedBy}</div>
                                        <div className="text-zinc-500 font-mono text-[7.5px]">IP: {item.contractSigned.ip}</div>
                                        {item.contractSigned.signatureDataUrl && (
                                          <div className="mt-1 p-1 bg-white/5 rounded-lg border border-white/5 flex items-center justify-center">
                                            <img
                                              src={item.contractSigned.signatureDataUrl}
                                              alt="Firma del Socio"
                                              className="max-h-[40px] object-contain invert brightness-200"
                                              referrerPolicy="no-referrer"
                                            />
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    
                                    {(item.disbursementRequestLocation || client?.lastLoginLocation) && (
                                      <div className="space-y-1 pt-0.5">
                                        <span className="text-[7px] font-black uppercase text-teal-400 tracking-wider block">📍 Geoposicionamiento Auditoría:</span>
                                        {item.disbursementRequestLocation && (
                                          <div className="mb-0.5">
                                            <span className="text-zinc-500 block text-[7px]">Coordenadas del Préstamo:</span>
                                            <a
                                              href={`https://www.google.com/maps/search/?api=1&query=${item.disbursementRequestLocation.latitude},${item.disbursementRequestLocation.longitude}`}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="text-amber-400 hover:underline font-mono text-[7.5px] block font-bold"
                                            >
                                              {item.disbursementRequestLocation.latitude.toFixed(5)}, {item.disbursementRequestLocation.longitude.toFixed(5)} (Ir a Mapa)
                                            </a>
                                          </div>
                                        )}
                                        {client?.lastLoginLocation && (
                                          <div>
                                            <span className="text-zinc-500 block text-[7px]">Última Sesión (Login):</span>
                                            <a
                                              href={`https://www.google.com/maps/search/?api=1&query=${client.lastLoginLocation.latitude},${client.lastLoginLocation.longitude}`}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="text-teal-450 hover:underline font-mono text-[7.5px] block font-bold"
                                            >
                                              {client.lastLoginLocation.latitude.toFixed(5)}, {client.lastLoginLocation.longitude.toFixed(5)} (Ir a Mapa)
                                            </a>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="font-mono text-[10.5px] font-bold text-zinc-300">
                              {item.currency}
                            </td>
                            <td className="font-mono font-bold text-white">
                              {formatMoneySymbol(initialCap, item.currency)}
                            </td>
                            <td className="font-mono">
                              {item.termMonths} meses
                            </td>
                            <td className="font-mono text-zinc-300">
                              {formatMoneySymbol(
                                item.monthlyInstallment || 0,
                                item.currency,
                              )}
                            </td>
                            <td className="font-mono text-zinc-350 font-bold">
                              {formatMoneySymbol(remCap, item.currency)}
                            </td>
                            <td>
                              <select
                                value={item.status}
                                onChange={(e) =>
                                  handleUpdateLoanStatus(
                                    item.id,
                                    e.target.value,
                                  )
                                }
                                className={`p-0.5 px-2 bg-black text-[8px] font-extrabold border rounded focus:outline-none cursor-pointer ${
                                  (item.status === "Al día" || item.status === "aprobado")
                                    ? "border-teal-500/30 text-teal-400 bg-teal-500/5"
                                    : item.status === "Pagado"
                                      ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/5"
                                      : (item.status === "Atrasado" || item.status === "denegado")
                                        ? "border-red-500/30 text-red-400 bg-red-500/5"
                                        : (item.status === "Pendiente de Desembolso" || item.status === "pendiente_revision" || item.status === "pending_client_acceptance")
                                          ? "border-amber-400 text-amber-400 bg-amber-500/10"
                                          : "border-zinc-550/30 text-zinc-400"
                                }`}
                              >
                                <option value="pendiente_revision">Pendiente de Revisión</option>
                                <option value="aprobado">Aprobado</option>
                                <option value="denegado">Denegado</option>
                                <option value="Pendiente de Desembolso">Pendiente de Desembolso</option>
                                <option value="pending_client_acceptance">Propuesta Enviada (Aceptación del Cliente)</option>
                                <option value="Al día">Al día</option>
                                <option value="Atrasado">Atrasado</option>
                                <option value="En revisión">En revisión</option>
                                <option value="Pagado">Liquidado</option>
                              </select>
                            </td>
                            <td className="text-right">
                              <div className="flex flex-col items-end gap-1.5">
                                {item.status === "Pendiente de Desembolso" || item.status === "pendiente_revision" || item.status === "aprobado" ? (
                                  <div className="flex flex-col gap-1 items-end bg-amber-500/5 border border-amber-500/10 p-2 rounded-xl text-[9px] max-w-[190px]">
                                    <span className="text-[7.5px] text-amber-400 font-black uppercase tracking-wider">
                                      Caja Destinataria:
                                    </span>
                                    <select
                                      id={`disburse-caja-${item.id}`}
                                      className="w-full p-1 bg-black border border-zinc-850 text-amber-300 text-[8.5px] font-bold rounded focus:outline-none focus:border-amber-400 cursor-pointer"
                                    >
                                      <option value="">
                                        Seleccione Caja...
                                      </option>
                                      {cajas
                                        .filter(
                                          (c) =>
                                            c.status === "Activa" &&
                                            c.currency === item.currency,
                                        )
                                        .map((c) => (
                                          <option key={c.id} value={c.id}>
                                            {c.name} (
                                            {item.currency === "SOL"
                                              ? "S/."
                                              : "$"}{" "}
                                            {formatMoneyDecimal(c.balance)})
                                          </option>
                                        ))}
                                    </select>
                                    {/* Inline N° Operación input */}
                                    <input
                                      type="text"
                                      placeholder="N° Operación Bancaria"
                                      value={adminDisburseOps[item.id] || ""}
                                      onChange={(e) => setAdminDisburseOps({ ...adminDisburseOps, [item.id]: e.target.value })}
                                      className="w-full p-1 bg-black border border-zinc-850 rounded text-white font-mono text-[8.5px] placeholder-zinc-650 focus:outline-none focus:border-amber-400"
                                    />

                                    {/* Voucher upload preview / upload input */}
                                    <div className="w-full">
                                      <label className="flex flex-col items-center justify-center border border-dashed border-zinc-800 hover:border-amber-500/40 p-1 rounded cursor-pointer text-zinc-500 hover:text-amber-300 transition-all text-[7.5px] font-sans">
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="hidden"
                                          onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                              const reader = new FileReader();
                                              reader.onloadend = () => {
                                                setAdminDisburseVouchers({
                                                  ...adminDisburseVouchers,
                                                  [item.id]: reader.result as string
                                                });
                                              };
                                              reader.readAsDataURL(file);
                                            }
                                          }}
                                        />
                                        {adminDisburseVouchers[item.id] ? (
                                          <div className="flex items-center gap-1 text-emerald-400 font-bold">
                                            <span>✓ Voucher Cargado</span>
                                          </div>
                                        ) : (
                                          <span>📁 Cargar Voucher</span>
                                        )}
                                      </label>
                                    </div>

                                    {/* Auto-generate backup voucher button */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const randomOp = Math.floor(100000 + Math.random() * 899999).toString();
                                        setAdminDisburseOps({ ...adminDisburseOps, [item.id]: randomOp });
                                        
                                        const canvas = document.createElement("canvas");
                                        canvas.width = 400;
                                        canvas.height = 300;
                                        const ctx = canvas.getContext("2d");
                                        if (ctx) {
                                          ctx.fillStyle = "#09090b";
                                          ctx.fillRect(0, 0, 400, 300);
                                          
                                          ctx.strokeStyle = "#fbbf24";
                                          ctx.lineWidth = 4;
                                          ctx.strokeRect(10, 10, 380, 280);
                                          
                                          ctx.fillStyle = "#ffffff";
                                          ctx.font = "bold 14px monospace";
                                          ctx.fillText("INVERSIONES GENERALES WK S.A.C.", 30, 45);
                                          
                                          ctx.fillStyle = "#34d399";
                                          ctx.font = "11px monospace";
                                          ctx.fillText("CÓDIGO DE OPERACIÓN: OP-" + randomOp, 30, 80);
                                          ctx.fillText("ESTADO: TRANSFERENCIA COMPLETA LIMA", 30, 100);
                                          
                                          ctx.fillStyle = "#a1a1aa";
                                          ctx.fillText("MONTO: " + (item.currency === "SOL" ? "S/. " : "$ ") + item.amount.toFixed(2), 30, 140);
                                          ctx.fillText("CONCEPTO: DESEMBOLSO CRÉDITO #" + item.id, 30, 160);
                                          ctx.fillText("FECHA DESEMBOLSO: " + new Date().toLocaleDateString("es-PE"), 30, 180);
                                          ctx.fillText("BANCO DESTINO: " + (item.bankName || "INTERBANK"), 30, 200);
                                          ctx.fillText("CUENTA ASOCIADA: " + (item.accountNumber || "CCI DECLARADO"), 30, 220);
                                          
                                          ctx.fillStyle = "#e4e4e7";
                                          ctx.font = "9px monospace";
                                          ctx.fillText("Liquidado por Tesorería de INVERSIONES GENERALES WK S.A.C.", 30, 260);
                                          
                                          setAdminDisburseVouchers({
                                            ...adminDisburseVouchers,
                                            [item.id]: canvas.toDataURL("image/png")
                                          });
                                          alert("⚡ ¡Voucher de Transferencia Auto-generado exitosamente! Código: OP-" + randomOp);
                                        }
                                      }}
                                      className="w-full py-0.5 px-1 border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/15 text-amber-400 rounded text-[7.5px] uppercase font-bold transition-all cursor-pointer"
                                    >
                                      ⚡ Auto-Generar Voucher
                                    </button>

                                    <button
                                      onClick={() => {
                                        const selCaja = (
                                          document.getElementById(
                                            `disburse-caja-${item.id}`,
                                          ) as HTMLSelectElement
                                        )?.value;
                                        if (!selCaja) {
                                          alert(
                                            "Por favor, seleccione una Caja activa antes de liquidar el desembolso.",
                                          );
                                          return;
                                        }
                                        const opNum = adminDisburseOps[item.id];
                                        if (!opNum || !opNum.trim()) {
                                          alert(
                                            "🚫 El N° Operación Bancaria es estrictamente obligatorio para el egreso.",
                                          );
                                          return;
                                        }
                                        const voucherImg = adminDisburseVouchers[item.id];
                                        if (!voucherImg) {
                                          alert(
                                            "🚫 El Voucher de Desembolso (imagen o documento autogenerado) es requerido para confirmar fianza.",
                                          );
                                          return;
                                        }
                                        handleDisburseLoanWithCaja(
                                          item,
                                          selCaja,
                                          opNum,
                                          voucherImg,
                                        );
                                      }}
                                      className="w-full mt-1 py-1 px-1 bg-gradient-to-r from-emerald-400 to-teal-500 text-black font-black uppercase rounded text-[8px] hover:brightness-110 shadow-lg cursor-pointer transition-all"
                                    >
                                      Girar Desembolso
                                    </button>

                                    <button
                                      onClick={() => {
                                        if (expandedLoanId === item.id) {
                                          setExpandedLoanId(null);
                                        } else {
                                          setExpandedLoanId(item.id);
                                          setCounterAmount(String(item.amount));
                                          setCounterTerm(
                                            String(item.termMonths),
                                          );
                                          setCounterFrequency(
                                            item.paymentFrequency || "mensual",
                                          );
                                          setCounterRate(
                                            String(
                                              item.approvedInterestRate ||
                                                item.counterProposedInterestRate ||
                                                "15",
                                            ),
                                          );
                                          setCounterSystem(
                                            item.amortizationSystem ||
                                              "francés",
                                          );
                                        }
                                      }}
                                      className="w-full mt-2 py-1 px-2 border border-amber-500/25 bg-amber-500/5 hover:bg-amber-500/10 text-amber-400 hover:text-white rounded-lg text-[8px] font-black uppercase tracking-wider transition-all cursor-pointer inline-flex items-center justify-center gap-1"
                                    >
                                      💬 Contra-Ofertar
                                    </button>

                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const reason = prompt("Ingrese el motivo del rechazo de la solicitud crediticia:");
                                        if (reason === null) return;
                                        if (!reason.trim()) {
                                          alert("El motivo de rechazo es estrictamente obligatorio.");
                                          return;
                                        }
                                        try {
                                          await updateDoc(doc(db, "loans", item.id), {
                                            status: "Rechazado",
                                            rejectReason: reason,
                                            dateRejected: new Date().toLocaleDateString("es-PE"),
                                            rejectedAt: Date.now(),
                                            updatedAt: new Date().toISOString(),
                                          });
                                          await logFinancialAction(
                                            item.userId,
                                            item.id,
                                            "RECHAZO_CREDITO",
                                            item.amount,
                                            item.currency,
                                            `Solicitud de crédito ${item.id} rechazada por administración. Motivo: ${reason}`
                                          );
                                          const symb = item.currency === "SOL" ? "S/." : "$";
                                          const notifId = `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
                                          const notifObj = {
                                            id: notifId,
                                            title: "❌ SOLICITUD DE CRÉDITO RECHAZADA",
                                            body: `Su solicitud de crédito ${item.id} por ${symb} ${item.amount.toLocaleString()} ha sido rechazada por administración debido a: ${reason}`,
                                            type: "rechazada",
                                            timestamp: new Date().toLocaleTimeString("es-PE", {
                                              hour: "2-digit",
                                              minute: "2-digit",
                                            }),
                                            userId: item.userId,
                                            read: false,
                                          };
                                          await setDoc(doc(db, "notifications", notifObj.id), notifObj);
                                          onAddNotification(
                                            "❌ SOLICITUD RECHAZADA",
                                            `La solicitud ${item.id} ha sido rechazada exitosamente.`,
                                            "rechazada"
                                          );
                                        } catch (err) {
                                          console.error("Error rejecting loan:", err);
                                          alert("Ocurrió un error al procesar el rechazo.");
                                        }
                                      }}
                                      className="w-full mt-1.5 py-1 px-2 border border-red-500/25 bg-red-500/5 hover:bg-red-500/10 text-red-400 hover:text-white rounded-lg text-[8px] font-black uppercase tracking-wider transition-all cursor-pointer inline-flex items-center justify-center gap-1"
                                    >
                                      ❌ Rechazar Solicitud
                                    </button>

                                    {expandedLoanId === item.id && (
                                      <div className="w-full mt-2 p-2 bg-black border border-amber-500/30 rounded-xl space-y-1.5 text-left text-[8.5px]">
                                        <div className="font-bold text-amber-400 text-[8px] uppercase tracking-wider">
                                          Contra-propuesta:
                                        </div>

                                        <div className="grid grid-cols-2 gap-1.5">
                                          <div className="flex flex-col gap-0.5">
                                            <span className="text-[7.5px] text-zinc-550">
                                              Monto:
                                            </span>
                                            <input
                                              type="number"
                                              value={counterAmount}
                                              onChange={(e) =>
                                                setCounterAmount(e.target.value)
                                              }
                                              className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white font-mono"
                                            />
                                          </div>
                                          <div className="flex flex-col gap-0.5">
                                            <span className="text-[7.5px] text-zinc-550">
                                              N° Cuotas:
                                            </span>
                                            <input
                                              type="number"
                                              value={counterTerm}
                                              onChange={(e) =>
                                                setCounterTerm(e.target.value)
                                              }
                                              className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white font-mono"
                                            />
                                          </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-1.5">
                                          <div className="flex flex-col gap-0.5">
                                            <span className="text-[7.5px] text-zinc-550">
                                              TEM (% Mensual):
                                            </span>
                                            <input
                                              type="number"
                                              step="0.1"
                                              value={counterRate}
                                              onChange={(e) =>
                                                setCounterRate(e.target.value)
                                              }
                                              className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white font-mono"
                                            />
                                          </div>
                                          <div className="flex flex-col gap-0.5">
                                            <span className="text-[7.5px] text-zinc-550">
                                              Frecuencia:
                                            </span>
                                            <select
                                              value={counterFrequency}
                                              onChange={(e: any) =>
                                                setCounterFrequency(
                                                  e.target.value,
                                                )
                                              }
                                              className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white text-[8px] cursor-pointer"
                                            >
                                              <option value="semanal">
                                                Semanal
                                              </option>
                                              <option value="quincenal">
                                                Quincenal
                                              </option>
                                              <option value="mensual">
                                                Mensual
                                              </option>
                                            </select>
                                          </div>
                                        </div>

                                        <div className="flex flex-col gap-0.5">
                                          <span className="text-[7.5px] text-zinc-550">
                                            Sistema Amortización:
                                          </span>
                                          <select
                                            value={counterSystem}
                                            onChange={(e: any) =>
                                              setCounterSystem(e.target.value)
                                            }
                                            className="p-1 w-full bg-zinc-950 border border-zinc-850 rounded text-white text-[8px] cursor-pointer"
                                          >
                                            <option value="francés">
                                              Francés (Cuota constante)
                                            </option>
                                            <option value="americano">
                                              Americano (Interés puro)
                                            </option>
                                          </select>
                                        </div>

                                        <button
                                          onClick={() =>
                                            handleSendCounterOffer(item.id)
                                          }
                                          className="w-full mt-1.5 py-1 bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-black font-black uppercase text-[8px] rounded transition-all cursor-pointer"
                                        >
                                          Enviar Propuesta
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <button
                                    onClick={async () => {
                                      // Manual amortization trigger
                                      setPromptDialog({
                                        isOpen: true,
                                        title: "Amortizar Préstamo Libremente",
                                        description: `Ingrese el monto capital que desea amortizar de este préstamo (Saldo actual: ${item.currency === "SOL" ? "S/." : "$"} ${remCap}):`,
                                        inputs: [
                                          { key: "amount", label: "Monto a Amortizar", type: "number", defaultValue: "250" }
                                        ],
                                        onSubmit: async (values) => {
                                          const amt = values.amount;
                                          if (amt) {
                                            const nextRem = Math.max(
                                              0,
                                              remCap - Number(amt),
                                            );
                                            await updateDoc(
                                              doc(db, "loans", item.id),
                                              {
                                                remainingPrincipal: nextRem,
                                                status:
                                                  nextRem === 0
                                                    ? "Pagado"
                                                    : item.status,
                                              },
                                            );
                                            onAddNotification(
                                              "💰 AMORTIZACIÓN APLICADA",
                                              `Se amortizó un monto de ${item.currency === "SOL" ? "S/." : "$"}${amt} al préstamo ${item.id}.`,
                                              "aprobada",
                                            );
                                          }
                                          setPromptDialog(null);
                                        }
                                      });
                                    }}
                                    className="p-1 px-1.5 bg-zinc-900 border border-white/5 hover:border-teal-500 hover:text-teal-400 text-zinc-400 rounded text-[8px] font-extrabold tracking-tight uppercase cursor-pointer transition-all"
                                  >
                                    Amortizar
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB C: VOUCHERS PENDING CLEARING */}
          {adminTab === "vouchers" && (
            <div className="space-y-4">
              {loansWithPendingVouchers.length === 0 ? (
                <div className="p-10 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/20 text-center text-zinc-500">
                  <div className="mx-auto w-10 h-10 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-lg mb-2">
                    📸
                  </div>
                  <h4 className="font-bold text-zinc-400">
                    Cola Planificada Vacía
                  </h4>
                  <p className="text-[10px] mt-1 text-zinc-500">
                    No hay vouchers de abono por auditar o confirmar liberación
                    OCR hoy.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {loansWithPendingVouchers.flatMap((loan) => {
                    const vouchers = loan.pendingVouchers || [];
                    const clientName =
                      users.find((u) => u.id === loan.userId)?.fullName ||
                      "Socio Prestakash Wk";

                    return vouchers.map((v: any) => (
                      <div
                        key={v.id}
                        className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-3.5 shadow-lg"
                      >
                        <div className="flex justify-between items-start border-b border-white/5 pb-2">
                          <div>
                            <h4 className="text-xs font-black text-white uppercase">
                              {v.bankName || "YAPE / PLIN"} • OP {v.opNumber}
                            </h4>
                            <span className="text-[8px] text-zinc-500 block">
                              Socio:{" "}
                              <strong className="text-zinc-300 font-sans">
                                {clientName}
                              </strong>{" "}
                              • ID Préstamo: {loan.id}
                            </span>
                          </div>
                          <span className="text-[10.5px] font-mono font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg">
                            {formatCurrency(v.amount, loan.currency)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1 text-[8.5px] text-zinc-400 font-mono">
                          <div>
                            Metodología:{" "}
                            <strong>{v.typeName || "Abono Ordinario"}</strong>
                          </div>
                          <div>
                            Fecha Recibido: <strong>{v.date || "Hoy"}</strong>
                          </div>
                          <div>
                            Geotag GPS:{" "}
                            <strong className="text-teal-400 font-sans">
                              {v.location || "Lima District"}
                            </strong>
                          </div>
                          <div>
                            Revisión:{" "}
                            <strong className="text-emerald-400 font-sans">
                              Alineación OCR Exitosa
                            </strong>
                          </div>
                        </div>

                        {/* Expandable Voucher Capture Image Viewer */}
                        <div className="border-t border-white/5 pt-2">
                          <button
                            type="button"
                            onClick={() => setExpandedVoucherId(expandedVoucherId === v.id ? null : v.id)}
                            className="w-full flex items-center justify-between py-1.5 px-2.5 bg-zinc-900 hover:bg-zinc-850 rounded-lg text-zinc-300 hover:text-white transition-all text-[8.5px] font-black uppercase tracking-wider cursor-pointer"
                          >
                            <span>{expandedVoucherId === v.id ? "👇 Ocultar Voucher Adjunto" : "📸 Ver Voucher Adjunto"}</span>
                            <span className="text-teal-400 font-mono text-[7.5px]">{expandedVoucherId === v.id ? "CERRAR" : "VER"}</span>
                          </button>
                          
                          {expandedVoucherId === v.id && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              className="mt-2 p-1 bg-black rounded-xl border border-zinc-900 overflow-hidden text-center"
                            >
                              {v.voucherAttached && v.voucherAttached.startsWith("data:application/pdf") ? (
                                <div className="space-y-2 py-3">
                                  <span className="text-[9px] text-zinc-400 block">📄 Documento PDF Adjunto</span>
                                  <a
                                    href={v.voucherAttached}
                                    download={`voucher-${v.opNumber}.pdf`}
                                    className="inline-block py-1 px-3 bg-teal-500 hover:bg-teal-400 text-black text-[8.5px] font-black uppercase rounded-lg transition-colors"
                                  >
                                    Descargar PDF
                                  </a>
                                  <iframe
                                    src={v.voucherAttached}
                                    className="w-full h-80 rounded-lg border border-zinc-800 mt-1"
                                    title="Voucher PDF"
                                  />
                                </div>
                              ) : v.voucherAttached ? (
                                <div className="space-y-1">
                                  <img
                                    src={
                                      v.voucherAttached === "comp_uploaded_temp.png" || 
                                      v.voucherAttached === "live_compressed_cleared.jpg" ||
                                      !v.voucherAttached.startsWith("data:") && !v.voucherAttached.startsWith("http")
                                        ? "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=500&auto=format&fit=crop&q=60" 
                                        : v.voucherAttached
                                    }
                                    alt="Voucher de pago"
                                    className="max-w-full max-h-96 mx-auto object-contain rounded-lg border border-zinc-800"
                                    referrerPolicy="no-referrer"
                                  />
                                  {(!v.voucherAttached.startsWith("data:") && !v.voucherAttached.startsWith("http")) && (
                                    <span className="text-[7.5px] text-zinc-500 block text-center uppercase mt-1 font-mono">
                                      📸 Demostración OCR: {v.voucherAttached}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="p-3 text-zinc-500 text-[8.5px] font-mono">
                                  <div className="text-lg mb-1">🎟️</div>
                                  <span>Voucher Placeholder: {v.voucherAttached || "Ninguno"}</span>
                                  <span className="block text-[7.5px] text-zinc-650 mt-1 uppercase">Imagen cargada localmente sin binario en base64</span>
                                </div>
                              )}
                            </motion.div>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-1 font-sans">
                          <button
                            onClick={() => handleRejectVoucher(loan.id, v)}
                            className="flex-1 py-1 bg-rose-950/20 hover:bg-rose-950/40 border border-rose-500/20 text-rose-400 text-[8.5px] font-black uppercase rounded-lg transition-all cursor-pointer"
                          >
                            ✕ Rechazar Abono
                          </button>
                          <button
                            onClick={() => handleApproveVoucher(loan.id, v)}
                            className="flex-1 py-1 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:brightness-115 border border-emerald-400/25 text-white font-black text-[8.5px] uppercase rounded-lg shadow transition-all cursor-pointer"
                          >
                            ✓ Aprobar Depósito (Amortizar)
                          </button>
                        </div>
                      </div>
                    ));
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB D: CLIENT LIST MANAGEMENT JOURNAL */}
          {adminTab === "users" && (
            <RestructuredUsersTab
              users={users}
              loans={loans}
              investments={investments}
              searchQuery={searchQuery}
              usersSubTab={usersSubTab}
              setUsersSubTab={setUsersSubTab}
              setSelectedProfileUser={setSelectedProfileUser}
              setActiveProfileTab={setActiveProfileTab}
              setSelectedUserDoc={setSelectedUserDoc}
              handleToggleBlockUser={handleToggleBlockUser}
              handleDeleteUserDoc={handleDeleteUserDoc}
              handleApproveCompliance={handleApproveCompliance}
              handleRejectCompliance={handleRejectCompliance}
            />
          )}

          {/* TAB E: ACTIVE CAJAS OPERATIONS */}
          {adminTab === "cajas" && (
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
                          type="number"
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
          )}

          {false && adminTab === "cajas_dead_block" && (
            null
          )}
          {false && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans">
              {/* Left Side: Create / Register Box Form & Fondeo Form */}
              <div className="lg:col-span-1 space-y-6">
                {/* Registrar Nueva Caja */}
                <div className="p-5 bg-zinc-950/70 border border-zinc-805 rounded-3xl flex flex-col space-y-4 shadow-sm">
                  <div className="border-b border-zinc-900 pb-2">
                    <h3 className="text-xs font-black text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Building className="w-4 h-4 text-amber-500" />
                      Registrar Nueva Caja
                    </h3>
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Crea una caja corporativa para girar préstamos en la
                      moneda correspondiente.
                    </p>
                  </div>

                  <div className="space-y-3.5 text-xs">
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase">
                        Nombre / Alias de la Caja:
                      </label>
                      <input
                        type="text"
                        value={newCajaName}
                        onChange={(e) => setNewCajaName(e.target.value)}
                        placeholder="Ej. Caja Central Surquillo, Caja Chiclayo"
                        className="p-2.5 bg-black border border-zinc-850 rounded-xl focus:border-amber-400 text-white focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase">
                        Divisa / Moneda:
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setNewCajaCurrency("SOL")}
                          className={`py-2 px-3 text-[10.5px] font-black tracking-wide uppercase rounded-xl border transition-all cursor-pointer ${newCajaCurrency === "SOL" ? "border-amber-400 text-amber-400 bg-amber-500/10" : "border-zinc-850 text-zinc-400 hover:bg-zinc-900/30"}`}
                        >
                          Soles (PEN)
                        </button>
                        <button
                          onClick={() => setNewCajaCurrency("USD")}
                          className={`py-2 px-3 text-[10.5px] font-black tracking-wide uppercase rounded-xl border transition-all cursor-pointer ${newCajaCurrency === "USD" ? "border-amber-400 text-amber-400 bg-amber-500/10" : "border-zinc-850 text-zinc-400 hover:bg-zinc-900/30"}`}
                        >
                          USD ($)
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase">
                        Capital Inicial Suministrado:
                      </label>
                      <input
                        type="text"
                        value={newCajaBalance}
                        onChange={(e) => setNewCajaBalance(e.target.value)}
                        placeholder="Ej. 25,000.00"
                        className="p-2.5 bg-black border border-zinc-850 rounded-xl focus:border-amber-400 text-white focus:outline-none font-mono"
                      />
                    </div>

                    <button
                      onClick={() => {
                        handleCreateCaja(
                          newCajaName,
                          newCajaCurrency,
                          newCajaBalance,
                        );
                        setNewCajaName("");
                        setNewCajaBalance("0");
                      }}
                      className="w-full mt-4 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 border border-amber-300/10 text-black font-black uppercase text-[10px] tracking-widest rounded-xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      Confirmar Registro
                    </button>
                  </div>
                </div>

                {/* Fondeo de Caja Form */}
                <div className="p-5 bg-zinc-950/70 border border-zinc-805 rounded-3xl flex flex-col space-y-4 shadow-sm">
                  <div className="border-b border-zinc-900 pb-2">
                    <h3 className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Coins className="w-4 h-4 text-emerald-500 animate-bounce" />
                      Fondeo de Caja
                    </h3>
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Inyecta capital líquido a una caja de tesorería elegible.
                    </p>
                  </div>

                  <div className="space-y-3.5 text-xs">
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase">
                        Caja Destino:
                      </label>
                      <select
                        value={fondeoCajaId}
                        onChange={(e) => setFondeoCajaId(e.target.value)}
                        className="p-2.5 bg-black border border-zinc-850 rounded-xl focus:border-emerald-400 text-white focus:outline-none cursor-pointer"
                      >
                        <option value="">-- Seleccionar Caja --</option>
                        {cajas
                          .filter((c) => c.status === "Activa")
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.currency === "SOL" ? "Soles" : "USD"}
                              ) - Saldo: {c.currency === "SOL" ? "S/. " : "$ "}
                              {(c.balance || 0).toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                              })}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase">
                        Monto a Inyectar:
                      </label>
                      <input
                        type="text"
                        value={fondeoAmount}
                        onChange={(e) => setFondeoAmount(e.target.value)}
                        placeholder="Ej. 10,000.00"
                        className="p-2.5 bg-black border border-zinc-850 rounded-xl focus:border-emerald-400 text-white focus:outline-none font-mono"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase">
                        Concepto / Detalle:
                      </label>
                      <input
                        type="text"
                        value={fondeoConcept}
                        onChange={(e) => setFondeoConcept(e.target.value)}
                        placeholder="Ej. Aporte de Capital Adicional"
                        className="p-2.5 bg-black border border-zinc-850 rounded-xl focus:border-emerald-400 text-white focus:outline-none"
                      />
                    </div>

                    <button
                      onClick={handleFondeoCaja}
                      className="w-full mt-4 py-2.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:brightness-110 border border-emerald-400/10 text-white font-black uppercase text-[10px] tracking-widest rounded-xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      Realizar Fondeo 💰
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Side: Bento Statistics Summary & List of active Boxes */}
              <div className="lg:col-span-2 space-y-4">
                {/* Bento Capital Highlights */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-2xl flex flex-col justify-between">
                    <span className="text-[8px] font-bold text-zinc-500 uppercase">
                      Total Soles Disponibles:
                    </span>
                    <strong className="text-sm font-black text-white font-mono mt-1">
                      S/.{" "}
                      {cajas
                        .filter(
                          (c) => c.status === "Activa" && c.currency === "SOL",
                        )
                        .reduce((acc, c) => acc + (c.balance || 0), 0)
                        .toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                    </strong>
                  </div>

                  <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-2xl flex flex-col justify-between">
                    <span className="text-[8px] font-bold text-zinc-500 uppercase">
                      Total USD Disponibles:
                    </span>
                    <strong className="text-sm font-black text-teal-400 font-mono mt-1">
                      ${" "}
                      {cajas
                        .filter(
                          (c) => c.status === "Activa" && c.currency === "USD",
                        )
                        .reduce((acc, c) => acc + (c.balance || 0), 0)
                        .toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{" "}
                      USD
                    </strong>
                  </div>

                  <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-2xl flex flex-col justify-between">
                    <span className="text-[8px] font-bold text-zinc-500 uppercase">
                      Bóvedas Operativas:
                    </span>
                    <strong className="text-sm font-black text-amber-400 font-mono mt-1">
                      {cajas.filter((c) => c.status === "Activa").length} Cajas
                    </strong>
                  </div>
                </div>

                {/* Table list of ledgers */}
                <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-3xl shadow-sm overflow-x-auto">
                  <table className="w-full text-left border-collapse select-none">
                    <thead>
                      <tr className="border-b border-zinc-900 text-[8.5px] uppercase text-zinc-400 font-bold font-mono">
                        <th className="py-2">Código</th>
                        <th>Nombre de Caja</th>
                        <th>Estado</th>
                        <th>Moneda</th>
                        <th>Saldo Disponible</th>
                        <th className="text-right">Acciones de Tesorería</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900 text-xs text-white">
                      {cajas
                        .filter((c) => c.status !== "Eliminada")
                        .map((c) => (
                          <tr
                            key={c.id}
                            className="hover:bg-zinc-900/30 transition-colors"
                          >
                            <td className="py-3.5 font-mono text-[9px] text-zinc-550">
                              {c.id.slice(0, 10)}...
                            </td>
                            <td className="font-bold">{c.name}</td>
                            <td>
                              <button
                                onClick={() => handleToggleCajaStatus(c.id)}
                                className={`px-2 py-0.5 text-[7.5px] font-mono font-bold uppercase rounded border transition-colors cursor-pointer ${
                                  c.status === "Activa"
                                    ? "border-teal-500/20 text-teal-400 bg-teal-500/5 hover:bg-teal-500/10"
                                    : "border-rose-500/20 text-rose-450 hover:bg-rose-550/10 bg-rose-500/5"
                                }`}
                              >
                                {c.status}
                              </button>
                            </td>
                            <td className="font-mono text-zinc-400">
                              {c.currency}
                            </td>
                            <td className="font-mono font-black text-white text-[12.5px]">
                              {c.currency === "SOL" ? "S/. " : "$ "}
                              {c.balance.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </td>
                            <td className="text-right">
                              <div className="flex justify-end gap-1.5">
                                <button
                                  onClick={() => {
                                    setPromptDialog({
                                      isOpen: true,
                                      title: `Inyectar Capital: ${c.name} [${c.currency}]`,
                                      description: "Ingrese la cantidad a depositar en esta caja para aumentar la disponibilidad de préstamos:",
                                      inputs: [
                                        { key: "val", label: "Monto del Depósito", type: "number", defaultValue: "5,000.00" }
                                      ],
                                      onSubmit: (values) => {
                                        const val = values.val;
                                        if (val) {
                                          handleAdjustCajaBalance(
                                            c.id,
                                            parseNumberRobust(val),
                                          );
                                        }
                                        setPromptDialog(null);
                                      }
                                    });
                                  }}
                                  className="py-1 px-2 border border-emerald-500/25 bg-emerald-950/20 hover:bg-emerald-950/40 text-emerald-400 text-[8px] font-black uppercase rounded-lg transition-all cursor-pointer"
                                  title="Depositar o simular inyección de capital"
                                >
                                  + Inyectar
                                </button>
                                <button
                                  onClick={() => {
                                    setPromptDialog({
                                      isOpen: true,
                                      title: `Retirar Capital: ${c.name} [${c.currency}]`,
                                      description: "Ingrese la cantidad a deducir o retirar de esta caja de tesorería:",
                                      inputs: [
                                        { key: "val", label: "Monto del Retiro", type: "number", defaultValue: "1,000.00" }
                                      ],
                                      onSubmit: (values) => {
                                        const val = values.val;
                                        if (val) {
                                          handleAdjustCajaBalance(
                                            c.id,
                                            -parseNumberRobust(val),
                                          );
                                        }
                                        setPromptDialog(null);
                                      }
                                    });
                                  }}
                                  className="py-1 px-2 border border-rose-500/25 bg-rose-950/20 hover:bg-rose-950/40 text-rose-400 text-[8px] font-black uppercase rounded-lg transition-all cursor-pointer font-extrabold"
                                  title="Retirar capital"
                                >
                                  - Retirar
                                </button>
                                <button
                                  onClick={() => handleDeleteCaja(c.id)}
                                  className="py-1 px-1.5 text-zinc-550 hover:text-rose-500 hover:bg-rose-500/5 rounded transition-all cursor-pointer"
                                  title="Desactivar e inhabilitar de forma permanente"
                                >
                                  ✕
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      {cajas.filter((c) => c.status !== "Eliminada").length ===
                        0 && (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-8 text-center text-[10px] text-zinc-500 uppercase tracking-widest font-bold"
                          >
                            ⚠️ No hay cajas activas configuradas. Registre una a
                            la izquierda.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Real AUDIT Ledgers Journal Ledger Section */}
                <div className="p-5 bg-zinc-950 border border-zinc-900 rounded-3xl shadow-sm space-y-4">
                  <div className="border-b border-zinc-900 pb-2 flex justify-between items-center">
                    <div>
                      <h3 className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
                        📂 Libro Mayor Diario y Arqueo Corporativo
                      </h3>
                      <p className="text-[10px] text-zinc-500 mt-1">
                        Historial cronológico de transacciones directas,
                        desembolsos y cobranza integrada de cuotas.
                      </p>
                    </div>
                    <span className="text-[9px] px-2 py-0.5 bg-zinc-900 border border-zinc-850 rounded text-zinc-400 font-mono">
                      {cajaMovimientos.length} Registros
                    </span>
                  </div>

                  <div className="max-h-[300px] overflow-y-auto scrollbar-hidden">
                    <table className="w-full text-left border-collapse select-none">
                      <thead>
                        <tr className="border-b border-zinc-900 text-[8px] uppercase text-zinc-500 font-bold font-mono">
                          <th className="py-2.5">Fecha</th>
                          <th>Caja Origen</th>
                          <th>Concepto</th>
                          <th>Tipo</th>
                          <th>Monto</th>
                          <th className="text-right">Detalle de Auditoría</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-900 text-[11px] font-mono">
                        {cajaMovimientos.map((m) => (
                          <tr
                            key={m.id}
                            className="hover:bg-zinc-900/20 transition-colors"
                          >
                            <td className="py-2.5 text-zinc-400 font-medium text-[10px]">
                              {m.date ||
                                new Date(
                                  m.timestamp || Date.now(),
                                ).toLocaleDateString("es-PE")}
                            </td>
                            <td className="text-white font-sans font-semibold">
                              {m.cajaName}
                            </td>
                            <td className="text-zinc-300 font-sans">
                              {m.concept}
                            </td>
                            <td>
                              <span
                                className={`px-1.5 py-0.5 text-[8.5px] font-black uppercase rounded ${
                                  m.type === "INGRESO"
                                    ? "bg-emerald-500/10 text-emerald-400"
                                    : "bg-rose-500/10 text-rose-450"
                                }`}
                              >
                                {m.type}
                              </span>
                            </td>
                            <td
                              className={`font-black ${m.type === "INGRESO" ? "text-emerald-400" : "text-rose-400"}`}
                            >
                              {m.currency === "SOL" ? "S/. " : "$ "}
                              {Number(m.amount).toLocaleString("es-PE", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </td>
                            <td className="text-right text-[10px] text-zinc-500 font-sans italic">
                              {m.details || "Ajuste contable sistemático."}
                            </td>
                          </tr>
                        ))}
                        {cajaMovimientos.length === 0 && (
                          <tr>
                            <td
                              colSpan={6}
                              className="py-6 text-center text-[10px] text-zinc-650 uppercase tracking-widest font-bold font-sans"
                            >
                              📂 No hay movimientos de caja registrados hoy.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB F: COBRANZA GLOBAL / METRICS & CUOTAS VENCIDAS */}
          {adminTab === "vencimientos" && (
            <div className="space-y-6 font-sans">
              <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl">
                <h3 className="text-sm font-black text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Clock className="w-5 h-5 text-rose-500 animate-pulse" />
                  Mesa de Cobranza Global y Seguimiento de Cuotas
                </h3>
                <p className="text-[10px] text-zinc-500 mt-1 leading-relaxed">
                  Consolidado general de todas las cuotas de
                  amortización registradas en Prestakash Wk. Permite rastrear
                  moras, pre-notificar vencimientos próximos en un rango de 7
                  días y registrar pagos directamente.
                </p>
              </div>

              {/* Bento de Cobranza Highlights */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
                <div className="p-4 bg-zinc-950/70 border border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[8px] font-bold text-rose-400 uppercase font-mono">
                    Mora Total Soles (PEN)
                  </span>
                  <strong className="text-base font-mono font-black text-rose-500 block leading-tight mt-2">
                    S/.{" "}
                    {processedInstalments
                      .filter((i) => i.isOverdue && i.currency === "SOL")
                      .reduce((acc, curr) => acc + curr.payment, 0)
                      .toLocaleString(undefined, { minimumFractionDigits: 1 })}
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 lowercase mt-1 block">
                    {
                      processedInstalments.filter(
                        (i) => i.isOverdue && i.currency === "SOL",
                      ).length
                    }{" "}
                    cuotas vencidas
                  </span>
                </div>

                <div className="p-4 bg-zinc-950/70 border border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[8px] font-bold text-rose-450 uppercase font-mono">
                    Mora Total Dólares (USD)
                  </span>
                  <strong className="text-base font-mono font-black text-rose-455 block leading-tight mt-2">
                    ${" "}
                    {processedInstalments
                      .filter((i) => i.isOverdue && i.currency === "USD")
                      .reduce((acc, curr) => acc + curr.payment, 0)
                      .toLocaleString(undefined, {
                        minimumFractionDigits: 1,
                      })}{" "}
                    USD
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 lowercase mt-1 block">
                    {
                      processedInstalments.filter(
                        (i) => i.isOverdue && i.currency === "USD",
                      ).length
                    }{" "}
                    cuotas vencidas
                  </span>
                </div>

                <div className="p-4 bg-zinc-950/70 border border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[8px] font-bold text-amber-400 uppercase font-mono">
                    Próximo (7d) Soles
                  </span>
                  <strong className="text-base font-mono font-black text-amber-400 block leading-tight mt-2">
                    S/.{" "}
                    {processedInstalments
                      .filter((i) => i.isUpcoming && i.currency === "SOL")
                      .reduce((acc, curr) => acc + curr.payment, 0)
                      .toLocaleString(undefined, { minimumFractionDigits: 1 })}
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 lowercase mt-1 block">
                    {
                      processedInstalments.filter(
                        (i) => i.isUpcoming && i.currency === "SOL",
                      ).length
                    }{" "}
                    cuotas por vencer
                  </span>
                </div>

                <div className="p-4 bg-zinc-950/70 border border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[8px] font-bold text-teal-400 uppercase font-mono">
                    Próximo (7d) Dólares
                  </span>
                  <strong className="text-base font-mono font-black text-teal-400 block leading-tight mt-2">
                    ${" "}
                    {processedInstalments
                      .filter((i) => i.isUpcoming && i.currency === "USD")
                      .reduce((acc, curr) => acc + curr.payment, 0)
                      .toLocaleString(undefined, {
                        minimumFractionDigits: 1,
                      })}{" "}
                    USD
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 mt-1 lowercase block">
                    {
                      processedInstalments.filter(
                        (i) => i.isUpcoming && i.currency === "USD",
                      ).length
                    }{" "}
                    cuotas por vencer
                  </span>
                </div>

                <div className="p-4 bg-zinc-950/70 border border-orange-500/10 rounded-2xl flex flex-col justify-between col-span-2 md:col-span-1">
                  <span className="text-[8px] font-bold text-orange-400 uppercase font-mono">
                    Socios en Alerta
                  </span>
                  <strong className="text-base font-mono font-black text-orange-300 block leading-tight mt-2">
                    {
                      Array.from(
                        new Set(
                          processedInstalments
                            .filter((i) => i.isOverdue || i.isUpcoming)
                            .map((i) => i.clientId),
                        ),
                      ).length
                    }{" "}
                    Clientes
                  </strong>
                  <span className="text-[7.5px] text-zinc-550 mt-1 block">
                    Con cobros pendientes
                  </span>
                </div>
              </div>

              {/* Controles de Filtro Directos */}
              <div className="space-y-4 bg-zinc-950 p-4 border border-zinc-900 rounded-3xl">
                {/* Primarios */}
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3.5 pb-3.5 border-b border-zinc-900">
                  <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto">
                    <button
                      onClick={() => {
                        setFilterVencimiento("todos");
                        setFilterPaymentState("all");
                      }}
                      className={`py-1.5 px-3 rounded-xl border uppercase tracking-wider text-[8px] font-black transition-all cursor-pointer ${
                        filterVencimiento === "todos" &&
                        filterPaymentState === "all"
                          ? "border-amber-400 text-amber-400 bg-amber-500/5"
                          : "border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900/30"
                      }`}
                    >
                      🔍 Todos los Pendientes (
                      {
                        processedInstalments.filter(
                          (i) => i.status !== "Pagado",
                        ).length
                      }
                      )
                    </button>
                    <button
                      onClick={() => {
                        setFilterVencimiento("vencidos");
                        setFilterPaymentState("overdue");
                      }}
                      className={`py-1.5 px-3 rounded-xl border uppercase tracking-wider text-[8px] font-black transition-all cursor-pointer ${
                        filterPaymentState === "overdue"
                          ? "border-rose-500 text-rose-450 bg-rose-500/5"
                          : "border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900/30"
                      }`}
                    >
                      🚨 Solo Vencidos (
                      {processedInstalments.filter((i) => i.isOverdue).length})
                    </button>
                    <button
                      onClick={() => {
                        setFilterVencimiento("proximos");
                        setFilterPaymentState("upcoming");
                      }}
                      className={`py-1.5 px-3 rounded-xl border uppercase tracking-wider text-[8px] font-black transition-all cursor-pointer ${
                        filterPaymentState === "upcoming"
                          ? "border-amber-500 text-amber-300 bg-amber-500/5"
                          : "border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900/30"
                      }`}
                    >
                      ⏳ Próximos 7 días (
                      {processedInstalments.filter((i) => i.isUpcoming).length})
                    </button>
                  </div>

                  <span className="text-[7.5px] uppercase font-mono text-zinc-550">
                    Total Cartera Filtrada:{" "}
                    {
                      processedInstalments.filter((inst) => {
                        const matchesSearch =
                          inst.clientName
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          inst.loanId
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          inst.clientEmail
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase());
                        if (!matchesSearch) return false;

                        if (filterPaymentState === "overdue" && !inst.isOverdue)
                          return false;
                        if (
                          filterPaymentState === "upcoming" &&
                          !inst.isUpcoming
                        )
                          return false;
                        if (
                          filterPaymentState === "pending" &&
                          (inst.status === "Pagado" || inst.isOverdue)
                        )
                          return false;
                        if (
                          filterPaymentState === "paid" &&
                          inst.status !== "Pagado"
                        )
                          return false;

                        if (
                          filterAmountMin &&
                          inst.payment < parseFloat(filterAmountMin)
                        )
                          return false;
                        if (
                          filterAmountMax &&
                          inst.payment > parseFloat(filterAmountMax)
                        )
                          return false;
                        if (filterVencimientoDate) {
                          const filterDateObj = new Date(
                            filterVencimientoDate + "T12:00:00",
                          );
                          const dayMatches =
                            inst.dueDateObj.getDate() ===
                              filterDateObj.getDate() &&
                            inst.dueDateObj.getMonth() ===
                              filterDateObj.getMonth() &&
                            inst.dueDateObj.getFullYear() ===
                              filterDateObj.getFullYear();
                          if (!dayMatches) return false;
                        }

                        return true;
                      }).length
                    }{" "}
                    Registros
                  </span>
                </div>

                {/* Avanzados: Fecha de vencimiento, Estado de pago, Montos */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {/* Filtro: Fecha de Vencimiento */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                      📅 Fecha Vencimiento
                    </label>
                    <input
                      type="date"
                      value={filterVencimientoDate}
                      onChange={(e) => setFilterVencimientoDate(e.target.value)}
                      className="w-full h-8 px-2 bg-zinc-900 border border-zinc-800 text-[10.5px] text-zinc-300 rounded-xl focus:outline-none focus:border-amber-500 text-left"
                    />
                  </div>

                  {/* Filtro: Estado de Pago */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                      📋 Estado de Pago
                    </label>
                    <select
                      value={filterPaymentState}
                      onChange={(e: any) =>
                        setFilterPaymentState(e.target.value)
                      }
                      className="w-full h-8 px-2 bg-zinc-900 border border-zinc-800 text-[10.5px] text-zinc-300 rounded-xl focus:outline-none focus:border-amber-500 font-sans"
                    >
                      <option value="all">Ver Todos (Sin Liquidar)</option>
                      <option value="pending">
                        Próximos / Al Día (No Mora)
                      </option>
                      <option value="overdue">Atrasados / En Mora</option>
                      <option value="upcoming">Vence en Próx. 7 Días</option>
                      <option value="paid">
                        Historial: Pagados / Completos
                      </option>
                    </select>
                  </div>

                  {/* Filtro: Monto Mínimo */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                      💵 Cuota Mínima
                    </label>
                    <input
                      type="number"
                      placeholder="Monto mín."
                      value={filterAmountMin}
                      onChange={(e) => setFilterAmountMin(e.target.value)}
                      className="w-full h-8 px-2 bg-zinc-900 border border-zinc-800 text-[10.5px] text-zinc-300 rounded-xl focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>

                  {/* Filtro: Monto Máximo o Limpiar */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                      💵 Cuota Máxima
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        placeholder="Monto máx."
                        value={filterAmountMax}
                        onChange={(e) => setFilterAmountMax(e.target.value)}
                        className="flex-1 h-8 px-2 bg-zinc-900 border border-zinc-800 text-[10.5px] text-zinc-300 rounded-xl focus:outline-none focus:border-amber-500 font-mono"
                      />
                      {(filterVencimientoDate ||
                        filterAmountMin ||
                        filterAmountMax ||
                        filterPaymentState !== "all") && (
                        <button
                          onClick={() => {
                            setFilterVencimientoDate("");
                            setFilterAmountMin("");
                            setFilterAmountMax("");
                            setFilterPaymentState("all");
                          }}
                          className="px-2.5 h-8 bg-zinc-800 hover:bg-zinc-700 text-zinc-350 hover:text-white rounded-xl text-[8.5px] uppercase font-black tracking-wider border border-zinc-750 transition-all cursor-pointer shrink-0"
                          title="Restablecer filtros"
                        >
                          Limpiar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabla de Cobros Centralizados */}
              <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-3xl shadow-md overflow-x-auto">
                <table className="w-full text-left border-collapse select-none">
                  <thead>
                    <tr className="border-b border-zinc-900 text-[8.5px] uppercase text-zinc-400 font-bold font-mono">
                      <th className="py-2.5">Socio / Deudor</th>
                      <th>Crédito</th>
                      <th>Período</th>
                      <th>Monto Cuota</th>
                      <th>Vencimiento</th>
                      <th>Estado</th>
                      <th>Diferencia</th>
                      <th className="text-right">Acciones de Cobranza</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900 text-xs text-white">
                    {processedInstalments
                      .filter((inst) => {
                        const matchesSearch =
                          inst.clientName
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          inst.loanId
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()) ||
                          inst.clientEmail
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase());
                        if (!matchesSearch) return false;

                        // Apply advanced state filters
                        if (filterPaymentState === "overdue") {
                          if (!inst.isOverdue) return false;
                        } else if (filterPaymentState === "upcoming") {
                          if (!inst.isUpcoming) return false;
                        } else if (filterPaymentState === "pending") {
                          if (inst.status === "Pagado" || inst.isOverdue)
                            return false;
                        } else if (filterPaymentState === "paid") {
                          if (inst.status !== "Pagado") return false;
                        } else {
                          // 'all' state - respect tab switches
                          if (
                            filterVencimiento === "vencidos" &&
                            !inst.isOverdue
                          )
                            return false;
                          if (
                            filterVencimiento === "proximos" &&
                            !inst.isUpcoming
                          )
                            return false;
                          // If 'todos', default to hiding paid fiduciaries
                          if (
                            filterVencimiento === "todos" &&
                            inst.status === "Pagado"
                          )
                            return false;
                        }

                        // Apply min-max payment filters
                        if (
                          filterAmountMin &&
                          inst.payment < parseFloat(filterAmountMin)
                        )
                          return false;
                        if (
                          filterAmountMax &&
                          inst.payment > parseFloat(filterAmountMax)
                        )
                          return false;

                        // Apply due date filters
                        if (filterVencimientoDate) {
                          const filterDateObj = new Date(
                            filterVencimientoDate + "T12:00:00",
                          );
                          const dayMatches =
                            inst.dueDateObj.getDate() ===
                              filterDateObj.getDate() &&
                            inst.dueDateObj.getMonth() ===
                              filterDateObj.getMonth() &&
                            inst.dueDateObj.getFullYear() ===
                              filterDateObj.getFullYear();
                          if (!dayMatches) return false;
                        }

                        return true;
                      })
                      .map((inst, idx) => {
                        return (
                          <tr
                            key={`${inst.loanId}-${inst.num}-${idx}`}
                            className="hover:bg-zinc-900/30 transition-colors"
                          >
                            <td className="py-3">
                              <div className="flex flex-col">
                                <span className="font-bold text-white uppercase">
                                  {inst.clientName}
                                </span>
                                <span className="text-[8px] text-zinc-500 font-mono">
                                  ID: {inst.clientId} | Cel:{" "}
                                  {inst.clientPhone || "No reg"}
                                </span>
                              </div>
                            </td>
                            <td className="font-mono text-zinc-400 font-bold text-[10.5px]">
                              {inst.loanId}
                            </td>
                            <td className="font-mono text-zinc-300 font-bold leading-normal">
                              Cuota #{inst.num}
                            </td>
                            <td className="font-mono font-black text-white text-[12px]">
                              {inst.currency === "SOL" ? "S/. " : "$ "}
                              {inst.payment.toLocaleString(undefined, {
                                minimumFractionDigits: 1,
                              })}
                            </td>
                            <td className="font-mono text-zinc-350">
                              {inst.dueDate}
                            </td>
                            <td>
                              <span
                                className={`p-0.5 px-2 text-[7.5px] font-mono font-bold uppercase rounded border ${
                                  inst.status === "Pagado"
                                    ? "border-emerald-500/20 text-emerald-400 bg-emerald-500/5"
                                    : inst.isOverdue
                                      ? "border-rose-500/20 text-rose-455 bg-rose-500/5"
                                      : inst.isUpcoming
                                        ? "border-amber-500/10 text-amber-350 bg-amber-500/5"
                                        : "border-zinc-805 text-zinc-500"
                                }`}
                              >
                                {inst.status === "Pagado"
                                  ? "LIQUIDADA / PAGADA"
                                  : inst.isOverdue
                                    ? "MORA / VENCIDA"
                                    : inst.isUpcoming
                                      ? "PRÓXIMA A VENCER"
                                      : "PENDIENTE"}
                              </span>
                            </td>
                            <td className="font-mono">
                              {inst.status === "Pagado" ? (
                                <span className="text-emerald-500 font-bold text-[9.5px]">
                                  ✓ pagado a tiempo
                                </span>
                              ) : inst.isOverdue ? (
                                <span className="text-rose-400 font-extrabold text-[9.5px]">
                                  🔴 {Math.abs(inst.diffDays)} días de retraso
                                </span>
                              ) : inst.diffDays === 0 ? (
                                <span className="text-emerald-400 font-extrabold text-[9.5px]">
                                  🟢 vence hoy
                                </span>
                              ) : (
                                <span className="text-zinc-500 text-[9.5px]">
                                  vence en {inst.diffDays} días
                                </span>
                              )}
                            </td>
                            <td className="text-right">
                              <div className="flex justify-end gap-1.5 font-sans">
                                {inst.clientPhone && (
                                  <a
                                    href={`tel:${inst.clientPhone}`}
                                    className="p-1 px-2.5 bg-zinc-900 border border-zinc-850 text-zinc-400 hover:text-white text-[8.5px] uppercase font-black rounded-lg transition-all"
                                    title="Llamar teléfono de deudor"
                                  >
                                    📞 Llamar
                                  </a>
                                )}

                                {inst.status !== "Pagado" && (
                                  <>
                                    <button
                                      onClick={() =>
                                        handleCopyCobranzaAlert(inst)
                                      }
                                      className="p-1 px-2 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-400 hover:text-zinc-300 text-[8.5px] uppercase font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1"
                                      title="Copiar plantilla para WhatsApp o SMS de Cobranza"
                                    >
                                      💬 WhatsApp
                                    </button>

                                    <button
                                      onClick={() =>
                                        handleSendInAppCobranzaNotification(
                                          inst,
                                        )
                                      }
                                      className="p-1 px-2.5 bg-rose-950/20 hover:bg-rose-950/45 border border-rose-500/20 text-rose-350 hover:border-rose-500/35 text-[8.5px] uppercase font-black rounded-lg transition-all cursor-pointer flex items-center gap-1 animate-pulse"
                                      title="Enviar notificación oficial de cobranza directo a la app del cliente"
                                    >
                                      🔔 Alerta In-App
                                    </button>

                                    <button
                                      onClick={() => {
                                        setConfirmDialog({
                                          isOpen: true,
                                          title: "✓ Registrar Cobro de Cuota",
                                          description: `¿Confirmar el cobro de la Cuota #${inst.num} por ${inst.currency === "SOL" ? "S/." : "$"}${inst.payment.toLocaleString('en-US', { minimumFractionDigits: 2 })} al socio ${inst.clientName}? Se registrará el abono en tesorería y se recalcularán los saldos en base de datos.`,
                                          confirmLabel: "Sí, Registrar Cobro",
                                          onConfirm: () => {
                                            handleMarkInstalmentPaid(
                                              inst.loanId,
                                              inst.num,
                                              inst.payment,
                                            );
                                            setConfirmDialog(null);
                                          }
                                        });
                                      }}
                                      className="p-1 px-3 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:brightness-110 border border-emerald-500/25 text-emerald-400 font-black uppercase text-[8.5px] rounded-lg transition-all cursor-pointer"
                                      title="Marcar cuota como PAGADA"
                                    >
                                      ✓ Saldar Cuota
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                    {processedInstalments.filter((inst) => {
                      const matchesSearch =
                        inst.clientName
                          ?.toLowerCase()
                          .includes(searchQuery.toLowerCase()) ||
                        inst.loanId
                          ?.toLowerCase()
                          .includes(searchQuery.toLowerCase()) ||
                        inst.clientEmail
                          ?.toLowerCase()
                          .includes(searchQuery.toLowerCase());
                      if (!matchesSearch) return false;

                      if (filterPaymentState === "overdue") {
                        if (!inst.isOverdue) return false;
                      } else if (filterPaymentState === "upcoming") {
                        if (!inst.isUpcoming) return false;
                      } else if (filterPaymentState === "pending") {
                        if (inst.status === "Pagado" || inst.isOverdue)
                          return false;
                      } else if (filterPaymentState === "paid") {
                        if (inst.status !== "Pagado") return false;
                      } else {
                        if (filterVencimiento === "vencidos" && !inst.isOverdue)
                          return false;
                        if (
                          filterVencimiento === "proximos" &&
                          !inst.isUpcoming
                        )
                          return false;
                        if (
                          filterVencimiento === "todos" &&
                          inst.status === "Pagado"
                        )
                          return false;
                      }

                      if (
                        filterAmountMin &&
                        inst.payment < parseFloat(filterAmountMin)
                      )
                        return false;
                      if (
                        filterAmountMax &&
                        inst.payment > parseFloat(filterAmountMax)
                      )
                        return false;

                      if (filterVencimientoDate) {
                        const filterDateObj = new Date(
                          filterVencimientoDate + "T12:00:00",
                        );
                        const dayMatches =
                          inst.dueDateObj.getDate() ===
                            filterDateObj.getDate() &&
                          inst.dueDateObj.getMonth() ===
                            filterDateObj.getMonth() &&
                          inst.dueDateObj.getFullYear() ===
                            filterDateObj.getFullYear();
                        if (!dayMatches) return false;
                      }

                      return true;
                    }).length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-8 text-center text-[10px] text-zinc-550 uppercase tracking-widest font-mono font-bold"
                        >
                          🎉 Excelente. No hay cuotas vigentes filtradas en mora
                          o por vencer.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB H: COMISIONES RED DE SOCIOS Y REFERIDOS */}
          {adminTab === "comisiones" && (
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
          )}

          {/* TAB J: BITÁCORA FINANCIERA (CRITICAL SYSTEM TRACE LOGS) */}
          {adminTab === "logs" && (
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
          )}

          {/* ========= CRM COBRANZAS TAB ========= */}
          {adminTab === "cobranzas" && (
            <div className="space-y-4 animate-fade-in font-sans">
              <div className="p-4 bg-zinc-950/70 border border-zinc-900 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <span className="text-[8px] font-black uppercase text-rose-500 tracking-wider block font-mono">
                    WK CRM CORE SERVICES
                  </span>
                  <h3 className="text-sm font-black text-white uppercase tracking-tight">
                    📞 Panel de Gestión & Recuperación de Cobranza Multi-Canal
                  </h3>
                  <p className="text-[10px] text-zinc-550 mt-0.5 max-w-2xl leading-relaxed">
                    Lista automatizada en tiempo real de obligaciones vigentes con más de un día de retraso. Gestione y envíe notificaciones con plantillas ajustadas sicológicamente al nivel de mora.
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      setCronStatus({ loading: true, message: "Calculando moras sistémicamente..." });
                      try {
                        const res = await fetch("/api/cron/simulate-midnight", { method: "POST" });
                        const data = await res.json();
                        if (data.success) {
                          setCronStatus({
                            loading: false,
                            message: `Cierre Exitoso: ${data.updatedLoans} créditos penalizados, ${data.frozenUsers} socios suspendidos por mora.`,
                            results: data
                          });
                          onAddNotification(
                            "⚡ CRON EJECUTADO CON ÉXITO",
                            `Se actualizaron ${data.updatedLoans} préstamos y se congeló a ${data.frozenUsers} deudores morosos.`,
                            "info"
                          );
                        } else {
                          setCronStatus({ loading: false, message: `Error en simulación: ${data.error}` });
                        }
                      } catch (err: any) {
                        setCronStatus({ loading: false, message: `Error de red: ${err.message}` });
                      }
                    }}
                    disabled={cronStatus?.loading}
                    className="px-3.5 py-1.5 bg-gradient-to-r from-rose-900/60 to-red-950/60 hover:brightness-110 border border-red-800 text-white font-mono text-[9px] font-extrabold uppercase rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-lg disabled:opacity-50"
                  >
                    ⚡ {cronStatus?.loading ? "Ejecutando..." : "Simular Cierre Diario (Cron Job)"}
                  </button>
                </div>
              </div>

              {cronStatus && (
                <div className={`p-3 border rounded-xl flex items-center justify-between text-[10px] ${cronStatus.results ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300" : "bg-rose-500/10 border-rose-500/20 text-rose-300"}`}>
                  <span className="font-mono">{cronStatus.message}</span>
                  <button onClick={() => setCronStatus(null)} className="text-zinc-400 hover:text-white font-bold">✕ Dismiss</button>
                </div>
              )}

              {/* LIST OVERDUE LOANS */}
              <div className="bg-[#0b0b0d] border border-zinc-900 rounded-3xl overflow-hidden shadow-2xl">
                <div className="p-4 border-b border-zinc-900 flex justify-between items-center">
                  <h4 className="text-xs font-black text-white uppercase flex items-center gap-2 font-bold">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                    Carpeta de Recuperación Activa ({loans.filter(l => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)).length} deudores)
                  </h4>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-zinc-950/80 text-[8.5px] font-black uppercase text-zinc-550 border-b border-zinc-900">
                        <th className="p-3 pl-4">Código / Socio</th>
                        <th className="p-3">Días de Mora</th>
                        <th className="p-3">Compromiso / Gestión</th>
                        <th className="p-3">Saldo Vencido (Monto Regular)</th>
                        <th className="p-3">Interés Moratorio Acumulado</th>
                        <th className="p-3 text-right pr-4">Canalización Inmediata</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/60">
                      {loans.filter(l => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-10 text-center text-[10px] text-zinc-500 font-mono">
                            ✅ No se reportan préstamos vencidos en cartera de préstamos.
                          </td>
                        </tr>
                      ) : (
                        loans.filter(l => l.status === "Atrasado" || (l.daysOverdue && l.daysOverdue > 0)).map((loan) => {
                          const client = users.find(u => u.id === loan.userId);
                          const clientName = client?.fullName || "Cliente Prestakash Wk";
                          const clientPhone = client?.phone || "";
                          const clientEmail = client?.email || "";
                          const clientDoc = client?.idDoc || client?.dni || "N/D";
                          
                          const overdueDays = loan.daysOverdue || 1;
                          
                          // Estimate current unpaid part
                          const unpaidInsts = (loan.schedule || []).filter((s:any) => s.status !== "Pagado");
                          const nextInstAmt = unpaidInsts[0]?.payment || loan.monthlyInstallment || 0;
                          
                          // Moratorio accrued: days * nextInstAmt * 0.95% flat per day
                          const morasAccrued = loan.penaltyFee || (overdueDays * nextInstAmt * 0.0095);
                          const currentTotalDebt = nextInstAmt + morasAccrued;
                          
                          // Generate dynamic tones for Whatsapp
                          let toneText = "";
                          let urgencyLabel = "";
                          let urgencyColor = "";
                          
                          if (overdueDays <= 3) {
                            urgencyLabel = "Amigable";
                            urgencyColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
                            toneText = `Hola ${clientName}, te saludamos de INVERSIONES GENERALES WK S.A.C. Te recordamos de manera amigable que tu cuota de ${loan.currency === "SOL" ? "S/." : "$"} ${nextInstAmt.toFixed(2)} venció hace ${overdueDays} días. El saldo actual con mora es ${loan.currency === "SOL" ? "S/." : "$"} ${currentTotalDebt.toFixed(2)}. Evita cargos adicionales pagando hoy. ¡Gracias!`;
                          } else if (overdueDays <= 14) {
                            urgencyLabel = "Firme";
                            urgencyColor = "text-amber-400 bg-amber-500/10 border-amber-500/20";
                            toneText = `Hola ${clientName}, INVERSIONES GENERALES WK S.A.C. le informa que su cuota con un saldo deudor acumulado de ${loan.currency === "SOL" ? "S/." : "$"} ${currentTotalDebt.toFixed(2)} cuenta con ${overdueDays} días de atraso. Su límite crediticio dinámico y calificación interna se encuentran temporalmente suspendidos. Por favor, regularice hoy mismo enviando su voucher.`;
                          } else {
                            urgencyLabel = "Legal / Severo";
                            urgencyColor = "text-rose-400 bg-rose-500/10 border-rose-500/20";
                            toneText = `URGENTE: ${clientName}, se le comunica que ante los ${overdueDays} días de mora e incumplimiento del Contrato de Mutuo Dinerario firmado digitalmente bajo DNI ${clientDoc} e IP registrada, INVERSIONES GENERALES WK S.A.C. iniciará acciones de recuperación extrajudicial / prejudicial. Saldo total adeudado: ${loan.currency === "SOL" ? "S/." : "$"} ${currentTotalDebt.toFixed(2)}. Regularice inmediatamente para evitar el reporte a centrales de riesgo e iniciación de fianza solidaria.`;
                          }

                          const encodedWA = encodeURIComponent(toneText);
                          const encodedMail = encodeURIComponent(toneText);

                          return (
                            <tr key={loan.id} className="hover:bg-zinc-900/30 text-[10px]">
                              <td className="p-3 pl-4">
                                <div className="font-bold text-white uppercase">{clientName}</div>
                                <div className="text-[7.5px] text-zinc-550 font-mono">DNI: {clientDoc} • ID: {loan.id}</div>
                              </td>
                              <td className="p-3">
                                <span className={`p-1 px-2.5 rounded-lg border font-black text-[9px] ${urgencyColor}`}>
                                  {overdueDays} días retrasados ({urgencyLabel})
                                </span>
                              </td>
                              <td className="p-3">
                                {loan.compromisoFecha ? (
                                  <div>
                                    <span className="text-teal-400 font-mono font-bold block text-[8px]">PROMESA: {loan.compromisoFecha}</span>
                                    <span className="text-zinc-450 truncate max-w-[125px] block text-[8.5px]">{loan.compromisoNota}</span>
                                  </div>
                                ) : (
                                  <span className="text-zinc-650 italic">Sin gestión</span>
                                )}
                              </td>
                              <td className="p-3 font-mono font-black text-white">
                                {loan.currency === "SOL" ? "S/. " : "$ "}
                                {nextInstAmt.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </td>
                              <td className="p-3 font-mono text-rose-400 font-bold">
                                {loan.currency === "SOL" ? "S/. " : "$ "}
                                {morasAccrued.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </td>
                              <td className="p-3 text-right pr-4 space-x-1.5 whitespace-nowrap">
                                <button
                                  onClick={() => {
                                    setActiveCallLoan(loan);
                                    setCompromisoFecha(loan.compromisoFecha || "");
                                    setCompromisoNota(loan.compromisoNota || "");
                                  }}
                                  className="py-1 px-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded text-[8.5px] uppercase font-black transition-all cursor-pointer inline-flex items-center gap-1 font-bold"
                                >
                                  📞 Llamada Script
                                </button>
                                <a
                                  href={`mailto:${clientEmail}?subject=NOTIFICACION CONCILIACION PRESTAKASH - IDP: ${loan.id}&body=${encodedMail}`}
                                  className="py-1 px-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-805 text-zinc-300 rounded text-[8.5px] uppercase font-black transition-all cursor-pointer inline-flex items-center gap-1 font-bold"
                                >
                                  ✉️ Correo
                                </a>
                                <a
                                  href={`https://wa.me/${clientPhone}?text=${encodedWA}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="py-1 px-2.5 bg-rose-950/20 hover:bg-rose-900/30 border border-rose-500/20 text-rose-400 rounded text-[8.5px] uppercase font-black transition-all cursor-pointer inline-flex items-center gap-1 font-bold"
                                >
                                  💬 WhatsApp
                                </a>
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
          )}



          {/* ========= INVESTMENTS PORTAL RECONCILIATION ========= */}
          {adminTab === "investments" && (
            <div className="space-y-4 animate-fade-in font-sans text-left">
              <div className="flex justify-between items-center border-b border-zinc-850 pb-3">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    📥 Conciliación de Inyecciones e Inversiones Recibidas
                  </h3>
                  <p className="text-[10px] text-zinc-550">Auditoría obligatoria de depósitos y asignación de capital en bóvedas.</p>
                </div>
                <span className="text-[10px] font-mono font-black uppercase text-lime-400 bg-lime-500/10 border border-lime-500/20 px-2.5 py-1 rounded-full">
                  {investments.length} Registros Totales
                </span>
              </div>

              {/* Grid layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Left side: List of pending investments */}
                <div className="lg:col-span-8 space-y-4">
                  <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-3xl space-y-3">
                    <span className="text-[9.5px] font-black uppercase tracking-wider text-amber-500 block">
                      ⏳ Solicitudes de Inversión Pendientes de Conciliación
                    </span>

                    {investments.filter(i => i.status === 'pending_approval' || i.status === 'pending').length === 0 ? (
                      <div className="py-12 border border-dashed border-zinc-850 rounded-2xl text-center text-zinc-500 text-xs">
                        No hay inyecciones de inversiones pendientes de verificación bancaria.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {investments.filter(i => i.status === 'pending_approval' || i.status === 'pending').map((inv) => {
                          const matchingCajas = cajas.filter(c => c.currency === inv.currency && c.status !== 'Eliminada');
                          
                          // Corrected values fall back to reported if not yet edited by hand
                          const editedAmount = adminInvestAmounts[inv.id] !== undefined ? adminInvestAmounts[inv.id] : inv.amount.toString();
                          const editedOpNum = adminInvestOps[inv.id] !== undefined ? adminInvestOps[inv.id] : (inv.opNum || '');
                          const editedBank = adminInvestBanks[inv.id] !== undefined ? adminInvestBanks[inv.id] : (inv.bank || 'BCP');
                          const rejectReason = adminInvestRejections[inv.id] || '';

                          return (
                            <div key={inv.id} className="p-4 bg-[#0b0b0d] border border-zinc-904 border-zinc-800 rounded-2xl flex flex-col gap-4">
                              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b border-white/5 pb-2">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-zinc-150 text-xs font-black">{inv.id}</span>
                                    <span className="text-[7.5px] bg-amber-500/10 border border-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded font-black font-sans tracking-wide uppercase">
                                      PENDIENTE VERIFICACIÓN
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const uObj = users.find((u) => u.id === inv.userId);
                                        setViewingTicketUser(uObj || { fullName: inv.clientName || "Inversionista WK", email: inv.clientEmail || "", id: inv.userId });
                                        setViewingInvestmentRequestTicket(inv);
                                      }}
                                      className="py-0.5 px-1.5 bg-zinc-900 hover:bg-zinc-800 border border-teal-500/25 text-teal-400 font-bold uppercase text-[7.5px] rounded transition-all cursor-pointer ml-auto"
                                    >
                                      📄 Expediente / Contrato
                                    </button>
                                  </div>
                                  <div className="text-[10px] text-zinc-300 font-sans">
                                    Socio/Cliente: <strong className="text-white">{inv.clientName}</strong> ({inv.clientEmail})
                                  </div>
                                  <span className="text-[8px] text-zinc-550 block font-mono">
                                    Fecha de Solicitud: {inv.dateCreated} | Lock-up: {inv.termMonths || 12} meses
                                  </span>
                                </div>

                                <div className="text-right">
                                  <span className="text-[8.5px] text-zinc-500 uppercase block">Capital Declarado</span>
                                  <span className="text-sm text-lime-400 font-mono font-black block">
                                    {formatCurrency(inv.amount, inv.currency || 'SOL')}
                                  </span>
                                </div>
                              </div>

                              {/* Voucher / Image thumbnail section inside investment card */}
                              {inv.voucherUrl && (() => {
                                const displayVoucher = 
                                  inv.voucherUrl === "uploaded_voucher_ocr_simulated.png" || 
                                  (!inv.voucherUrl.startsWith("data:") && !inv.voucherUrl.startsWith("http"))
                                    ? "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=500&auto=format&fit=crop&q=60"
                                    : inv.voucherUrl;
                                return (
                                  <div className="bg-[#0b0b0d] p-2.5 rounded-xl border border-white/5 flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden flex items-center justify-center cursor-pointer hover:border-amber-500">
                                      <img
                                        src={displayVoucher}
                                        className="w-full h-full object-cover"
                                        alt="ReciboInversión"
                                        onClick={() => {
                                          setSelectedUserDoc({
                                            title: "Recibo de Inversión de " + inv.clientName,
                                            image: displayVoucher,
                                            user: { fullName: inv.clientName, dni: "N/A" },
                                          });
                                          setLightboxImage(displayVoucher);
                                          setLightboxZoom(1.2);
                                          setLightboxRotation(0);
                                        }}
                                      />
                                    </div>
                                    <div className="text-[9.5px]">
                                      <span className="text-zinc-500 block uppercase font-bold text-[8px]">Comprobante de Pago Subido</span>
                                      <span className="text-zinc-300 font-mono block mt-0.5 text-[8.5px]">Haga click en el cuadro para ampliar y auditar firmas/sellos.</span>
                                      {inv.voucherUrl === "uploaded_voucher_ocr_simulated.png" && (
                                        <span className="text-[7.5px] text-teal-400 block mt-0.5 font-mono">📸 Demostración OCR: uploaded_voucher_ocr_simulated.png</span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}

                              {/* Datos reportados por el cliente */}
                              <div className="bg-[#121215] border border-white/5 p-3 rounded-xl text-[9px] space-y-1 font-sans">
                                <span className="text-zinc-500 uppercase font-black text-[8px] tracking-wider block mb-1">
                                  📋 Datos Declarados por el Socio en el Portal:
                                </span>
                                <div className="grid grid-cols-3 gap-2 text-zinc-300">
                                  <div>
                                    <span className="text-zinc-500 block uppercase text-[7.5px]">Monto Declarado:</span>
                                    <strong className="font-mono text-[10px] text-lime-400">
                                      {formatCurrency(Number(inv.amount || 0), inv.currency || "SOL")}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="text-zinc-500 block uppercase text-[7.5px]">Banco de Origen:</span>
                                    <strong className="font-sans text-[10px] text-white uppercase">
                                      {inv.bank || 'BCP'}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="text-zinc-500 block uppercase text-[7.5px]">N° de Operación:</span>
                                    <strong className="font-mono text-[10px] text-amber-400">
                                      {inv.opNum || 'No registrado'}
                                    </strong>
                                  </div>
                                </div>
                              </div>

                              {/* Manual Input Fields for Admin Verification (Override / Confirmation) */}
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-zinc-950/60 p-3 rounded-xl border border-white/5">
                                <div className="space-y-1">
                                  <label className="text-[8px] font-black uppercase text-[#a3e635] block">Monto Real Conciliado ({inv.currency})</label>
                                  <input 
                                    type="text"
                                    value={editedAmount}
                                    onChange={(e) => setAdminInvestAmounts({ ...adminInvestAmounts, [inv.id]: e.target.value.replace(/[^0-9.]/g, '') })}
                                    className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono"
                                    placeholder="Ingrese monto real recibido"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[8px] font-black uppercase text-[#a3e635] block">Nº Operación Bancaria Real</label>
                                  <input 
                                    type="text"
                                    value={editedOpNum}
                                    onChange={(e) => setAdminInvestOps({ ...adminInvestOps, [inv.id]: e.target.value })}
                                    className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono"
                                    placeholder="N° de operación física"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[8px] font-black uppercase text-[#a3e635] block">Banco Recibidor Conciliado</label>
                                  <select
                                    value={editedBank}
                                    onChange={(e) => setAdminInvestBanks({ ...adminInvestBanks, [inv.id]: e.target.value })}
                                    className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1 text-xs text-white font-sans"
                                  >
                                    <option value="BCP">BCP - Banco de Crédito</option>
                                    <option value="Interbank">Interbank</option>
                                    <option value="BBVA">BBVA Continental</option>
                                    <option value="Scotiabank">Scotiabank</option>
                                    <option value="Banco de la Nación">Banco de la Nación</option>
                                    <option value="Yape">Yape / Plin</option>
                                  </select>
                                </div>
                              </div>

                              {/* Rejection / Reason row */}
                              <div className="flex flex-col gap-1 text-left">
                                <label className="text-[8px] font-black uppercase text-zinc-400 block">Sustento si decide Rechazar Solicitud:</label>
                                <input 
                                  type="text"
                                  value={rejectReason}
                                  onChange={(e) => setAdminInvestRejections({ ...adminInvestRejections, [inv.id]: e.target.value })}
                                  placeholder="Ej: Operación inexistente en extractos bancarios. Proveer nuevo voucher."
                                  className="w-full bg-zinc-950 border border-white/5 rounded-lg px-2.5 py-1 text-[10px] text-zinc-200 placeholder-zinc-700"
                                />
                              </div>

                              {/* Actions footer */}
                              <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 border-t border-white/5 pt-3">
                                {/* Caja allocation selector */}
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                  <span className="text-[8.5px] font-black uppercase text-zinc-400 self-center">Destinar Inyección a:</span>
                                  <select
                                    onChange={(e) => setSelectedAllocationCajaId(e.target.value)}
                                    value={selectedAllocationCajaId}
                                    className="bg-zinc-950 text-zinc-200 border border-white/10 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-lime-400 font-sans"
                                  >
                                    <option value="">Seleccionar Caja...</option>
                                    {matchingCajas.map(c => (
                                      <option key={c.id} value={c.id}>
                                        {c.name} (Saldo: {c.currency === 'SOL' ? 'S/.' : '$'} {c.balance.toLocaleString()})
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="flex items-center gap-2 self-end">
                                  {/* Rejected action */}
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const failMsg = rejectReason.trim() || "No se pudo validar el depósito bancario.";
                                      if (confirm(`¿Está seguro de RECHAZAR la inversión ${inv.id}? El cliente verá la denegación en tiempo real.`)) {
                                        try {
                                          await updateDoc(doc(db, "investments", inv.id), {
                                            status: "Rechazada",
                                            rejectionReason: failMsg,
                                            dateRejected: new Date().toLocaleDateString("es-PE")
                                          });

                                          const logId = `log-rej-${Date.now()}`;
                                          await setDoc(doc(db, "financial_logs", logId), {
                                            id: logId,
                                            action: "INVERSION_RECHAZADA",
                                            user: "Admin",
                                            details: `Inversión ${inv.id} rechazada por inconsistencia en depósito: ${failMsg}`,
                                            timestamp: Date.now()
                                          });

                                          await setDoc(doc(db, "notifications", `not-rej-${Date.now()}`), {
                                            id: `not-rej-${Date.now()}`,
                                            userId: inv.userId,
                                            title: "❌ Inyección de Inversión Denegada",
                                            body: `Su solicitud de inversión ${inv.id} por ${inv.currency === 'SOL' ? 'S/. ' : '$ '}${inv.amount.toLocaleString()} ha sido rechazada debido a: ${failMsg}. Por favor, verifique sus extractos.`,
                                            type: "alerta",
                                            read: false,
                                            createdAt: new Date().toISOString()
                                          });

                                          alert("Inversión rechazada y enviada al historial del cliente.");
                                          // Clear inputs
                                          setAdminInvestRejections({ ...adminInvestRejections, [inv.id]: '' });
                                        } catch (err) {
                                          console.error("Error rejecting investment:", err);
                                          alert("Ocurrió un error.");
                                        }
                                      }
                                    }}
                                    className="py-1.5 px-3 bg-red-950/40 hover:bg-red-900/40 text-red-400 border border-red-500/20 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                                  >
                                    Rechazar Inversión
                                  </button>

                                  {/* Verify and approve */}
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!selectedAllocationCajaId) {
                                        alert("Por favor seleccione a qué caja o bóveda ingresará la inyección de este capital.");
                                        return;
                                      }
                                      if (!editedAmount || Number(editedAmount) <= 0) {
                                        alert("Por favor ingrese un monto real transferido superior a cero.");
                                        return;
                                      }
                                      if (!editedOpNum.trim()) {
                                        alert("Por favor registre el número de operación bancario correcto conciliado.");
                                        return;
                                      }

                                      const matchingCaja = cajas.find(c => c.id === selectedAllocationCajaId);
                                      if (!matchingCaja) return;

                                      const realVal = Number(editedAmount);

                                      if (confirm(`¿Confirmó el abono REAL de ${inv.currency} ${realVal.toLocaleString()} en la cuenta corporativa? La caja ${matchingCaja.name} se incrementará libremente.`)) {
                                        try {
                                          await updateDoc(doc(db, "investments", inv.id), {
                                            status: "Activo",
                                            amount: realVal, // Override with manually input amount
                                            opNum: editedOpNum, // Override with manual operation code
                                            bank: editedBank, // Override with manual bank selection
                                            dateVerified: new Date().toLocaleDateString("es-PE")
                                          });

                                          const newBal = Number(matchingCaja.balance || 0) + realVal;
                                          await updateDoc(doc(db, "cajas", matchingCaja.id), {
                                            balance: newBal
                                          });

                                          const movId = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                                          await setDoc(doc(db, "caja_movimientos", movId), {
                                            id: movId,
                                            cajaId: matchingCaja.id,
                                            cajaName: matchingCaja.name,
                                            type: "ingreso", 
                                            amount: realVal,
                                            currency: inv.currency,
                                            concept: `Inyección de capital por Inversión ${inv.id} (${inv.clientName})`,
                                            reference: `Op: ${editedOpNum} Bco: ${editedBank}`,
                                            timestamp: Date.now(),
                                            date: new Date().toLocaleDateString("es-PE") + " " + new Date().toLocaleTimeString("es-PE", { hour: '2-digit', minute: '2-digit' })
                                          });

                                          const logId = `log-${Date.now()}`;
                                          await setDoc(doc(db, "financial_logs", logId), {
                                            id: logId,
                                            action: "INVERSION_APROBADA",
                                            user: "Admin",
                                            details: `Inversión ${inv.id} aprobada por monto corregido de ${inv.currency} ${realVal} ingresada a caja ${matchingCaja.name} (Op: ${editedOpNum})`,
                                            timestamp: Date.now()
                                          });

                                          await setDoc(doc(db, "notifications", `not-${Date.now()}`), {
                                            id: `not-${Date.now()}`,
                                            userId: inv.userId,
                                            title: "📈 ¡Inversión Verificada y Activa!",
                                            body: `Su inversión de capital ${inv.id} por ${inv.currency === 'SOL' ? 'S/. ' : '$ '}${realVal.toLocaleString()} ha sido validada en nuestro banco reconciliador (${editedBank} - Op: ${editedOpNum}). Ha comenzado a devengar tasas de interés.`,
                                            type: "felicitacion",
                                            read: false,
                                            createdAt: new Date().toISOString()
                                          });

                                          alert("¡Inversión reconciliada con éxito! La Caja fue incrementada con los valores reales ingresados.");
                                          setSelectedAllocationCajaId('');
                                        } catch (err) {
                                          console.error("Error confirming investment deposit:", err);
                                          alert("Error al reconciliar el depósito.");
                                        }
                                      }
                                    }}
                                    className="py-1.5 px-3.5 bg-lime-400 hover:bg-lime-300 text-zinc-950 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-lime-500/10"
                                  >
                                    Aprobar y Activar Inversión
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right side: Active/Reconciled investments general visual list */}
                <div className="lg:col-span-4 p-4 bg-zinc-950 border border-zinc-900 rounded-3xl space-y-3.5 text-left">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-lime-400 block">
                    📈 Portafolio de Inversiones Activas del Sistema
                  </span>

                  <div className="space-y-3 max-h-[350px] overflow-y-auto pr-0.5 scrollbar-hidden">
                    {investments.filter(i => i.status === 'Activo' || i.status === 'Active').length === 0 ? (
                      <p className="text-[10px] text-zinc-500 text-center py-6 border border-dashed border-zinc-850 rounded-2xl font-sans">
                        No hay carteras registradas o activas por el momento.
                      </p>
                    ) : (
                      investments.filter(i => i.status === 'Activo' || i.status === 'Active').map((inv) => (
                        <div key={inv.id} className="p-3 bg-[#0b0b0d] border border-zinc-900 rounded-xl space-y-1 font-sans">
                          <div className="flex justify-between items-center text-[10px]">
                            <strong className="text-zinc-200">{inv.id}</strong>
                            <span className="text-[8.5px] font-mono text-lime-400 bg-lime-500/10 px-1 rounded font-bold">ACTIVO</span>
                          </div>
                          <div className="text-[9px] text-zinc-400 block truncate font-sans">
                            Inversionista: {inv.clientName}
                          </div>
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-zinc-550 font-sans">Monto:</span>
                            <span className="font-mono font-bold text-white">
                              {formatCurrency(inv.amount || 0, inv.currency || 'SOL')}
                            </span>
                          </div>
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-zinc-550 font-sans">TEM:</span>
                            <span className="font-mono text-lime-400 font-bold">{(inv.rate || 0).toFixed(2)}%</span>
                          </div>
                          <div className="pt-1.5 flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                const uObj = users.find((u) => u.id === inv.userId);
                                setViewingTicketUser(uObj || { fullName: inv.clientName || "Inversionista WK", email: inv.clientEmail || "", id: inv.userId });
                                setViewingInvestmentRequestTicket(inv);
                              }}
                              className="py-0.5 px-1.5 bg-zinc-900 hover:bg-zinc-800 border border-teal-500/25 text-teal-400 font-bold uppercase text-[7.5px] rounded transition-all cursor-pointer block text-center"
                            >
                              📄 Ver Expediente
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========= OUTGOING WITHDRAWALS PORTAL AUDITING ========= */}
          {adminTab === "withdrawals" && (
            <div className="space-y-4 animate-fade-in font-sans text-left">
              <div className="flex justify-between items-center border-b border-zinc-850 pb-3">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    📤 Registro y Egreso de Órdenes de Retiro
                  </h3>
                  <p className="text-[10px] text-zinc-550">Auditoría obligatoria de retiros de rentabilidad o autoliquidación con selección explícita de caja e imputación bancaria.</p>
                </div>
                <span className="text-[10px] font-mono font-black uppercase text-red-400 bg-red-500/10 border border-red-500/20 px-2.5 py-1 rounded-full">
                  {withdrawalRequests.filter(w => w.status === 'pending').length} Pendientes
                </span>
              </div>

              {/* Grid or table view of requests */}
              <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-3xl space-y-3.5">
                <span className="text-[9.5px] font-black uppercase tracking-wider text-rose-400 block">
                  🚨 Solicitudes de Egreso en Cartera
                </span>

                {withdrawalRequests.length === 0 ? (
                  <div className="py-12 text-center text-zinc-500 font-sans text-xs border border-dashed border-zinc-850 rounded-2xl">
                    No existen solicitudes de egreso o retiros registradas por el momento.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {withdrawalRequests.map((req) => {
                      const matchingCajas = cajas.filter(c => c.currency === req.currency && c.status !== 'Eliminada');

                      return (
                        <div key={req.id} className="p-4 bg-[#0a0a0c] border border-zinc-900 rounded-2xl flex flex-col xl:flex-row justify-between gap-4 items-start xl:items-center animate-fade-in">
                          <div className="space-y-1.5 font-sans flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-[#f43f5e] text-xs">{req.id}</span>
                              <span className={`text-[8.5px] px-1.5 py-0.5 rounded font-black font-sans uppercase ${
                                req.status === 'pending' 
                                  ? 'bg-amber-500/15 border border-amber-500/20 text-amber-400' 
                                  : 'bg-emerald-500/15 border border-emerald-500/20 text-emerald-400'
                              }`}>
                                {req.status === 'pending' ? 'PENDIENTE DE CRUCES' : 'LIQUIDADO EXTEMPORÁNEO'}
                              </span>
                              <span className="text-[8px] bg-zinc-800 border border-zinc-700 text-zinc-300 px-1.5 py-0.5 rounded font-black font-sans uppercase">
                                {req.type === 'interest' ? 'RETIRO DE INTERÉS' : 'AUTOLIQUIDACIÓN CAP.'}
                              </span>
                            </div>

                            <div className="text-[10px] text-zinc-300">
                              Socio: <strong className="text-white">{req.clientName}</strong> ({req.clientEmail})
                            </div>

                            <div className="p-2.5 bg-zinc-950 rounded-xl border border-white/5 space-y-1">
                              <span className="text-[8.5px] font-extrabold text-zinc-400 block uppercase">Banco Destinatario de Cliente:</span>
                              <p className="text-[9.5px] text-zinc-300 font-mono">
                                🏦 <strong className="text-white">{req.bankDetails?.bankName || 'Banco Desconocido'}</strong> | Cuenta: {req.bankDetails?.accountNumber || '-'} | CCI: {req.bankDetails?.cci || '-'}
                              </p>
                              <span className="text-[8px] text-zinc-550 block font-sans">Alias Cuenta: "{req.bankDetails?.alias || '-'}"</span>
                            </div>

                            {req.type === 'capital' && (
                              <div className="text-[9px] text-rose-400 leading-normal bg-rose-950/10 border border-rose-500/10 p-2 rounded-xl">
                                ⚠️ <strong>Incidencia Administrativa:</strong> Retiro preventivo con deducción. Capital inicial: {req.currency === 'SOL' ? 'S/. ' : '$ '}{req.amount.toLocaleString()} | Penalidad 2.5%: {req.currency === 'SOL' ? 'S/. ' : '$ '}{req.penalty.toFixed(2)} | Liquidado Neto: <strong>{req.currency === 'SOL' ? 'S/. ' : '$ '}{req.netPayout.toFixed(2)}</strong>.
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col md:items-end gap-2.5 w-full xl:w-auto font-sans justify-end md:text-right">
                            <div className="md:text-right">
                              <span className="text-[10px] text-zinc-550 block">Monto Solicitado de Retorno</span>
                              <span className="text-sm font-black text-[#fda4af] font-mono">
                                {req.currency === 'SOL' ? 'S/. ' : '$ '}
                                {(req.type === 'interest' ? req.amount : req.netPayout).toLocaleString()}
                              </span>
                            </div>

                            {req.status === 'pending' ? (
                              <div className="space-y-3 w-full md:w-80 p-3 bg-zinc-950 border border-zinc-900 rounded-2xl text-left">
                                <span className="text-[9px] font-black uppercase text-zinc-400 block">Formulario de Imputación de Caja:</span>
                                
                                <div className="space-y-1">
                                  <label className="text-[8.5px] text-zinc-500 block uppercase">1. Caja Origen de Fondos:</label>
                                  <select
                                    onChange={(e) => setSelectedPayoutCajaId(e.target.value)}
                                    className="w-full bg-zinc-900 text-zinc-200 border border-white/5 rounded-lg px-2.5 py-1 text-[10px] focus:outline-none focus:border-red-400 font-sans"
                                    defaultValue=""
                                  >
                                    <option value="">Seleccione Caja...</option>
                                    {matchingCajas.map(c => (
                                      <option key={c.id} value={c.id}>
                                        {c.name} (Saldo: {c.currency === 'SOL' ? 'S/.' : '$'} {c.balance.toLocaleString()})
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <div className="space-y-1">
                                    <label className="text-[8.5px] text-zinc-500 block uppercase">2. Banco Emisor:</label>
                                    <select
                                      value={withdrawalPayoutBank}
                                      onChange={(e) => setWithdrawalPayoutBank(e.target.value)}
                                      className="w-full bg-zinc-900 text-zinc-350 border border-white/5 rounded-lg px-2.5 py-1 text-[10px] focus:outline-none focus:border-red-400 font-sans"
                                    >
                                      <option value="BCP">BCP Corporativa</option>
                                      <option value="BBVA">BBVA Corporativo</option>
                                      <option value="Interbank">Interbank Principal</option>
                                      <option value="Scotiabank">Scotiabank</option>
                                    </select>
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-[8.5px] text-zinc-500 block uppercase">3. N° Op. Outflow:</label>
                                    <input
                                      type="text"
                                      placeholder="Ej. OP-9243"
                                      value={withdrawalPayoutOpNum}
                                      onChange={(e) => setWithdrawalPayoutOpNum(e.target.value)}
                                      className="w-full bg-zinc-900 text-zinc-250 border border-white/5 rounded-lg px-2.5 py-1 text-[10.5px] focus:outline-none focus:border-red-400 font-mono"
                                    />
                                  </div>
                                </div>

                                <div className="flex gap-2 pt-2 border-t border-white/5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (confirm("¿Seguro que desea rechazar este retiro por inconsistencias biométricas o de documentación?")) {
                                        try {
                                          await updateDoc(doc(db, "withdrawal_requests", req.id), {
                                            status: "rejected"
                                          });
                                          alert("Retiro rechazado. Notificación enviada al socio.");
                                        } catch (e) {
                                          console.error("Error rejecting withdrawal:", e);
                                        }
                                      }
                                    }}
                                    className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-850 hover:text-red-400 rounded-lg text-[9px] uppercase font-black tracking-wider transition-all cursor-pointer"
                                  >
                                    Rechazar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!selectedPayoutCajaId) {
                                        alert("Debe elegir la caja de donde se va a debitar y pagar el dinero del retiro.");
                                        return;
                                      }
                                      if (!withdrawalPayoutOpNum.trim()) {
                                        alert("Debe consignar el código u operación bancaria real del reembolso.");
                                        return;
                                      }

                                      const matchingCaja = cajas.find(c => c.id === selectedPayoutCajaId);
                                      if (!matchingCaja) return;

                                      const payoutValue = Number(req.type === 'interest' ? req.amount : req.netPayout);

                                      if (Number(matchingCaja.balance || 0) < payoutValue) {
                                        alert(`Insuficiente liquidez de caja: Caja ${matchingCaja.name} cuenta con ${matchingCaja.currency === 'SOL' ? 'S/.' : '$'} ${matchingCaja.balance.toLocaleString()}. No cubre el retiro por ${payoutValue.toLocaleString()}.`);
                                        return;
                                      }

                                      if (confirm(`¿Autoriza la emisión de egresos de caja por ${req.currency} ${payoutValue.toLocaleString()} de la ${matchingCaja.name}?`)) {
                                        try {
                                          // 1. Update withdrawal status to approved
                                          await updateDoc(doc(db, "withdrawal_requests", req.id), {
                                            status: "approved",
                                            disbursedCajaId: matchingCaja.id,
                                            disbursedCajaName: matchingCaja.name,
                                            disbursedOpNum: withdrawalPayoutOpNum,
                                            disbursedBank: withdrawalPayoutBank
                                          });

                                          // 2. Debit corresponding Caja balance
                                          const newBal = Number(matchingCaja.balance || 0) - payoutValue;
                                          await updateDoc(doc(db, "cajas", matchingCaja.id), {
                                            balance: newBal
                                          });

                                          // 3. Create debit caja_movimiento
                                          const movId = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                                          await setDoc(doc(db, "caja_movimientos", movId), {
                                            id: movId,
                                            cajaId: matchingCaja.id,
                                            cajaName: matchingCaja.name,
                                            type: "egreso", 
                                            amount: Number(payoutValue),
                                            currency: req.currency,
                                            concept: `Reembolso de ${req.type === 'interest' ? 'intereses fijos' : 'autoliquidación anticipada'} por inversión ${req.investmentId} (${req.clientName})`,
                                            reference: `Op: ${withdrawalPayoutOpNum} Bco: ${withdrawalPayoutBank}`,
                                            timestamp: Date.now(),
                                            date: new Date().toISOString()
                                          });

                                          // 4. Update core investment document (clear accrued interest if type is interest, mark terminated if capital)
                                          const investRef = doc(db, "investments", req.investmentId);
                                          if (req.type === 'interest') {
                                            await updateDoc(investRef, {
                                              accruedInterest: 0
                                            });
                                          } else {
                                            await updateDoc(investRef, {
                                              status: "Liquidado",
                                              accruedInterest: 0
                                            });
                                          }

                                          // 5. Save audit log
                                          const logId = `log-${Date.now()}`;
                                          await setDoc(doc(db, "financial_logs", logId), {
                                            id: logId,
                                            action: "EGRESO_WITHDRAWAL_APROBADO",
                                            user: "Admin",
                                            details: `Retiro ${req.id} de inversión ${req.investmentId} liquidado por ${req.currency} ${payoutValue} de la caja ${matchingCaja.name}`,
                                            timestamp: Date.now()
                                          });

                                          // 6. Notify user
                                          await setDoc(doc(db, "notifications", `not-${Date.now()}`), {
                                            id: `not-${Date.now()}`,
                                            userId: req.userId,
                                            title: "💸 ¡Desembolso de Retiro Procesado!",
                                            body: `Su orden de egreso ${req.id} por ${req.currency} ${payoutValue.toLocaleString()} ha sido emitida de la caja ${matchingCaja.name} con código de operación ${withdrawalPayoutOpNum}. Verifique saldo en su banco.`,
                                            type: "felicitacion",
                                            read: false,
                                            createdAt: new Date().toISOString()
                                          });

                                          alert("Orden de Egreso Financiero efectuada con éxito. Caja auditada.");
                                          setWithdrawalPayoutOpNum('');
                                          setSelectedPayoutCajaId('');
                                        } catch (err) {
                                          console.error("Error processing withdrawal order:", err);
                                          alert("Error al procesar el retiro.");
                                        }
                                      }
                                    }}
                                    className="flex-1 py-1.5 bg-red-500 hover:bg-rose-600 font-sans tracking-wide text-[10px] text-white font-black uppercase rounded-lg transition-all cursor-pointer"
                                  >
                                    Liberar Fondos
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="p-3 bg-zinc-950/80 border border-emerald-500/10 rounded-2xl w-full text-left font-sans space-y-1 text-[9.5px]">
                                <span className="text-[#a3e635] text-[10px] font-extrabold uppercase block font-sans">✓ EGRESO LIQUIDADO EXTRASISTEMAS</span>
                                <span className="text-zinc-400 block">Caja Débito: {req.disbursedCajaName || 'Bóveda Principal'}</span>
                                <span className="text-zinc-400 block">Op de Transferencia: {req.disbursedOpNum} ({req.disbursedBank})</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========= PROFILE CHANGE REQUESTS AUDITING PORTAL ========= */}
          {adminTab === "profile_requests" && (() => {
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

          {/* ========= END OF CUSTOM TABS ========= */}
        </>
      )}
        </main>
      </div>

      {/* 4. EXPANDED PREVIEW MODAL DETAIL */}
      <AnimatePresence>
        {selectedProfileUser && (
          <ValidatedClientProfileModal
            user={selectedProfileUser}
            loans={loans}
            investments={investments}
            onClose={() => setSelectedProfileUser(null)}
            onAddCollectorNote={handleAddCollectorNote}
            onUpdateLimits={handleUpdateLimits}
            onViewImage={(url) => setLightboxImage(url)}
            onAddCustomTag={handleAddCustomTag}
            onRemoveCustomTag={handleRemoveCustomTag}
            onUpdateDossier={handleUpdateDossierFields}
            cajas={cajas}
            onSendCounterOffer={handleSendCounterOffer}
            onUpdateLoanStatus={handleUpdateLoanStatus}
            onDisburseLoanWithCaja={async (loanId, cajaId, opNum, voucherUrl) => {
              const loan = loans.find(l => l.id === loanId);
              if (loan) {
                await handleDisburseLoanWithCaja(loan, cajaId, opNum, voucherUrl);
              }
            }}
            onApproveInvestment={handleApproveInvestment}
            onRejectInvestment={handleRejectInvestment}
          />
        )}

        {selectedUserDoc && (
          <div 
            onClick={() => {
              setSelectedUserDoc(null);
              setIsEditingDossier(false);
              setZoomLevel(1);
              setRotationAngle(0);
            }}
            className="fixed inset-0 bg-black/95 backdrop-blur-xl flex items-center justify-center z-50 p-4 overflow-y-auto cursor-pointer"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="bg-[#0c0c0e] border border-zinc-800 rounded-3xl p-6 max-w-4xl w-full shadow-2.5xl relative flex flex-col font-sans text-xs text-zinc-300 my-8 cursor-default"
            >
            <button
              onClick={() => {
                setSelectedUserDoc(null);
                setIsEditingDossier(false);
                setZoomLevel(1);
                setRotationAngle(0);
              }}
              className="absolute top-4 right-4 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-400 hover:text-white hover:border-zinc-700 transition font-mono text-[9px] uppercase tracking-wider cursor-pointer font-bold animate-pulse"
            >
              ✕ Cerrar Ficha
            </button>

            <div className="border-b border-zinc-850 pb-3 mb-5 text-left">
              <span className="text-[8px] font-black uppercase text-amber-500 tracking-widest block font-mono">
                FINTECH AUDITING ENGINE
              </span>
              <h3 className="text-base font-black text-white uppercase tracking-tight mt-0.5">
                💼 Expediente Consolidado •{" "}
                {selectedUserDoc.user?.fullName || selectedUserDoc.title}
              </h3>
            </div>

            {/* Main Split Interface */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Left Column: Biometrics, Identity Docs & Core Attachments (5 Cols) */}
              <div className="md:col-span-5 space-y-4">
                <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl">
                  <span className="text-[8.5px] font-black uppercase text-zinc-500 font-mono tracking-wider block mb-2.5">
                    📸 Inspección Visual de Documentación
                  </span>

                  {/* Embedded active document preview frame */}
                  <div
                    onClick={() => {
                      if (selectedUserDoc.image) {
                        setLightboxImage(selectedUserDoc.image);
                        setLightboxZoom(1.2);
                        setLightboxRotation(rotationAngle);
                      }
                    }}
                    className="h-56 w-full bg-black rounded-xl border border-zinc-850 flex items-center justify-center overflow-hidden mb-3.5 relative group cursor-zoom-in"
                    title="Haga click para ampliar en alta resolución"
                  >
                    {selectedUserDoc.image ? (
                      <>
                        <img
                          src={selectedUserDoc.image}
                          alt="Documento"
                          referrerPolicy="no-referrer"
                          style={{
                            transform: `scale(${zoomLevel}) rotate(${rotationAngle}deg)`,
                            transition: "transform 0.15s ease-out",
                          }}
                          className="max-w-full max-h-full object-contain group-hover:scale-105 transition-all"
                          id="modal-main-preview"
                        />
                        <div className="absolute bottom-2 right-2 bg-black/75 px-1.5 py-0.5 rounded border border-white/10 text-[7px] text-zinc-400 font-mono tracking-wide uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                          🔎 Ampliar en pantalla completa
                        </div>
                      </>
                    ) : (
                      <div className="text-center p-4">
                        <span className="text-zinc-650 block text-[26px]">
                          📂
                        </span>
                        <span className="text-[8.5px] text-zinc-550 block mt-2 font-mono uppercase">
                          Sin Archivo Visual Cargado
                        </span>
                      </div>
                    )}
                  </div>

                  {/* High Precision Zoom and rotation toolbars */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-1 mb-3.5 animate-fade-in text-center">
                    <button
                      onClick={() =>
                        setZoomLevel((prev) => Math.min(4, prev + 0.25))
                      }
                      className="py-1 px-1.5 bg-zinc-900 hover:bg-zinc-850 hover:text-white border border-zinc-100/10 text-zinc-400 font-mono text-[8.5px] rounded-lg cursor-pointer transition text-center font-bold"
                    >
                      🔎 Zoom +
                    </button>
                    <button
                      onClick={() =>
                        setZoomLevel((prev) => Math.max(0.5, prev - 0.25))
                      }
                      className="py-1 px-1.5 bg-zinc-900 hover:bg-zinc-850 hover:text-white border border-zinc-151/10 text-zinc-400 font-mono text-[8.5px] rounded-lg cursor-pointer transition text-center font-bold"
                    >
                      🔎 Zoom -
                    </button>
                    <button
                      onClick={() => {
                        setZoomLevel(1);
                        setRotationAngle(0);
                      }}
                      className="py-1 px-1.5 bg-zinc-900 hover:bg-zinc-850 hover:text-white border border-zinc-152/10 text-zinc-400 font-mono text-[8.5px] rounded-lg cursor-pointer transition text-center font-bold"
                    >
                      [ normal ]
                    </button>
                    <button
                      onClick={() =>
                        setRotationAngle((prev) => (prev + 90) % 360)
                      }
                      className="py-1 px-1.5 bg-zinc-900 hover:bg-zinc-850 hover:text-white border border-zinc-153/10 text-zinc-400 font-mono text-[8.5px] rounded-lg cursor-pointer transition text-center font-bold"
                    >
                      🔄 Rotar
                    </button>
                  </div>

                  {/* Thumbnail Selector Grid */}
                  <div className="grid grid-cols-4 gap-1.5">
                    <div>
                      <span className="text-[7px] text-zinc-550 block font-mono text-center uppercase truncate">
                        Selfie
                      </span>
                      <button
                        onClick={() => {
                          if (selectedUserDoc.user?.documents?.selfie) {
                            setSelectedUserDoc({
                              ...selectedUserDoc,
                              image: selectedUserDoc.user.documents.selfie,
                            });
                          }
                        }}
                        disabled={!selectedUserDoc.user?.documents?.selfie}
                        className={`w-full aspect-square rounded-lg border flex items-center justify-center overflow-hidden transition-all bg-black cursor-pointer uppercase font-mono text-[7px] ${
                          selectedUserDoc.user?.documents?.selfie
                            ? "border-amber-500/30 hover:border-amber-400 border-amber-500"
                            : "border-zinc-900 opacity-30 cursor-not-allowed"
                        }`}
                      >
                        {selectedUserDoc.user?.documents?.selfie ? (
                          <img
                            src={selectedUserDoc.user.documents.selfie}
                            alt="thumbselfie"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          "OFF"
                        )}
                      </button>
                    </div>

                    <div>
                      <span className="text-[7px] text-zinc-550 block font-mono text-center uppercase truncate">
                        DNI Anv
                      </span>
                      <button
                        onClick={() => {
                          if (selectedUserDoc.user?.documents?.dniFront) {
                            setSelectedUserDoc({
                              ...selectedUserDoc,
                              image: selectedUserDoc.user.documents.dniFront,
                            });
                          }
                        }}
                        disabled={!selectedUserDoc.user?.documents?.dniFront}
                        className={`w-full aspect-square rounded-lg border flex items-center justify-center overflow-hidden transition-all bg-black cursor-pointer uppercase font-mono text-[7px] ${
                          selectedUserDoc.user?.documents?.dniFront
                            ? "border-amber-500/30 hover:border-amber-400 border-amber-500"
                            : "border-zinc-900 opacity-30 cursor-not-allowed"
                        }`}
                      >
                        {selectedUserDoc.user?.documents?.dniFront ? (
                          <img
                            src={selectedUserDoc.user.documents.dniFront}
                            alt="thumbdnifront"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          "OFF"
                        )}
                      </button>
                    </div>

                    <div>
                      <span className="text-[7px] text-zinc-550 block font-mono text-center uppercase truncate">
                        DNI Rev
                      </span>
                      <button
                        onClick={() => {
                          if (selectedUserDoc.user?.documents?.dniBack) {
                            setSelectedUserDoc({
                              ...selectedUserDoc,
                              image: selectedUserDoc.user.documents.dniBack,
                            });
                          }
                        }}
                        disabled={!selectedUserDoc.user?.documents?.dniBack}
                        className={`w-full aspect-square rounded-lg border flex items-center justify-center overflow-hidden transition-all bg-black cursor-pointer uppercase font-mono text-[7px] ${
                          selectedUserDoc.user?.documents?.dniBack
                            ? "border-amber-500/30 hover:border-amber-400 border-amber-500"
                            : "border-zinc-900 opacity-30 cursor-not-allowed"
                        }`}
                      >
                        {selectedUserDoc.user?.documents?.dniBack ? (
                          <img
                            src={selectedUserDoc.user.documents.dniBack}
                            alt="thumbdniback"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          "OFF"
                        )}
                      </button>
                    </div>

                    <div>
                      <span className="text-[7px] text-zinc-550 block font-mono text-center uppercase truncate">
                        Servicio
                      </span>
                      <button
                        onClick={() => {
                          if (selectedUserDoc.user?.documents?.utilityBill) {
                            setSelectedUserDoc({
                              ...selectedUserDoc,
                              image: selectedUserDoc.user.documents.utilityBill,
                            });
                          }
                        }}
                        disabled={!selectedUserDoc.user?.documents?.utilityBill}
                        className={`w-full aspect-square rounded-lg border flex items-center justify-center overflow-hidden transition-all bg-black cursor-pointer uppercase font-mono text-[7px] ${
                          selectedUserDoc.user?.documents?.utilityBill
                            ? "border-amber-500/30 hover:border-amber-400 border-amber-500"
                            : "border-zinc-900 opacity-30 cursor-not-allowed"
                        }`}
                      >
                        {selectedUserDoc.user?.documents?.utilityBill ? (
                          <img
                            src={selectedUserDoc.user.documents.utilityBill}
                            alt="thumbservice"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          "OFF"
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-zinc-950/40 border border-zinc-900 rounded-xl space-y-1.5 text-left">
                  <span className="text-[7.5px] font-black uppercase text-zinc-500 block font-mono">
                    Canales de Contacto Directo:
                  </span>
                  <div className="flex gap-2">
                    <a
                      href={`https://api.whatsapp.com/send?phone=${selectedUserDoc.user?.phone?.replace(/\+/g, "").replace(/\s+/g, "").replace(/-/g, "") || ""}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 py-1 px-1.5 bg-emerald-550/10 hover:bg-emerald-550/20 border border-emerald-500/20 rounded-lg text-emerald-400 font-bold font-mono text-[9px] text-center block cursor-pointer transition-colors"
                    >
                      💬 WhatsApp
                    </a>
                    <a
                      href={`mailto:${selectedUserDoc.user?.email || ""}`}
                      className="flex-1 py-1 px-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 rounded-lg text-amber-400 font-bold font-mono text-[9px] text-center block cursor-pointer transition-colors"
                    >
                      ✉️ Enviar Correo
                    </a>
                  </div>
                </div>
              </div>

              {/* Right Column: Complete Socio / Client Dossier Data Split (7 Cols) */}
              <div className="md:col-span-7 space-y-4 text-left">
                {/* Dynamic Mode Header with Edit Action buttons */}
                {!isEditingDossier ? (
                  <div className="flex justify-between items-center bg-zinc-950/80 border border-zinc-900 p-3 rounded-2xl">
                    <div>
                      <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest block font-mono">
                        🔍 EXPEDIENTE DIGITAL
                      </span>
                      <span className="text-[8.5px] text-zinc-500">
                        Inspeccione datos registrados del socio
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        const u = selectedUserDoc?.user;
                        if (u) {
                          setEditDossierForm({
                            fullName: u.fullName || "",
                            dni: u.dni || "",
                            phone: u.phone || "",
                            academicDegree: u.academic?.degreeLevel || "Profesional",
                            careerName: u.academic?.careerName || "",
                            institution: u.academic?.institution || "",
                            academicStatus: u.academic?.status || "",
                            maritalStatus: u.family?.maritalStatus || "Soltero(a)",
                            dependentsCount: u.family?.dependentsCount || 0,
                            spouseFullName: u.family?.spouseFullName || "",
                            spouseDni: u.family?.spouseDni || "",
                            spouseWorkplace: u.family?.spouseWorkplace || "",
                            spouseMonthlyIncome: u.family?.spouseMonthlyIncome || 0,
                            monthlyIncome: u.economic?.monthlyIncome || 0,
                            additionalIncome: u.economic?.additionalIncome || 0,
                            monthlyExpenses: u.economic?.monthlyExpenses || 0,
                            existingDebts: u.economic?.existingDebts || 0,
                            employmentType: u.economic?.employmentType || "Otros",
                            rucNumber: u.economic?.rucNumber || "",
                            occupation: u.economic?.occupation || "",
                            businessSector: u.economic?.businessSector || "",
                            companyName: u.economic?.companyName || "",
                            workAddress: u.economic?.workAddress || "",
                            workPhone: u.economic?.workPhone || "",
                            businessYears: u.economic?.businessYears || 0,
                            address: u.housing?.address || "",
                            district: u.housing?.district || "",
                            city: u.housing?.city || "",
                            housingType: u.housing?.housingType || "",
                            province: u.housing?.province || "",
                            department: u.housing?.department || "",
                            monthlyRent: u.housing?.monthlyRent || 0,
                            timeLiving: u.housing?.timeLiving || "",
                            personalRefName: u.personalReference?.fullName || "",
                            personalRefPhone: u.personalReference?.phone || "",
                            personalRefRel: u.personalReference?.relationship || "",
                            familyRefName: u.familyReference?.fullName || "",
                            familyRefPhone: u.familyReference?.phone || "",
                            familyRefRel: u.familyReference?.relationship || "",
                          });
                          setIsEditingDossier(true);
                        }
                      }}
                      className="py-1 px-3 border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 hover:text-white rounded-xl text-[9px] font-bold uppercase tracking-wider transition duration-150 cursor-pointer"
                    >
                      ✏️ Corregir / Editar Datos
                    </button>
                  </div>
                ) : (
                  <div className="flex justify-between items-center bg-blue-950/20 border border-blue-500/20 p-3 rounded-2xl">
                    <div>
                      <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest block font-mono">
                        ✏️ EDICIÓN ACTIVA
                      </span>
                      <span className="text-[8.5px] text-zinc-400">
                        Guardará cambios directamente en la base de datos
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setIsEditingDossier(false)}
                        className="py-1 px-2.5 bg-zinc-900 border border-zinc-800 text-zinc-400 font-bold uppercase text-[9px] rounded-xl hover:text-white transition cursor-pointer"
                      >
                        ✕ Cancelar
                      </button>
                      <button
                        onClick={() =>
                          handleUpdateDossierFields(
                            selectedUserDoc.user?.id ||
                              selectedUserDoc.user?.uid,
                            editDossierForm,
                          )
                        }
                        className="py-1 px-3 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold uppercase text-[9px] rounded-xl transition cursor-pointer"
                      >
                        ✓ Guardar
                      </button>
                    </div>
                  </div>
                )}

                {/* Card 1: Información Personal (Collapsible) */}
                <div className="border border-zinc-900 rounded-2xl overflow-hidden bg-zinc-950/40">
                  <div
                    onClick={() =>
                      setDossierSections({
                        ...dossierSections,
                        personal: !dossierSections.personal,
                      })
                    }
                    className="p-3 bg-zinc-900/40 border-b border-zinc-900 flex justify-between items-center cursor-pointer select-none hover:bg-zinc-900/70 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-amber-500">👤</span>
                      <span className="text-[9px] font-black text-zinc-300 uppercase tracking-wider font-mono">
                        Información Personal
                      </span>
                    </div>
                    <span className="text-zinc-500 font-mono text-[9px]">
                      {dossierSections.personal ? "▲" : "▼"}
                    </span>
                  </div>

                  {dossierSections.personal && (
                    <div className="p-4 space-y-3">
                      {isEditingDossier ? (
                        <div className="grid grid-cols-2 gap-3 text-left">
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Nombres y Apellidos:
                            </span>
                            <input
                              type="text"
                              value={editDossierForm.fullName || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  fullName: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-amber-500/40 outline-none"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              DNI:
                            </span>
                            <input
                              type="text"
                              maxLength={8}
                              value={editDossierForm.dni || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  dni: e.target.value.replace(/\D/g, ""),
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] font-mono focus:border-amber-500/40 outline-none"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Celular:
                            </span>
                            <input
                              type="text"
                              maxLength={9}
                              value={editDossierForm.phone || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  phone: e.target.value.replace(/\D/g, ""),
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] font-mono focus:border-amber-500/40 outline-none"
                            />
                          </div>
                          <div className="flex flex-col gap-1 col-span-2">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Dirección:
                            </span>
                            <input
                              type="text"
                              value={editDossierForm.address || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  address: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-amber-500/40 outline-none"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Departamento:
                            </span>
                            <input
                              type="text"
                              value={editDossierForm.department || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  department: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-amber-500/40 outline-none"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Provincia:
                            </span>
                            <input
                              type="text"
                              value={editDossierForm.province || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  province: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-amber-500/40 outline-none"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Distrito:
                            </span>
                            <input
                              type="text"
                              value={editDossierForm.district || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  district: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-amber-500/40 outline-none"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Ciudad / Otro:
                            </span>
                            <input
                              type="text"
                              value={editDossierForm.city || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  city: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-amber-500/40 outline-none"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[10px]">
                          <div>
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              Socio / Cliente:
                            </span>
                            <strong className="text-white select-all">
                              {selectedUserDoc.user?.fullName ||
                                "No registrado"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              Documento Nacional (DNI):
                            </span>
                            <strong className="text-white font-mono select-all">
                              {selectedUserDoc.user?.dni || "No registrado"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              Celular Perú:
                            </span>
                            <strong className="text-white font-mono select-all">
                              {selectedUserDoc.user?.phone || "No registrado"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              Correo Registrado:
                            </span>
                            <strong className="text-white font-mono select-all block truncate">
                              {selectedUserDoc.user?.email || "No registrado"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              📅 Fecha Nacimiento (DNI OCR):
                            </span>
                            <strong className="text-emerald-400 font-mono select-all">
                              {selectedUserDoc.user?.birthDate || "No extraída"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              ⚖️ Edad Calculada (SBS):
                            </span>
                            <strong className="text-teal-400 font-mono">
                              {selectedUserDoc.user?.birthDate
                                ? new Date().getFullYear() -
                                  new Date(
                                    selectedUserDoc.user.birthDate,
                                  ).getFullYear() +
                                  " años"
                                : "No calculada"}
                            </strong>
                          </div>
                          <div className="sm:col-span-2 pt-2 border-t border-zinc-905 block">
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              Ubicación y Dirección (Vivienda):
                            </span>
                            <strong className="text-zinc-300">
                              {selectedUserDoc.user?.housing?.address || "No declarada"}
                              {selectedUserDoc.user?.housing?.district ? `, Dist. ${selectedUserDoc.user?.housing?.district}` : ""}
                              {selectedUserDoc.user?.housing?.province ? `, Prov. ${selectedUserDoc.user?.housing?.province}` : ""}
                              {selectedUserDoc.user?.housing?.department ? `, Dpto. ${selectedUserDoc.user?.housing?.department}` : ""}
                              {selectedUserDoc.user?.housing?.city && selectedUserDoc.user?.housing?.city !== `${selectedUserDoc.user?.housing?.department} - ${selectedUserDoc.user?.housing?.province} - ${selectedUserDoc.user?.housing?.district}` ? ` (${selectedUserDoc.user?.housing?.city})` : ""}
                            </strong>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Card 2: Expediente Académico (Collapsible) */}
                <div className="border border-zinc-900 rounded-2xl overflow-hidden bg-zinc-950/40">
                  <div
                    onClick={() =>
                      setDossierSections({
                        ...dossierSections,
                        academic: !dossierSections.academic,
                      })
                    }
                    className="p-3 bg-zinc-900/40 border-b border-zinc-900 flex justify-between items-center cursor-pointer select-none hover:bg-zinc-900/70 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-amber-500">🎓</span>
                      <span className="text-[9px] font-black text-zinc-300 uppercase tracking-wider font-mono">
                        Expediente Académico
                      </span>
                    </div>
                    <span className="text-zinc-500 font-mono text-[9px]">
                      {dossierSections.academic ? "▲" : "▼"}
                    </span>
                  </div>

                  {dossierSections.academic && (
                    <div className="p-4 space-y-3">
                      {isEditingDossier ? (
                        <div className="grid grid-cols-2 gap-3 text-left">
                          <div className="flex flex-col gap-1 col-span-2">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Grado / Nivel Académico:
                            </span>
                            <select
                              value={
                                editDossierForm.academicDegree || "Profesional"
                              }
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  academicDegree: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] outline-none cursor-pointer"
                            >
                              <option value="Secundaria Completa">
                                Secundaria Completa
                              </option>
                              <option value="Estudiante Técnico">
                                Estudiante Técnico
                              </option>
                              <option value="Técnico Titulado">
                                Técnico Titulado
                              </option>
                              <option value="Estudiante Universitario">
                                Estudiante Universitario
                              </option>
                              <option value="Bachiller Universitario">
                                Bachiller Universitario
                              </option>
                              <option value="Titulado Universitario">
                                Titulado Universitario
                              </option>
                              <option value="Maestría / Postgrado">
                                Maestría / Postgrado
                              </option>
                              <option value="Otros">Otros</option>
                            </select>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-1 text-[10px]">
                          <div>
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              Nivel Académico Alcanzado:
                            </span>
                            <strong className="text-white text-[11px] block">
                              {selectedUserDoc.user?.academic?.degreeLevel ||
                                "Profesional"}
                            </strong>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Card 3: Historial Económico (Collapsible & Dual Decimals) */}
                <div className="border border-zinc-900 rounded-2xl overflow-hidden bg-zinc-950/40">
                  <div
                    onClick={() =>
                      setDossierSections({
                        ...dossierSections,
                        economic: !dossierSections.economic,
                      })
                    }
                    className="p-3 bg-zinc-900/40 border-b border-zinc-900 flex justify-between items-center cursor-pointer select-none hover:bg-zinc-900/70 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-teal-400">💵</span>
                      <span className="text-[9px] font-black text-zinc-300 uppercase tracking-wider font-mono">
                        Historial Económico
                      </span>
                    </div>
                    <span className="text-zinc-500 font-mono text-[9px]">
                      {dossierSections.economic ? "▲" : "▼"}
                    </span>
                  </div>

                  {dossierSections.economic && (
                    <div className="p-4 space-y-3">
                      {isEditingDossier ? (
                        <div className="grid grid-cols-2 gap-3.5 text-left">
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Tipo Laboral / Ocupación:
                            </span>
                            <select
                              value={
                                editDossierForm.employmentType || "Dependiente"
                              }
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  employmentType: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] outline-none cursor-pointer"
                            >
                              <option value="Dependiente">Dependiente</option>
                              <option value="Independiente Formal">
                                Independiente Formal
                              </option>
                              <option value="Independiente Informal">
                                Independiente Informal
                              </option>
                              <option value="Comerciante / Negocio">
                                Comerciante / Negocio
                              </option>
                              <option value="Otros">Otros</option>
                            </select>
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              RUC o RUC Empresa:
                            </span>
                            <input
                              type="text"
                              maxLength={11}
                              value={editDossierForm.rucNumber || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  rucNumber: e.target.value.replace(/\D/g, ""),
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-teal-400/40 font-mono outline-none"
                            />
                          </div>

                          <div className="flex flex-col gap-0.5 relative">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Ingresos Netos (Mensual):
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              value={editDossierForm.monthlyIncome || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  monthlyIncome: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-teal-400/40 font-mono outline-none"
                            />
                            {/* LIVE IN-VIVO TWO DECIMALS VIEW */}
                            <span className="text-[8px] text-emerald-400 font-bold block mt-0.5 font-mono">
                              🟢 En vivo:{" "}
                              {formatCurrency(
                                editDossierForm.monthlyIncome,
                                "SOL",
                              )}
                            </span>
                          </div>

                          <div className="flex flex-col gap-0.5 relative">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Gastos Fijos (Mensual):
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              value={editDossierForm.monthlyExpenses || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  monthlyExpenses: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-teal-400/40 font-mono outline-none"
                            />
                            {/* LIVE IN-VIVO TWO DECIMALS VIEW */}
                            <span className="text-[8px] text-rose-400 font-bold block mt-0.5 font-mono">
                              🔴 En vivo:{" "}
                              {formatCurrency(
                                editDossierForm.monthlyExpenses,
                                "SOL",
                              )}
                            </span>
                          </div>

                          <div className="flex flex-col gap-0.5 relative col-span-2">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Gastos / Deudas en el Sistema:
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              value={editDossierForm.existingDebts || ""}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  existingDebts: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] focus:border-teal-400/40 font-mono outline-none"
                            />
                            {/* LIVE IN-VIVO TWO DECIMALS VIEW */}
                            <span className="text-[8px] text-yellow-400 font-bold block mt-0.5 font-mono">
                              ⚠️ En vivo:{" "}
                              {formatCurrency(
                                editDossierForm.existingDebts,
                                "SOL",
                              )}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center text-[10px]">
                          <div className="bg-zinc-900/45 p-2 rounded-xl border border-zinc-900">
                            <span className="text-[7.5px] text-zinc-500 uppercase block font-mono">
                              Ingresos Netos:
                            </span>
                            <strong className="text-[#a3e635] text-[11.5px] font-mono block mt-0.5">
                              {formatCurrency(
                                selectedUserDoc.user?.economic?.monthlyIncome ||
                                  0,
                                "SOL",
                              )}
                            </strong>
                          </div>
                          <div className="bg-zinc-900/45 p-2 rounded-xl border border-zinc-900">
                            <span className="text-[7.5px] text-zinc-500 uppercase block font-mono">
                              Gastos Mensuales:
                            </span>
                            <strong className="text-rose-400 text-[11.5px] font-mono block mt-0.5">
                              {formatCurrency(
                                selectedUserDoc.user?.economic
                                  ?.monthlyExpenses || 0,
                                "SOL",
                              )}
                            </strong>
                          </div>
                          <div className="bg-zinc-900/45 p-2 rounded-xl border border-zinc-900">
                            <span className="text-[7.5px] text-zinc-500 uppercase block font-mono">
                              Deudas Actuales:
                            </span>
                            <strong className="text-yellow-500 text-[11.5px] font-mono block mt-0.5">
                              {formatCurrency(
                                selectedUserDoc.user?.economic?.existingDebts ||
                                  0,
                                "SOL",
                              )}
                            </strong>
                          </div>

                          <div className="sm:col-span-3 text-left grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1 text-[9px] text-zinc-400 border-t border-zinc-905 pt-2">
                            <div>
                              Régimen Laboral:{" "}
                              <strong className="text-zinc-250 uppercase font-black">
                                {selectedUserDoc.user?.economic
                                  ?.employmentType || "Dependiente"}
                              </strong>
                            </div>
                            <div>
                              RUC / RUC Empresa:{" "}
                              <strong className="text-zinc-250 font-mono uppercase font-black">
                                {selectedUserDoc.user?.economic?.rucNumber ||
                                  "S/N (Sin declarar)"}
                              </strong>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Card 4: Carga Familiar (Collapsible) */}
                <div className="border border-zinc-900 rounded-2xl overflow-hidden bg-zinc-950/40">
                  <div
                    onClick={() =>
                      setDossierSections({
                        ...dossierSections,
                        family: !dossierSections.family,
                      })
                    }
                    className="p-3 bg-zinc-900/40 border-b border-zinc-900 flex justify-between items-center cursor-pointer select-none hover:bg-zinc-900/70 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-purple-400">👪</span>
                      <span className="text-[9px] font-black text-zinc-300 uppercase tracking-wider font-mono">
                        Carga Familiar
                      </span>
                    </div>
                    <span className="text-zinc-500 font-mono text-[9px]">
                      {dossierSections.family ? "▲" : "▼"}
                    </span>
                  </div>

                  {dossierSections.family && (
                    <div className="p-4 space-y-3">
                      {isEditingDossier ? (
                        <div className="grid grid-cols-2 gap-3 text-left">
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Estado Civil:
                            </span>
                            <select
                              value={
                                editDossierForm.maritalStatus || "Soltero(a)"
                              }
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  maritalStatus: e.target.value,
                                })
                              }
                              className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] outline-none cursor-pointer"
                            >
                              <option value="Soltero(a)">Soltero(a)</option>
                              <option value="Casado(a)">Casado(a)</option>
                              <option value="Divorciado(a)">
                                Divorciado(a)
                              </option>
                              <option value="Viudo(a)">Viudo(a)</option>
                              <option value="Conviviente">Conviviente</option>
                            </select>
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                              Carga Familiar Directa:
                            </span>
                            <input
                              type="number"
                              min="0"
                              value={editDossierForm.dependentsCount || 0}
                              onChange={(e) =>
                                setEditDossierForm({
                                  ...editDossierForm,
                                  dependentsCount: Number(e.target.value),
                                })
                              }
                              className="p-1.25 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] font-mono outline-none"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[10px]">
                          <div>
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              Estado / Régimen Civil:
                            </span>
                            <strong className="text-white text-[11px] block">
                              {selectedUserDoc.user?.family?.maritalStatus ||
                                "Soltero(a)"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-zinc-500 text-[8px] block uppercase font-mono">
                              Personas a Cargo:
                            </span>
                            <strong className="text-white text-[11px] block">
                              {selectedUserDoc.user?.family?.dependentsCount ||
                                0}{" "}
                              dependientes
                            </strong>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Card 5: Referencias de Contacto (Collapsible) */}
                <div className="border border-zinc-900 rounded-2xl overflow-hidden bg-zinc-950/40">
                  <div
                    onClick={() =>
                      setDossierSections({
                        ...dossierSections,
                        references: !dossierSections.references,
                      } as any)
                    }
                    className="p-3 bg-zinc-900/40 border-b border-zinc-900 flex justify-between items-center cursor-pointer select-none hover:bg-zinc-900/70 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-teal-400">📞</span>
                      <span className="text-[9px] font-black text-zinc-300 uppercase tracking-wider font-mono">
                        Referencias de Contacto (Garante / SBS)
                      </span>
                    </div>
                    <span className="text-zinc-500 font-mono text-[9px]">
                      {dossierSections.references ? "▲" : "▼"}
                    </span>
                  </div>

                  {dossierSections.references && (
                    <div className="p-4 space-y-4">
                      {isEditingDossier ? (
                        <div className="space-y-4">
                          {/* Referencia Personal */}
                          <div className="space-y-2.5 pb-3 border-b border-zinc-900">
                            <span className="text-[8.5px] font-extrabold text-amber-400 uppercase tracking-wide block">
                              Referencia 1: Personal (Amigo, Vecino, Trabajo)
                            </span>
                            <div className="grid grid-cols-3 gap-2.5 text-left">
                              <div className="flex flex-col gap-1">
                                <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                                  Nombre Completo:
                                </span>
                                <input
                                  type="text"
                                  value={editDossierForm.personalRefName || ""}
                                  onChange={(e) =>
                                    setEditDossierForm({
                                      ...editDossierForm,
                                      personalRefName: e.target.value,
                                    })
                                  }
                                  className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] outline-none"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                                  Celular:
                                </span>
                                <input
                                  type="text"
                                  maxLength={9}
                                  value={editDossierForm.personalRefPhone || ""}
                                  onChange={(e) =>
                                    setEditDossierForm({
                                      ...editDossierForm,
                                      personalRefPhone: e.target.value.replace(/\D/g, ""),
                                    })
                                  }
                                  className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] font-mono outline-none"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                                  Relación / Parentesco:
                                </span>
                                <select
                                  value={editDossierForm.personalRefRel || "amigo"}
                                  onChange={(e) =>
                                    setEditDossierForm({
                                      ...editDossierForm,
                                      personalRefRel: e.target.value,
                                    })
                                  }
                                  className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] outline-none cursor-pointer"
                                >
                                  <option value="amigo">Amigo(a)</option>
                                  <option value="companero_trabajo">Compañero de Trabajo</option>
                                  <option value="vecino">Vecino(a)</option>
                                  <option value="otros">Otro</option>
                                </select>
                              </div>
                            </div>
                          </div>

                          {/* Referencia Familiar */}
                          <div className="space-y-2.5">
                            <span className="text-[8.5px] font-extrabold text-lime-400 uppercase tracking-wide block">
                              Referencia 2: Familiar Directo
                            </span>
                            <div className="grid grid-cols-3 gap-2.5 text-left">
                              <div className="flex flex-col gap-1">
                                <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                                  Nombre Completo:
                                </span>
                                <input
                                  type="text"
                                  value={editDossierForm.familyRefName || ""}
                                  onChange={(e) =>
                                    setEditDossierForm({
                                      ...editDossierForm,
                                      familyRefName: e.target.value,
                                    })
                                  }
                                  className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] outline-none"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                                  Celular:
                                </span>
                                <input
                                  type="text"
                                  maxLength={9}
                                  value={editDossierForm.familyRefPhone || ""}
                                  onChange={(e) =>
                                    setEditDossierForm({
                                      ...editDossierForm,
                                      familyRefPhone: e.target.value.replace(/\D/g, ""),
                                    })
                                  }
                                  className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] font-mono outline-none"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <span className="text-[8px] uppercase tracking-wider text-zinc-550 block font-mono">
                                  Relación / Parentesco:
                                </span>
                                <select
                                  value={editDossierForm.familyRefRel || "familiar"}
                                  onChange={(e) =>
                                    setEditDossierForm({
                                      ...editDossierForm,
                                      familyRefRel: e.target.value,
                                    })
                                  }
                                  className="p-1.5 bg-zinc-950 border border-zinc-900 rounded-xl text-white text-[10px] outline-none cursor-pointer"
                                >
                                  <option value="padre_madre">Padre / Madre</option>
                                  <option value="hermano_hermana">Hermano / Hermana</option>
                                  <option value="tio_tia">Tío / Tía</option>
                                  <option value="primo_prima">Primo / Prima</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[10px] text-left">
                          <div className="p-2.5 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-amber-400 font-bold block text-[8px] uppercase font-mono mb-1">
                              Referencia Personal:
                            </span>
                            <div>
                              <span className="text-zinc-500 text-[8px] block font-mono">Nombre:</span>
                              <strong className="text-white text-[10.5px]">
                                {selectedUserDoc.user?.personalReference?.fullName || "No registrado"}
                              </strong>
                            </div>
                            <div className="mt-1">
                              <span className="text-zinc-500 text-[8px] block font-mono">Celular:</span>
                              <strong className="text-white text-[10.5px] font-mono">
                                {selectedUserDoc.user?.personalReference?.phone || "No registrado"}
                              </strong>
                            </div>
                            <div className="mt-1">
                              <span className="text-zinc-500 text-[8px] block font-mono">Vínculo:</span>
                              <strong className="text-white text-[10.5px] uppercase">
                                {selectedUserDoc.user?.personalReference?.relationship || "amigo"}
                              </strong>
                            </div>
                          </div>

                          <div className="p-2.5 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-lime-400 font-bold block text-[8px] uppercase font-mono mb-1">
                              Referencia Familiar:
                            </span>
                            <div>
                              <span className="text-zinc-500 text-[8px] block font-mono">Nombre:</span>
                              <strong className="text-white text-[10.5px]">
                                {selectedUserDoc.user?.familyReference?.fullName || "No registrado"}
                              </strong>
                            </div>
                            <div className="mt-1">
                              <span className="text-zinc-500 text-[8px] block font-mono">Celular:</span>
                              <strong className="text-white text-[10.5px] font-mono">
                                {selectedUserDoc.user?.familyReference?.phone || "No registrado"}
                              </strong>
                            </div>
                            <div className="mt-1">
                              <span className="text-zinc-500 text-[8px] block font-mono">Vínculo:</span>
                              <strong className="text-white text-[10.5px] uppercase">
                                {selectedUserDoc.user?.familyReference?.relationship || "familiar"}
                              </strong>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Section C: Cuentas Bancarias del Cliente */}
                <div className="p-4 bg-zinc-950/60 border border-zinc-900 rounded-2xl">
                  <span className="text-[8.5px] font-black uppercase text-amber-500 font-mono tracking-widest block mb-2.5">
                    🏦 Cuentas Bancarias del Socio (Retiros/Abonos)
                  </span>

                  {selectedUserDoc.user?.bankAccounts &&
                  selectedUserDoc.user.bankAccounts.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2 font-mono max-h-32 overflow-y-auto pr-1">
                      {selectedUserDoc.user.bankAccounts.map(
                        (b: any, idx: number) => (
                          <div
                            key={b.id || idx}
                            className="bg-black/90 p-2.5 rounded-xl border border-zinc-900 flex justify-between items-center text-[8.5px]"
                          >
                            <div>
                              <span className="text-teal-400 font-bold uppercase">
                                {b.bankName}
                              </span>
                              <span className="text-zinc-300 block select-all">
                                CTA: {b.accountNumber}
                              </span>
                              <span className="text-zinc-500 block select-all">
                                CCI: {b.cci}
                              </span>
                            </div>
                            <div className="text-right">
                              <strong className="text-white block font-black text-[9.5px]">
                                {b.currency}
                              </strong>
                              <strong className="text-zinc-550 text-[7px] uppercase tracking-wide block">
                                {b.type}
                              </strong>
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-zinc-900/10 border border-dashed border-zinc-850 rounded-xl text-center text-[9px] text-zinc-500 uppercase tracking-widest font-bold font-mono">
                      ⚠️ Ninguna cuenta bancaria vinculada por el cliente aún.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Direct Workflow Auditing Actions */}
            <div className="mt-6 pt-5 border-t border-zinc-850 flex gap-3">
              <button
                disabled={runningActions[`reject-${selectedUserDoc.user.id}`] || runningActions[`approve-${selectedUserDoc.user.id}`]}
                onClick={() => {
                  setPromptDialog({
                    isOpen: true,
                    title: "Rechazar Expediente Socio",
                    description: `Escriba el motivo técnico del rechazo del expediente de ${selectedUserDoc.user.fullName || "este socio"} (se le notificará al instante):`,
                    inputs: [
                      { key: "reason", label: "Motivo del Rechazo", type: "text", defaultValue: "DNI borroso o cortado en las esquinas", placeholder: "Ej. DNI ilegible" }
                    ],
                    onSubmit: (values) => {
                      const reason = values.reason || "Evaluación inconclusa";
                      handleRejectCompliance(selectedUserDoc.user.id, reason);
                      setPromptDialog(null);
                      setSelectedUserDoc(null);
                    }
                  });
                }}
                className={`flex-1 py-3 ${
                  runningActions[`reject-${selectedUserDoc.user.id}`]
                    ? "bg-rose-950/40 text-rose-500 border-rose-500/10 cursor-not-allowed"
                    : "bg-rose-950/20 hover:bg-rose-950/40 border border-rose-500/20 text-rose-300"
                } uppercase font-black text-[9.5px] tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-lg`}
              >
                {runningActions[`reject-${selectedUserDoc.user.id}`] ? "✕ Desaprobando..." : "✕ Desaprobar Expediente"}
              </button>
              <button
                disabled={runningActions[`reject-${selectedUserDoc.user.id}`] || runningActions[`approve-${selectedUserDoc.user.id}`]}
                onClick={() => {
                  setPromptDialog({
                    isOpen: true,
                    title: `Aprobar Socio: ${selectedUserDoc.user.fullName || "Cliente"}`,
                    description: "Asigne una línea de crédito autorizada en Soles y Dólares, junto con su correspondiente tasa de interés pactada mensual:",
                    inputs: [
                      { key: "sols", label: "Línea de Crédito Soles (PEN)", type: "number", defaultValue: "4000" },
                      { key: "usds", label: "Línea de Crédito Dólares (USD)", type: "number", defaultValue: "1000" },
                      { key: "rate", label: "Tasa de Interés Pactada (% TEM)", type: "number", defaultValue: "3.50" }
                    ],
                    onSubmit: (values) => {
                      const sols = Number(values.sols) || 0;
                      const usds = Number(values.usds) || 0;
                      const rate = Number(values.rate) || 3.5;
                      handleApproveCompliance(selectedUserDoc.user.id, sols, usds, rate);
                      setPromptDialog(null);
                      setSelectedUserDoc(null);
                    }
                  });
                }}
                className={`flex-1 py-3 bg-gradient-to-r ${
                  runningActions[`approve-${selectedUserDoc.user.id}`]
                    ? "from-teal-900/40 to-emerald-900/40 border-teal-500/10 text-teal-500 cursor-not-allowed"
                    : "from-teal-500/30 to-emerald-500/30 hover:brightness-110 border border-teal-400/35 text-white"
                } uppercase font-black text-[9.5px] tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xl`}
              >
                {runningActions[`approve-${selectedUserDoc.user.id}`] ? "✓ Aprobando..." : "✓ Aprobar Línea e Inscribir Cliente"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

      {/* 5. INTERACTIVE FULLSCREEN DOCUMENT LIGHTBOX */}
      {lightboxImage && (
        <div 
          onClick={() => {
            setLightboxImage(null);
            setLightboxZoom(1);
            setLightboxRotation(0);
          }}
          className="fixed inset-0 bg-black/98 backdrop-blur-2xl flex flex-col items-center justify-center z-[100] p-4 select-none cursor-pointer"
        >
          {/* Header Controls */}
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl flex justify-between items-center mb-4 border-b border-zinc-850 pb-3 cursor-default"
          >
            <div>
              <span className="text-[8px] font-mono text-amber-500 font-extrabold uppercase tracking-widest block">
                AUDITORÍA VISUAL CORPORATIVA
              </span>
              <h4 className="text-xs font-black text-white uppercase tracking-tight">
                🔎 Visor de Documento de Alta Fidelidad
              </h4>
            </div>

            <button
              onClick={() => {
                setLightboxImage(null);
                setLightboxZoom(1);
                setLightboxRotation(0);
              }}
              className="px-3.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-400 hover:text-white hover:border-zinc-700 transition font-mono text-[9px] uppercase tracking-wider font-bold cursor-pointer"
            >
              ✕ Cerrar Zoom
            </button>
          </div>

          {/* Core Image Canvas Container */}
          <div 
            onClick={(e) => e.stopPropagation()}
            className="flex-1 w-full max-w-4xl bg-stone-950/40 border border-zinc-900 rounded-3xl flex items-center justify-center overflow-hidden relative p-8 cursor-default"
          >
            <img
              src={lightboxImage}
              alt="Fullscreen Document Zoomed"
              referrerPolicy="no-referrer"
              style={{
                transform: `scale(${lightboxZoom}) rotate(${lightboxRotation}deg)`,
                transition: "transform 0.1s ease-out",
              }}
              className="max-w-full max-h-[70vh] object-contain shadow-2xl select-none"
            />
          </div>

          {/* Control Bar */}
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-zinc-950 border border-zinc-900 p-4 rounded-2xl mt-4 space-y-3 cursor-default"
          >
            <div className="flex justify-between items-center text-zinc-400 text-[9px] font-mono">
              <span className="uppercase font-bold">
                Zoom Interactivo ({Math.round(lightboxZoom * 100)}%):
              </span>
              <span className="uppercase font-bold">
                Rotación: {lightboxRotation}°
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
              <div className="sm:col-span-8 flex items-center gap-2">
                <span className="text-[10px] text-zinc-550 font-bold">-</span>
                <input
                  type="range"
                  min="0.5"
                  max="5"
                  step="0.1"
                  value={lightboxZoom}
                  onChange={(e) => setLightboxZoom(Number(e.target.value))}
                  className="w-full accent-amber-500 bg-zinc-900 h-1 rounded cursor-pointer"
                />
                <span className="text-[10px] text-zinc-550 font-bold">+</span>
              </div>

              <div className="sm:col-span-4 flex gap-1.5">
                <button
                  onClick={() =>
                    setLightboxRotation((prev) => (prev + 90) % 360)
                  }
                  className="flex-1 py-1 px-2 bg-zinc-900 hover:bg-zinc-850 hover:text-white border border-zinc-800 text-zinc-400 font-mono text-[8.5px] rounded-lg cursor-pointer text-center font-bold"
                >
                  🔄 Rotar
                </button>
                <button
                  onClick={() => {
                    setLightboxZoom(1);
                    setLightboxRotation(0);
                  }}
                  className="flex-1 py-1 px-2 bg-zinc-900 hover:bg-zinc-850 hover:text-white border border-zinc-800 text-zinc-400 font-mono text-[8.5px] rounded-lg cursor-pointer text-center font-bold"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* ==================== EXPEDIENTES / DOCUMENT MANAGER MODALS ==================== */}
      {viewingExpansionTicket && (
        <DocumentManagerModal
          type="expansion"
          data={viewingExpansionTicket}
          currentUser={viewingTicketUser}
          onClose={() => {
            setViewingExpansionTicket(null);
            setViewingTicketUser(null);
          }}
          onAddNotification={onAddNotification}
        />
      )}

      {viewingLoanRequestTicket && (
        <DocumentManagerModal
          type="loan"
          data={viewingLoanRequestTicket}
          currentUser={viewingTicketUser}
          onClose={() => {
            setViewingLoanRequestTicket(null);
            setViewingTicketUser(null);
          }}
          onAddNotification={onAddNotification}
        />
      )}

      {viewingInvestmentRequestTicket && (
        <DocumentManagerModal
          type="investment"
          data={viewingInvestmentRequestTicket}
          currentUser={viewingTicketUser}
          onClose={() => {
            setViewingInvestmentRequestTicket(null);
            setViewingTicketUser(null);
          }}
          onAddNotification={onAddNotification}
        />
      )}

      {/* ==================== MODALS: RECIBO DIGITAL VERDE Y ORO ==================== */}
      {viewingReceipt && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[100] p-4 font-sans text-xs">
          <div className="bg-[#0b0c0e] border-2 border-amber-500/30 w-full max-w-md rounded-2xl p-5 shadow-2xl relative text-left text-zinc-300">
            <button
              onClick={() => {
                setViewingReceipt(null);
                setViewingReceiptLoan(null);
              }}
              className="absolute top-4 right-4 text-zinc-500 hover:text-white font-bold font-mono text-[10px] cursor-pointer"
            >
              ✕ Cerrar
            </button>

            {/* Receipt Header Visual */}
            <div className="text-center pb-4 border-b border-zinc-900 mb-4">
              <span className="p-1 px-2.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-[8px] font-black uppercase rounded font-bold">
                🟢 RECIBO DIGITAL CORPORATIVO
              </span>
              <h3 className="text-sm font-black text-white uppercase tracking-tight mt-2.5">
                INVERSIONES GENERALES WK S.A.C.
              </h3>
              <p className="text-[7.5px] text-zinc-500 font-mono mt-0.5">RUC: 20609384873 • REGISTRO SBS N° 04958-2026</p>
              <span className="text-[7px] text-zinc-600 block uppercase font-mono mt-1 font-bold text-center">Zona Selva - Amazonía Exonerada de IGV</span>
            </div>

            {/* Receipt Content */}
            <div className="space-y-3 font-mono text-[9px] text-zinc-400">
              <div className="flex justify-between">
                <span>CÓDIGO ÚNICO DE CRÉDITO:</span>
                <span className="text-white font-bold">{viewingReceiptLoan?.id || viewingReceipt.loanId}</span>
              </div>
              <div className="flex justify-between">
                <span>SOCIO DEUDOR:</span>
                <span className="text-white font-bold uppercase">{viewingReceipt.clientName}</span>
              </div>
              <div className="flex justify-between">
                <span>CÓDIGO DE OPERACIÓN OP:</span>
                <span className="text-amber-400 font-bold">OP-{viewingReceipt.opNumber || "WEB-CONCIL"}</span>
              </div>
              <div className="flex justify-between">
                <span>ENTIDAD CONCILIADORA:</span>
                <span className="text-white font-bold">{viewingReceipt.bankName || "Caja WK"}</span>
              </div>
              <div className="flex justify-between">
                <span>FECHA DE COMPENSACIÓN:</span>
                <span className="text-white font-bold">{viewingReceipt.date}</span>
              </div>

              <div className="border-t border-dashed border-zinc-900 my-2.5 pt-2.5 space-y-2">
                <div className="flex justify-between text-zinc-400">
                  <span>RETORNO DE CAPITAL PRINCIPAL (NO GRAVADO):</span>
                  <span className="text-zinc-300">
                    {viewingReceipt.currency === "SOL" ? "S/." : "$"} {(viewingReceipt.capital_pagado || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>INTERÉS COMPENSATORIO CAPTADO:</span>
                  <span className="text-emerald-400">
                    {viewingReceipt.currency === "SOL" ? "S/." : "$"} {(viewingReceipt.interes_pagado || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>INTERESES MORATORIOS ACUMULADOS:</span>
                  <span className="text-amber-500">
                    {viewingReceipt.currency === "SOL" ? "S/." : "$"} {(viewingReceipt.interes_moratorio || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] font-black text-amber-400 pt-2 border-t border-zinc-900 mt-2">
                  <span>TOTAL COMPENSADO EN CAJA:</span>
                  <span>
                    {viewingReceipt.currency === "SOL" ? "S/." : "$"} {(viewingReceipt.amount || 0).toFixed(2)}
                  </span>
                </div>

                {/* Régimen Amazonía Exoneración IGV */}
                <div className="mt-3 p-2 bg-zinc-950/80 border border-zinc-900 rounded-lg text-[7.5px] text-zinc-500 space-y-1 font-sans">
                  <div className="flex justify-between">
                    <span className="font-mono">BASE AFECTA AL RECIBO (SÓLO INTERESES):</span>
                    <span className="text-zinc-300 font-bold font-mono">
                      {viewingReceipt.currency === "SOL" ? "S/." : "$"} {((viewingReceipt.interes_pagado || 0) + (viewingReceipt.interes_moratorio || 0)).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono">IGV AMAZONÍA (LEY 27037 - EXONERADO):</span>
                    <span className="text-emerald-500 font-bold font-mono">0.00% (S/. 0.00)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono font-bold">PAGO A CUENTA RENTA (1.5% GANANCIA):</span>
                    <span className="text-amber-500 font-mono">
                      {viewingReceipt.currency === "SOL" ? "S/." : "$"} {(((viewingReceipt.interes_pagado || 0) + (viewingReceipt.interes_moratorio || 0)) * 0.015).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-[6.5px] leading-relaxed text-zinc-600 border-t border-zinc-900/60 pt-1 mt-1 text-center font-sans">
                    * Empresa de Empeños / Créditos registrada y operando en zona de Selva. Exonerada de IGV en el marco de la Ley de Promoción de la Inversión en la Amazonía (Ley N° 27037). El comprobante tributario se emite únicamente por concepto de intereses devengados (renta/ganancia), mas no por el retorno del capital principal prestado bajo garantía.
                  </p>
                </div>
              </div>
            </div>

            {/* Stamp footer */}
            <div className="mt-5 p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl text-center">
              <span className="text-[7.5px] font-black text-emerald-400 uppercase block tracking-wider font-mono font-bold">
                🔒 CERTIFICADO ELECTRÓNICO FIRMADO
              </span>
              <p className="text-[6.5px] text-zinc-550 font-mono mt-1">
                La conformidad de este abono ha sido validada mediante firma del Administrador ({viewingReceipt.adminEmail || "SISTEMA"}). Este ticket sustituye al comprobante contable físico de SUNAT de conformidad con el Reglamento de Comprobantes de Pago del Perú.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODALS: TELEPHONY GUIDED CUSTOMER CRM ==================== */}
      {activeCallLoan && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl flex items-center justify-center z-[100] p-4 text-left font-sans text-xs">
          <div className="bg-[#0b0c0e] border border-zinc-805 rounded-3xl p-5 max-w-lg w-full text-zinc-300 relative">
            <button
              onClick={() => {
                setActiveCallLoan(null);
                setCompromisoFecha("");
                setCompromisoNota("");
              }}
              className="absolute top-4 right-4 text-zinc-500 hover:text-white font-mono text-[10px] font-bold cursor-pointer"
            >
              ✕ Cerrar
            </button>

            <span className="text-[8px] font-black uppercase text-rose-500 tracking-wider block font-mono">
              TELEPHONY GUIDED CUSTOMER CRM
            </span>
            <h3 className="text-sm font-black text-white uppercase tracking-tight mt-0.5">
              📞 Script Telefónico de Cobranza & Registro de Compromiso
            </h3>

            {/* Loan info */}
            {(() => {
              const client = users.find(u => u.id === activeCallLoan.userId);
              const clientName = client?.fullName || "Socio Deudor";
              const clientPhone = client?.phone || "N/D";
              const clientDoc = client?.idDoc || client?.dni || "N/D";
              const overdueDays = activeCallLoan.daysOverdue || 1;
              const unpaidInsts = (activeCallLoan.schedule || []).filter((s:any) => s.status !== "Pagado");
              const nextPayment = unpaidInsts[0]?.payment || activeCallLoan.monthlyInstallment || 0;
              const moras = activeCallLoan.penaltyFee || (overdueDays * nextPayment * 0.0095);
              
              // Select script based on days
              let scriptTitle = "";
              let scriptTone = "";
              let scriptParagraphs: string[] = [];

              if (overdueDays <= 3) {
                scriptTitle = "Amonestación Amigable / Preventiva (1 - 3 días)";
                scriptTone = "Cálido, de apoyo, asumiendo olvido o retraso involuntario.";
                scriptParagraphs = [
                  `"Buenos días/tardes estimado ${clientName}, le saluda la central de INVERSIONES GENERALES WK SOCIEDAD ANÓNIMA CERRADA. Nos comunicamos en relación a su crédito de código abreviado ${activeCallLoan.id}."`,
                  `"Observamos en nuestro sistema de amortizaciones que su última cuota por el monto de ${activeCallLoan.currency === "SOL" ? "S/." : "$"} ${nextPayment.toFixed(2)} reporta un pequeño retraso de ${overdueDays} días vencidos."`,
                  `"¿Ha tenido algún inconveniente con el envío de su voucher? Despreocúpese, podemos guiarle para registrar su transferencia bancaria inmediatamente y mantener su excelente récord crediticio intacto."`
                ];
              } else if (overdueDays <= 14) {
                scriptTitle = "Amonestación Firme / Suspensiva (4 - 14 días)";
                scriptTone = "Firme, profesional, directivo, señalando consecuencias contractuales.";
                scriptParagraphs = [
                  `"Señora/Señor ${clientName}, nos comunicamos del departamento de conciliación de INVERSIONES GENERALES WK S.A.C."`,
                  `"Su obligación de pago registra actualmente ${overdueDays} días de retraso insoluto. El saldo regular de su cuota más las moras acumuladas a la fecha asciende a ${activeCallLoan.currency === "SOL" ? "S/." : "$"} ${(nextPayment + moras).toFixed(2)}."`,
                  `"Le informamos que de acuerdo al reglamento interno, su cuenta se encuentra congelada y estamos próximos a reportar este incumplimiento a las centrales de riesgo rectoras en el Perú. ¿Qué compromiso específico de pago transferirá el día de hoy para evitar estas acciones de bloqueo permanente?"`
                ];
              } else {
                scriptTitle = "Apremio Coactivo / Pre-Judicial (> 15 días)";
                scriptTone = "Severo, formal, con ultimátum legal enfocado en ejecución bilateral.";
                scriptParagraphs = [
                  `"NOTIFICACIÓN URGENTE: Señor(a) ${clientName}, le habla el asesor legal del equipo de ejecución coactiva de INVERSIONES GENERALES WK S.A.C."`,
                  `"Mantenemos en custodia el Contrato de Mutuo Dinerario que usted ha suscrito digitalmente con firma de IP y sello digital con nosotros. Su retraso acumulado es de ${overdueDays} días vencidos."`,
                  `"Estamos autorizados para iniciar la orden de cobranza extrajudicial sobre su fiador solidario o proceder con la fase litigiosa civil. Exigimos la regularización inmediata por la suma con mora total de ${activeCallLoan.currency === "SOL" ? "S/." : "$"} ${(nextPayment + moras).toFixed(2)} el día de hoy. De lo contrario, se dará inicio formal al expediente judicial de recuperación."`
                ];
              }

              return (
                <div className="space-y-4 mt-3">
                  <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-xl grid grid-cols-2 gap-2 text-[9.5px]">
                    <div>
                      <span className="text-zinc-500 block text-[7.5px] uppercase font-mono">CLIENTE MOROSO:</span>
                      <strong className="text-white block uppercase">{clientName}</strong>
                      <span className="text-zinc-400 font-mono">DNI: {clientDoc} • Cel: {clientPhone}</span>
                    </div>
                    <div>
                      <span className="text-zinc-550 block text-[7.5px] uppercase font-mono">MORA DEL CRÉDITO:</span>
                      <strong className="text-rose-450 block font-mono text-[10px]">{overdueDays} días de retraso absoluto</strong>
                      <span className="text-zinc-400 font-mono font-bold">Mora: {activeCallLoan.currency === "SOL" ? "S/." : "$"} {moras.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Script box */}
                  <div className="p-3.5 bg-rose-950/5 border border-rose-500/20 rounded-xl space-y-2">
                    <div className="flex justify-between items-center text-[8px] font-bold font-mono">
                      <span className="text-rose-400 uppercase font-bold">{scriptTitle}</span>
                      <span className="text-zinc-500 italic">Voz: {scriptTone}</span>
                    </div>
                    <div className="space-y-1.5 leading-relaxed text-[9.5px] text-zinc-300 italic">
                      {scriptParagraphs.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>
                  </div>

                  {/* Compromise Form */}
                  <div className="space-y-3 pt-3 border-t border-zinc-900">
                    <span className="text-[8px] font-bold text-zinc-500 uppercase block font-mono font-bold">REGISTRO DE COMPROMISO ADMINISTRATIVO</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-sans">
                      <div>
                        <label className="text-[7.5px] text-zinc-500 block mb-1 uppercase font-bold">Fecha Prometida de Pago</label>
                        <input
                          type="date"
                          value={compromisoFecha}
                          onChange={(e) => setCompromisoFecha(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-900 p-1.5 rounded-lg text-white font-sans text-[10px]"
                        />
                      </div>
                      <div>
                        <label className="text-[7.5px] text-zinc-550 block mb-1 uppercase font-bold">Observación / Nota Especial</label>
                        <input
                          type="text"
                          placeholder="Compromiso verbal de pagar..."
                          value={compromisoNota}
                          onChange={(e) => setCompromisoNota(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-900 p-1.5 rounded-lg text-white font-sans text-[10px]"
                        />
                      </div>
                    </div>

                    <button
                      onClick={async () => {
                        if (!compromisoFecha) {
                          alert("Debe ingresar una fecha comprometida para registrar la gestión.");
                          return;
                        }
                        try {
                          await updateDoc(doc(db, "loans", activeCallLoan.id), {
                            statusGestion: "compromiso_pago",
                            compromisoFecha: compromisoFecha,
                            compromisoNota: compromisoNota,
                            updatedByAdmin: currentUserEmail,
                          });

                          await logFinancialAction(
                            activeCallLoan.userId,
                            activeCallLoan.id,
                            "REGISTRO_GESTION_COBRANZA",
                            0,
                            activeCallLoan.currency || "SOL",
                            `Gestión de cobranza registrada por ${currentUserEmail}. Compromiso: ${compromisoFecha} - ${compromisoNota}`
                          );

                          onAddNotification(
                            "📞 GESTIÓN DE COBRANZA GUARDADA",
                            `Compromiso para el ${compromisoFecha} registrado con éxito sobre cliente ${clientName}.`,
                            "info"
                          );

                          setActiveCallLoan(null);
                          setCompromisoFecha("");
                          setCompromisoNota("");
                        } catch (err: any) {
                          alert(`Error al guardar: ${err.message}`);
                        }
                      }}
                      className="w-full py-2 bg-gradient-to-r from-teal-500/20 to-emerald-500/20 hover:brightness-110 border border-emerald-500/30 text-white font-sans font-black text-[9px] uppercase tracking-wider rounded-xl transition cursor-pointer shadow-lg mt-2 font-bold"
                    >
                      ✓ Guardar Compromiso de Pago en Crédito
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ==================== CUSTOM MODAL: REINICIAR Y LIMPIAR SISTEMA ==================== */}
      {showClearDbModal && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl flex items-center justify-center z-[101] p-4 text-left font-sans text-xs">
          <div className="bg-[#0b0c0e] border border-red-950 rounded-3xl p-6 max-w-sm w-full text-zinc-300 relative shadow-2xl">
            {!isClearingProgress ? (
              <>
                <button
                  onClick={() => setShowClearDbModal(false)}
                  className="absolute top-4 right-4 text-zinc-500 hover:text-white font-mono text-[10px] font-bold cursor-pointer"
                >
                  ✕ Cerrar
                </button>

                <div className="flex items-center gap-2 text-rose-500 mb-3">
                  <AlertTriangle className="w-5 h-5" />
                  <span className="text-[9px] font-black uppercase tracking-wider font-mono">
                    ÁREA RESTRINGIDA DEL ADMINISTRADOR
                  </span>
                </div>

                <h3 className="text-xs font-black text-white uppercase tracking-tight mb-2">
                  💥 Barrido Completo del Sistema
                </h3>

                <p className="text-[10px] text-zinc-400 leading-relaxed font-sans mb-4">
                  Esta acción realizará un <strong className="text-white">reinicio destructivo general</strong> en la base de datos de operaciones.
                  Se eliminarán todos los préstamos, abonos, ingresos/egresos, arqueos de caja, socios clientes del sistema, y cajas bovedas registradas.
                </p>

                <div className="bg-red-950/20 border border-red-900/30 rounded-2xl p-3.5 mb-4 space-y-1 text-red-200">
                  <p className="text-[9px] font-bold uppercase tracking-wider font-mono text-rose-400">⚠️ EFECTO INMEDIATO:</p>
                  <ul className="list-disc pl-4 text-[9.5px] space-y-1 text-zinc-400">
                    <li>La cartera volverá a S/. 0 y $ 0.</li>
                    <li>Se removerán todas las conexiones y cajas de operaciones.</li>
                    <li>Se mantendrá únicamente su cuenta de Administrador limpia.</li>
                  </ul>
                </div>

                <div className="flex gap-2.5">
                  <button
                    onClick={() => setShowClearDbModal(false)}
                    className="flex-1 py-2 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/50 text-zinc-400 hover:text-white font-sans font-bold text-[9px] uppercase rounded-xl transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleClearDatabase}
                    className="flex-1 py-2 bg-gradient-to-r from-red-600 to-red-850 hover:brightness-110 border border-red-700 text-white font-sans font-black text-[9px] uppercase rounded-xl transition cursor-pointer shadow-lg font-bold"
                  >
                    🔥 Ejecutar Purga Total
                  </button>
                </div>
              </>
            ) : (
              <div className="py-6 flex flex-col items-center justify-center text-center">
                <RefreshCw className="w-8 h-8 text-rose-500 animate-spin mb-4" />
                <h4 className="text-[10px] font-black text-white uppercase font-mono tracking-widest">
                  EJECUTANDO PURGA GENERAL
                </h4>
                <p className="text-[9px] text-rose-300 font-mono mt-2 animate-pulse">
                  {isClearingProgress}
                </p>
                <div className="w-full bg-zinc-950 border border-white/5 rounded-full h-1.5 overflow-hidden mt-4 max-w-[200px]">
                  <div className="bg-rose-500 h-full w-2/3 animate-pulse rounded-full"></div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SECURE DIALOG: CUSTOM CONFIRMATION MODAL ==================== */}
      {confirmDialog && confirmDialog.isOpen && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl flex items-center justify-center z-[102] p-4 text-left font-sans text-xs animate-[fadeIn_0.15s_ease-out]">
          <div className="bg-[#0b0c0e] border border-amber-950/40 rounded-3xl p-6 max-w-sm w-full text-zinc-300 relative shadow-2xl">
            <button
              onClick={() => setConfirmDialog(null)}
              className="absolute top-4 right-4 text-zinc-500 hover:text-white font-mono text-[10px] font-bold cursor-pointer"
            >
              ✕ Cerrar
            </button>

            <div className="flex items-center gap-2 text-amber-500 mb-3">
              <AlertCircle className="w-5 h-5 text-amber-400" />
              <span className="text-[9px] font-black uppercase tracking-wider font-mono">
                REQUERIDO POR SISTEMA
              </span>
            </div>

            <h3 className="text-xs font-black text-white uppercase tracking-tight mb-2">
              {confirmDialog.title}
            </h3>

            <p className="text-[10px] text-zinc-400 leading-relaxed font-sans mb-4">
              {confirmDialog.description}
            </p>

            <div className="flex gap-2.5">
              <button
                onClick={() => setConfirmDialog(null)}
                className="flex-1 py-2 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/50 text-zinc-400 hover:text-white font-sans font-bold text-[9px] uppercase rounded-xl transition cursor-pointer"
              >
                Declinar
              </button>
              <button
                onClick={() => {
                  try {
                    confirmDialog.onConfirm();
                  } catch (e) {
                    console.error("Error executing confirm handler:", e);
                  }
                }}
                className="flex-1 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 border border-amber-500 text-black font-sans font-black text-[9px] uppercase rounded-xl transition cursor-pointer font-bold shadow-lg"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== AI RISKS INSIGHTS MODAL (GEMINI POWERED) ==================== */}
      {aiInsightUser && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl flex items-center justify-center z-[101] p-4 text-left font-sans text-xs animate-[fadeIn_0.15s_ease-out]">
          <div className="bg-[#0b0c0e] border border-zinc-900 rounded-3xl p-6 max-w-2xl w-full text-zinc-300 relative shadow-2xl flex flex-col max-h-[85vh]">
            <button
              onClick={() => setAiInsightUser(null)}
              className="absolute top-4 right-4 text-zinc-500 hover:text-white font-mono text-[10px] font-bold cursor-pointer"
            >
              ✕ Cerrar
            </button>

            <div className="flex items-center gap-2 text-sky-400 mb-3 font-mono">
              <Sparkles className="w-5 h-5 text-sky-400 animate-pulse" />
              <span className="text-[9px] font-black uppercase tracking-widest">
                PRESTAKASH COGNITIVE RISK ENGINE — IA
              </span>
            </div>

            <div className="border-b border-zinc-900 pb-3 mb-4">
              <h3 className="text-sm font-black text-white uppercase tracking-tight flex items-center gap-2">
                📂 Reporte Analítico: {aiInsightUser.fullName}
              </h3>
              <p className="text-[10px] text-zinc-500 mt-1">
                Expediente financiero automatizado y auditoría de solvencia generados mediante modelos cognitivos de Gemini AI.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 overflow-y-auto pr-1 flex-1 py-1">
              {/* Quick Info Sidebar */}
              <div className="md:col-span-1 bg-black/50 border border-zinc-900 p-3.5 rounded-2xl space-y-3 font-mono h-fit text-[10px]">
                <span className="text-[8px] font-black text-amber-500 block uppercase border-b border-zinc-900 pb-1 font-mono">
                  📊 FICHA DECLARADA
                </span>
                
                <div className="space-y-2">
                  <div>
                    <span className="text-zinc-500 block text-[8px] uppercase">DNI Registro:</span>
                    <strong className="text-zinc-300 font-bold">{aiInsightUser.dni || "-"}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[8px] uppercase">Celular:</span>
                    <strong className="text-zinc-300 font-bold">{aiInsightUser.phone || "-"}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[8px] uppercase">Nivel de Grado:</span>
                    <strong className="text-zinc-300 font-bold">{aiInsightUser.academic?.degreeLevel || "No Declara"}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[8px] uppercase">Flujo Económico:</span>
                    <span className="text-emerald-400 font-bold block pb-0.5">
                      Ingreso: S/. {aiInsightUser.economic?.monthlyIncome || 0}
                    </span>
                    <span className="text-rose-400 font-bold block">
                      Egreso: S/. {aiInsightUser.economic?.monthlyExpenses || 0}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[8px] uppercase">Deudas Externas:</span>
                    <span className="text-yellow-500 font-bold block">
                      Deuda: S/. {aiInsightUser.economic?.existingDebts || 0}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[8px] uppercase">Vivienda mensual:</span>
                    <strong className="text-zinc-300 font-bold text-[9px]">
                      S/. {aiInsightUser.housing?.monthlyPayment || 0} ({aiInsightUser.housing?.housingType || "-"})
                    </strong>
                  </div>
                </div>

                <button
                  disabled={loadingInsight}
                  onClick={() => handleGenerateUserInsight(aiInsightUser)}
                  className="w-full mt-2 py-2 bg-sky-500 hover:brightness-110 text-zinc-950 font-black tracking-wider uppercase text-[8.5px] rounded-xl cursor-pointer disabled:opacity-50 transition"
                >
                  {loadingInsight ? "⚡ Analizando..." : "🔄 Regenerar Reporte"}
                </button>
              </div>

              {/* Markdown Analytics Box */}
              <div className="md:col-span-2 bg-black/80 border border-zinc-900 rounded-2xl p-4 overflow-y-auto max-h-[50vh] md:max-h-[60vh]">
                {loadingInsight ? (
                  <div className="flex flex-col items-center justify-center py-12 text-zinc-500 font-mono text-[10px]">
                    <div className="w-6 h-6 border-2 border-sky-450 border-t-transparent rounded-full animate-spin mb-3"></div>
                    <span className="animate-pulse">PROCESANDO EXPEDIENTE COGNITIVO...</span>
                    <span className="text-[8px] text-zinc-650 mt-1">Conectando con Gemini 3.5 en los servidores Prestakash Wk</span>
                  </div>
                ) : aiInsightText ? (
                  <div className="space-y-2 text-[10.5px] leading-relaxed text-zinc-300">
                    {renderInsightMarkdown(aiInsightText)}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-zinc-500 font-mono">
                    <span className="mb-2 text-center">No se ha cargado análisis predictivo de IA para este socio.</span>
                    <button
                      onClick={() => handleGenerateUserInsight(aiInsightUser)}
                      className="px-3 py-1.5 bg-sky-500 text-zinc-950 font-bold text-[9px] uppercase rounded-lg cursor-pointer"
                    >
                      🧬 Iniciar Consultoría de Riesgos IA
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-zinc-900 pt-3 mt-4 flex justify-between items-center text-zinc-600 text-[8px] font-mono">
              <span>MODELO COGNITIVO: gemini-3.5-flash</span>
              <button
                onClick={() => setAiInsightUser(null)}
                className="px-4 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white font-bold text-[9px] uppercase rounded-xl cursor-pointer transition border border-white/5"
              >
                Cerrar Dossier IA
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ==================== SECURE DIALOG: CUSTOM INPUT PROMPT MODAL ==================== */}
      {promptDialog && promptDialog.isOpen && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl flex items-center justify-center z-[202] p-4 text-left font-sans text-xs animate-[fadeIn_0.15s_ease-out]">
          <div className="bg-[#0b0c0e] border border-amber-950/40 rounded-3xl p-6 max-w-sm w-full text-zinc-300 relative shadow-2xl">
            <button
              onClick={() => setPromptDialog(null)}
              className="absolute top-4 right-4 text-zinc-500 hover:text-white font-mono text-[10px] font-bold cursor-pointer"
            >
              ✕ Cerrar
            </button>

            <div className="flex items-center gap-2 text-amber-500 mb-3">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="text-[9px] font-black uppercase tracking-wider font-mono">
                CONTROL ADMINISTRATIVO PRESTAKASH
              </span>
            </div>

            <h3 className="text-xs font-black text-white uppercase tracking-tight mb-2 border-b border-zinc-900 pb-2">
              {promptDialog.title}
            </h3>

            {promptDialog.description && (
              <p className="text-[10px] text-zinc-400 leading-relaxed font-sans mb-4">
                {promptDialog.description}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const values: Record<string, string> = {};
                promptDialog.inputs.forEach((input) => {
                  values[input.key] = (formData.get(input.key) as string) || '';
                });
                promptDialog.onSubmit(values);
              }}
              className="space-y-4"
            >
              {promptDialog.inputs.map((input) => (
                <div key={input.key} className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-zinc-400 block font-mono">
                    {input.label}
                  </label>
                  <input
                    name={input.key}
                    type="text"
                    defaultValue={input.defaultValue}
                    placeholder={input.placeholder || ''}
                    className="w-full bg-[#131416] border border-zinc-850 focus:border-amber-500 rounded-xl p-2.5 text-[11px] font-mono text-white outline-none transition-colors"
                    required
                    autoFocus={promptDialog.inputs[0]?.key === input.key}
                  />
                </div>
              ))}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPromptDialog(null)}
                  className="flex-1 py-3.5 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/50 text-zinc-400 hover:text-white font-sans font-black text-[9px] uppercase rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 border border-amber-500 text-black font-sans font-black text-[9px] uppercase rounded-xl transition cursor-pointer font-bold shadow-lg"
                >
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NATIVE-FEELING MOBILE BOTTOM NAVIGATION BAR */}
      <div className="fixed bottom-0 left-0 right-0 z-[120] bg-zinc-950/95 backdrop-blur-xl border-t border-zinc-900 px-4 py-2.5 pb-safe-bottom flex justify-around items-center lg:hidden shadow-[0_-8px_24px_rgba(0,0,0,0.8)]">
        <button
          onClick={() => {
            setAdminTab("dashboard");
            setIsMobileMenuOpen(false);
          }}
          className={`flex flex-col items-center gap-1 transition-all cursor-pointer ${
            adminTab === "dashboard" ? "text-amber-400 scale-105" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[8.5px] font-bold tracking-tight font-sans">Inicio</span>
        </button>

        <button
          onClick={() => {
            setAdminTab("users");
            setIsMobileMenuOpen(false);
          }}
          className={`flex flex-col items-center gap-1 transition-all cursor-pointer relative ${
            adminTab === "users" ? "text-emerald-400 scale-105" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[8.5px] font-bold tracking-tight font-sans">Clientes</span>
        </button>

        <button
          onClick={() => {
            setAdminTab("cobranzas");
            setIsMobileMenuOpen(false);
          }}
          className={`flex flex-col items-center gap-1 transition-all cursor-pointer ${
            adminTab === "cobranzas" ? "text-rose-400 scale-105" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          <Phone className="w-5 h-5" />
          <span className="text-[8.5px] font-bold tracking-tight font-sans">Cobranzas</span>
        </button>

        <button
          onClick={() => {
            setAdminTab("evaluations");
            setIsMobileMenuOpen(false);
          }}
          className={`flex flex-col items-center gap-1 transition-all cursor-pointer relative ${
            adminTab === "evaluations" ? "text-amber-400 scale-105" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          <FileCheck className="w-5 h-5" />
          {compliancePendingUsers.length + 
           loans.filter(l => l.status === 'pendiente_revision' || l.status === 'Pendiente').length + 
           investments.filter(i => i.status === 'pending_approval' || i.status === 'pending' || i.status === 'intent_pending').length > 0 && (
            <span className="absolute -top-1 -right-2 bg-amber-500 text-black text-[7px] font-black w-4 h-4 rounded-full flex items-center justify-center border border-zinc-950 scale-90 animate-pulse">
              {compliancePendingUsers.length + 
               loans.filter(l => l.status === 'pendiente_revision' || l.status === 'Pendiente').length + 
               investments.filter(i => i.status === 'pending_approval' || i.status === 'pending' || i.status === 'intent_pending').length}
            </span>
          )}
          <span className="text-[8.5px] font-bold tracking-tight font-sans">Aprobaciones</span>
        </button>

        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className={`flex flex-col items-center gap-1 transition-all cursor-pointer ${
            isMobileMenuOpen ? "text-amber-400 scale-105 animate-pulse" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="text-[8.5px] font-bold tracking-tight font-sans">Menú ({isMobileMenuOpen ? "Cerrar" : "Ver"})</span>
        </button>
      </div>
    </div>
  );
}

// Local JSX Markdown Formatter for beautiful visual outputs from Gemini AI
function renderInsightMarkdown(txt: string) {
  if (!txt) return null;
  return txt.split("\n").map((line, idx) => {
    const cleanLine = line.trim();
    if (cleanLine.startsWith("### ")) {
      return (
        <h4 key={idx} className="text-zinc-100 font-bold text-[11px] mt-4 mb-1.5 border-b border-zinc-900 pb-0.5 uppercase tracking-wide">
          {cleanLine.replace("### ", "")}
        </h4>
      );
    }
    if (cleanLine.startsWith("## ")) {
      return (
        <h3 key={idx} className="text-amber-400 font-extrabold text-[12px] mt-4 mb-2 uppercase tracking-wide border-l-2 border-l-amber-500 pl-2">
          {cleanLine.replace("## ", "")}
        </h3>
      );
    }
    if (cleanLine.startsWith("# ")) {
      return (
        <h2 key={idx} className="text-teal-400 font-black text-[13px] mt-5 mb-2 border-b-2 border-b-zinc-900 pb-1 uppercase font-mono tracking-widest text-center">
          {cleanLine.replace("# ", "")}
        </h2>
      );
    }
    if (cleanLine.startsWith("- ") || cleanLine.startsWith("* ")) {
      const bulletText = cleanLine.substring(2);
      return (
        <li key={idx} className="text-[10.5px] text-zinc-300 list-disc ml-4 py-0.5 leading-relaxed font-sans">
          {renderInsightInlineBold(bulletText)}
        </li>
      );
    }
    if (cleanLine === "") {
      return <div key={idx} className="h-1.5"></div>;
    }
    return (
      <p key={idx} className="text-[10.5px] text-zinc-400 leading-relaxed font-sans mb-1">
        {renderInsightInlineBold(cleanLine)}
      </p>
    );
  });
}

function renderInsightInlineBold(text: string) {
  const parts = text.split("**");
  return parts.map((part, i) => {
    if (i % 2 === 1) {
      return <strong key={i} className="text-zinc-100 font-bold">{part}</strong>;
    }
    return part;
  });
}
