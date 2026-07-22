
import { AdminSidebar } from './admin/AdminSidebar';
import { AdminTabDashboard } from './admin/Tabs/AdminTabDashboard';
import { AdminTabEvaluations } from './admin/Tabs/AdminTabEvaluations';
import { AdminTabLoans } from './admin/Tabs/AdminTabLoans';
import { AdminTabVouchers } from './admin/Tabs/AdminTabVouchers';
import { AdminTabUsers } from './admin/Tabs/AdminTabUsers';
import { AdminTabCajas } from './admin/Tabs/AdminTabCajas';
import { AdminTabCobranzas } from './admin/Tabs/AdminTabCobranzas';
import { AdminTabAdmins } from './admin/Tabs/AdminTabAdmins';
import { AdminTabComisiones } from './admin/Tabs/AdminTabComisiones';
import { AdminTabLogs } from './admin/Tabs/AdminTabLogs';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useAppStore } from '../store/useAppStore';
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
  
  const {
    users: rawUsers,
    userBinaries,
    loans,
    investments,
    withdrawalRequests,
    profileChangeRequests,
    cajas,
    limitExpansions,
    referrals,
    financialLogs,
    initializeAdminListeners,
    isAdminDataLoading,
    currentUserProfile
  } = useAppStore();
  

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

  
  
  
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [profileRequestFilter, setProfileRequestFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [selectedAllocationCajaId, setSelectedAllocationCajaId] = useState<string>('');
  const [selectedPayoutCajaId, setSelectedPayoutCajaId] = useState<string>('');
  const [withdrawalPayoutOpNum, setWithdrawalPayoutOpNum] = useState<string>('');
  const [withdrawalPayoutBank, setWithdrawalPayoutBank] = useState<string>('BCP');
  
  const loading = isAdminDataLoading;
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
  const [selectedCurrency, setSelectedCurrency] = useState<"SOL"|"USD">("SOL");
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
  const [cobranzasActiveTab, setCobranzasActiveTab] = useState<'mora' | 'agenda' | 'activos'>('mora');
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
  
  
  const [dossierSections, setDossierSections] = useState<any[]>([]);
  const [isEditingDossier, setIsEditingDossier] = useState<boolean>(false);
  const [editDossierForm, setEditDossierForm] = useState<any>({});
  
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState<number>(1);
  const [lightboxRotation, setLightboxRotation] = useState<number>(0);

  const handleClearDatabase = async () => {
    setConfirmDialog({
      isOpen: true,
      title: "Limpiar Base de Datos",
      description: "Esta acción está desactivada por seguridad en el entorno de producción.",
      confirmLabel: "Entendido",
      onConfirm: () => setConfirmDialog(null)
    });
  };
  const handleGenerateUserInsight = async (uid?: string) => {
    onAddNotification({
      id: Date.now().toString(),
      title: "Función en Construcción",
      message: "La generación de insights con IA estará disponible en la próxima actualización.",
      type: "info",
      timestamp: new Date().toISOString(),
      read: false,
    });
  };

  
  const [filterPaymentState, setFilterPaymentState] = useState<string>('all');
  const [filterVencimiento, setFilterVencimiento] = useState<string>('all');
  const [filterVencimientoDate, setFilterVencimientoDate] = useState<string>('');
  const [filterAmountMin, setFilterAmountMin] = useState<string>('');
  const [filterAmountMax, setFilterAmountMax] = useState<string>('');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotationAngle, setRotationAngle] = useState<number>(0);

  const handleAddCollectorNote = async (userId: string, noteText: string) => {
    try {
      if (!noteText.trim()) return;
      const userDoc = rawUsers.find((u: any) => u.id === userId);
      if (!userDoc) return;
      const currentNotes = userDoc.collectorNotes || [];
      const newNote = {
        id: Date.now().toString(),
        text: noteText,
        author: currentUserEmail,
        timestamp: new Date().toISOString()
      };
      await updateDoc(doc(db, "users", userId), {
        collectorNotes: [...currentNotes, newNote]
      });
      onAddNotification({
        id: Date.now().toString(),
        title: "Nota Guardada",
        message: "La nota ha sido registrada.",
        type: "success",
        timestamp: new Date().toISOString(),
        read: false,
      });
    } catch (e) {
      console.error(e);
      alert("Error al guardar nota");
    }
  };

  const handleAddCustomTag = async (userId: string, tag: string) => {
    try {
      const userDoc = rawUsers.find((u: any) => u.id === userId);
      if (!userDoc) return;
      const currentTags = userDoc.customTags || [];
      if (currentTags.includes(tag)) return;
      await updateDoc(doc(db, "users", userId), {
        customTags: [...currentTags, tag]
      });
      onAddNotification({
        id: Date.now().toString(),
        title: "Etiqueta Añadida",
        message: `Se añadió la etiqueta ${tag}`,
        type: "info",
        timestamp: new Date().toISOString(),
        read: false,
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveCustomTag = async (userId: string, tag: string) => {
    try {
      const userDoc = rawUsers.find((u: any) => u.id === userId);
      if (!userDoc) return;
      const currentTags = userDoc.customTags || [];
      await updateDoc(doc(db, "users", userId), {
        customTags: currentTags.filter((t: string) => t !== tag)
      });
    } catch (e) {
      console.error(e);
    }
  };

  
  const [expandedUserDossierId, setExpandedUserDossierId] = useState<string | null>(null);
  
  const [adminInvestRejections, setAdminInvestRejections] = useState<any>({});
  const [adminInvestAmounts, setAdminInvestAmounts] = useState<any>({});
  const [adminInvestOps, setAdminInvestOps] = useState<any>({});
  const [adminInvestBanks, setAdminInvestBanks] = useState<any>({});
  const [adminDisburseOps, setAdminDisburseOps] = useState<any>({});
  const [adminDisburseVouchers, setAdminDisburseVouchers] = useState<any>({});
  
  const [arqueoCajaId, setArqueoCajaId] = useState<string>('');
  const [arqueoRealBalance, setArqueoRealBalance] = useState<string>('');
  const [arqueoNotes, setArqueoNotes] = useState<string>('');
  const [arqueosHistory, setArqueosHistory] = useState<any[]>([]);
  
  const [fondeoCajaId, setFondeoCajaId] = useState<string>('');
  const [fondeoAmount, setFondeoAmount] = useState<string>('');
  const [fondeoConcept, setFondeoConcept] = useState<string>('');
  
  const [cajaMovimientos, setCajaMovimientos] = useState<any[]>([]);

  const handleSaveSystemSettings = async (a?: any, b?: any) => {
    onAddNotification({
      id: Date.now().toString(),
      title: "Ajustes Guardados",
      message: "Las configuraciones se han guardado temporalmente.",
      type: "success",
      timestamp: new Date().toISOString(),
      read: false,
    });
  };
  const handleToggleBlockUser = async (userId: string, currentBlocked: boolean) => {
    try {
      await updateDoc(doc(db, "users", userId), {
        isBlocked: !currentBlocked,
        updatedAt: new Date().toISOString()
      });
      onAddNotification({
        id: Date.now().toString(),
        title: !currentBlocked ? "Usuario Bloqueado" : "Usuario Desbloqueado",
        message: `El estado de acceso del usuario ha sido actualizado.`,
        type: "alert",
        timestamp: new Date().toISOString(),
        read: false,
      });
    } catch (error) {
      console.error("Error toggling block status: ", error);
      alert("Hubo un error al cambiar el estado del usuario.");
    }
  };
  const handleDeleteUserDoc = async (userId: string, userName: string = '') => {
    setConfirmDialog({
      isOpen: true,
      title: "Purgar Registro",
      description: `¿Estás seguro de que deseas purgar (eliminar permanentemente) el registro de ${userName}? Esta acción es irreversible.`,
      confirmLabel: "Eliminar Definitivamente",
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, "users", userId));
          onAddNotification({
            id: Date.now().toString(),
            title: "Registro Eliminado",
            message: `El usuario ${userName} fue purgado correctamente.`,
            type: "alert",
            timestamp: new Date().toISOString(),
            read: false,
          });
          setConfirmDialog(null);
        } catch (error) {
          console.error("Error purging user: ", error);
          alert("No se pudo purgar el registro.");
          setConfirmDialog(null);
        }
      }
    });
  };
  const handleCreateArqueoCaja = async () => {
    onAddNotification({
      id: Date.now().toString(),
      title: "Arqueo Registrado",
      message: "El cuadre de caja ha sido procesado (Simulado).",
      type: "success",
      timestamp: new Date().toISOString(),
      read: false,
    });
  };
  const handleFondeoCaja = async () => {
    onAddNotification({
      id: Date.now().toString(),
      title: "Fondeo Registrado",
      message: "La inyección de capital ha sido registrada (Simulado).",
      type: "success",
      timestamp: new Date().toISOString(),
      read: false,
    });
  };


  useEffect(() => {
    const cleanup = initializeAdminListeners();
    return () => cleanup();
  }, [initializeAdminListeners]);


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
        (u.documents &&
          (u.documents.selfie ||
            u.documents.dniFront ||
            u.documents.dniBack ||
            u.documents.utilityBill))),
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
        body: `Excelente noticia: su solicitud de ampliación de línea de crédito ha sido evaluada y APROBADA por el monto de ${isSol ? "S/. " : "$ "}${approvedAmount.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}. Su saldo ya se encuentra disponible para giros inmediatos.`,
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
            `🚫 ERROR DE TESORERÍA: Liquidez insuficiente.
Ninguna caja activa en ${loanObj.currency} cuenta con saldo suficiente (${formattedAmt}) para autorizar el desembolso de este crédito.`,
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
          body: `Su solicitud de préstamo con ID ${loanId} por ${loanObj.currency === 'SOL' ? 'S/.' : '$'} ${loanObj.amount.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha cambiado de estado a "${newStatus.toUpperCase()}" por el comité administrativo de Prestakash Wk.`,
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

  const handleToggleMora = async (loanId: string, currentStatus: boolean) => {
    try {
      setPromptDialog({
        isOpen: true,
        title: !currentStatus ? "⚠️ Desactivar Mora del Crédito" : "✅ Reactivar Mora del Crédito",
        message: !currentStatus 
          ? "Esta acción detendrá el cálculo automático de intereses moratorios diarios para este préstamo. El saldo por mora actual será congelado o llevado a cero para las cuotas impagas. ¿Deseas confirmar la excepción de mora?"
          : "El crédito volverá a devengar penalidad del 0.95% diario sobre las cuotas en retraso de acuerdo a las cláusulas de contrato original. ¿Confirmar?",
        onConfirm: async () => {
          try {
            await updateDoc(doc(db, "loans", loanId), {
              disableMora: !currentStatus,
              updatedAt: new Date().toISOString()
            });
            await logFinancialAction({
              operationType: "AJUSTE_MORA",
              userId: currentUserEmail || "admin",
              targetUserId: loanId,
              amount: 0,
              currency: "SOL",
              status: "COMPLETED",
              details: `Admin ${currentUserEmail} ha ${!currentStatus ? 'DESACTIVADO' : 'ACTIVADO'} la penalidad por mora para el préstamo ${loanId}.`
            });
            onAddNotification(`Mora ${!currentStatus ? 'desactivada' : 'activada'} correctamente.`, "success");
            setPromptDialog({ isOpen: false, title: "", message: "", onConfirm: () => {} });
          } catch (error) {
            console.error("Error toggling mora:", error);
            onAddNotification("Error al cambiar estado de la mora.", "error");
          }
        }
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleChangeInstallmentDate = async (loanId: string, instNum: number, newDate: string, updateFuture: boolean) => {
    try {
      const loanObj = loans.find(l => l.id === loanId);
      if (!loanObj) return;
      if (!loanObj.schedule) return;

      const updatedSchedule = [...loanObj.schedule];
      const instIndex = updatedSchedule.findIndex(i => i.num === instNum);
      if (instIndex === -1) return;

      const oldDate = updatedSchedule[instIndex].dueDate;

      const parts = newDate.split("-");
      if (parts.length !== 3) return;
      const formattedNewDate = `${parts[2]}/${parts[1]}/${parts[0]}`;

      if (updateFuture) {
        const origDateObj = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2]));
        const oldParts = oldDate.split("/");
        let oldDateObj = new Date();
        if (oldParts.length === 3) {
          oldDateObj = new Date(parseInt(oldParts[2]), parseInt(oldParts[1])-1, parseInt(oldParts[0]));
        } else {
           oldDateObj = parsePeDate(oldDate);
        }
        
        const diffMs = origDateObj.getTime() - oldDateObj.getTime();
        
        for (let i = instIndex; i < updatedSchedule.length; i++) {
            if (i === instIndex) {
              updatedSchedule[i].dueDate = formattedNewDate;
            } else {
              const p = updatedSchedule[i].dueDate.split("/");
              let d = new Date();
              if (p.length === 3) {
                d = new Date(parseInt(p[2]), parseInt(p[1])-1, parseInt(p[0]));
              } else {
                d = parsePeDate(updatedSchedule[i].dueDate);
              }
              d.setTime(d.getTime() + diffMs);
              const dd = String(d.getDate()).padStart(2, '0');
              const mm = String(d.getMonth() + 1).padStart(2, '0');
              const yyyy = d.getFullYear();
              updatedSchedule[i].dueDate = `${dd}/${mm}/${yyyy}`;
            }
        }
      } else {
        updatedSchedule[instIndex].dueDate = formattedNewDate;
      }

      await updateDoc(doc(db, "loans", loanId), {
        schedule: updatedSchedule,
        updatedAt: new Date().toISOString()
      });

      await logFinancialAction({
        operationType: "REPROGRAMACION_FECHA",
        userId: currentUserEmail || "admin",
        targetUserId: loanObj.userId,
        amount: 0,
        currency: loanObj.currency || "SOL",
        status: "COMPLETED",
        details: `Admin ${currentUserEmail} cambió la fecha de la cuota ${instNum} del préstamo ${loanId} de ${oldDate} a ${formattedNewDate}${updateFuture ? ' (y subsecuentes)' : ''}.`
      });

      onAddNotification("Fecha de cuota actualizada exitosamente.", "success");
    } catch (error) {
      console.error("Error changing installment date:", error);
      onAddNotification("Error al cambiar la fecha de la cuota.", "error");
    }
  };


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
        `✅ ¡Cobranza In-App Despachada!
Se ha insertado la notificación oficial de cobranza en el buzón de notificaciones del socio ${inst.clientName}.`,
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

  const activeAdminProfile = rawUsers.find((u: any) => u.email === currentUserEmail) || null;
  const isSuperAdmin = currentUserEmail === 'prestakashwk@gmail.com' || activeAdminProfile?.email === 'prestakashwk@gmail.com';
  const permissions = activeAdminProfile?.permissions || {};

  const canViewDashboard = isSuperAdmin || permissions.dashboard;
  const canViewEvaluations = isSuperAdmin || permissions.evaluations;
  const canViewUsers = isSuperAdmin || permissions.users;
  const canViewCobranzas = isSuperAdmin || permissions.cobranzas;
  const canViewCajas = isSuperAdmin || permissions.cajas;
  const canViewAdmins = isSuperAdmin || permissions.admins;

  return (
<div className="flex h-screen bg-black overflow-hidden font-sans text-zinc-100">
    <AdminSidebar {...{isMobileMenuOpen, setIsMobileMenuOpen, adminTab, setAdminTab, compliancePendingUsers, onLogout, currentUserEmail}} />
    <div
      id="admin_full_workspace"
      className="flex-1 w-full overflow-y-auto relative p-1 text-left font-sans text-xs text-zinc-300 space-y-4 pb-24 lg:pb-4"
    >
      {canViewDashboard && adminTab === "dashboard" && <AdminTabDashboard {...{cronStatus, setCronStatus, cobranzasActiveTab, setCobranzasActiveTab, setActiveCallLoan, setCompromisoFecha, setCompromisoNota, searchQuery, setSearchQuery, users, geofencingAlerts, rawUsers, setSelectedProfileUser, setAdminTab, compliancePendingUsers, totalCajasSoles, totalAtrasadosCount, setApprovalsActiveTab, setCajasActiveTab, settingsSuccessMessage, setBypassLocation, bypassLocation, setBypassNotifications, bypassNotifications, isSavingSettings, handleSaveSystemSettings}} />}
      {canViewEvaluations && adminTab === "evaluations" && <AdminTabEvaluations {...{withdrawalPayoutOpNum, setWithdrawalPayoutOpNum, selectedPayoutCajaId, withdrawalPayoutBank, approvalsActiveTab, selectedCurrency, setApprovalsActiveTab, compliancePendingUsers, loans, investments, expansions, withdrawalRequests, loansWithPendingVouchers, searchQuery, setExpandedUserDossierId, expandedUserDossierId, setSelectedUserDoc, setLightboxImage, setLightboxZoom, setLightboxRotation, runningActions, setPromptDialog, handleRejectCompliance, handleApproveCompliance, users, LoanApprovalDeskCard, handleApproveLoanWithAdjustments, handleDenyLoanWithReason, setSelectedProfileUser, setActiveProfileTab, setViewingTicketUser, setViewingLoanRequestTicket, adminInvestRejections, formatCurrency, setAdminInvestRejections, handleUpdateInvestmentIntentStatus, cajas, adminInvestAmounts, adminInvestOps, adminInvestBanks, setAdminInvestAmounts, setAdminInvestOps, setAdminInvestBanks, setSelectedAllocationCajaId, selectedAllocationCajaId, showRejectExpansionId, rejectionReasonInput, setRejectionReasonInput, setShowRejectExpansionId, handleRejectExpansion, rawUsers, setViewingExpansionTicket, handleApproveExpansion, onAddNotification, setSelectedPayoutCajaId, setWithdrawalPayoutBank, setExpandedVoucherId, expandedVoucherId, handleRejectVoucher, handleApproveVoucher}} />}
      {isSuperAdmin && adminTab === "loans" && <AdminTabLoans {...{setExpandedLoanId, setCounterAmount, setCounterTerm, setCounterFrequency, setCounterRate, setCounterSystem, expandedLoanId, counterAmount, counterTerm, counterRate, counterFrequency, counterSystem, handleSendCounterOffer, setPromptDialog, logFinancialAction, onAddNotification, adminDisburseVouchers, setAdminDisburseVouchers, adminDisburseOps, setAdminDisburseOps, handleDisburseLoanWithCaja, loanStatusFilter, setViewingTicketUser, setViewingLoanRequestTicket, formatMoneySymbol, handleUpdateLoanStatus, formatMoneyDecimal, setLoanStatusFilter, searchQuery, handleToggleMora, handleChangeInstallmentDate}} />}
      {isSuperAdmin && adminTab === "vouchers" && <AdminTabVouchers {...{loansWithPendingVouchers, expandedVoucherId, setExpandedVoucherId, handleRejectVoucher, handleApproveVoucher, formatCurrency}} />}
      {canViewUsers && adminTab === "users" && <AdminTabUsers {...{RestructuredUsersTab, searchQuery, usersSubTab, setUsersSubTab, setSelectedProfileUser, setActiveProfileTab, setSelectedUserDoc, handleToggleBlockUser, handleDeleteUserDoc, handleApproveCompliance, handleRejectCompliance, profileChangeRequests, processedInstalments, cajaMovimientos, onAddNotification, investments, selectedCurrency, users, loans}} />}
      {canViewCajas && adminTab === "cajas" && <AdminTabCajas {...{cronStatus, setCronStatus, cobranzasActiveTab, setCobranzasActiveTab, setActiveCallLoan, setCompromisoFecha, setCompromisoNota, searchQuery, setSearchQuery, users, setCajasActiveTab, cajasActiveTab, DashboardCajas, onAddNotification, arqueoCajaId, setArqueoCajaId, arqueoRealBalance, setArqueoRealBalance, arqueoNotes, setArqueoNotes, handleCreateArqueoCaja, arqueosHistory, reportingStartDate, setReportingStartDate, reportingEndDate, setReportingEndDate, ocrExcelQuery, setOcrExcelQuery, parsePeDate, logFinancialAction, currentUserEmail, setViewingReceipt, setViewingReceiptLoan}} />}
      {canViewCobranzas && adminTab === "cobranzas" && <AdminTabCobranzas {...{cronStatus, setCronStatus, cobranzasActiveTab, setCobranzasActiveTab, setActiveCallLoan, setCompromisoFecha, setCompromisoNota, searchQuery, setSearchQuery, users, processedInstalments, onAddNotification, loanStatusFilter, setLoanStatusFilter, setViewingTicketUser, setViewingLoanRequestTicket, formatMoneySymbol, handleUpdateLoanStatus, formatMoneyDecimal, adminDisburseOps, setAdminDisburseOps, setAdminDisburseVouchers, adminDisburseVouchers, handleDisburseLoanWithCaja, expandedLoanId, setExpandedLoanId, setCounterAmount, setCounterTerm, setCounterFrequency, setCounterRate, setCounterSystem, logFinancialAction, counterAmount, counterTerm, counterRate, counterFrequency, counterSystem, handleSendCounterOffer, setPromptDialog, setFilterVencimiento, setFilterPaymentState, filterVencimiento, filterPaymentState, filterAmountMin, filterAmountMax, filterVencimientoDate, setFilterVencimientoDate, setFilterAmountMin, setFilterAmountMax, handleCopyCobranzaAlert, handleSendInAppCobranzaNotification, setConfirmDialog, handleMarkInstalmentPaid, handleToggleMora, handleChangeInstallmentDate}} />}
      {canViewAdmins && adminTab === "admins" && <AdminTabAdmins currentUserEmail={currentUserEmail} />}
      {isSuperAdmin && adminTab === "comisiones" && <AdminTabComisiones {...{ cronStatus, setCronStatus, cobranzasActiveTab, setCobranzasActiveTab, setActiveCallLoan, setCompromisoFecha, setCompromisoNota, searchQuery, setSearchQuery, users, handleRegisterManualReferral, manualReferrerId, setManualReferrerId, manualReferredName, setManualReferredName, manualReferredPhone, setManualReferredPhone, setPromptDialog, handleLinkReferralToUser, onAddNotification, handleLiquidateReferralCommission }} />}
      {isSuperAdmin && adminTab === "logs" && <AdminTabLogs {...{financialLogs: financialLogs || [], users, processedInstalments, cajaMovimientos, selectedCurrency, onAddNotification}} />}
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
                              type="number" step="any"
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
              const moras = activeCallLoan.disableMora ? 0 : (activeCallLoan.penaltyFee || (overdueDays * nextPayment * 0.0095));
              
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
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-zinc-400 font-mono font-bold">Mora: {activeCallLoan.currency === "SOL" ? "S/." : "$"} {moras.toFixed(2)}</span>
                        <button 
                          onClick={() => handleToggleMora(activeCallLoan.id, !!activeCallLoan.disableMora)}
                          className={`px-1.5 py-0.5 rounded flex items-center gap-1 font-mono text-[8px] font-bold uppercase transition-colors ${activeCallLoan.disableMora ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20' : 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'}`}
                        >
                          {activeCallLoan.disableMora ? '✅ Reactivar' : '⛔ Excepción'}
                        </button>
                      </div>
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
  return txt.split("\\n").map((line, idx) => {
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
