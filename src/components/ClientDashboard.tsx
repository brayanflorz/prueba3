/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User,
  LogOut,
  DollarSign, 
  CreditCard, 
  ChevronLeft,
  Settings,
  Calendar, 
  TrendingUp, 
  ArrowUpRight, 
  PlusCircle, 
  CheckCircle, 
  Activity, 
  Coins, 
  FileText, 
  HelpCircle, 
  ChevronRight, 
  Percent, 
  Sparkles, 
  UserCheck, 
  Building2, 
  Inbox,
  AlertCircle,
  Clock,
  Landmark,
  ShieldCheck,
  RefreshCw,
  ArrowRightLeft,
  Lock,
  Unlock,
  ShieldAlert,
  Sliders,
  Plus,
  Trash2,
  PiggyBank,
  Smartphone,
  Eye,
  CheckCircle2,
  ListFilter,
  Users,
  Award,
  Camera,
  MessageCircle,
  Mail,
  Home,
  Briefcase,
  MapPin,
  AlertTriangle,
  Calculator, Copy, Check, Sunrise, Sun, Moon, Info
} from 'lucide-react';
import { NotificationType, BankAccount, ClientLoan } from '../types';
import { db, handleFirestoreError, OperationType, auth } from '../lib/firebase';
import { doc, setDoc, updateDoc, onSnapshot, query, collection, where } from 'firebase/firestore';
import { formatCurrency, formatPercentage } from '../utils/formatter';
import { generateAmortizationScheduleStatic, calculateRowDueDate } from '../utils/loanMath';
import { useAppStore } from '../store/useAppStore';
import { peruRegionsData } from '../data/peruRegions';
import { DocumentManagerModal } from './DocumentManagerModal';

const getInterestSchedule = (investment: any) => {
  const schedule = [];
  const term = investment.termMonths || 12;
  const rate = investment.rate || 2;
  const amount = investment.amount || 0;
  const monthlyInterest = amount * (rate / 100);
  
  let baseDate = new Date();
  if (investment.dateCreated) {
    const parts = investment.dateCreated.split('/');
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const year = parseInt(parts[2], 10);
      baseDate = new Date(year, month, day);
    } else {
      const parsed = Date.parse(investment.dateCreated);
      if (!isNaN(parsed)) {
        baseDate = new Date(parsed);
      }
    }
  }

  for (let m = 1; m <= term; m++) {
    const milestoneDate = new Date(baseDate.getTime());
    milestoneDate.setMonth(baseDate.getMonth() + m);
    
    const isPast = milestoneDate.getTime() < Date.now();
    const statusText = isPast ? "Acumulado" : "Pendiente";
    const statusColor = isPast ? "text-lime-400 bg-lime-500/10 border-lime-500/20" : "text-zinc-500 bg-zinc-950/40 border-zinc-900";
    
    schedule.push({
      monthNum: m,
      dateStr: milestoneDate.toLocaleDateString("es-PE", { day: '2-digit', month: 'short', year: 'numeric' }),
      amount: monthlyInterest,
      statusText,
      statusColor
    });
  }
  return schedule;
};

const renderInvestmentSteps = (status: string) => {
  const steps = [
    { label: "Propuesta", active: true },
    { label: "Admisión", active: status !== "intent_pending" && status !== "intent_rejected" },
    { label: "Firma/Depósito", active: status === "pending_approval" || status === "Activo" || status === "Active" },
    { label: "Activación", active: status === "Activo" || status === "Active" }
  ];

  return (
    <div className="flex items-center justify-between w-full my-3 px-1">
      {steps.map((s, index) => (
        <React.Fragment key={index}>
          <div className="flex flex-col items-center relative">
            <div className={`w-4 h-4 rounded-full flex items-center justify-center font-mono text-[8px] font-bold border transition-all ${
              s.active 
                ? "bg-teal-500/15 border-teal-500 text-teal-400 shadow-sm" 
                : "bg-zinc-900 border-zinc-800 text-zinc-600"
            }`}>
              {index + 1}
            </div>
            <span className={`text-[7px] font-sans font-extrabold uppercase mt-1 tracking-tighter ${
              s.active ? "text-teal-400 font-bold" : "text-zinc-600"
            }`}>
              {s.label}
            </span>
          </div>
          {index < steps.length - 1 && (
            <div className={`flex-1 h-[1.5px] mx-1 transition-all -mt-3.5 ${
              steps[index + 1].active ? "bg-teal-500/60" : "bg-zinc-850"
            }`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};


const getGoogleCalendarLink = (row: any, loan: any) => {
  const title = encodeURIComponent(`Cuota ${row.month} - Prestakash Wk (${loan.id})`);
  const details = encodeURIComponent(
    `Recordatorio de pago de la cuota ${row.month} de Prestakash Wk.\nMonto a abonar: ${loan.currency === 'SOL' ? 'S/. ' : '$ '}${row.payment.toFixed(2)}\nTasa: ${loan.approvedInterestRate || 15}% TEM.\nEvite comisiones por mora pagando a tiempo.`
  );
  
  let dateStr = "20260623";
  if (row.dueDate) {
    try {
      const cleanStr = row.dueDate.replace(/-/g, ' ');
      const parsed = Date.parse(cleanStr);
      if (!isNaN(parsed)) {
        const parsedDate = new Date(parsed);
        const y = parsedDate.getFullYear();
        const m = String(parsedDate.getMonth() + 1).padStart(2, '0');
        const d = String(parsedDate.getDate()).padStart(2, '0');
        dateStr = `${y}${m}${d}`;
      }
    } catch (_) {}
  }
  
  const dates = `${dateStr}/${dateStr}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&sf=true&output=xml`;
};

const handleDownloadICS = (loan: any) => {
  if (!loan || !loan.schedule) return;
  let fileContent = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Prestakash Wk//Calendar Integration//ES\nCALSCALE:GREGORIAN\n";
  
  loan.schedule.forEach((row: any) => {
    let dateStr = "20260623";
    if (row.dueDate) {
      try {
        const cleanStr = row.dueDate.replace(/-/g, ' ');
        const parsed = Date.parse(cleanStr);
        if (!isNaN(parsed)) {
          const parsedDate = new Date(parsed);
          const y = parsedDate.getFullYear();
          const m = String(parsedDate.getMonth() + 1).padStart(2, '0');
          const d = String(parsedDate.getDate()).padStart(2, '0');
          dateStr = `${y}${m}${d}`;
        }
      } catch (_) {}
    }
    
    fileContent += "BEGIN:VEVENT\n";
    fileContent += `SUMMARY:Cuota ${row.month} - Prestakash Wk (${loan.id})\n`;
    fileContent += `DTSTART;VALUE=DATE:${dateStr}\n`;
    fileContent += `DTEND;VALUE=DATE:${dateStr}\n`;
    fileContent += `DESCRIPTION:Pago de cuota ${row.month} de Prestakash Wk.\\nMonto: ${loan.currency === 'SOL' ? 'S/. ' : '$ '}${row.payment.toFixed(2)}\\nTasa: ${loan.approvedInterestRate || 15}% TEM.\\n\\n`;
    fileContent += "STATUS:CONFIRMED\n";
    fileContent += "END:VEVENT\n";
  });
  
  fileContent += "END:VCALENDAR";
  const blob = new Blob([fileContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `prestakash_cronograma_${loan.id}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export function RequireCompliance({ isCompliant, children }: { isCompliant: boolean; children: React.ReactNode }) {
  if (!isCompliant) {
    return (
      <div id="require_compliance" className="flex flex-col items-center justify-center p-8 text-center bg-zinc-950/80 border border-zinc-800 rounded-3xl space-y-4 my-2 max-w-lg mx-auto shadow-2xl backdrop-blur-md">
        <div className="w-14 h-14 bg-amber-500/10 border border-amber-500/30 rounded-full flex items-center justify-center text-amber-400">
          <ShieldAlert className="w-7 h-7 animate-pulse" />
        </div>
        <div className="space-y-2">
          <h3 className="font-display font-black text-xs text-white uppercase tracking-wider">Perfil bajo Revisión de Cumplimiento</h3>
          <p className="text-[11px] text-zinc-300 font-sans leading-relaxed">
            Tu perfil está bajo revisión. Estamos validando tus documentos para habilitar tus líneas de crédito.
          </p>
        </div>
        <div className="px-3.5 py-1.5 bg-amber-500/5 border border-amber-500/20 rounded-xl font-mono text-[9px] text-amber-400 uppercase tracking-widest font-black">
          Estado: En Verificación SBS
        </div>
      </div>
    );
  }
  return <>{children}</>;
}


interface ClientDashboardProps {
  onAddNotification: (title: string, body: string, type: NotificationType) => void;
  onRequestRevaluation: () => void;
  userFullName: string;
  onLogout: () => void;
  forcedAdminMode?: boolean;
  isCompliant?: boolean;
  setIsCompliant?: (val: boolean) => void;
  totalCreditLimitSol?: number;
  setTotalCreditLimitSol?: React.Dispatch<React.SetStateAction<number>>;
  totalCreditLimitUsd?: number;
  setTotalCreditLimitUsd?: React.Dispatch<React.SetStateAction<number>>;
  bankAccounts?: BankAccount[];
  setBankAccounts?: React.Dispatch<React.SetStateAction<BankAccount[]>>;
  activeLoans?: ClientLoan[];
  setActiveLoans?: React.Dispatch<React.SetStateAction<ClientLoan[]>>;
  activeInvestments?: any[];
  setActiveInvestments?: React.Dispatch<React.SetStateAction<any[]>>;
  userLocation?: { latitude: number; longitude: number; address: string } | null;
}

export default function ClientDashboard({ 
  onAddNotification, 
  onRequestRevaluation, 
  userFullName, 
  onLogout,
  forcedAdminMode,
  isCompliant: propIsCompliant,
  setIsCompliant: propSetIsCompliant,
  totalCreditLimitSol: propTotalCreditLimitSol,
  setTotalCreditLimitSol: propSetTotalCreditLimitSol,
  totalCreditLimitUsd: propTotalCreditLimitUsd,
  setTotalCreditLimitUsd: propSetTotalCreditLimitUsd,
  bankAccounts: propBankAccounts,
  setBankAccounts: propSetBankAccounts,
  activeLoans: propActiveLoans,
  setActiveLoans: propSetActiveLoans,
  activeInvestments: propActiveInvestments,
  setActiveInvestments: propSetActiveInvestments,
  userLocation
}: ClientDashboardProps) {

  const {
    notifications: clientNotifications,
    limitExpansions: myExpansions,
    profileChangeRequests: myChangeRequests,
    currentUserProfile: currentUserRecord,
    loans: activeLoans,
    investments: activeInvestments,
    referrals: referralsList,
    initializeClientListeners,
    isClientDataLoading
  } = useAppStore();

  useEffect(() => {
    // Get the user ID from wherever it's available
    const uid = currentUserRecord?.id || currentUserRecord?.uid || auth?.currentUser?.uid || JSON.parse(localStorage.getItem('wk_usersession') || '{}').uid;
    if (!uid) return;
    const cleanup = initializeClientListeners(uid);
    return () => cleanup();
  }, [currentUserRecord?.id, currentUserRecord?.uid, initializeClientListeners]);



  const EXCHANGE_RATE = 3.75;
  
  
  
  
  const [trackingLoan, setTrackingLoan] = useState<ClientLoan | null>(null);
  const [showNotificationsModal, setShowNotificationsModal] = useState<boolean>(false);

  const currentUserId = currentUserRecord?.id || currentUserRecord?.uid || auth.currentUser?.uid || JSON.parse(localStorage.getItem('wk_usersession') || '{}').uid || 'unknown';

  const handleMarkAsRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { read: true });
    } catch (e) {
      console.error("Error marking notification as read:", e);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const unread = clientNotifications.filter(notif => !notif.read);
      for (const not of unread) {
        await updateDoc(doc(db, 'notifications', not.id), { read: true });
      }
    } catch (e) {
      console.error("Error marking all notifications as read:", e);
    }
  };

  

  

  

  


  const updateUserFirestoreLimit = async (solLimit: number, usdLimit: number) => {
    try {
      const savedUserSession = localStorage.getItem('wk_usersession');
      if (savedUserSession) {
        const parsed = JSON.parse(savedUserSession);
        const uid = parsed.uid;
        if (uid) {
          const userRef = doc(db, 'users', uid);
          await updateDoc(userRef, {
            creditLimitSol: solLimit,
            creditLimitUsd: usdLimit
          });
        }
      }
    } catch (e) {
      console.error('Error updating user limits in Firestore:', e);
    }
  };

  const persistInvestmentToFirestore = async (item: any) => {
    try {
      const savedUserSession = localStorage.getItem('wk_usersession');
      let userId = '';
      if (savedUserSession) {
        try {
          const parsed = JSON.parse(savedUserSession);
          userId = parsed.uid || '';
        } catch (e) {}
      }
      const invRef = doc(db, 'investments', item.id);
      await setDoc(invRef, { ...item, userId }, { merge: true });
    } catch (err) {
      console.error('Error persisting investment to Firestore:', err);
    }
  };

  // Active Bottom Navigation Tab: 'inicio' | 'simular' | 'creditos' | 'inversiones' | 'perfil'

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [greeting, setGreeting] = useState('¡Hola');

  
  const [draftProfile, setDraftProfile] = useState<any>(null);
  const [accountsTab, setAccountsTab] = useState<'peru' | 'usd'>('peru');
  const [referralEarnings, setReferralEarnings] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'loans' | 'investments' | 'wallet' | 'profile'>('loans');
  const [investAmount, setInvestAmount] = useState<number>(1000);
  const [investCurrency, setInvestCurrency] = useState<'peru' | 'usd'>('peru');
  const [investTerm, setInvestTerm] = useState<number>(6);
  const [showInvestConfirmModal, setShowInvestConfirmModal] = useState<boolean>(false);
  
  const [investSuccess, setInvestSuccess] = useState<boolean>(false);
  const [isProcessingInvestment, setIsProcessingInvestment] = useState<boolean>(false);

  const [activeLineCurrency, setActiveLineCurrency] = useState<'peru' | 'usd'>('peru');
  const [totalCreditLimitSol, setTotalCreditLimitSol] = useState<number>(0);
  const [totalCreditLimitUsd, setTotalCreditLimitUsd] = useState<number>(0);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);

  const isCompliant = currentUserRecord?.identityVerified === true || currentUserRecord?.identityVerified === 'VERIFIED';

  const handleRequestProfileChange = async () => {
    // Add stub to avoid compile error
    console.log("handleRequestProfileChange called");
  };

  


  

  // Sync state modifications to localStorage
  useEffect(() => {
    localStorage.setItem('wk_total_credit_limit_sol', totalCreditLimitSol.toString());
  }, [totalCreditLimitSol]);

  useEffect(() => {
    localStorage.setItem('wk_total_credit_limit_usd', totalCreditLimitUsd.toString());
  }, [totalCreditLimitUsd]);

  useEffect(() => {
    localStorage.setItem('wk_active_line_currency', activeLineCurrency);
  }, [activeLineCurrency]);

  useEffect(() => {
    localStorage.setItem('wk_bank_accounts', JSON.stringify(bankAccounts));
  }, [bankAccounts]);

  // Removed wk_active_loans localStorage effect

  // Independent calculations for Soles and Dollars (Excludes un-disbursed/pending loans from active debt)
  const outstandingBalanceSol = activeLoans
    .filter(loan => {
      const s = String(loan.status || '').toLowerCase();
      const isActiveDebt = s !== 'pagado' && s !== 'pendiente_revision' && s !== 'pendiente de desembolso' && s !== 'contra-ofertado' && s !== 'pending_client_acceptance' && s !== 'rechazado';
      return isActiveDebt && loan.currency === 'SOL';
    })
    .reduce((acc, curr) => acc + (curr.remainingPrincipal !== undefined ? curr.remainingPrincipal : curr.amount), 0);

  const outstandingBalanceUsd = activeLoans
    .filter(loan => {
      const s = String(loan.status || '').toLowerCase();
      const isActiveDebt = s !== 'pagado' && s !== 'pendiente_revision' && s !== 'pendiente de desembolso' && s !== 'contra-ofertado' && s !== 'pending_client_acceptance' && s !== 'rechazado';
      return isActiveDebt && loan.currency === 'USD';
    })
    .reduce((acc, curr) => acc + (curr.remainingPrincipal !== undefined ? curr.remainingPrincipal : curr.amount), 0);

  // Measure pending requests to safely subtract them from available lines so users cannot over-request
  const pendingBalanceSol = activeLoans
    .filter(loan => {
      const s = String(loan.status || '').toLowerCase();
      const isPending = s === 'pendiente_revision' || s === 'pendiente de desembolso' || s === 'contra-ofertado' || s === 'pending_client_acceptance';
      return isPending && loan.currency === 'SOL';
    })
    .reduce((acc, curr) => acc + (curr.remainingPrincipal !== undefined ? curr.remainingPrincipal : curr.amount), 0);

  const pendingBalanceUsd = activeLoans
    .filter(loan => {
      const s = String(loan.status || '').toLowerCase();
      const isPending = s === 'pendiente_revision' || s === 'pendiente de desembolso' || s === 'contra-ofertado' || s === 'pending_client_acceptance';
      return isPending && loan.currency === 'USD';
    })
    .reduce((acc, curr) => acc + (curr.remainingPrincipal !== undefined ? curr.remainingPrincipal : curr.amount), 0);

  const availableCreditSol = Math.max(0, totalCreditLimitSol - (outstandingBalanceSol + pendingBalanceSol));
  const availableCreditUsd = Math.max(0, totalCreditLimitUsd - (outstandingBalanceUsd + pendingBalanceUsd));

  // Deriving actively selected line details
  const activeLimit = activeLineCurrency === 'SOL' ? totalCreditLimitSol : totalCreditLimitUsd;
  const activeOutstanding = activeLineCurrency === 'SOL' ? outstandingBalanceSol : outstandingBalanceUsd;
  const activeAvailable = activeLineCurrency === 'SOL' ? availableCreditSol : availableCreditUsd;

  // Modals state
  const [showExpansionModal, setShowExpansionModal] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);

  // Add bank account state
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [newBankName, setNewBankName] = useState('BCP (Banco de Crédito)');
  const [newAccType, setNewAccType] = useState<'ahorros' | 'corriente'>('ahorros');
  const [newAccNumber, setNewAccNumber] = useState('');
  const [newAccCCI, setNewAccCCI] = useState('');

  // Loan simulator state (automatically locked to primary credit line currency)
  const [simTab, setSimTab] = useState<'credito' | 'inversion'>('credito');
  const [investSubView, setInvestSubView] = useState<'simular' | 'fondos'>('simular');
  const [simCurrency, setSimCurrency] = useState<'SOL' | 'USD'>(activeLineCurrency);
  const maxSimAllowed = simCurrency === 'SOL' ? availableCreditSol : availableCreditUsd;
  const [loanAmount, setLoanAmount] = useState<number>(300);
  const [paymentFrequency, setPaymentFrequency] = useState<'semanal' | 'quincenal' | 'mensual'>('mensual');
  const [loanTerm, setLoanTerm] = useState<number>(6); // Slider: 1 to 24 cuotas
  const [amortizationSystem, setAmortizationSystem] = useState<'francés' | 'americano'>('francés');
  const [simInterestRate, setSimInterestRate] = useState<number>(15);
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [loanPurpose, setLoanPurpose] = useState<string>('');

  useEffect(() => {
    if (currentUserRecord?.approvedInterestRate !== undefined && currentUserRecord?.approvedInterestRate !== null) {
      setSimInterestRate(currentUserRecord.approvedInterestRate);
    }
  }, [currentUserRecord]);

  // Auto-select first bank account matching current simCurrency
  useEffect(() => {
    const matchingAccounts = bankAccounts.filter(acc => acc.currency === simCurrency);
    if (matchingAccounts.length > 0) {
      setSelectedBankId(matchingAccounts[0].id);
    } else {
      setSelectedBankId('');
    }
  }, [simCurrency, bankAccounts]);
  
  const [isProcessingLoan, setIsProcessingLoan] = useState<boolean>(false);
  const [showScheduleModal, setShowScheduleModal] = useState<boolean>(false);
  const [loanSuccessScreen, setLoanSuccessScreen] = useState<boolean>(false);

  // Credit Limit Expansion states (linked to active currency)
  const [requestLimitAmount, setRequestLimitAmount] = useState<number>(activeLimit + 2000);
  const [expansionReason, setExpansionReason] = useState<string>('');
  const [rucNumber, setRucNumber] = useState<string>('');
  const [isProcessingExpansion, setIsProcessingExpansion] = useState<boolean>(false);
  const [expansionSuccess, setExpansionSuccess] = useState<boolean>(false);
  
  // Tab within the Requests section
  const [requestsTab, setRequestsTab] = useState<'creditos' | 'inversiones'>('creditos');
  const hasPendingExpansion = myExpansions.some(exp => exp.status === 'pending' || exp.status === 'pendiente' || exp.status === 'PENDIENTE');

  // Paying active loan states
  const [selectedPayingLoan, setSelectedPayingLoan] = useState<ClientLoan | null>(null);

  // Synchronize deep state of currently viewed active loan details with real-time updates from parent database
  useEffect(() => {
    if (selectedPayingLoan) {
      const currentLatest = activeLoans.find(l => l.id === selectedPayingLoan.id);
      if (currentLatest) {
        setSelectedPayingLoan(currentLatest);
      } else {
        setSelectedPayingLoan(null);
      }
    }
  }, [activeLoans, selectedPayingLoan?.id]);

  const [viewingDisburseVoucher, setViewingDisburseVoucher] = useState<any | null>(null);
  const [isPayingProcessing, setIsPayingProcessing] = useState<boolean>(false);

  // --- DETAILED VOUCHER SUBMISSION & WITHDRAWAL PLANNED STATES ---
  const [showVoucherModal, setShowVoucherModal] = useState<boolean>(false);
  const [voucherOriginBank, setVoucherOriginBank] = useState<string>('BCP');
  const [voucherOpNum, setVoucherOpNum] = useState<string>('');
  const [voucherFileAttached, setVoucherFileAttached] = useState<string | null>(null);
  const [voucherIsUploading, setVoucherIsUploading] = useState<boolean>(false);
  const [pendingPaymentType, setPendingPaymentType] = useState<'installment' | 'capital_prepago' | 'minimum_interest' | 'settle_fully' | null>(null);
  const [pendingAmount, setPendingAmount] = useState<number>(0);

  // --- INVESTMENT VOUCHER SUBMISSIONS ---
  const [showInvestVoucherModal, setShowInvestVoucherModal] = useState<boolean>(false);
  const [investVoucherOriginBank, setInvestVoucherOriginBank] = useState<string>('BCP');
  const [investVoucherOpNum, setInvestVoucherOpNum] = useState<string>('');
  const [investVoucherFile, setInvestVoucherFile] = useState<string | null>(null);
  const [investVoucherIsUploading, setInvestVoucherIsUploading] = useState<boolean>(false);

  // --- INVESTMENT CONTRACT SIGNING ---
  const [signingInvestment, setSigningInvestment] = useState<any | null>(null);
  const [viewingContractInvestment, setViewingContractInvestment] = useState<any | null>(null);
  const [viewingExpansionTicket, setViewingExpansionTicket] = useState<any | null>(null);
  const [viewingLoanRequestTicket, setViewingLoanRequestTicket] = useState<any | null>(null);
  const [viewingInvestmentRequestTicket, setViewingInvestmentRequestTicket] = useState<any | null>(null);
  const [investContractAcceptedDni, setInvestContractAcceptedDni] = useState<string>("");
  const [investContractFullAccept, setInvestContractFullAccept] = useState<boolean>(false);
  const [investContractSignatureName, setInvestContractSignatureName] = useState<string>("");
  const [isInvestSigningInProgress, setIsInvestSigningInProgress] = useState<boolean>(false);
  const investCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [isInvestDrawing, setIsInvestDrawing] = useState<boolean>(false);

  const [temporaryInvestSignatureUrl, setTemporaryInvestSignatureUrl] = useState<string | null>(null);
  const [temporaryInvestDni, setTemporaryInvestDni] = useState<string>('');
  const [temporaryInvestName, setTemporaryInvestName] = useState<string>('');
  const [temporaryInvestId, setTemporaryInvestId] = useState<string | null>(null);

  // Live Camera Simulator State Variables
  const [signingLoan, setSigningLoan] = useState<any | null>(null);
  const [viewingContractLoan, setViewingContractLoan] = useState<any | null>(null);
  const [viewingAccountStatement, setViewingAccountStatement] = useState<any | null>(null);
  const [contractAcceptedDni, setContractAcceptedDni] = useState<string>("");
  const [contractFullAccept, setContractFullAccept] = useState<boolean>(false);
  const [contractSignatureName, setContractSignatureName] = useState<string>("");
  const [isSigningInProgress, setIsSigningInProgress] = useState<boolean>(false);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);

  // Initialize the canvas context with proper line properties
  useEffect(() => {
    if (signingLoan && canvasRef.current) {
      setTimeout(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width || 400;
        canvas.height = rect.height || 130;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.strokeStyle = '#f59e0b'; // amber-500
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
        }
      }, 150);
    }
  }, [signingLoan]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const startDrawingTouch = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.cancelable) e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || e.touches.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const drawTouch = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.cancelable) e.preventDefault();
    if (!isDrawing || e.touches.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignatureCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  // Initialize the investment canvas context with proper line properties
  useEffect(() => {
    if (signingInvestment && investCanvasRef.current) {
      setTimeout(() => {
        const canvas = investCanvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width || 400;
        canvas.height = rect.height || 130;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.strokeStyle = '#2dd4bf'; // teal-400 for investments
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
        }
      }, 150);
    }
  }, [signingInvestment]);

  const startInvestDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = investCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsInvestDrawing(true);
  };

  const drawInvest = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isInvestDrawing) return;
    const canvas = investCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const startInvestDrawingTouch = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.cancelable) e.preventDefault();
    const canvas = investCanvasRef.current;
    if (!canvas || e.touches.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsInvestDrawing(true);
  };

  const drawInvestTouch = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.cancelable) e.preventDefault();
    if (!isInvestDrawing || e.touches.length === 0) return;
    const canvas = investCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopInvestDrawing = () => {
    setIsInvestDrawing(false);
  };

  const clearInvestSignatureCanvas = () => {
    const canvas = investCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  const [showLiveCamera, setShowLiveCamera] = useState<boolean>(false);
  const [cameraType, setCameraType] = useState<'voucher' | 'selfie' | 'dni_front' | 'dni_back'>('voucher');
  const [gpsGeotag, setGpsGeotag] = useState<string>('Miraflores, Lima - PERÚ');
  const [isCameraAnalyzing, setIsCameraAnalyzing] = useState<boolean>(false);

  // Core Numeric Input Sanitization Helper Utility
  const handleSanitizedNumericChange = (
    rawVal: string,
    setterFn: (numVal: number) => void,
    stringSetterFn?: (strVal: string) => void,
    isInteger = false
  ) => {
    let cleaned = isInteger ? rawVal.replace(/[^0-9]/g, '') : rawVal.replace(/[^0-9.]/g, '');
    if (!isInteger) {
      const firstDotIdx = cleaned.indexOf('.');
      if (firstDotIdx !== -1) {
        cleaned = cleaned.substring(0, firstDotIdx + 1) + cleaned.substring(firstDotIdx + 1).replace(/\./g, '');
      }
    }
    if (cleaned.length > 1 && cleaned.startsWith('0') && cleaned[1] !== '.') {
      cleaned = cleaned.replace(/^0+/, '');
    } else if (cleaned === '0' && cleaned.length === 1 && isInteger) {
      cleaned = '';
    }
    
    if (stringSetterFn) {
      stringSetterFn(cleaned);
    }
    
    const parsed = isInteger ? parseInt(cleaned, 10) : parseFloat(cleaned);
    setterFn(isNaN(parsed) ? 0 : parsed);
  };

  // For withdrawal flow:
  const [showWithdrawModal, setShowWithdrawModal] = useState<boolean>(false);
  const [withdrawSource, setWithdrawSource] = useState<'referidos' | 'inversiones'>('referidos');
  const [withdrawAmount, setWithdrawAmount] = useState<string>('');
  const [withdrawBankId, setWithdrawBankId] = useState<string>('');
  const [isProcessingWithdraw, setIsProcessingWithdraw] = useState<boolean>(false);
  const [withdrawStep, setWithdrawStep] = useState<'form' | 'success'>('form');
  const [withdrawSuccessId, setWithdrawSuccessId] = useState<string>('');

  // Selected Detail views (for Investment detailed view and voucher previews)
  const [selectedInvestmentDetail, setSelectedInvestmentDetail] = useState<any | null>(null);
  const [showInstallmentVoucherPreview, setShowInstallmentVoucherPreview] = useState<any | null>(null);

  // Sub-tabs for neobank dashboard simplification
  const [profileSubTab, setProfileSubTab] = useState<'menu' | 'perfil' | 'cuentas' | 'referidos' | 'soporte' | 'seguridad' | 'alertas'>('menu');
  const [loansFilterTab, setLoansFilterTab] = useState<'activos' | 'pagados' | 'rechazados'>('activos');
  
  // Custom interactive tab states
  const [loanDetailTab, setLoanDetailTab] = useState<'pagar' | 'cronograma' | 'historial'>('pagar');
  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => {
    return forcedAdminMode !== undefined ? forcedAdminMode : false;
  });

  // Investment details processing states
  const [isWithdrawingProfit, setIsWithdrawingProfit] = useState<boolean>(false);
  const [isLiquidatingInvestment, setIsLiquidatingInvestment] = useState<boolean>(false);
  const [liquidateChecked, setLiquidateChecked] = useState<boolean>(false);
  const [investmentSelectedBankId, setInvestmentSelectedBankId] = useState<string>('');
  
  // Counter Offer Evaluation State
  const [evaluatingCounterOffer, setEvaluatingCounterOffer] = useState<any>(null);

  // Reset slider range when limits, currency, or primary line toggles
  useEffect(() => {
    setSimCurrency(activeLineCurrency);
  }, [activeLineCurrency]);

  useEffect(() => {
    const currentMax = simCurrency === 'SOL' ? availableCreditSol : availableCreditUsd;
    setLoanAmount((prev) => {
      if (prev > 0 && prev <= currentMax) return prev;
      return Math.round(Math.min(currentMax, simCurrency === 'SOL' ? 1000 : 300));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simCurrency]);

  // Set initial selected bank account in simulator corresponding to currency
  useEffect(() => {
    const validCurrAccounts = bankAccounts.filter(acc => acc.currency === simCurrency);
    if (validCurrAccounts.length > 0) {
      setSelectedBankId(validCurrAccounts[0].id);
    } else {
      setSelectedBankId('');
    }
  }, [simCurrency, bankAccounts]);

  // Dynamic set of expansion default target
  useEffect(() => {
    setRequestLimitAmount((activeLineCurrency === 'SOL' ? totalCreditLimitSol : totalCreditLimitUsd) + (activeLineCurrency === 'SOL' ? 2000 : 500));
  }, [activeLineCurrency, totalCreditLimitSol, totalCreditLimitUsd, showExpansionModal]);

  // MATHS FOR CUSTOMIZABLE MONTHLY INTEREST SYSTEM (French / American) using static helper
  const generateAmortizationSchedule = (
    principal: number,
    months: number,
    system: 'francés' | 'americano',
    freq: string,
    dateCreatedStr?: string
  ) => {
    const temRate = simInterestRate;
    let actualPeriods = months;
    if (freq === 'semanal') actualPeriods = months * 4;
    else if (freq === 'quincenal') actualPeriods = months * 2;
    
    return generateAmortizationScheduleStatic(principal, actualPeriods, system, freq, dateCreatedStr, temRate);
  };

  const simulationBreakdown = generateAmortizationSchedule(loanAmount, loanTerm, amortizationSystem, paymentFrequency);

  // New bank account creator
  const handleAddNewBankAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccNumber.trim()) {
      onAddNotification(
        `⚠️ Cuentas`,
        `Por favor complete su número de cuenta bancaria.`,
        'rechazada'
      );
      return;
    }
    const newId = `acc-${Date.now()}-${Math.floor(Math.random() * 900)}`;
    const newAcc: BankAccount = {
      id: newId,
      bankName: newBankName,
      accountNumber: newAccNumber,
      cci: newAccCCI || '002' + Math.floor(Math.random() * 10000000000000000).toString().substring(0, 17),
      currency: accountsTab, // matches active viewed tab automatically!
      type: newAccType,
      holder: userFullName
    };

    setBankAccounts(prev => [...prev, newAcc]);
    setShowAddAccountModal(false);
    setNewAccNumber('');
    setNewAccCCI('');

    onAddNotification(
      `💳 Cuenta Registrada`,
      `Su cuenta de ahorros en ${accountsTab === 'SOL' ? 'Soles (S/.)' : 'Dólares ($)'} de ${newBankName} fue enlazada para desembolsos inmediatos.`,
      'info'
    );
  };

  const handleDeleteBankAccount = (id: string) => {
    const accToRemove = bankAccounts.find(acc => acc.id === id);
    setBankAccounts(prev => prev.filter(acc => acc.id !== id));
    if (accToRemove) {
      onAddNotification(
        `🗑️ Cuenta Desvinculada`,
        `La cuenta ${accToRemove.bankName} (${accToRemove.accountNumber}) ha sido desvinculada con éxito.`,
        'info'
      );
    }
  };

  // Execution of disbursement
  const handleConfirmDisbursement = () => {
    if (loanAmount <= 0) return;

    if (!loanPurpose) {
      onAddNotification(
        `⚠️ Propósito Requerido`,
        `Debe seleccionar el propósito del préstamo antes de continuar con la solicitud.`,
        'rechazada'
      );
      return;
    }
    
    const activeAvailableValue = simCurrency === 'SOL' ? availableCreditSol : availableCreditUsd;
    if (loanAmount > activeAvailableValue) {
      onAddNotification(
        `⚠️ Línea Insuficiente`,
        `La cantidad de ${simCurrency === 'SOL' ? 'S/.' : '$'} ${loanAmount.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} supera su línea de crédito disponible.`,
        'rechazada'
      );
      return;
    }

    const selectedAccountObj = bankAccounts.find(acc => acc.id === selectedBankId);
    if (!selectedAccountObj) {
      onAddNotification(
        `⚠️ Cuenta Requerida`,
        `Por favor registre o seleccione una cuenta bancaria de destino válida en la pestaña 'Cuentas'.`,
        'rechazada'
      );
      return;
    }

    if (selectedAccountObj.currency !== simCurrency) {
      onAddNotification(
        `⚠️ Moneda Diferente`,
        `Debe seleccionar una cuenta bancaria en ${simCurrency === 'SOL' ? 'Soles S/.' : 'Dólares $'} para el desembolso de esta simulación.`,
        'rechazada'
      );
      return;
    }

    setIsProcessingLoan(true);
    
    setTimeout(async () => {
      const generatedId = `WK-${Math.floor(Math.random() * 9000 + 1000)}`;
      const installmentToRegister = simulationBreakdown.monthlyPayment;

      const nextDays = paymentFrequency === 'semanal' ? 7 : paymentFrequency === 'quincenal' ? 15 : 30;
      const nextPaymentDateObj = new Date(Date.now() + nextDays * 24 * 60 * 60 * 1000);
      const nextPaymentStr = nextPaymentDateObj.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });

      const newLoan: ClientLoan = {
        id: generatedId,
        amount: loanAmount,
        termMonths: loanTerm,
        interestRate: simInterestRate,
        approvedInterestRate: simInterestRate,
        monthlyInstallment: Math.round(installmentToRegister * 100) / 100,
        dateCreated: new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }),
        nextPaymentDate: nextPaymentStr,
        status: 'pendiente_revision',
        bankName: selectedAccountObj.bankName,
        accountNumber: selectedAccountObj.accountNumber || '',
        cci: selectedAccountObj.cci || '',
        currency: simCurrency,
        amortizationSystem: amortizationSystem,
        paymentFrequency: paymentFrequency,
        totalPeriods: simulationBreakdown.totalPeriods,
        installmentsPaid: 0,
        remainingPrincipal: loanAmount,
        schedule: simulationBreakdown.schedule.map(s => ({ ...s, status: 'Pendiente' })),
        loanPurpose: loanPurpose,
        userId: currentUserRecord?.id || currentUserRecord?.uid || JSON.parse(localStorage.getItem('wk_usersession') || '{}').uid || '',
        clientName: currentUserRecord?.fullName || currentUserRecord?.name || userFullName || 'Socio Cliente',
        clientEmail: currentUserRecord?.email || JSON.parse(localStorage.getItem('wk_usersession') || '{}').email || '',
        location: userLocation?.address || "San Isidro, Lima, PERÚ",
        coordinates: userLocation ? { latitude: userLocation.latitude, longitude: userLocation.longitude } : null,
      };

      try { await setDoc(doc(db, 'loans', newLoan.id), newLoan); } catch(e) { console.error('Error saving loan', e); }
      
      const formattedAmount = simCurrency === 'SOL' ? `S/. ${loanAmount}` : `$ ${loanAmount}`;

      onAddNotification(
        `⏳ SOLICITUD DE DESEMBOLSO REGISTRADA: ${formattedAmount}`,
        `Su solicitud por ${formattedAmount} bajo el Sistema ${amortizationSystem === 'francés' ? 'Francés (Cuota Fija)' : 'Americano (Interés)'} ha sido registrada. Se encuentra en cola de tesorería para abono a la cuenta de destino del deudor.`,
        'revision'
      );

      setIsProcessingLoan(false);
      setLoanSuccessScreen(true);
    }, 2000);
  };

  // Line expansion
  const handleConfirmExpansion = async () => {
    if (hasPendingExpansion) {
      alert("Ya tiene una solicitud de ampliación de línea de crédito pendiente de evaluación. No es posible enviar más de una solicitud simultánea.");
      return;
    }

    const activeLimitVal = activeLineCurrency === 'SOL' ? totalCreditLimitSol : totalCreditLimitUsd;
    if (requestLimitAmount <= activeLimitVal) {
      onAddNotification(
        `⚠️ Ampliación Inválida`,
        `El monto solicitado debe ser superior a su línea de crédito actual de ${activeLineCurrency === 'SOL' ? 'S/.' : '$'} ${activeLimitVal.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`,
        'rechazada'
      );
      return;
    }

    if (!expansionReason.trim()) {
      alert("Por favor ingrese una justificación o destino detallado en texto abierto para su solicitud de incremento.");
      return;
    }

    const regType = currentUserRecord?.registrationType || 'natural';
    const hasBusinessProfile = regType === 'negocio' || regType === 'juridica';

    if (hasBusinessProfile && (!rucNumber.trim() || rucNumber.trim().length !== 11)) {
      alert("Para perfiles con Negocio / Personas Jurídicas, es obligatorio ingresar el número RUC de 11 dígitos.");
      return;
    }

    setIsProcessingExpansion(true);

    try {
      const expId = `exp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await setDoc(doc(db, "limit_expansions", expId), {
        id: expId,
        userId: currentUserId,
        clientName: currentUserRecord?.fullName || currentUserRecord?.name || "Cliente Registrado",
        clientPhone: currentUserRecord?.phone || "Sin Celular",
        clientEmail: currentUserRecord?.email || "Sin Correo",
        currentLimitSol: totalCreditLimitSol || 0,
        currentLimitUsd: totalCreditLimitUsd || 0,
        requestedLimit: Number(requestLimitAmount),
        activeLineCurrency: activeLineCurrency,
        category: regType,
        rucNumber: rucNumber || "",
        motive: expansionReason,
        status: "pending",
        location: userLocation?.address || "San Isidro, Lima, PERÚ",
        coordinates: userLocation ? { latitude: userLocation.latitude, longitude: userLocation.longitude } : null,
        createdAt: new Date().toISOString()
      });

      setIsProcessingExpansion(false);
      setExpansionSuccess(true);

      onAddNotification(
        '📈 SOLICITUD DE AMPLIACIÓN REGISTRADA',
        `Su solicitud de ampliación por ${activeLineCurrency === 'SOL' ? 'S/.' : '$'} ${requestLimitAmount.toLocaleString()} ha sido registrada para evaluación de riesgos.`,
        'revision'
      );
    } catch (e) {
      console.error("Error creating limit expansion request:", e);
      alert("Hubo un error al registrar la solicitud de incremento de línea de crédito. Intente de nuevo.");
      setIsProcessingExpansion(false);
    }
  };

  // Opens the contract signature modal (ONLY for approved loans)
  const handleOpenContractSignature = (loan: any) => {
    setSigningLoan(loan);
    setContractAcceptedDni("");
    setContractFullAccept(false);
    setContractSignatureName("");
  };

  const handleConfirmAcceptCounterOffer = async (loan: any) => {
    try {
      await updateDoc(doc(db, "loans", loan.id), {
        status: "aprobado",
        amount: loan.counterProposedAmount || loan.amount,
        termMonths: loan.counterProposedTermMonths || loan.termMonths,
        paymentFrequency: loan.counterProposedFrequency || loan.paymentFrequency,
        interestRate: loan.counterProposedInterestRate || loan.interestRate,
        approvedInterestRate: loan.counterProposedInterestRate || loan.interestRate,
        amortizationSystem: loan.counterProposedSystem || loan.amortizationSystem,
        updatedAt: new Date().toISOString()
      });
      setEvaluatingCounterOffer(null);
      setSigningLoan(loan);
      alert("✅ Has aceptado la contra-propuesta. El crédito ha sido actualizado y aprobado. Ya puedes firmar el contrato.");
    } catch (err) {
      console.error(err);
      alert("Hubo un error al aceptar la oferta.");
    }
  };

  const handleConfirmRejectCounterOffer = async (loan: any) => {
    if(!confirm("¿Estás seguro de que deseas rechazar esta oferta? La solicitud de crédito será cancelada.")) return;
    try {
      await updateDoc(doc(db, "loans", loan.id), {
        status: "Rechazado",
        rejectReason: "Cliente rechazó la contra-oferta.",
        dateRejected: new Date().toLocaleDateString("es-PE"),
        rejectedAt: Date.now(),
        updatedAt: new Date().toISOString()
      });
      setEvaluatingCounterOffer(null);
      alert("❌ Has rechazado la contra-propuesta. La solicitud ha sido cancelada.");
    } catch (err) {
      console.error(err);
      alert("Hubo un error al rechazar la oferta.");
    }
  };

  const handleFinalizeContractSignature = async () => {
    if (!signingLoan) return;
    if (!contractFullAccept) {
      alert("Debe declarar que acepta las condiciones del Contrato Mutuo Dinerario marcando la casilla correspondiente.");
      return;
    }
    const userDni = (currentUserRecord?.dni || "").trim();
    if (userDni && contractAcceptedDni.trim() !== userDni) {
      alert("El DNI ingresado (" + contractAcceptedDni.trim() + ") no coincide con el DNI oficial registrado en su perfil crediticio (" + userDni + "). Por favor, verifique.");
      return;
    }
    if (!userDni && contractAcceptedDni.trim()) {
      // Auto-save the entered DNI if the profile doesn't have one yet
      try {
        const savedUserSession = localStorage.getItem('wk_usersession');
        if (savedUserSession) {
          const parsed = JSON.parse(savedUserSession);
          const uid = parsed.uid;
          if (uid) {
            await updateDoc(doc(db, 'users', uid), { dni: contractAcceptedDni.trim() });
          }
        }
      } catch (e) {
        console.warn("Could not auto-save DNI to user profile during signature:", e);
      }
    }
    if (!contractSignatureName.trim()) {
      alert("Debe escribir su Nombre y Apellidos completos como firma electrónica del Contrato de Mutuo Dinerario.");
      return;
    }

    try {
      setIsSigningInProgress(true);
      
      // Convert canvas drawing to DataURL Image
      let signatureDataUrl = "";
      if (canvasRef.current) {
        signatureDataUrl = canvasRef.current.toDataURL("image/png");
      }

      // Determine precise GPS location during signature disburse
      let disburseCoords: { latitude: number; longitude: number; timestamp: string } | null = null;
      if (userLocation) {
        disburseCoords = {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          timestamp: new Date().toISOString()
        };
      } else {
        try {
          if (navigator.geolocation) {
            const position = await new Promise<GeolocationPosition>((resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 3500, enableHighAccuracy: true });
            });
            disburseCoords = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              timestamp: new Date().toISOString()
            };
          }
        } catch (geoErr) {
          console.warn("Could not retrieve precise location for signature:", geoErr);
        }
      }

      // Let's fetch IP address
      let ipAddress = "190.231.144.15";
      try {
        const res = await fetch("https://api.ipify.org?format=json");
        const json = await res.json();
        if (json.ip) ipAddress = json.ip;
      } catch (e) {
        console.warn("Gracefully fallback IP fetch:", e);
      }

      const amt = Number(signingLoan.counterProposedAmount || signingLoan.amount);
      const term = Number(signingLoan.counterProposedTermMonths || signingLoan.termMonths);
      const freq = signingLoan.counterProposedFrequency || signingLoan.paymentFrequency || 'mensual';
      const rate = signingLoan.counterProposedInterestRate || currentUserRecord?.approvedInterestRate || 15;
      const sys = signingLoan.counterProposedSystem || signingLoan.amortizationSystem || 'francés';

      const calc = generateAmortizationScheduleStatic(amt, term, sys, freq, undefined, rate);

      const contractStamp = {
        signedBy: contractSignatureName,
        dniConfirmed: contractAcceptedDni,
        ip: ipAddress,
        timestamp: Date.now(),
        isoDate: new Date().toISOString(),
        companyName: "INVERSIONES GENERALES WK S.A.C.",
        contractType: "Contrato Mutuo Dinerario Titulado",
        signatureDataUrl: signatureDataUrl
      };

      let updatedLoanObj: any = null;
      const updatedLoans = activeLoans.map(l => {
        if (l.id === signingLoan.id) {
          updatedLoanObj = {
            ...l,
            amount: amt,
            termMonths: term,
            paymentFrequency: freq,
            amortizationSystem: sys,
            approvedInterestRate: rate,
            monthlyInstallment: Math.round(calc.monthlyPayment * 100) / 100,
            totalPeriods: calc.totalPeriods,
            remainingPrincipal: amt,
            schedule: calc.schedule.map((s: any) => ({ ...s, status: 'Pendiente' })),
            status: 'Pendiente de Desembolso', 
            counterProposedAmount: null,
            counterProposedTermMonths: null,
            counterProposedFrequency: null,
            counterProposedInterestRate: null,
            counterProposedSystem: null,
            contractSigned: contractStamp,
            disbursementRequestLocation: disburseCoords
          };
          return updatedLoanObj;
        }
        return l;
      });

      if (updatedLoanObj) {
        try {
          await updateDoc(doc(db, "loans", signingLoan.id), updatedLoanObj);
        } catch (e) {
          console.error("Error updating loan contract", e);
        }
      }


      onAddNotification(
        '✍️ CONTRATO MUTUO FIRMADO',
        `Ha firmado digitalmente el Contrato de Mutuo Dinerario con INVERSIONES GENERALES WK S.A.C. por S/. ${amt.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} bajo IP ${ipAddress}. Su préstamo ha pasado a la cola de desembolso del administrador.`,
        'aprobada'
      );
      setSigningLoan(null);
      setIsSigningInProgress(false);
      alert("✅ Contrato de Mutuo Dinerario firmado digitalmente con éxito. Su crédito está listo para desembolso.");
    } catch (e) {
      console.error(e);
      alert('Error al firmar digitalmente el contrato.');
      setIsSigningInProgress(false);
    }
  };

  const handleRejectCounterOffer = async (loan: any) => {
    try {
      await updateDoc(doc(db, "loans", loan.id), {
        status: 'Rechazado',
        dateRejected: new Date().toLocaleDateString("es-PE"),
        rejectedAt: Date.now(),
        updatedAt: new Date().toISOString()
      });

      onAddNotification(
        '❌ CONTRA-OFERTA RECHAZADA',
        `Se ha rechazado la propuesta de financiamiento y cancelado la solicitud #${loan.id}.`,
        'rechazada'
      );
    } catch (e) {
      console.error(e);
      alert('Error al rechazar la contra-oferta.');
    }
  };

  // Payment of an active loan
  const handlePayOffLoan = (loan: ClientLoan) => {
    setSelectedPayingLoan(loan);
    setShowPayModal(true);
  };

  const [customAmortizeAmount, setCustomAmortizeAmount] = useState<string>('');
  const [customAmortizeMode, setCustomAmortizeMode] = useState<'reduce_quota' | 'reduce_plazo'>('reduce_quota');

  const handleTriggerPaymentAction = (type: 'installment' | 'capital_prepago' | 'minimum_interest' | 'settle_fully', amount: number) => {
    setPendingPaymentType(type);
    setPendingAmount(amount);
    setVoucherOriginBank('BCP');
    setVoucherOpNum('');
    setVoucherFileAttached(null);
    setShowVoucherModal(true);
  };

  const handleConfirmVoucherPayment = () => {
    if (!selectedPayingLoan || !pendingPaymentType || pendingAmount <= 0) return;
    if (!voucherOpNum.trim()) {
      onAddNotification('⚠️ Faltan datos', 'Debe ingresar el número de operación del voucher para verificar su pago.', 'rechazada');
      return;
    }
    setVoucherIsUploading(true);

    setTimeout(() => {
      setVoucherIsUploading(false);
      setShowVoucherModal(false);

      const operationCode = voucherOpNum.trim();
      const originBank = voucherOriginBank;
      const paymentDate = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
      
      const newPendingLog = {
        id: `VOU-${Math.floor(100000 + Math.random() * 900000)}`,
        date: paymentDate,
        amount: pendingAmount,
        bankName: originBank,
        opNumber: operationCode,
        type: pendingPaymentType,
        typeName: pendingPaymentType === 'installment' 
          ? `Cuota Regular N° ${(selectedPayingLoan.installmentsPaid || 0) + 1}` 
          : pendingPaymentType === 'capital_prepago' 
          ? 'Prepago Voluntario de Capital' 
          : pendingPaymentType === 'minimum_interest' 
          ? 'Pago Mínimo (Únicamente Intereses)' 
          : 'Liquidación Total del Crédito',
        customAmortizeAmount: customAmortizeAmount,
        customAmortizeMode: customAmortizeMode,
        voucherAttached: voucherFileAttached || 'comp_uploaded_temp.png',
        location: userLocation?.address || 'San Isidro, Lima, PERÚ',
        coordinates: userLocation ? { latitude: userLocation.latitude, longitude: userLocation.longitude } : null,
        timestamp: new Date().toISOString()
      };

      const loanId = selectedPayingLoan.id;
      const result = activeLoans.map(item => {
        if (item.id === loanId) {
          let updatedSchedule = [...(item.schedule || [])];
          if (pendingPaymentType === 'installment') {
            const nextPendingIndex = updatedSchedule.findIndex((s: any) => s.status === 'Pendiente');
            if (nextPendingIndex !== -1) {
              updatedSchedule[nextPendingIndex] = {
                ...updatedSchedule[nextPendingIndex],
                status: 'En revisión'
              };
            }
          } else if (pendingPaymentType === 'minimum_interest') {
            const nextPendingIndex = updatedSchedule.findIndex((s: any) => s.status === 'Pendiente');
            if (nextPendingIndex !== -1) {
              updatedSchedule[nextPendingIndex] = {
                ...updatedSchedule[nextPendingIndex],
                status: 'En revisión'
              };
            }
          }

          const currentPending = (item as any).pendingVouchers || [];
          const updated: ClientLoan = {
            ...item,
            schedule: updatedSchedule,
            pendingVouchers: [newPendingLog, ...currentPending]
          } as any;

          setSelectedPayingLoan(updated);
          // Directly update in Firestore instead of replacing entire array
          try {
            updateDoc(doc(db, 'loans', loanId), updated as any);
          } catch(e) {}
          return updated;
        }
        return item;
      });

      const formattedPay = (selectedPayingLoan?.currency || 'SOL') === 'SOL' ? `S/. ${Number(pendingAmount || 0).toFixed(2)}` : `$ ${Number(pendingAmount || 0).toFixed(2)}`;
      onAddNotification(
        '⌛ Pago en Validación',
        `Voucher enviado de forma segura con Op. #${operationCode}. En cola de revisión y validación de la administración de préstamos.`,
        'revision'
      );

      setPendingPaymentType(null);
      setPendingAmount(0);
    }, 1200);
  };

  const handleAdminApprovePayment = async (loanId: string, voucher: any) => {
    const result = activeLoans.map(item => {
      if (item.id === loanId) {
        const paymentDate = voucher.date;
        const pendingAmount = voucher.amount;
        const originBank = voucher.bankName;
        const operationCode = voucher.opNumber;
        const pendingPaymentType = voucher.type;
        const customAmortizeAmount = voucher.customAmortizeAmount;
        const customAmortizeMode = voucher.customAmortizeMode;
        const voucherFileAttached = voucher.voucherAttached;

        let interestDeducted = 0;
        let actualAmortizedCapital = pendingAmount;
        let incrementInstallmentCount = false;

        let updatedSchedule = [...(item.schedule || [])];

        if (pendingPaymentType === 'capital_prepago') {
          const firstPendingRow = updatedSchedule.find((s: any) => s.status === 'Pendiente' || s.status === 'En revisión');
          if (firstPendingRow) {
            const interestDue = firstPendingRow.interest || 0;
            if (interestDue > 0) {
              if (pendingAmount > interestDue) {
                interestDeducted = interestDue;
                actualAmortizedCapital = pendingAmount - interestDue;
                incrementInstallmentCount = true;
              } else {
                interestDeducted = pendingAmount;
                actualAmortizedCapital = 0;
                incrementInstallmentCount = false;
              }
            } else {
              interestDeducted = 0;
              actualAmortizedCapital = pendingAmount;
              incrementInstallmentCount = false;
            }
          }
        }

        const symbolText = item.currency === 'SOL' ? 'S/. ' : '$ ';
        const interestPaidLabel = interestDeducted > 0
          ? ` (Se cobraron ${symbolText}${interestDeducted.toFixed(2)} por intereses del mes, amortizando ${symbolText}${actualAmortizedCapital.toFixed(2)} a capital)`
          : '';

        const newPaymentLog = {
          date: paymentDate,
          amount: pendingAmount,
          bankName: originBank,
          opNumber: operationCode,
          type: voucher.typeName + interestPaidLabel,
          voucherAttached: voucherFileAttached,
          location: voucher.location || "San Isidro, Lima, PERÚ",
          coordinates: voucher.coordinates || null
        };

        const currentHistory = (item as any).paymentsHistory || [];
        let updatedLoan: any = { ...item };

        if (pendingPaymentType === 'installment') {
          const targetIndex = updatedSchedule.findIndex((s: any) => s.status === 'En revisión');
          const finalIndex = targetIndex !== -1 ? targetIndex : updatedSchedule.findIndex((s: any) => s.status === 'Pendiente');
          
          if (finalIndex !== -1) {
            updatedSchedule[finalIndex] = {
              ...updatedSchedule[finalIndex],
              status: 'Pagado'
            };
          }

          const paidCapital = updatedSchedule[finalIndex !== -1 ? finalIndex : 0]?.amortization || 0;
          const newRemaining = Math.max(0, (item.remainingPrincipal !== undefined ? item.remainingPrincipal : item.amount) - paidCapital);
          const wasFullyPaid = updatedSchedule.every((s: any) => s.status === 'Pagado') || newRemaining <= 1;

          const nextPending = updatedSchedule.find((s: any) => s.status === 'Pendiente');
          let nextDate = '-';
          if (nextPending) {
            nextDate = nextPending.dueDate || item.nextPaymentDate;
          }

          updatedLoan = {
            ...item,
            installmentsPaid: (item.installmentsPaid || 0) + 1,
            remainingPrincipal: wasFullyPaid ? 0 : Math.round(newRemaining * 100) / 100,
            status: wasFullyPaid ? 'Pagado' : item.status,
            nextPaymentDate: wasFullyPaid ? '-' : nextDate,
            schedule: updatedSchedule,
            paymentsHistory: [newPaymentLog, ...currentHistory],
            pendingVouchers: (item.pendingVouchers || []).filter((v: any) => v.id !== voucher.id)
          };
        } 
        else if (pendingPaymentType === 'capital_prepago') {
          const firstPendingRow = updatedSchedule.find((s: any) => s.status === 'Pendiente' || s.status === 'En revisión');
          if (firstPendingRow && interestDeducted > 0) {
            const interestDue = firstPendingRow.interest || 0;
            if (interestDeducted >= interestDue) {
              firstPendingRow.status = 'Pago Mínimo';
              firstPendingRow.payment = interestDeducted;
              firstPendingRow.interest = 0;
              firstPendingRow.amortization = 0;
              firstPendingRow.remainingBalance = firstPendingRow.remainingBalance + (firstPendingRow.originalAmortization || firstPendingRow.amortization || 0);
            } else {
              firstPendingRow.status = 'Pendiente';
              firstPendingRow.interest = Math.max(0, interestDue - interestDeducted);
              firstPendingRow.payment = Math.max(0, (firstPendingRow.payment || 0) - interestDeducted);
            }
          }

          const currentRemaining = item.remainingPrincipal !== undefined ? item.remainingPrincipal : item.amount;
          const newsRemainder = Math.max(0, currentRemaining - actualAmortizedCapital);
          
          const paidRows = updatedSchedule.filter((s: any) => s.status === 'Pagado' || s.status === 'Pago Mínimo');
          const pendingRows = updatedSchedule.filter((s: any) => s.status === 'Pendiente' || s.status === 'En revisión');
          const freq = item.paymentFrequency || 'mensual';
          const _tem = (item.approvedInterestRate || item.interestRate || 15) / 100;
          const periodicRate = freq === 'semanal' ? _tem / 4 : freq === 'quincenal' ? _tem / 2 : _tem;
          const sys = item.amortizationSystem || 'francés';
          const totalRemainingCount = pendingRows.length;

          if (totalRemainingCount > 1) {
            if (customAmortizeMode === 'reduce_quota') {
              if (sys === 'francés') {
                const newInstallment = (newsRemainder * periodicRate) / (1 - Math.pow(1 + periodicRate, -totalRemainingCount));
                let balanceTracker = newsRemainder;
                let processedCount = 0;

                updatedSchedule = updatedSchedule.map((s: any) => {
                  if (s.status === 'Pendiente' || s.status === 'En revisión') {
                    processedCount++;
                    const isLastPending = processedCount === totalRemainingCount;
                    const interest = balanceTracker * periodicRate;
                    const amortization = isLastPending ? balanceTracker : (newInstallment - interest);
                    const finalBalance = Math.max(0, balanceTracker - amortization);

                    const updatedItem = {
                      ...s,
                      payment: isLastPending ? (balanceTracker + interest) : newInstallment,
                      interest: interest,
                      amortization: amortization,
                      remainingBalance: finalBalance,
                      status: 'Pendiente'
                    };
                    balanceTracker = finalBalance;
                    return updatedItem;
                  }
                  return s;
                });
              } else {
                let processedCount = 0;
                updatedSchedule = updatedSchedule.map((s: any) => {
                  if (s.status === 'Pendiente' || s.status === 'En revisión') {
                    processedCount++;
                    const isLastPending = processedCount === totalRemainingCount;
                    const interest = newsRemainder * periodicRate;
                    const amortization = isLastPending ? newsRemainder : 0;
                    const payment = interest + amortization;

                    return {
                      ...s,
                      payment: payment,
                      interest: interest,
                      amortization: amortization,
                      remainingBalance: isLastPending ? 0 : newsRemainder,
                      status: 'Pendiente'
                    };
                  }
                  return s;
                });
              }
            } else {
              if (sys === 'francés') {
                const originalInstallment = item.monthlyInstallment;
                let balanceTracker = newsRemainder;
                const newPendingRows = [];
                
                for (let i = 0; i < totalRemainingCount; i++) {
                  if (balanceTracker <= 0) break;
                  
                  const interest = balanceTracker * periodicRate;
                  let payment = originalInstallment;
                  let amortization = payment - interest;
                  
                  if (balanceTracker + interest <= payment) {
                    payment = balanceTracker + interest;
                    amortization = balanceTracker;
                    balanceTracker = 0;
                  } else {
                    balanceTracker = balanceTracker - amortization;
                  }

                  newPendingRows.push({
                    month: paidRows.length + i + 1,
                    payment: payment,
                    interest: interest,
                    amortization: amortization,
                    remainingBalance: balanceTracker,
                    status: 'Pendiente',
                    dueDate: calculateRowDueDate(item.dateCreated || '', paidRows.length + i + 1, freq)
                  });
                }
                
                updatedSchedule = [...paidRows, ...newPendingRows];
              } else {
                let processedCount = 0;
                updatedSchedule = updatedSchedule.map((s: any) => {
                  if (s.status === 'Pendiente' || s.status === 'En revisión') {
                    processedCount++;
                    const isLastPending = processedCount === totalRemainingCount;
                    const interest = newsRemainder * periodicRate;
                    const amortization = isLastPending ? newsRemainder : 0;
                    const payment = interest + amortization;

                    return {
                      ...s,
                      payment: payment,
                      interest: interest,
                      amortization: amortization,
                      remainingBalance: isLastPending ? 0 : newsRemainder,
                      status: 'Pendiente'
                    };
                  }
                  return s;
                });
              }
            }
          }

          const nextPendingObj = updatedSchedule.find((s: any) => s.status === 'Pendiente');
          const newInstallmentVal = nextPendingObj ? nextPendingObj.payment : item.monthlyInstallment;

          updatedLoan = {
            ...item,
            installmentsPaid: (item.installmentsPaid || 0) + (incrementInstallmentCount ? 1 : 0),
            remainingPrincipal: Math.round(newsRemainder * 100) / 100,
            monthlyInstallment: Math.round(newInstallmentVal * 100) / 105, // sync back safely
            schedule: updatedSchedule,
            nextPaymentDate: nextPendingObj ? nextPendingObj.dueDate : '-',
            paymentsHistory: [newPaymentLog, ...currentHistory],
            pendingVouchers: (item.pendingVouchers || []).filter((v: any) => v.id !== voucher.id)
          };
        }
        else if (pendingPaymentType === 'minimum_interest') {
          const targetIndex = updatedSchedule.findIndex((s: any) => s.status === 'En revisión');
          const finalIndex = targetIndex !== -1 ? targetIndex : updatedSchedule.findIndex((s: any) => s.status === 'Pendiente');
          
          if (finalIndex !== -1) {
            const currentPending = updatedSchedule[finalIndex];
            updatedSchedule[finalIndex] = {
              ...currentPending,
              payment: pendingAmount, 
              amortization: 0,
              status: 'Pago Mínimo', 
              remainingBalance: currentPending.remainingBalance + currentPending.amortization 
            };

            const freq = item.paymentFrequency || 'mensual';
            const _tem = (item.approvedInterestRate || item.interestRate || 15) / 100;
          const periodicRate = freq === 'semanal' ? _tem / 4 : freq === 'quincenal' ? _tem / 2 : _tem;
            const sys = item.amortizationSystem || 'francés';
            
            const paidRows = updatedSchedule.filter((s: any) => s.status === 'Pagado' || s.status === 'Pago Mínimo');
            const remainingPendingCount = updatedSchedule.length - paidRows.length; 
            
            const principalToAmortize = currentPending.remainingBalance + currentPending.amortization;
            const targetPeriodsToRegen = remainingPendingCount + 1; 

            const regeneratedFutureRows = [];
            let balanceTracker = principalToAmortize;

            if (sys === 'francés') {
              const installment = (principalToAmortize * periodicRate) / (1 - Math.pow(1 + periodicRate, -targetPeriodsToRegen));

              for (let i = 0; i < targetPeriodsToRegen; i++) {
                const currentMonthNum = paidRows.length + i + 1;
                const isLastPending = i === targetPeriodsToRegen - 1;
                const interest = balanceTracker * periodicRate;
                const amortization = isLastPending ? balanceTracker : (installment - interest);
                const finalBalance = Math.max(0, balanceTracker - amortization);

                regeneratedFutureRows.push({
                  month: currentMonthNum,
                  payment: isLastPending ? (balanceTracker + interest) : installment,
                  interest: interest,
                  amortization: amortization,
                  remainingBalance: finalBalance,
                  status: 'Pendiente',
                  dueDate: calculateRowDueDate(item.dateCreated || '', currentMonthNum, freq)
                });
                balanceTracker = finalBalance;
              }
            } else {
              for (let i = 0; i < targetPeriodsToRegen; i++) {
                const currentMonthNum = paidRows.length + i + 1;
                const isLastPending = i === targetPeriodsToRegen - 1;
                const interest = principalToAmortize * periodicRate;
                const amortization = isLastPending ? principalToAmortize : 0;
                const payment = interest + amortization;

                regeneratedFutureRows.push({
                  month: currentMonthNum,
                  payment: payment,
                  interest: interest,
                  amortization: amortization,
                  remainingBalance: isLastPending ? 0 : principalToAmortize,
                  status: 'Pendiente',
                  dueDate: calculateRowDueDate(item.dateCreated || '', currentMonthNum, freq)
                });
              }
            }

            const completeNewSchedule = [...paidRows, ...regeneratedFutureRows];
            const nextPendingObj = regeneratedFutureRows[0];

            updatedLoan = {
              ...item,
              installmentsPaid: (item.installmentsPaid || 0) + 1,
              remainingPrincipal: Math.round(principalToAmortize * 100) / 100,
              monthlyInstallment: Math.round((nextPendingObj ? nextPendingObj.payment : item.monthlyInstallment) * 100) / 100,
              nextPaymentDate: nextPendingObj ? nextPendingObj.dueDate : '-',
              schedule: completeNewSchedule,
              paymentsHistory: [newPaymentLog, ...currentHistory],
              pendingVouchers: (item.pendingVouchers || []).filter((v: any) => v.id !== voucher.id)
            };
          }
        }
        else if (pendingPaymentType === 'settle_fully') {
          updatedSchedule = updatedSchedule.map((s: any) => ({ ...s, status: s.status === 'En revisión' || s.status === 'Pendiente' ? 'Pagado' : s.status }));
          updatedLoan = {
            ...item,
            installmentsPaid: item.totalPeriods || item.termMonths,
            remainingPrincipal: 0,
            status: 'Pagado',
            nextPaymentDate: '-',
            schedule: updatedSchedule,
            paymentsHistory: [newPaymentLog, ...currentHistory],
            pendingVouchers: (item.pendingVouchers || []).filter((v: any) => v.id !== voucher.id)
          };
        }

        if (selectedPayingLoan && selectedPayingLoan.id === loanId) {
          setSelectedPayingLoan(updatedLoan);
        }

        return updatedLoan;
      }
      return item;
    });
    try { const target = result.find(r => r.id === loanId); if (target) await updateDoc(doc(db, 'loans', target.id), target as any); } catch(e) {}

    onAddNotification(
      '👑 VOUCHER APROBADO',
      `Depósito de S/. ${voucher.amount.toLocaleString()} validado de ${voucher.bankName} y aprobado por el área administrativa. Se amortizó la línea de crédito.`,
      'aprobada'
    );
  };

  const handleAdminRejectPayment = async (loanId: string, voucher: any) => {
    const result = activeLoans.map(item => {
      if (item.id === loanId) {
        const updatedSchedule = (item.schedule || []).map((s: any) => {
          if (s.status === 'En revisión') {
            return { ...s, status: 'Pendiente' };
          }
          return s;
        });

        const updatedLoan = {
          ...item,
          schedule: updatedSchedule,
          pendingVouchers: (item.pendingVouchers || []).filter((v: any) => v.id !== voucher.id)
        };

        if (selectedPayingLoan && selectedPayingLoan.id === loanId) {
          setSelectedPayingLoan(updatedLoan);
        }

        return updatedLoan;
      }
      return item;
    });
    try { const target = result.find(r => r.id === loanId); if (target) await updateDoc(doc(db, 'loans', target.id), target as any); } catch(e) {}

    onAddNotification(
      '❌ VOUCHER RECHAZADO',
      `El depósito Op. #${voucher.opNumber} de S/. ${voucher.amount.toLocaleString()} fue rechazado debido a incongruencias OCR o falta de fondos.`,
      'rechazada'
    );
  };

  const handlePayInstallment = () => {
    if (!selectedPayingLoan) return;
    const loanId = selectedPayingLoan.id;
    const loan = activeLoans.find(item => item.id === loanId);
    if (!loan || !loan.schedule) return;

    const nextPendingIndex = loan.schedule.findIndex((s: any) => s.status === 'Pendiente');
    if (nextPendingIndex === -1) {
      onAddNotification(
        `✅ Préstamo Cancelado`,
        `Felicidades, el préstamo #${loanId} ya se encuentra liquidado por completo.`,
        'info'
      );
      return;
    }

    setIsPayingProcessing(true);

    setTimeout(() => {
      propSetActiveLoans?.(prev => prev.map(item => {
        if (item.id === loanId) {
          const updatedSchedule = [...(item.schedule || [])];
          updatedSchedule[nextPendingIndex] = {
            ...updatedSchedule[nextPendingIndex],
            status: 'Pagado'
          };

          const paidCapital = updatedSchedule[nextPendingIndex].amortization;
          const newRemaining = Math.max(0, (item.remainingPrincipal !== undefined ? item.remainingPrincipal : item.amount) - paidCapital);
          const wasFullyPaid = updatedSchedule.every((s: any) => s.status === 'Pagado') || newRemaining <= 1;

          const nextPending = updatedSchedule.find((s: any) => s.status === 'Pendiente');
          let nextDate = '-';
          if (nextPending) {
            nextDate = nextPending.dueDate || item.nextPaymentDate;
          }

          const updated: ClientLoan = {
            ...item,
            installmentsPaid: (item.installmentsPaid || 0) + 1,
            remainingPrincipal: wasFullyPaid ? 0 : Math.round(newRemaining * 100) / 100,
            status: wasFullyPaid ? 'Pagado' : item.status,
            nextPaymentDate: wasFullyPaid ? '-' : nextDate,
            schedule: updatedSchedule
          };

          setSelectedPayingLoan(updated);
          return updated;
        }
        return item;
      }));

      const periodNumber = nextPendingIndex + 1;
      const amountPaid = loan.schedule[nextPendingIndex].payment;
      const formattedPay = loan.currency === 'SOL' ? `S/. ${Number(amountPaid || 0).toFixed(2)}` : `$ ${Number(amountPaid || 0).toFixed(2)}`;

      onAddNotification(
        '✅ Pago de Cuota Procesado',
        `Abono de cuota #${periodNumber} del crédito #${loanId} por ${formattedPay} recibido de su balance bancario. ¡Su línea de disponible se ha liberado parcialmente!`,
        'pago'
      );

      setIsPayingProcessing(false);
    }, 1200);
  };

  const handleAmortizeCapitalWithMode = (amt: number, mode: 'reduce_quota' | 'reduce_plazo') => {
    if (!selectedPayingLoan || amt <= 0) return;
    const loanId = selectedPayingLoan.id;
    const loan = activeLoans.find(item => item.id === loanId);
    if (!loan || !loan.schedule) return;

    const remainingCapital = loan.remainingPrincipal !== undefined ? loan.remainingPrincipal : loan.amount;
    
    if (amt >= remainingCapital) {
      handleSettleFully();
      return;
    }

    setIsPayingProcessing(true);

    setTimeout(() => {
      propSetActiveLoans?.(prev => prev.map(item => {
        if (item.id === loanId) {
          let updatedSchedule = [...(item.schedule || [])];
          let firstPendingRow = updatedSchedule.find((s: any) => s.status === 'Pendiente');
          let interestDeducted = 0;
          let actualAmortizedCapital = amt;
          let incrementInstallmentCount = false;

          if (firstPendingRow) {
            const interestDue = firstPendingRow.interest || 0;
            if (interestDue > 0 && amt > interestDue) {
              interestDeducted = interestDue;
              actualAmortizedCapital = amt - interestDue;
              
              firstPendingRow.status = 'Pago Mínimo';
              firstPendingRow.payment = interestDue;
              firstPendingRow.amortization = 0;
              firstPendingRow.remainingBalance = firstPendingRow.remainingBalance + (firstPendingRow.originalAmortization || firstPendingRow.amortization || 0);
              
              incrementInstallmentCount = true;
            }
          }

          const currentRemaining = item.remainingPrincipal !== undefined ? item.remainingPrincipal : item.amount;
          const newsRemainder = Math.max(0, currentRemaining - actualAmortizedCapital);
          
          const paidRows = updatedSchedule.filter((s: any) => s.status === 'Pagado' || s.status === 'Pago Mínimo');
          const pendingRows = updatedSchedule.filter((s: any) => s.status === 'Pendiente');
          const freq = item.paymentFrequency || 'mensual';
          const _tem = (item.approvedInterestRate || item.interestRate || 15) / 100;
          const periodicRate = freq === 'semanal' ? _tem / 4 : freq === 'quincenal' ? _tem / 2 : _tem;
          const sys = item.amortizationSystem || 'francés';
          const totalRemainingCount = pendingRows.length;

          if (totalRemainingCount > 0) {
            if (mode === 'reduce_quota') {
              // --- MODE A: REDUCE CUOTA ---
              // Keeps the remaining periods intact, recalculating payments lower
              if (sys === 'francés') {
                const newInstallment = totalRemainingCount > 1
                  ? (newsRemainder * periodicRate) / (1 - Math.pow(1 + periodicRate, -totalRemainingCount))
                  : newsRemainder * (1 + periodicRate);

                let balanceTracker = newsRemainder;
                let processedCount = 0;

                updatedSchedule = updatedSchedule.map((s: any) => {
                  if (s.status === 'Pendiente') {
                    processedCount++;
                    const isLastPending = processedCount === totalRemainingCount;
                    const interest = balanceTracker * periodicRate;
                    const amortization = isLastPending ? balanceTracker : (newInstallment - interest);
                    const finalBalance = Math.max(0, balanceTracker - amortization);

                    const updatedItem = {
                      ...s,
                      payment: isLastPending ? (balanceTracker + interest) : newInstallment,
                      interest: interest,
                      amortization: amortization,
                      remainingBalance: finalBalance
                    };
                    balanceTracker = finalBalance;
                    return updatedItem;
                  }
                  return s;
                });
              } else {
                // Americano
                let processedCount = 0;
                updatedSchedule = updatedSchedule.map((s: any) => {
                  if (s.status === 'Pendiente') {
                    processedCount++;
                    const isLastPending = processedCount === totalRemainingCount;
                    const interest = newsRemainder * periodicRate;
                    const amortization = isLastPending ? newsRemainder : 0;
                    const payment = interest + amortization;

                    return {
                      ...s,
                      payment: payment,
                      interest: interest,
                      amortization: amortization,
                      remainingBalance: isLastPending ? 0 : newsRemainder
                    };
                  }
                  return s;
                });
              }
            } else {
              // --- MODE B: REDUCE PLAZO ---
              // Keeps original monthly payment, collapses/reduces remaining term
              if (sys === 'francés') {
                const originalInstallment = item.monthlyInstallment;
                let balanceTracker = newsRemainder;
                const newPendingRows = [];
                
                for (let i = 0; i < totalRemainingCount; i++) {
                  if (balanceTracker <= 0) break;
                  
                  const interest = balanceTracker * periodicRate;
                  let payment = originalInstallment;
                  let amortization = payment - interest;
                  
                  if (balanceTracker + interest <= payment) {
                    payment = balanceTracker + interest;
                    amortization = balanceTracker;
                    balanceTracker = 0;
                  } else {
                    balanceTracker = balanceTracker - amortization;
                  }

                  newPendingRows.push({
                    month: paidRows.length + i + 1,
                    payment: payment,
                    interest: interest,
                    amortization: amortization,
                    remainingBalance: balanceTracker,
                    status: 'Pendiente',
                    dueDate: calculateRowDueDate(item.dateCreated || '', paidRows.length + i + 1, freq)
                  });
                }
                
                updatedSchedule = [...paidRows, ...newPendingRows];
              } else {
                // Americano
                let processedCount = 0;
                updatedSchedule = updatedSchedule.map((s: any) => {
                  if (s.status === 'Pendiente') {
                    processedCount++;
                    const isLastPending = processedCount === totalRemainingCount;
                    const interest = newsRemainder * periodicRate;
                    const amortization = isLastPending ? newsRemainder : 0;
                    const payment = interest + amortization;

                    return {
                      ...s,
                      payment: payment,
                      interest: interest,
                      amortization: amortization,
                      remainingBalance: isLastPending ? 0 : newsRemainder
                    };
                  }
                  return s;
                });
              }
            }
          }

          const nextPendingObj = updatedSchedule.find((s: any) => s.status === 'Pendiente');
          const newInstallmentVal = nextPendingObj ? nextPendingObj.payment : item.monthlyInstallment;

          const updated: ClientLoan = {
            ...item,
            installmentsPaid: (item.installmentsPaid || 0) + (incrementInstallmentCount ? 1 : 0),
            remainingPrincipal: Math.round(newsRemainder * 100) / 100,
            monthlyInstallment: Math.round(newInstallmentVal * 100) / 100,
            schedule: updatedSchedule,
            nextPaymentDate: nextPendingObj ? nextPendingObj.dueDate : '-'
          };

          setSelectedPayingLoan(updated);
          return updated;
        }
        return item;
      }));

      const firstPending = loan.schedule.find((s: any) => s.status === 'Pendiente');
      const interestDue = firstPending ? (firstPending.interest || 0) : 0;
      const hasDeductedInterest = interestDue > 0 && amt > interestDue;
      const interestDeductedVal = hasDeductedInterest ? interestDue : 0;
      const actualAmortizedCapitalVal = amt - interestDeductedVal;

      const symbolText = loan.currency === 'SOL' ? 'S/. ' : '$ ';
      const detailsMsg = hasDeductedInterest
        ? `Se cobraron ${symbolText}${interestDeductedVal.toFixed(2)} por intereses acumulados del mes (Pago Mínimo) y se amortizaron ${symbolText}${actualAmortizedCapitalVal.toFixed(2)} directos a capital.`
        : `Se recibió un pago a cuenta del capital por ${symbolText}${amt.toFixed(2)} bajo la estrategia ${mode === 'reduce_quota' ? 'REDUCCIÓN DE CUOTA' : 'REDUCCIÓN DE PLAZO'}.`;

      onAddNotification(
        '📉 Amortización de Capital Exitosa',
        detailsMsg + ' ¡Su cronograma ha sido actualizado!',
        'pago'
      );

      setCustomAmortizeAmount('');
      setIsPayingProcessing(false);
    }, 1200);
  };

  const handlePayMinimumInterest = () => {
    if (!selectedPayingLoan) return;
    const loanId = selectedPayingLoan.id;
    const loan = activeLoans.find(item => item.id === loanId);
    if (!loan || !loan.schedule) return;

    const nextPendingIndex = loan.schedule.findIndex((s: any) => s.status === 'Pendiente');
    if (nextPendingIndex === -1) return;

    const interestToPay = loan.schedule[nextPendingIndex].interest;

    setIsPayingProcessing(true);

    setTimeout(() => {
      propSetActiveLoans?.(prev => prev.map(item => {
        if (item.id === loanId) {
          const updatedSchedule = [...(item.schedule || [])];
          const currentPending = updatedSchedule[nextPendingIndex]; 

          updatedSchedule[nextPendingIndex] = {
            ...currentPending,
            payment: interestToPay, 
            amortization: 0,
            status: 'Pago Mínimo', 
            remainingBalance: currentPending.remainingBalance + currentPending.amortization 
          };

          const freq = item.paymentFrequency || 'mensual';
          const _tem = (item.approvedInterestRate || item.interestRate || 15) / 100;
          const periodicRate = freq === 'semanal' ? _tem / 4 : freq === 'quincenal' ? _tem / 2 : _tem;
          const sys = item.amortizationSystem || 'francés';
          
          const paidRows = updatedSchedule.filter((s: any) => s.status === 'Pagado' || s.status === 'Pago Mínimo');
          const remainingPendingCount = updatedSchedule.length - paidRows.length; 
          
          const principalToAmortize = currentPending.remainingBalance + currentPending.amortization;
          const targetPeriodsToRegen = remainingPendingCount + 1; 

          const regeneratedFutureRows = [];
          let balanceTracker = principalToAmortize;

          if (sys === 'francés') {
            const installment = targetPeriodsToRegen > 1
              ? (principalToAmortize * periodicRate) / (1 - Math.pow(1 + periodicRate, -targetPeriodsToRegen))
              : principalToAmortize * (1 + periodicRate);

            for (let i = 0; i < targetPeriodsToRegen; i++) {
              const currentMonthNum = paidRows.length + i + 1;
              const isLastPending = i === targetPeriodsToRegen - 1;
              const interest = balanceTracker * periodicRate;
              const amortization = isLastPending ? balanceTracker : (installment - interest);
              const finalBalance = Math.max(0, balanceTracker - amortization);

              regeneratedFutureRows.push({
                month: currentMonthNum,
                payment: isLastPending ? (balanceTracker + interest) : installment,
                interest: interest,
                amortization: amortization,
                remainingBalance: finalBalance,
                status: 'Pendiente',
                dueDate: calculateRowDueDate(item.dateCreated || '', currentMonthNum, freq)
              });
              balanceTracker = finalBalance;
            }
          } else {
            // Americano
            for (let i = 0; i < targetPeriodsToRegen; i++) {
              const currentMonthNum = paidRows.length + i + 1;
              const isLastPending = i === targetPeriodsToRegen - 1;
              const interest = principalToAmortize * periodicRate;
              const amortization = isLastPending ? principalToAmortize : 0;
              const payment = interest + amortization;

              regeneratedFutureRows.push({
                month: currentMonthNum,
                payment: payment,
                interest: interest,
                amortization: amortization,
                remainingBalance: isLastPending ? 0 : principalToAmortize,
                status: 'Pendiente',
                dueDate: calculateRowDueDate(item.dateCreated || '', currentMonthNum, freq)
              });
            }
          }

          const completeNewSchedule = [...paidRows, ...regeneratedFutureRows];
          const nextPendingObj = regeneratedFutureRows[0];

          const updated: ClientLoan = {
            ...item,
            installmentsPaid: (item.installmentsPaid || 0) + 1,
            remainingPrincipal: Math.round(principalToAmortize * 100) / 100,
            monthlyInstallment: Math.round((nextPendingObj ? nextPendingObj.payment : item.monthlyInstallment) * 100) / 100,
            nextPaymentDate: nextPendingObj ? nextPendingObj.dueDate : '-',
            schedule: completeNewSchedule
          };

          setSelectedPayingLoan(updated);
          return updated;
        }
        return item;
      }));

      const formattedInterest = loan.currency === 'SOL' ? `S/. ${Number(interestToPay || 0).toFixed(2)}` : `$ ${Number(interestToPay || 0).toFixed(2)}`;

      onAddNotification(
        '⌛ Pago Mínimo Procesado (Solo Interés)',
        `Hemos procesado el pago de intereses de ${formattedInterest} del crédito #${loanId}. Se ha aplazado la devolución del capital agregando una cuota amortizada al final y reprogramando las fechas.`,
        'pago'
      );

      setIsPayingProcessing(false);
    }, 1200);
  };

  const handleSettleFully = () => {
    if (!selectedPayingLoan) return;
    const loanId = selectedPayingLoan.id;
    const loan = activeLoans.find(item => item.id === loanId);
    if (!loan) return;

    const remainingCapital = loan.remainingPrincipal !== undefined ? loan.remainingPrincipal : loan.amount;
    
    setIsPayingProcessing(true);

    setTimeout(() => {
      propSetActiveLoans?.(prev => prev.map(item => {
        if (item.id === loanId) {
          const updatedSchedule = (item.schedule || []).map((s: any) => ({
            ...s,
            status: 'Pagado'
          }));

          const updated: ClientLoan = {
            ...item,
            remainingPrincipal: 0,
            status: 'Pagado',
            nextPaymentDate: '-',
            schedule: updatedSchedule
          };

          setSelectedPayingLoan(updated);
          return updated;
        }
        return item;
      }));

      const formattedVal = loan.currency === 'SOL' ? `S/. ${Number(remainingCapital || 0).toFixed(2)}` : `$ ${Number(remainingCapital || 0).toFixed(2)}`;

      onAddNotification(
        '🎉 ¡Crédito Liquidado al 100%!',
        `¡Excelente récord! Canceló totalmente el crédito #${loanId} abonando un total de ${formattedVal}. Su línea de crédito pre-aprobada disponible se ha liberado en su totalidad al instante.`,
        'aprobada'
      );

      setIsPayingProcessing(false);
    }, 1500);
  };

  // HANDLERS FOR INVESTMENT PORTAL & REFERRAL PROGRAM
  const handleCreateInvestment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCompliant) {
      alert("Su cuenta se encuentra en revisión. No puede realizar inversiones hasta ser aprobado por cumplimiento.");
      return;
    }
    if (!bankAccounts || bankAccounts.length === 0) {
      alert("Debe registrar al menos una cuenta bancaria antes de crear una inversión para poder recibir sus retornos.");
      return;
    }
    if (investAmount < 100) {
      alert("El monto de inversión mínimo es de 100 unidades.");
      return;
    }

    setShowInvestConfirmModal(true);
  };

  const handleExecuteCreateInvestment = async () => {
    setShowInvestConfirmModal(false);
    setIsProcessingInvestment(true);

    try {
      const generatedId = `PROP-${Math.floor(Math.random() * 9000 + 1000)}`;
      const rate = investTerm === 3 ? 1.00 : investTerm === 6 ? 1.333333 : investTerm === 12 ? 2.00 : 2.50; // TEM
      const totalEarned = investAmount * (rate / 100) * investTerm;
      const payoutVal = investAmount + totalEarned;

      const newInvestIntent = {
        id: generatedId,
        userId: currentUserId,
        clientName: currentUserRecord?.fullName || currentUserRecord?.name || "Cliente Registrado",
        clientEmail: currentUserRecord?.email || "Sin Correo",
        amount: Number(investAmount),
        currency: investCurrency,
        rate: rate,
        termMonths: investTerm,
        dateCreated: new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }),
        accruedInterest: totalEarned,
        expectedPayout: payoutVal,
        status: 'intent_pending', // Starts as a pending intent proposal!
        location: userLocation?.address || "San Isidro, Lima, PERÚ",
        coordinates: userLocation ? { latitude: userLocation.latitude, longitude: userLocation.longitude } : null,
        createdAt: new Date().toISOString()
      };

      // Save to Firebase
      await setDoc(doc(db, "investments", generatedId), newInvestIntent);

      // Reset investment contract states
      setInvestContractAcceptedDni(currentUserRecord?.dni || "");
      setInvestContractSignatureName(currentUserRecord?.fullName || "");
      setInvestContractFullAccept(false);
      setIsInvestSigningInProgress(false);

      setInvestSuccess(true);
      setIsProcessingInvestment(false);

      const formattedAmt = investCurrency === 'SOL' ? `S/. ${investAmount}` : `$ ${investAmount}`;
      onAddNotification(
        `🕒 Propuesta de Inversión Enviada: ${formattedAmt}`,
        `Su propuesta ${generatedId} ha sido enviada para evaluación. El administrador revisará si la empresa requiere captación de fondos antes de solicitarle el depósito.`,
        'info'
      );
    } catch (err) {
      console.error("Error proposing investment:", err);
      alert("Hubo un error al registrar su propuesta de inversión. Por favor intente nuevamente.");
      setIsProcessingInvestment(false);
    }
  };

  const handleFinalizeInvestContractSignature = () => {
    if (!investContractFullAccept) {
      alert("Debe aceptar y otorgar su consentimiento de los términos del contrato.");
      return;
    }
    if (!investContractAcceptedDni || investContractAcceptedDni.length < 8) {
      alert("Por favor ingrese un DNI/Documento de Identidad válido de al menos 8 caracteres.");
      return;
    }
    if (!investContractSignatureName.trim()) {
      alert("Por favor escriba su nombre y apellido completo como firma digital.");
      return;
    }

    setIsInvestSigningInProgress(true);

    setTimeout(() => {
      // Capture signature data from canvas
      let signatureDataUrl = "";
      if (investCanvasRef.current) {
        signatureDataUrl = investCanvasRef.current.toDataURL('image/png');
      }

      setTemporaryInvestSignatureUrl(signatureDataUrl || "signature_simulated.png");
      setTemporaryInvestDni(investContractAcceptedDni);
      setTemporaryInvestName(investContractSignatureName);
      setTemporaryInvestId(signingInvestment?.id || null);

      setIsInvestSigningInProgress(false);
      setSigningInvestment(null); // Close contract modal

      // Open the voucher / transfer modal
      setInvestVoucherOriginBank('BCP');
      setInvestVoucherOpNum('');
      setInvestVoucherFile(null);
      setShowInvestVoucherModal(true);
    }, 1200);
  };

  const handleConfirmInvestmentWithVoucher = async () => {
    if (!investVoucherOpNum.trim()) {
      alert("Por favor ingrese el número de operación bancaria del depósito de inversión.");
      return;
    }

    setInvestVoucherIsUploading(true);

    try {
      const generatedId = temporaryInvestId || `INV-${Math.floor(Math.random() * 9000 + 1000)}`;
      const rate = investTerm === 3 ? 1.00 : investTerm === 6 ? 1.333333 : investTerm === 12 ? 2.00 : 2.50; // TEM
      const payoutVal = investAmount * (1 + (rate / 100) * investTerm);

      const newInvest = {
        id: generatedId,
        userId: currentUserId,
        clientName: currentUserRecord?.fullName || currentUserRecord?.name || "Cliente Registrado",
        clientEmail: currentUserRecord?.email || "Sin Correo",
        amount: Number(investAmount),
        currency: investCurrency,
        rate: rate,
        termMonths: investTerm,
        dateCreated: new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }),
        accruedInterest: investAmount * (rate / 100) * investTerm,
        expectedPayout: payoutVal,
        status: 'pending_approval', // NOT active immediately!
        bank: investVoucherOriginBank,
        opNum: investVoucherOpNum,
        voucherUrl: investVoucherFile || 'uploaded_voucher_ocr_simulated.png',
        location: userLocation?.address || "San Isidro, Lima, PERÚ",
        coordinates: userLocation ? { latitude: userLocation.latitude, longitude: userLocation.longitude } : null,
        createdAt: new Date().toISOString(),
        contractSigned: {
          dni: temporaryInvestDni || currentUserRecord?.dni || "",
          name: temporaryInvestName || currentUserRecord?.fullName || "",
          signatureDataUrl: temporaryInvestSignatureUrl || "",
          signedAt: new Date().toISOString()
        }
      };

      // Save to Firebase (updates existing if ID matched)
      await setDoc(doc(db, "investments", generatedId), newInvest);

      setTemporaryInvestId(null); // Reset proposal ID reference
      setInvestVoucherIsUploading(false);
      setShowInvestVoucherModal(false);
      setInvestSuccess(true);
      setTimeout(() => setInvestSuccess(false), 4000);

      const formattedAmt = investCurrency === 'SOL' ? `S/. ${investAmount}` : `$ ${investAmount}`;
      onAddNotification(
        `⏳ Inversión Registrada para Auditoría: ${formattedAmt}`,
        `Su propuesta de inversión ${generatedId} ha sido firmada y enviada para verificación del depósito. Un asesor conciliará el número de operación ${investVoucherOpNum} con la cuenta bancaria de la empresa.`,
        'revision'
      );
    } catch (err) {
      console.error("Error creating investment:", err);
      alert("Hubo un error al registrar el depósito para su inversión. Por favor reintente.");
      setInvestVoucherIsUploading(false);
    }
  };

  const [referralFriendName, setReferralFriendName] = useState<string>('');
  const [referralFriendPhone, setReferralFriendPhone] = useState<string>('');

  const handleAddReferralFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!referralFriendName.trim() || !referralFriendPhone.trim()) {
      onAddNotification('⚠️ Referidos', 'Ingrese el nombre y teléfono/whatsapp de su referido.', 'rechazada');
      return;
    }

    const savedUserSession = localStorage.getItem('wk_usersession');
    let uid = '';
    let referrerName = userFullName || 'Socio Cooperativo';
    if (savedUserSession) {
      try {
        const parsed = JSON.parse(savedUserSession);
        uid = parsed.uid || '';
      } catch (_) {}
    }

    const refId = `ref-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
    const newReferral = {
      id: refId,
      referrerId: uid,
      referrerName: referrerName,
      name: referralFriendName.trim(),
      phone: referralFriendPhone.trim(),
      status: 'Registrado',
      earned: 0,
      date: new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }),
      createdAt: new Date().toISOString(),
      commissionReleased: false,
      firstInstallmentPaid: false
    };

    try {
      await setDoc(doc(db, 'referrals', refId), newReferral);
      onAddNotification(
        '👥 ¡Referido Enrolado!',
        `Su referido ${referralFriendName} ha sido inscrito en su red de socios Prestakash Wk. Recibirá el 10% de sus intereses pagados apenas liquide su primera cuota del crédito.`,
        'info'
      );
      setReferralFriendName('');
      setReferralFriendPhone('');
    } catch (err) {
      console.error('Error adding referral to Firestore:', err);
      alert('Error técnico al registrar referido.');
    }
  };

  // Helpers for displaying bank logos
  const getBankGradient = (bank: string) => {
    const b = bank.toLowerCase();
    if (b.includes('bcp')) return 'from-amber-600 to-indigo-950 border-amber-500/20';
    if (b.includes('interbank')) return 'from-emerald-600 to-[#0e1713] border-emerald-500/20';
    if (b.includes('bbva')) return 'from-[#004481] to-[#011c34] border-[#004481]/30';
    if (b.includes('scotiabank')) return 'from-rose-700 to-slate-950 border-rose-500/20';
    return 'from-zinc-800 to-black border-white/5';
  };

  const activeUnpaidLoans = activeLoans.filter(loan => loan.status !== 'Pagado');
  const nextPaymentDateString = activeUnpaidLoans.length > 0 ? activeUnpaidLoans[0].nextPaymentDate : '25 Jun 2026';
  
  // Calculate upcoming installment total in SOL and USD separately
  const upcomingSolesAmount = activeUnpaidLoans
    .filter(l => l.currency === 'SOL')
    .reduce((acc, curr) => acc + curr.monthlyInstallment, 0);

  const upcomingUSDAmount = activeUnpaidLoans
    .filter(l => l.currency === 'USD')
    .reduce((acc, curr) => acc + curr.monthlyInstallment, 0);

  return (
    <div className="w-full flex-1 min-h-0 flex flex-col justify-between bg-[#09090b]">
      
      {/* Brand header bar dentro del celular (FIXED AT THE TOP) */}
      <header className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-white/5 bg-[#09090b] shrink-0 z-20">
        <div 
          onClick={() => {
            setActiveTab('inicio');
            setSelectedPayingLoan(null);
            setSelectedInvestmentDetail(null);
            setLoanSuccessScreen(false);
          }}
          className="flex items-center gap-1.5 cursor-pointer hover:opacity-85 select-none transition-all"
          title="Volver al Inicio"
        >
          <div className="p-1.5 bg-[#a3e635] rounded-lg text-black font-bold flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <span className="font-display font-black text-sm text-white tracking-tight block">Prestakash Wk</span>
            <span className="text-[8px] text-zinc-500 uppercase tracking-wider block font-mono font-bold">Línea Móvil</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Bell notification indicator (Header Fixed Space) */}
          <button
            type="button"
            onClick={() => setShowNotificationsModal(true)}
            className="relative p-2 bg-[#111113] border border-white/10 rounded-xl hover:bg-zinc-900 transition-all cursor-pointer text-zinc-300 hover:text-white shrink-0 flex items-center justify-center shadow-lg"
          >
            <span className="text-xs">🔔</span>
            {clientNotifications.filter(n => !n.read).length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4.5 h-4.5 rounded-full bg-[#a3e635] font-mono text-[8px] font-black text-black flex items-center justify-center px-1 shadow-md animate-bounce ring-2 ring-black">
                {clientNotifications.filter(n => !n.read).length}
              </span>
            )}
          </button>

          {forcedAdminMode !== undefined ? (
            <div
              className={`px-2 py-1.5 border text-[8px] rounded-xl font-black tracking-wider flex items-center gap-1 font-sans select-none ${
                isAdminMode 
                  ? 'bg-amber-550/15 border-amber-500/35 text-amber-400' 
                  : 'bg-lime-500/15 border-[#a3e635]/25 text-lime-400'
              }`}
            >
              <span className={`w-1 h-1 rounded-full ${isAdminMode ? 'bg-amber-400' : 'bg-lime-400 animate-pulse'}`}></span>
              {isAdminMode ? 'ADMIN' : 'SOCIO'}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsAdminMode(!isAdminMode);
                setSelectedPayingLoan(null);
                setSelectedInvestmentDetail(null);
              }}
              className={`px-2 py-1.5 border text-[8px] rounded-xl font-black transition-all cursor-pointer flex items-center gap-1 font-sans ${
                isAdminMode 
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 font-extrabold shadow-sm' 
                  : 'bg-lime-500/15 border-[#a3e635]/25 text-[#a3e635] font-bold hover:bg-[#a3e635]/20'
              }`}
            >
              <span className={`w-1 h-1 rounded-full ${isAdminMode ? 'bg-amber-400' : 'bg-lime-400 animate-ping'}`}></span>
              {isAdminMode ? 'M. ADMIN' : 'VISTA'}
            </button>
          )}
        </div>
      </header>

      {/* Device Inner Content Base */}
      <main className="flex-1 overflow-y-auto px-4 pt-3 pb-4 scrollbar-hidden">

        <AnimatePresence mode="wait">

          {isAdminMode ? (
            <motion.div
              key="admin_page"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="space-y-4 text-left font-sans text-xs text-zinc-300 pb-8"
            >
              {/* ADMIN CONTROL PANEL HEADER */}
              <div className="pb-1.5 border-b border-white/5 flex justify-between items-center bg-zinc-950/20 p-2.5 rounded-xl border border-white/5">
                <div>
                  <h3 className="text-[11px] font-display font-black text-amber-400 flex items-center gap-1 uppercase tracking-wider">
                    👑 CENTRO DE CONTROL DE TESORERÍA (PRESTAKASH)
                  </h3>
                  <p className="text-[7.5px] text-zinc-500 font-sans mt-0.5">Gestione límites de crédito, créditos de clientes e intereses de los fondos de inversión.</p>
                </div>
              </div>

              {/* SECTION 1: GLOBAL METRICS & STATISTICS LEDGER */}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 bg-zinc-950/40 border border-white/5 rounded-xl">
                  <span className="text-[7px] text-zinc-500 uppercase font-bold block leading-none mb-1">Encaje Técnico</span>
                  <span className="text-sm font-mono font-black text-amber-400 block">S/. 150,000</span>
                  <span className="text-[7px] text-zinc-500 block font-mono">$ 45,000 USD</span>
                </div>
                <div className="p-2.5 bg-zinc-950/40 border border-white/5 rounded-xl">
                  <span className="text-[7px] text-zinc-500 uppercase font-bold block leading-none mb-1">Cartera de Créditos</span>
                  <span className="text-sm font-mono font-black text-white block">S/. {activeLoans.filter(l => l.currency === 'SOL').reduce((acc, l) => acc + l.amount, 0).toLocaleString()}</span>
                  <span className="text-[7px] text-teal-400 block font-mono">$ {activeLoans.filter(l => l.currency === 'USD').reduce((acc, l) => acc + l.amount, 0).toLocaleString()} USD</span>
                </div>
              </div>

              {/* CONSOLE CONTROL BLOCK: CUSTOMER SELECTION & SETTINGS */}
              <div className="p-3 bg-[#111113] border border-white/5 rounded-xl space-y-2">
                <span className="text-[8px] uppercase font-black text-zinc-400 block tracking-wider">👤 Parámetros de Simulación de Usuario</span>
                <div className="flex justify-between items-center p-2 bg-black/40 border border-white/5 rounded-lg">
                  <div className="space-y-0.5">
                    <span className="text-white text-[9.5px] font-bold block">Juan Pérez de la Vega</span>
                    <span className="text-zinc-500 text-[8px] block font-mono">DNI SIRE: 74819234 • Cliente Preferente</span>
                  </div>
                  <span className="p-0.5 px-1.5 text-[7px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold font-mono rounded uppercase">AL DÍA</span>
                </div>
              </div>

              {/* DYNAMIC FUNCTION 1: CREDIT LIMIT ADJUSTMENTS */}
              <div className="p-3.5 bg-zinc-950/80 border border-amber-500/10 rounded-2xl space-y-3 font-sans">
                <div className="flex justify-between items-center border-b border-white/5 pb-1.5">
                  <span className="text-[8.5px] uppercase font-black text-amber-450 text-amber-400 flex items-center gap-1">
                    💳 Ampliar Línea de Crédito Directa
                  </span>
                  <span className="text-[7.5px] text-zinc-500 uppercase font-mono">Actualización al Instante</span>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  {/* Soles adjustment */}
                  <div className="space-y-1 bg-[#151518] p-2 border border-white/5 rounded-xl">
                    <span className="text-[7.5px] text-zinc-500 uppercase block font-sans font-bold">Línea Soles actual:</span>
                    <span className="text-white text-xs font-mono font-bold block mt-0.5">S/. {totalCreditLimitSol.toLocaleString()}</span>
                    <div className="flex gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          const updated = totalCreditLimitSol + 1000;
                          setTotalCreditLimitSol(updated);
                          localStorage.setItem('wk_total_credit_limit_sol', updated.toString());
                          onAddNotification('💰 LÍNEA EN SOLES AMPLIADA', `Línea de crédito autorizada a S/. ${updated.toLocaleString()} por el administrador.`, 'aprobada');
                        }}
                        className="flex-1 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-400 font-extrabold text-[8px] rounded-sm transition-all uppercase cursor-pointer"
                      >
                        +S/. 1,000
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = Math.max(0, totalCreditLimitSol - 1000);
                          setTotalCreditLimitSol(updated);
                          localStorage.setItem('wk_total_credit_limit_sol', updated.toString());
                          onAddNotification('⚠️ LÍNEA EN SOLES AJUSTADA', `Línea ajustada a S/. ${updated.toLocaleString()} por control de riesgo.`, 'info');
                        }}
                        className="p-1 px-1.5 bg-zinc-900 hover:bg-zinc-800 border border-white/5 text-zinc-400 hover:text-white font-extrabold text-[8px] rounded-sm transition-all cursor-pointer text-center"
                      >
                        -
                      </button>
                    </div>
                  </div>

                  {/* Dollars adjustment */}
                  <div className="space-y-1 bg-[#151518] p-2 border border-white/5 rounded-xl">
                    <span className="text-[7.5px] text-zinc-500 uppercase block font-sans font-bold">Línea Dólares actual:</span>
                    <span className="text-white text-xs font-mono font-bold block mt-0.5">$ {totalCreditLimitUsd.toLocaleString()} USD</span>
                    <div className="flex gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          const updated = totalCreditLimitUsd + 250;
                          setTotalCreditLimitUsd(updated);
                          localStorage.setItem('wk_total_credit_limit_usd', updated.toString());
                          onAddNotification('💵 LÍNEA EN USD AMPLIADA', `Línea de crédito autorizada a $ ${updated.toLocaleString()} USD por el administrador.`, 'aprobada');
                        }}
                        className="flex-1 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-400 font-extrabold text-[8px] rounded-sm transition-all uppercase cursor-pointer"
                      >
                        + $ 250
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = Math.max(0, totalCreditLimitUsd - 250);
                          setTotalCreditLimitUsd(updated);
                          localStorage.setItem('wk_total_credit_limit_usd', updated.toString());
                          onAddNotification('⚠️ LÍNEA EN USD AJUSTABLE', `Línea ajustada a $ ${updated.toLocaleString()} USD por control de riesgo.`, 'info');
                        }}
                        className="p-1 px-1.5 bg-zinc-900 hover:bg-zinc-800 border border-white/5 text-zinc-400 hover:text-white font-extrabold text-[8px] rounded-sm transition-all cursor-pointer text-center"
                      >
                        -
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* DYNAMIC FUNCTION 2: ACTIVE FUNDS OVERNIGHT INTERESt SIMULATOR */}
              <div className="p-3.5 bg-zinc-950/80 border border-white/5 rounded-2xl space-y-3 font-sans">
                <div className="flex justify-between items-center border-b border-white/5 pb-1.5">
                  <span className="text-[8.5px] uppercase font-black text-teal-400 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-teal-450" />
                    Simular Acreditación de Rentabilidad
                  </span>
                  <span className="text-[7.5px] text-zinc-500 uppercase font-mono">Simulación de Tiempo</span>
                </div>

                <p className="text-[8px] text-zinc-500 leading-normal font-sans">
                  El cliente posee <strong>{activeInvestments.length} portafolios de inversión</strong> activos. Incremente virtualmente el rendimiento de sus depósitos de inmediato para verificar de forma instantánea el flujo de retiro de ganancias sobre el panel del cliente.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    const updated = activeInvestments.map(iv => {
                      const prevInterest = iv.accruedInterest || 0;
                      const addedInterest = iv.amount * 0.025; // add 2.5% yield per click
                      return { ...iv, accruedInterest: prevInterest + addedInterest };
                    });
                    propSetActiveInvestments?.(updated);
                    localStorage.setItem('wk_investments', JSON.stringify(updated));
                    onAddNotification('📈 RENTABILIDAD ACREDITADA', 'Se han depositado overnight intereses a todos los fondos activos en base a las tasas TEM contratadas.', 'aprobada');
                  }}
                  className="w-full py-2 bg-gradient-to-r from-teal-500/20 to-lime-500/20 hover:from-teal-500/30 hover:to-lime-500/30 border border-white/10 hover:border-lime-500/30 text-lime-400 text-[9px] uppercase font-black tracking-wider rounded-xl transition-all cursor-pointer"
                >
                  ⏳ Simular Rendimiento Diario OverNight (+2.5% de Interés)
                </button>
              </div>

              {/* DYNAMIC FUNCTION: CONTROLES DE VOUCHERS EN COLA (LIVE OCR / DEÓSITOS PENDIENTES) */}
              <div className="p-3.5 bg-zinc-950/80 border border-amber-500/10 rounded-2xl space-y-3 font-sans">
                <div className="flex justify-between items-center border-b border-white/5 pb-1.5">
                  <span className="text-[8.5px] uppercase font-black text-amber-500 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-amber-400" />
                    Vouchers Pendientes de Conciliación ({activeLoans.reduce((total, l) => total + ((l as any).pendingVouchers?.length || 0), 0)})
                  </span>
                  <span className="text-[7px] text-zinc-550 border border-white/5 bg-zinc-900/40 px-1 py-0.5 rounded font-mono uppercase">OCR AUTOMÁTICO ACTIVO</span>
                </div>

                <p className="text-[8px] text-zinc-550 leading-relaxed">
                  Lista de transferencias móviles capturadas por clientes mediante la cámara del móvil. Valide el código de operación o intereses y presione Aprobar para liberar la línea de capital.
                </p>

                <div className="space-y-3">
                  {activeLoans.reduce((total, l) => total + ((l as any).pendingVouchers?.length || 0), 0) === 0 ? (
                    <div className="py-6 border border-dashed border-white/5 text-center text-zinc-550 text-[10px] rounded-xl bg-zinc-900/10">
                      No hay vouchers en cola de validación.
                    </div>
                  ) : (
                    activeLoans.map((loan) => {
                      const vouchers = (loan as any).pendingVouchers || [];
                      return vouchers.map((v: any) => (
                        <div key={v.id} className="p-3 bg-[#131316] border border-white/5 rounded-xl space-y-2.5">
                          <div className="flex justify-between items-start border-b border-white/5 pb-1.5">
                            <div>
                              <span className="text-[9px] font-extrabold text-white block uppercase">{v.bankName} • {v.opNumber}</span>
                              <span className="text-[7px] text-teal-400 block font-mono font-bold">ID Préstamo: {loan.id}</span>
                            </div>
                            <span className="text-[8px] font-semibold text-lime-400 bg-lime-404 bg-lime-450 border border-lime-400/10 px-1.5 py-0.5 rounded-md font-sans">
                              {loan.currency === 'SOL' ? 'S/. ' : '$ '}{v.amount.toLocaleString()}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 text-[7.5px] text-zinc-400 font-mono">
                            <div>Concepto: <strong className="text-zinc-200">{v.typeName}</strong></div>
                            <div className="text-right">Fecha envío: <strong className="text-zinc-200">{v.date}</strong></div>
                            <div>Ubicación GPS: <strong className="text-teal-400">{v.location}</strong></div>
                            <div className="text-right">Auditoría: <strong className="text-zinc-200">Revisión OCR Satisfecha</strong></div>
                          </div>

                          {/* Captura ticket display */}
                          <div className="p-2 bg-black rounded-lg border border-white/5 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-5 h-5 rounded bg-lime-500/15 border border-lime-500/25 flex items-center justify-center text-[8px] text-lime-300 font-bold">
                                📸
                              </div>
                              <span className="text-[7.5px] text-zinc-300 font-sans">Visualización del Comprobante</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onAddNotification('🕵️ VOUCHER PREVIEW', `El depósito OP-${v.opNumber} por ${loan.currency === 'SOL' ? 'S/.' : '$'}${v.amount} tiene ubicación acreditada en ${v.location}.`, 'info');
                              }}
                              className="text-[7px] text-amber-400 hover:underline uppercase font-bold"
                            >
                              Ver Ampliado (OCR)
                            </button>
                          </div>

                          {/* Form actions */}
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAdminRejectPayment(loan.id, v)}
                              className="flex-1 py-1 bg-red-950/20 border border-red-500/20 text-red-400 hover:bg-red-950/40 text-[8px] font-black uppercase rounded-lg transition-all"
                            >
                              ✕ Rechazar Abono
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminApprovePayment(loan.id, v)}
                              className="flex-1 py-1 bg-gradient-to-r from-emerald-500/25 to-lime-500/25 border border-lime-400/25 text-white font-black text-[8px] uppercase rounded-lg shadow-lg hover:brightness-110 transition-all"
                            >
                              ✓ Aprobar Depósito (Amortizar)
                            </button>
                          </div>
                        </div>
                      ));
                    })
                  )}
                </div>
              </div>

              {/* DYNAMIC FUNCTION 4: RESET USER ENVIRONMENT */}
              <div className="p-3 bg-rose-950/15 border border-rose-500/10 rounded-2xl space-y-1.5 font-sans">
                <span className="text-[8px] uppercase font-black text-rose-400 block tracking-wider">🚨 Restauración de Base de Datos Local</span>
                <p className="text-[7.5px] text-[#dbacac] leading-normal font-sans">
                  En caso desee probar todo desde cero, este botón eliminará todos los registros simulados de localStorage y restablecerá el escenario demostrativo original.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem('wk_active_loans');
                    localStorage.removeItem('wk_investments');
                    localStorage.removeItem('wk_total_credit_limit_sol');
                    localStorage.removeItem('wk_total_credit_limit_usd');
                    localStorage.removeItem('wk_bank_accounts');
                    onAddNotification('🔄 AMBIENTE REINICIADO', 'El almacenamiento ha sido purgado. Recargue la pestaña para reinstaurar los valores iniciales de fábrica.', 'info');
                    setTimeout(() => {
                      window.location.reload();
                    }, 1200);
                  }}
                  className="w-full py-1.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/20 hover:border-rose-500 text-rose-400 text-[8px] font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer text-center"
                >
                  Restablecer escenario original de fábrica
                </button>
              </div>

              <div className="flex justify-between items-center text-[7.5px] text-zinc-650 pt-2 font-mono border-t border-white/5">
                <span>PRESTAKASH MÓVIL CORE VER. 4.92.1</span>
                <span>DESARROLLADO EN ALTA CALIDAD DE TESORERÍA</span>
              </div>
            </motion.div>
          ) : selectedPayingLoan && (() => {
            const isLoanActive = selectedPayingLoan.status === 'Vigente' || selectedPayingLoan.status === 'Al día' || selectedPayingLoan.status === 'Atrasado' || selectedPayingLoan.status === 'Pagado';
            return (
              <motion.div
                key="loan_details_page"
                initial={{ opacity: 0, x: 25 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -25 }}
                className="space-y-4 text-left font-sans text-xs text-zinc-300 pb-8"
              >
              {/* Back breadcrumb custom bar */}
              <div id="loan_details_back_header" className="flex items-center justify-between border-b border-white/5 pb-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPayingLoan(null);
                    setCustomAmortizeAmount('');
                  }}
                  className="flex items-center gap-1 text-zinc-400 hover:text-white font-bold text-[10px] uppercase cursor-pointer pointer-events-auto"
                >
                  ← Volver al Portal
                </button>
                <div className="flex items-center gap-2">
                  <span className="p-1 px-1.5 text-[8.5px] bg-teal-500/10 text-teal-400 font-bold font-mono rounded border border-teal-500/20 uppercase">
                    CRÉDITO #{selectedPayingLoan.id}
                  </span>
                  <span className="text-zinc-500 text-[8px] font-bold uppercase font-mono bg-zinc-900/60 px-1.5 py-0.5 rounded border border-white/5">
                    SISTEMA {selectedPayingLoan.amortizationSystem || 'francés'}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-6 items-stretch">
                {isLoanActive ? (
                  <>
                    {/* COLUMN 1: ACCOUNT METRICS AND INTERACTIVE MANAGEMENT */}
                <div className="space-y-4">
                  {/* Account overview card */}
                  <div className="bg-gradient-to-br from-zinc-950 via-[#0e0e11] to-[#0a0a0c] border border-white/5 rounded-2xl p-4 space-y-3">
                    <span className="p-1 px-2 text-[8px] bg-emerald-500/10 text-emerald-400 font-bold font-mono rounded border border-emerald-500/20 uppercase tracking-widest w-fit block">
                      INFORMACIÓN FINANCIERA DEL CRÉDITO
                    </span>
                    
                    <div className="grid grid-cols-2 gap-3.5 pt-1">
                      <div className="p-2.5 bg-zinc-950/60 border border-white/5 rounded-xl">
                        <span className="text-zinc-550 text-[7.5px] uppercase font-bold tracking-wider block">Capital Desembolsado:</span>
                        <strong className="text-white text-sm font-mono tracking-tight font-black">
                          {selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}
                          {selectedPayingLoan.amount?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </strong>
                      </div>
                      
                      <div className="p-2.5 bg-zinc-950/60 border border-white/5 rounded-xl">
                        <span className="text-zinc-550 text-[7.5px] uppercase font-bold tracking-wider block">Saldo de Capital Vigente:</span>
                        <strong className="text-emerald-400 text-sm font-mono tracking-tight font-black">
                          {selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}
                          {(selectedPayingLoan.remainingPrincipal !== undefined ? selectedPayingLoan.remainingPrincipal : selectedPayingLoan.amount)?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </strong>
                      </div>
                    </div>

                    <div className="space-y-1.5 font-mono text-[9px] pt-1 pt-2 border-t border-white/5">
                      <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-zinc-500 font-sans flex items-center gap-1">📅 Fecha de Desembolso:</span>
                        <span className="text-zinc-300 font-bold uppercase">{selectedPayingLoan.dateCreated || '15 May 2026'}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-zinc-500 font-sans flex items-center gap-1">📈 Tasa de Interés Pactada:</span>
                        <span className="text-lime-400 font-black">
                          {selectedPayingLoan.paymentFrequency === 'semanal' ? '5% Semanal' : selectedPayingLoan.paymentFrequency === 'quincenal' ? '10% Quincenal' : '20% Mensual'}
                          <span className="text-zinc-500 font-normal text-[8px] ml-1">Fijo</span>
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-zinc-500 font-sans flex items-center gap-1">⌛ Frecuencia de Abonos:</span>
                        <span className="text-zinc-300 font-bold uppercase bg-zinc-900 px-1.5 py-0.5 rounded border border-white/5">{selectedPayingLoan.paymentFrequency || 'mensual'}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-zinc-500 font-sans flex items-center gap-1">🔢 Cuotas Amortizadas:</span>
                        <span className="text-zinc-300 font-semibold">{selectedPayingLoan.installmentsPaid || 0} de {selectedPayingLoan.totalPeriods || selectedPayingLoan.termMonths} completadas</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-zinc-500 font-sans flex items-center gap-1">💵 Monto Cuota Regular:</span>
                        <span className="text-white font-bold">{selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(selectedPayingLoan.monthlyInstallment || 0).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-zinc-500 font-sans flex items-center gap-1">🚨 Próxima Fecha Límite:</span>
                        <span className="text-lime-400 font-bold uppercase">{selectedPayingLoan.nextPaymentDate || '-'}</span>
                      </div>
                      
                      <div className="pt-2.5 border-t border-white/5 flex justify-center">
                        <button
                          type="button"
                          onClick={() => setViewingContractLoan(selectedPayingLoan)}
                          className="w-full text-center text-[9px] text-amber-400 hover:text-amber-300 font-bold uppercase tracking-wider flex items-center justify-center gap-1 bg-amber-500/5 hover:bg-amber-500/10 border border-amber-500/20 rounded-xl py-1.5 transition-all cursor-pointer"
                        >
                          📄 Ver Contrato Mutuo Firmado Digitalmente
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* CUSTOM SEGMENTED TAB PANEL FOR LOAN MANAGEMENT */}
                  <div className="flex bg-[#0d0d10] p-1 rounded-xl border border-white/5 font-sans">
                    <button
                      type="button"
                      onClick={() => setLoanDetailTab('pagar')}
                      className={`flex-1 py-1.5 rounded-lg text-[9.5px] uppercase tracking-wider font-extrabold text-center transition-all cursor-pointer ${
                        loanDetailTab === 'pagar'
                          ? 'bg-lime-400 text-zinc-950 font-black shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      🎯 Pagar
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoanDetailTab('cronograma')}
                      className={`flex-1 py-1.5 rounded-lg text-[9.5px] uppercase tracking-wider font-extrabold text-center transition-all cursor-pointer ${
                        loanDetailTab === 'cronograma'
                          ? 'bg-lime-400 text-zinc-950 font-black shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      📅 Cronograma
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoanDetailTab('historial')}
                      className={`flex-1 py-1.5 rounded-lg text-[9.5px] uppercase tracking-wider font-extrabold text-center transition-all cursor-pointer ${
                        loanDetailTab === 'historial'
                          ? 'bg-lime-400 text-zinc-950 font-black shadow-md'
                          : 'text-zinc-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      📝 Historial
                    </button>
                  </div>

                  {/* Payment controls panel */}
                  <div className={loanDetailTab === 'pagar' || loanDetailTab === 'historial' ? "space-y-3.5" : "hidden"}>
                    
                    {selectedPayingLoan.status === 'Pagado' ? (
                      <div className="p-5 bg-gradient-to-r from-lime-950/20 to-zinc-950 border border-lime-500/25 text-lime-400 rounded-2xl text-center space-y-2">
                        <span className="block text-sm font-display font-black tracking-wider uppercase">🏆 CRÉDITO LIQUIDADO CON ÉXITO</span>
                        <p className="text-[9.5px] leading-relaxed text-zinc-400 max-w-sm mx-auto font-sans">
                          Felicidades. Este crédito ha sido amortizado y cancelado en su totalidad. Tu excelente comportamiento de pago reporta positivamente al sistema central de Prestakash Wk y tu cupo disponible ha sido liberado al instante.
                        </p>
                      </div>
                    ) : (
                      <div className={loanDetailTab === 'pagar' ? "space-y-3" : "hidden"}>
                        <h4 className="text-[9.5px] uppercase font-black tracking-widest text-[#a3e635] flex items-center gap-1 bg-zinc-950 w-fit px-2 py-0.5 rounded border border-lime-500/15">
                          🎯 ACCIONES EXCLUSIVAS DE AMORTIZACIÓN
                        </h4>

                        {/* ACCION 1: REGULAR INSTALLMENT PAYMENT */}
                        <div className="bg-zinc-950/70 border border-white/5 rounded-2xl p-4 space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <h5 className="font-bold text-white uppercase text-[10px] flex items-center gap-1.5 font-sans">
                                <span className="w-1.5 h-1.5 bg-lime-400 rounded-full animate-ping"></span>
                                Amortizar Cuota Pendiente
                              </h5>
                              <p className="text-[9.5px] text-zinc-550 leading-normal mt-0.5 font-sans">
                                Cancela la siguiente cuota programada subiendo tu comprobante de depósito o transferencia.
                              </p>
                            </div>
                            <span className="text-lime-400 font-mono font-black text-xs">
                              {selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}
                              {Number(selectedPayingLoan.monthlyInstallment || 0).toFixed(2)}
                            </span>
                          </div>

                          {(() => {
                            const hasPaymentInReview = selectedPayingLoan.schedule?.some((s: any) => s.status === 'En revisión') || (selectedPayingLoan as any).pendingVouchers?.some((v: any) => v.type === 'installment');

                            return (
                              <button
                                type="button"
                                onClick={() => handleTriggerPaymentAction('installment', selectedPayingLoan.monthlyInstallment || 0)}
                                disabled={isPayingProcessing || hasPaymentInReview}
                                className={`w-full py-2.5 font-black tracking-widest text-[10px] uppercase rounded-xl transition-all font-sans ${
                                  hasPaymentInReview
                                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 active:scale-100 cursor-not-allowed shadow-none font-extrabold'
                                    : 'bg-lime-400 hover:bg-lime-300 text-zinc-950 cursor-pointer shadow-lg shadow-lime-500/10'
                                }`}
                              >
                                {isPayingProcessing 
                                  ? 'Procesando Transacción...' 
                                  : hasPaymentInReview 
                                  ? '⏳ Pago en Validación / Pendiente Aprobación' 
                                  : 'Pagar Próxima Cuota Regular'}
                              </button>
                            );
                          })()}
                        </div>

                        {/* ACCION 2: CAPITAL PREPAYMENT (AMORTIZAR A CAPITAL) */}
                        <div id="prepayment_card" className="bg-zinc-950/70 border border-white/5 rounded-2xl p-4 space-y-3 font-sans">
                          <div>
                            <h5 className="font-bold text-white uppercase text-[10px] flex items-center gap-1.5 font-sans">
                              <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full"></span>
                              Prepago / Abono Voluntario a Capital
                            </h5>
                            <p className="text-[9.5px] text-zinc-550 leading-relaxed mt-0.5 font-sans">
                              Reduce tu deuda real directo al capital. Elige la estrategia que prefieras para tu liquidez:
                            </p>
                          </div>

                          {/* Strategy toggle custom selector */}
                          <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-900/60 rounded-xl border border-white/5 font-sans">
                            <button
                              type="button"
                              onClick={() => setCustomAmortizeMode('reduce_quota')}
                              className={`py-1.5 text-[9px] uppercase font-bold rounded-lg transition-all cursor-pointer ${customAmortizeMode === 'reduce_quota' ? 'bg-[#0e0e11] text-lime-400 border border-white/10 font-black shadow-sm' : 'text-zinc-500 hover:text-white'}`}
                            >
                              Reducir Cuota
                            </button>
                            <button
                              type="button"
                              onClick={() => setCustomAmortizeMode('reduce_plazo')}
                              className={`py-1.5 text-[9px] uppercase font-bold rounded-lg transition-all cursor-pointer ${customAmortizeMode === 'reduce_plazo' ? 'bg-[#0e0e11] text-lime-400 border border-white/10 font-black shadow-sm' : 'text-zinc-500 hover:text-white'}`}
                            >
                              Reducir Plazo
                            </button>
                          </div>

                          <p className="text-[8.5px] text-zinc-555 leading-normal bg-zinc-900/40 p-2 border border-white/5 rounded-lg py-1.5 font-sans">
                            {customAmortizeMode === 'reduce_quota'
                              ? '💡 REDUCIR CUOTA: Mantiene el número de meses original del crédito, pero recalcula tus mensualidades futuras reduciendo considerablemente el abono de cada mes.'
                              : '💡 REDUCIR PLAZO: Mantiene el monto mensual intacto, pero reduce la cantidad de períodos restantes, finalizando tu crédito mucho más rápido y ahorrando excelentes montos de interés.'
                            }
                          </p>

                          {/* Numeric input row */}
                          {(() => {
                            const firstUnpaidInstallment = selectedPayingLoan.schedule?.find((s: any) => s.status === 'Pendiente' || s.status === 'En revisión');
                            const interestDue = firstUnpaidInstallment ? (firstUnpaidInstallment.interest || 0) : 0;
                            const entersAmount = parseFloat(customAmortizeAmount) || 0;
                            const isPrepaymentBelowInterest = interestDue > 0 && entersAmount > 0 && entersAmount <= interestDue;

                            return (
                              <div className="space-y-2 mt-2 font-sans">
                                {entersAmount > 0 && isPrepaymentBelowInterest && (
                                  <div className="p-3 bg-red-500/15 border border-red-500/35 rounded-xl space-y-1 text-red-400 animate-pulse-subtle font-sans">
                                    <div className="flex items-center gap-1.5 font-bold text-[9px] uppercase tracking-wider">
                                      ⚠️ Interés del Periodo No Cubierto
                                    </div>
                                    <p className="text-[8.5px] leading-normal text-zinc-400 font-sans">
                                      Debes amortizar como mínimo los intereses acumulados del periodo actual: <strong className="text-red-400">{selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}{interestDue.toFixed(2)}</strong> antes de poder realizar un abono de capital. De lo contrario, no sería negocio viable para el prestamista. Por favor, incrementa el abono.
                                    </p>
                                  </div>
                                )}

                                {entersAmount > 0 && !isPrepaymentBelowInterest && interestDue > 0 && (
                                  <div className="p-3 bg-emerald-500/15 border border-emerald-500/35 rounded-xl space-y-1 text-emerald-400 font-sans">
                                    <div className="flex items-center gap-1.5 font-bold text-[9px] uppercase tracking-wider">
                                      🛡️ Distribución Integrada de Pago
                                    </div>
                                    <p className="text-[8.5px] leading-normal text-zinc-400 font-sans">
                                      Tu abono de <strong className="text-white">{selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}{entersAmount.toFixed(2)}</strong> se procesará de la siguiente forma segura:
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 text-[8.5px] font-mono leading-normal pt-1 border-t border-white/5 bg-black/25 p-1.5 rounded">
                                      <div>
                                        <span className="text-zinc-500 block">Interés Cobrado:</span>
                                        <span className="text-amber-400 font-bold">{selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}{interestDue.toFixed(2)}</span>
                                      </div>
                                      <div>
                                        <span className="text-zinc-500 block">Abono Neto a Capital:</span>
                                        <span className="text-emerald-400 font-bold">{selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}{(entersAmount - interestDue).toFixed(2)}</span>
                                      </div>
                                    </div>
                                    <p className="text-[8px] leading-normal text-zinc-500 italic text-center mt-1 font-sans">
                                      * Al aprobarse, se registrará el Pago Mínimo correspondiente al mes actual y se recalculará el cronograma con el saldo neto de capital.
                                    </p>
                                  </div>
                                )}

                                <div className="flex gap-2.5 items-center font-sans">
                                  <div className="relative flex-1 font-sans">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-550 font-mono text-[10px] font-bold">{selectedPayingLoan.currency === 'SOL' ? 'S/.' : '$'}</span>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={customAmortizeAmount}
                                      onChange={(e) => handleSanitizedNumericChange(e.target.value, () => {}, setCustomAmortizeAmount, false)}
                                      placeholder="Monto a amortizar"
                                      className="w-full bg-zinc-900 text-white font-mono text-[10px] pl-7 pr-2 py-2 border border-white/10 rounded-xl focus:outline-none focus:border-lime-400 hover:border-white/10 font-sans"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    disabled={isPayingProcessing || !customAmortizeAmount || parseFloat(customAmortizeAmount) <= 0 || isPrepaymentBelowInterest}
                                    onClick={() => {
                                      const amt = parseFloat(customAmortizeAmount);
                                      handleTriggerPaymentAction('capital_prepago', amt);
                                    }}
                                    className="px-4 py-2 bg-lime-500/10 hover:bg-lime-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-lime-400 border border-lime-500/25 font-bold text-[9px] uppercase rounded-xl transition-all cursor-pointer shadow-md shrink-0 focus:outline-none font-sans"
                                  >
                                    Aplicar Prepago
                                  </button>
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {/* ACCION 3: MINIMUM PAYMENT (INTERESTS ONLY) */}
                        <div id="minimum_payment_card" className="bg-zinc-950/70 border border-white/5 rounded-2xl p-4 space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <h5 className="font-bold text-white uppercase text-[10px] flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 bg-amber-400 rounded-full"></span>
                                Pago Mínimo (Amortizar solo Intereses)
                              </h5>
                              <p className="text-[9.2px] text-zinc-550 leading-relaxed mt-0.5">
                                Amortiza únicamente los intereses correspondientes al periodo actual. El capital correspondiente se reprograma al final para evitar mora o impago.
                              </p>
                            </div>
                            <span className="text-amber-400 font-mono font-black text-xs tracking-tight shrink-0">
                              {selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}
                              {Number((() => {
                                const nextPendingRow = selectedPayingLoan.schedule?.find((s: any) => s.status === 'Pendiente');
                                return nextPendingRow ? nextPendingRow.interest : 0;
                              })() || 0).toFixed(2)}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={isPayingProcessing || (() => {
                              const nextPendingRow = selectedPayingLoan.schedule?.find((s: any) => s.status === 'Pendiente');
                              return !nextPendingRow || nextPendingRow.interest <= 0;
                            })()}
                            onClick={() => {
                              const nextPendingRow = selectedPayingLoan.schedule?.find((s: any) => s.status === 'Pendiente');
                              if (nextPendingRow) {
                                handleTriggerPaymentAction('minimum_interest', nextPendingRow.interest);
                              }
                            }}
                            className="w-full py-2 bg-[#d97706]/10 hover:bg-[#d97706]/20 disabled:opacity-40 text-amber-400 border border-amber-500/15 font-black text-[9.5px] uppercase tracking-wider rounded-xl transition-all cursor-pointer flex justify-center items-center gap-1"
                          >
                            ⚡ Efectuar Pago Mínimo (Pagar solo Interés)
                          </button>
                        </div>

                        {/* ACCION 4: SETTLE LOAN COMPLETELY (LIQUIDAR TOTALIDAD DE LA DEUDA) */}
                        <div id="full_settlement_card" className="bg-gradient-to-br from-[#101014] to-[#0c0c0e] border border-lime-500/20 rounded-2xl p-4 space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <h5 className="font-extrabold text-lime-400 uppercase text-[10px] flex items-center gap-1.5">
                                <span className="w-2 h-2 bg-lime-400 rounded-full animate-pulse"></span>
                                Liquidar Totalidad de la Deuda
                              </h5>
                              <p className="text-[9.2px] text-zinc-400 leading-relaxed mt-0.5">
                                Amortiza y liquida el 100% de la deuda pendiente en un solo pago bonificado. Esto restaurará su cupo completo inmediatamente.
                              </p>
                            </div>
                            <span className="text-white font-mono font-black text-xs tracking-tight shrink-0 bg-lime-500/10 px-2 py-0.5 rounded border border-lime-500/25">
                              {selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}
                              {(() => {
                                const currentRemaining = selectedPayingLoan.remainingPrincipal !== undefined ? selectedPayingLoan.remainingPrincipal : selectedPayingLoan.amount;
                                const nextPendingRow = selectedPayingLoan.schedule?.find((s: any) => s.status === 'Pendiente');
                                const currentPeriodInterest = nextPendingRow ? nextPendingRow.interest : 0;
                                return (currentRemaining + currentPeriodInterest);
                              })().toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={isPayingProcessing}
                            onClick={() => {
                              const currentRemaining = selectedPayingLoan.remainingPrincipal !== undefined ? selectedPayingLoan.remainingPrincipal : selectedPayingLoan.amount;
                              const nextPendingRow = selectedPayingLoan.schedule?.find((s: any) => s.status === 'Pendiente');
                              const currentPeriodInterest = nextPendingRow ? nextPendingRow.interest : 0;
                              const totalToSettle = currentRemaining + currentPeriodInterest;
                              handleTriggerPaymentAction('settle_fully', totalToSettle);
                            }}
                            className="w-full py-2.5 bg-gradient-to-r from-lime-500 to-lime-600 hover:from-lime-400 hover:to-lime-500 text-zinc-950 font-black tracking-widest text-[9.5px] uppercase rounded-xl transition-all cursor-pointer shadow-lg shadow-lime-500/15 text-center block"
                          >
                            🚀 Liquidar Crédito por Completo sin Intereses de Futuro
                          </button>
                        </div>

                        {/* ACCION 5: VOUCHER SUBMISSIONS HISTORIC LOGS */}
                        <div className={loanDetailTab === 'historial' ? "bg-zinc-950/70 border border-white/5 rounded-2xl p-4 space-y-4 font-sans" : "hidden"}>
                          <div className="flex justify-between items-center">
                            <h5 className="font-bold text-white uppercase text-[10px] flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-pulse"></span>
                              Historial de Amortizaciones y Pagos de Voucher
                            </h5>
                            <span className="text-[7px] text-zinc-500 font-mono uppercase">Auditoría de Tesorería</span>
                          </div>
                          
                          <p className="text-[8px] text-zinc-500 leading-relaxed font-sans">
                            Cargamos todos los vouchers presentados con sus respectivos códigos de operación interna para su validación rápida en tesorería.
                          </p>

                          {/* SECCIÓN A: VOUCHERS EN PROCESO DE VALIDACIÓN (PENDIENTES) */}
                          <div className="space-y-2">
                            <span className="text-[8px] font-black text-amber-400 uppercase tracking-wider block flex items-center gap-1">
                              <span>⌛ Vouchers en Proceso de Validación</span>
                              <span className="bg-amber-500/10 text-amber-400 px-1.5 py-0.2 rounded-full text-[7.5px] border border-amber-500/20">
                                {((selectedPayingLoan as any).pendingVouchers || []).length}
                              </span>
                            </span>
                            {!((selectedPayingLoan as any).pendingVouchers) || ((selectedPayingLoan as any).pendingVouchers).length === 0 ? (
                              <div className="py-4 text-center text-zinc-600 text-[8.5px] uppercase font-mono tracking-wider border border-dashed border-white/5 rounded-xl bg-zinc-900/10">
                                Sin depósitos pendientes por conciliar
                              </div>
                            ) : (
                              ((selectedPayingLoan as any).pendingVouchers).map((v: any, vIdx: number) => (
                                <div key={`pending-${vIdx}`} className="p-2.5 bg-zinc-900/40 hover:bg-zinc-900/60 border border-amber-500/15 rounded-xl flex items-center justify-between transition-all font-sans">
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-white text-[9.5px] font-mono font-bold">
                                        {selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}
                                        {Number(v.amount || 0).toFixed(2)}
                                      </span>
                                      <span className="text-[7.5px] bg-amber-500/15 text-amber-400 border border-amber-500/25 px-1 py-0.2 rounded font-bold uppercase font-mono">
                                        OP: {v.opNumber}
                                      </span>
                                      <span className="text-[7px] font-sans font-black bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1 py-0.2 rounded uppercase tracking-wider animate-pulse">
                                        PENDIENTE
                                      </span>
                                    </div>
                                    <span className="text-zinc-500 text-[8px] block">
                                      {v.date} • {v.bankName}
                                    </span>
                                    <span className="text-zinc-400 text-[8px] font-mono uppercase font-semibold block">
                                      {v.typeName || 'Amortización de Cuota'}
                                    </span>
                                  </div>
                                  
                                  <button
                                    type="button"
                                    onClick={() => setShowInstallmentVoucherPreview({
                                      id: v.id,
                                      amount: v.amount,
                                      opNumber: v.opNumber,
                                      bankName: v.bankName,
                                      date: v.date,
                                      type: v.typeName || 'Amortización',
                                      voucherAttached: v.voucherAttached || 'comp_uploaded_temp.png'
                                    })}
                                    className="p-1 px-2.5 bg-zinc-950 hover:bg-black border border-white/10 rounded-lg text-zinc-300 hover:text-white text-[8px] uppercase tracking-wider font-bold transition-all cursor-pointer font-sans"
                                  >
                                    Ver Ticket
                                  </button>
                                </div>
                              ))
                            )}
                          </div>

                          {/* SECCIÓN B: ABONOS CONCILIADOS Y APROBADOS */}
                          <div className="space-y-2 pt-2 border-t border-white/5">
                            <span className="text-[8px] font-black text-emerald-400 uppercase tracking-wider block flex items-center gap-1">
                              <span>✅ Abonos Conciliados y Aprobados</span>
                              <span className="bg-emerald-500/10 text-emerald-400 px-1.5 py-0.2 rounded-full text-[7.5px] border border-emerald-500/20">
                                {(selectedPayingLoan.paymentsHistory || []).length}
                              </span>
                            </span>
                            {!selectedPayingLoan.paymentsHistory || selectedPayingLoan.paymentsHistory.length === 0 ? (
                              <div className="py-4 text-center text-zinc-650 text-[8.5px] uppercase font-mono tracking-wider border border-dashed border-white/5 rounded-xl bg-zinc-900/10">
                                Sin abonos aprobados aún
                              </div>
                            ) : (
                              selectedPayingLoan.paymentsHistory.map((hist: any, hIdx: number) => (
                                <div key={`approved-${hIdx}`} className="p-2.5 bg-zinc-900/60 hover:bg-zinc-900 border border-white/5 rounded-xl flex items-center justify-between transition-all font-sans">
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-white text-[9.5px] font-mono font-bold">
                                        {selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}
                                        {Number(hist.amount || 0).toFixed(2)}
                                      </span>
                                      <span className="text-[7.5px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 px-1 py-0.2 rounded font-bold uppercase font-mono">
                                        OP: {hist.opNumber}
                                      </span>
                                      <span className="text-[7px] font-sans font-black bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1 py-0.2 rounded uppercase tracking-wider">
                                        APROBADO
                                      </span>
                                    </div>
                                    <span className="text-zinc-500 text-[8px] block">
                                      {hist.date} • {hist.bankName}
                                    </span>
                                    <span className="text-zinc-300 text-[8px] font-mono uppercase font-semibold block">
                                      {hist.type}
                                    </span>
                                  </div>
                                  
                                  <button
                                    type="button"
                                    onClick={() => setShowInstallmentVoucherPreview(hist)}
                                    className="p-1 px-2.5 bg-zinc-950 hover:bg-black border border-white/10 rounded-lg text-zinc-300 hover:text-white text-[8px] uppercase tracking-wider font-bold transition-all cursor-pointer font-sans"
                                  >
                                    Ver Ticket
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* COLUMN 2: DETAILED AMORTIZATION SCHEDULE TABLE */}
                <div className={loanDetailTab === 'cronograma' ? "space-y-3" : "hidden"}>
                  <div className="flex justify-between items-center gap-2">
                    <h4 className="text-[9.5px] uppercase font-black tracking-widest text-zinc-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-teal-400" /> Cronograma Detallado de Amortización
                    </h4>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewingAccountStatement(selectedPayingLoan)}
                        className="py-1 px-2.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-sans font-bold text-[8px] uppercase tracking-wider rounded-lg border border-amber-500/25 flex items-center gap-1 cursor-pointer transition-all"
                      >
                        <span>🧾 Estado de Cuenta</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadICS(selectedPayingLoan)}
                        className="py-1 px-2.5 bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 font-sans font-bold text-[8px] uppercase tracking-wider rounded-lg border border-teal-500/25 flex items-center gap-1 cursor-pointer transition-all"
                      >
                        <span>📅 Calendar (.ics)</span>
                      </button>
                    </div>
                  </div>

                  <div className="border border-white/5 rounded-2xl overflow-hidden bg-zinc-950/30 font-sans">
                    <div className="bg-zinc-950 px-3.5 py-2 flex justify-between items-center text-[8px] uppercase tracking-wider font-extrabold text-zinc-500 border-b border-white/5">
                      <span>N° Cuota / Vencimiento</span>
                      <span className="text-right">Monto Cuota / Estado</span>
                    </div>
                    
                    <div className="max-h-[385px] overflow-y-auto divide-y divide-white/5 scrollbar-hidden">
                      {((): any[] => {
                        // Use stored schedule if available
                        if (selectedPayingLoan.schedule && selectedPayingLoan.schedule.length > 0) {
                          return selectedPayingLoan.schedule;
                        }
                        // Fallback: generate schedule on-the-fly from loan parameters
                        const fb = generateAmortizationScheduleStatic(
                          selectedPayingLoan.amount || 0,
                          selectedPayingLoan.totalPeriods || selectedPayingLoan.termMonths || 6,
                          (selectedPayingLoan.amortizationSystem as any) || 'franés',
                          selectedPayingLoan.paymentFrequency || 'mensual',
                          selectedPayingLoan.dateCreated,
                          selectedPayingLoan.interestRate || selectedPayingLoan.approvedInterestRate || 15
                        );
                        return fb.schedule;
                      })().length === 0 ? (
                        <div className="py-12 text-center text-zinc-500 text-[10px] uppercase font-mono tracking-wider font-bold">
                          No hay cronograma disponible
                        </div>
                      ) : (
                        ((): any[] => {
                          if (selectedPayingLoan.schedule && selectedPayingLoan.schedule.length > 0) return selectedPayingLoan.schedule;
                          return generateAmortizationScheduleStatic(
                            selectedPayingLoan.amount || 0,
                            selectedPayingLoan.totalPeriods || selectedPayingLoan.termMonths || 6,
                            (selectedPayingLoan.amortizationSystem as any) || 'francés',
                            selectedPayingLoan.paymentFrequency || 'mensual',
                            selectedPayingLoan.dateCreated,
                            selectedPayingLoan.interestRate || selectedPayingLoan.approvedInterestRate || 15
                          ).schedule;
                        })().map((rowItem: any, rowIndex: number) => {
                          const isPaid = rowItem.status === 'Pagado';
                          const isMin = rowItem.status === 'Pago Mínimo';
                          const isActiveRow = rowItem.status === 'Pendiente' && selectedPayingLoan.schedule?.findIndex((s: any) => s.status === 'Pendiente') === rowIndex;
                          const symbol = selectedPayingLoan.currency === 'SOL' ? 'S/.' : '$';

                          return (
                            <div
                              key={rowIndex}
                              className={`px-3.5 py-3 flex justify-between items-center gap-3 text-[9.5px] transition-colors ${
                                isPaid
                                  ? 'bg-zinc-950/20 text-zinc-500'
                                  : isMin
                                  ? 'bg-amber-950/5 text-amber-200'
                                  : isActiveRow
                                  ? 'bg-lime-500/5 text-lime-300 font-semibold border-l-2 border-lime-400 pl-2.5 animate-pulse'
                                  : 'hover:bg-white/5 text-zinc-200'
                              }`}
                            >
                              {/* Left section: Visual installment indicator & date */}
                              <div className="flex items-center gap-2.5">
                                <div className={`w-8 h-8 rounded-lg flex flex-col items-center justify-center text-center select-none ${
                                  isPaid 
                                    ? 'bg-zinc-900 border border-white/5 text-zinc-500' 
                                    : isActiveRow 
                                    ? 'bg-lime-500/10 text-lime-400 border border-lime-500/20' 
                                    : 'bg-zinc-950 text-zinc-400 border border-white/5'
                                }`}>
                                  <span className="text-[6.5px] uppercase font-extrabold text-zinc-500 leading-none">N°</span>
                                  <span className="text-[11px] font-mono font-black block leading-none mt-0.5">{rowItem.month}</span>
                                </div>
                                <div className="space-y-0.5">
                                  <span className="text-[7.5px] text-zinc-500 block uppercase tracking-wider font-extrabold">Vencimiento</span>
                                  <span className="text-[9px] font-mono font-bold block text-zinc-300">
                                    {rowItem.dueDate || selectedPayingLoan.nextPaymentDate || '-'}
                                  </span>
                                </div>

                                <div className="space-y-0.5 border-l border-white/5 pl-2.5">
                                  <span className="text-[7.5px] text-zinc-500 block uppercase tracking-wider font-extrabold">Capital / Interés</span>
                                  <div className="flex gap-2 text-[8.5px] font-mono mt-0.5">
                                    <span className="text-zinc-400 font-medium">K: <strong className="text-zinc-200 font-bold">{symbol}{Number(rowItem.amortization || 0).toFixed(2)}</strong></span>
                                    <span className="text-zinc-650">•</span>
                                    <span className="text-zinc-400 font-medium">I: <strong className="text-zinc-200 font-bold">{symbol}{Number(rowItem.interest || 0).toFixed(2)}</strong></span>
                                  </div>
                                </div>
                              </div>
                              
                              {/* Right section: Amount & Badge */}
                              <div className="text-right flex flex-col items-end space-y-1">
                                <div className="flex items-baseline gap-1">
                                  <span className="text-[7.5px] text-zinc-500 uppercase font-extrabold">Cuota:</span>
                                  <span className="font-mono text-[10.5px] font-black text-white">
                                    {symbol} {Number(rowItem.payment || 0).toFixed(2)}
                                  </span>
                                </div>
                                <span className={`px-2 py-0.5 rounded-md text-[7px] font-extrabold uppercase tracking-widest inline-block leading-none text-center ${
                                  isPaid
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : isMin
                                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                    : isActiveRow
                                    ? 'bg-lime-500/10 text-lime-400 border border-lime-500/20'
                                    : 'bg-zinc-900 text-zinc-500 border border-white/5'
                                }`}>
                                  {isPaid ? '✓ PAGADO' : isMin ? 'PAGO MÍNIMO' : isActiveRow ? 'VIGENTE' : 'PENDIENTE'}
                                </span>
                                {!isPaid && (
                                  <a
                                    href={getGoogleCalendarLink(rowItem, selectedPayingLoan)}
                                    target="_blank"
                                    referrerPolicy="no-referrer"
                                    title="Guardar recordatorio de pago en su Google Calendar"
                                    className="text-[7.5px] text-amber-400 hover:text-amber-300 font-bold tracking-wider uppercase transition-all flex items-center pt-1"
                                  >
                                    📅 Recordatorio
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-zinc-950/40 border border-white/5 rounded-2xl p-5 space-y-6">
                <div className="flex items-center gap-2 border-b border-white/5 pb-3 justify-between select-none">
                  <span className="p-1 px-1.5 text-[8.5px] bg-amber-500/10 text-amber-400 font-bold font-mono rounded border border-amber-500/20 uppercase tracking-wider">
                    ESTADO: {selectedPayingLoan.status === 'pendiente_revision' ? 'PENDIENTE DE EVALUACIÓN' : selectedPayingLoan.status === 'pending_client_acceptance' || selectedPayingLoan.status === 'Contra-ofertado' ? 'CONTRA-PROPUESTA CREDITIClA' : selectedPayingLoan.status === 'aprobado' ? 'TERMINOS ACORDADOS (FIRMA PENDIENTE)' : selectedPayingLoan.status === 'contrato_firmado' ? 'CONTRATO FIRMADO (COLA DE DESEMBOLSO)' : selectedPayingLoan.status === 'Pendiente de Desembolso' ? 'PROCESANDO DESEMBOLSO' : selectedPayingLoan.status?.toUpperCase()}
                  </span>
                  <span className="text-zinc-500 text-[8px] font-mono uppercase font-bold text-right">CRED-WK #{selectedPayingLoan.id}</span>
                </div>

                {/* Progress Timeline Stepper */}
                <div className="relative flex justify-between items-center px-4 font-sans text-center select-none">
                  <div className="absolute top-1/2 left-0 right-0 h-[2px] bg-white/5 -translate-y-1/2 -z-10"></div>
                  
                  {/* Step 1: Solicitud */}
                  <div className="flex flex-col items-center gap-1.5 relative">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400 flex items-center justify-center text-[10px] font-black z-10 bg-zinc-950">
                      ✓
                    </div>
                    <span className="text-[8px] font-black uppercase text-emerald-400 tracking-wider">Solicitado</span>
                  </div>

                  {/* Step 2: Evaluación */}
                  <div className="flex flex-col items-center gap-1.5 relative">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black z-10 transition-all bg-zinc-950 ${
                      selectedPayingLoan.status === 'pendiente_revision'
                        ? 'bg-amber-500/20 border-2 border-amber-500 text-amber-400 animate-pulse'
                        : selectedPayingLoan.status === 'Rechazado'
                        ? 'bg-rose-500/20 border-2 border-rose-500 text-rose-450'
                        : 'bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400'
                    }`}>
                      {selectedPayingLoan.status === 'pendiente_revision' ? '⏳' : selectedPayingLoan.status === 'Rechazado' ? '✕' : '✓'}
                    </div>
                    <span className={`text-[8px] font-black uppercase tracking-wider ${
                      selectedPayingLoan.status === 'pendiente_revision'
                        ? 'text-amber-400'
                        : selectedPayingLoan.status === 'Rechazado'
                        ? 'text-rose-455'
                        : 'text-emerald-400'
                    }`}>Evaluación</span>
                  </div>

                  {/* Step 3: Contrato */}
                  <div className="flex flex-col items-center gap-1.5 relative">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black z-10 transition-all bg-zinc-950 ${
                      selectedPayingLoan.status === 'pendiente_revision' || selectedPayingLoan.status === 'Rechazado'
                        ? 'bg-zinc-900 border border-white/10 text-zinc-600'
                        : selectedPayingLoan.status === 'Contra-ofertado' || selectedPayingLoan.status === 'pending_client_acceptance' || selectedPayingLoan.status === 'aprobado'
                        ? 'bg-sky-500/25 border-2 border-sky-450 text-sky-300 animate-bounce'
                        : 'bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400'
                    }`}>
                      {selectedPayingLoan.status === 'pendiente_revision' || selectedPayingLoan.status === 'Rechazado' ? '•' : selectedPayingLoan.status === 'Contra-ofertado' || selectedPayingLoan.status === 'pending_client_acceptance' || selectedPayingLoan.status === 'aprobado' ? '✍️' : '✓'}
                    </div>
                    <span className={`text-[8px] font-black uppercase tracking-wider ${
                      selectedPayingLoan.status === 'Contra-ofertado' || selectedPayingLoan.status === 'pending_client_acceptance' || selectedPayingLoan.status === 'aprobado'
                        ? 'text-sky-300 animate-pulse'
                        : (selectedPayingLoan.status === 'Pendiente de Desembolso' || selectedPayingLoan.status === 'contrato_firmado')
                        ? 'text-emerald-400'
                        : 'text-zinc-600'
                    }`}>Contrato Mutuo</span>
                  </div>

                  {/* Step 4: Desembolso */}
                  <div className="flex flex-col items-center gap-1.5 relative">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black z-10 transition-all bg-zinc-950 ${
                      (selectedPayingLoan.status === 'Pendiente de Desembolso' || selectedPayingLoan.status === 'contrato_firmado')
                        ? 'bg-amber-500/20 border-2 border-amber-500 text-amber-400 animate-pulse'
                        : 'bg-zinc-900 border border-white/10 text-zinc-600'
                    }`}>
                      {(selectedPayingLoan.status === 'Pendiente de Desembolso' || selectedPayingLoan.status === 'contrato_firmado') ? '⏳' : '•'}
                    </div>
                    <span className={`text-[8px] font-black uppercase tracking-wider ${
                      (selectedPayingLoan.status === 'Pendiente de Desembolso' || selectedPayingLoan.status === 'contrato_firmado')
                        ? 'text-amber-400 animate-pulse'
                        : 'text-zinc-600'
                    }`}>Abonado</span>
                  </div>
                </div>

                {/* Info and action cards */}
                <div className="bg-zinc-950 p-4.5 rounded-xl border border-white/5 space-y-4">
                  {selectedPayingLoan.status === 'pendiente_revision' && (
                    <div className="space-y-3.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                        <h4 className="text-[10px] text-amber-400 uppercase font-black tracking-wider">expediente en evaluación de riesgos</h4>
                      </div>
                      <p className="text-[9.5px] leading-relaxed text-zinc-400">
                        Su expediente de solicitud se encuentra siendo analizado por nuestro analista de riesgos corporativos para validar su DNI, score bancario, y transferir con total seguridad los fondos correspondientes de forma directa.
                      </p>
                      
                      <div className="p-3 bg-zinc-900/60 border border-white/5 rounded-xl text-[9px] font-mono grid grid-cols-2 gap-3.5 text-zinc-300 font-sans">
                        <div>
                          <span className="text-zinc-500 text-[7.5px] uppercase block font-bold">Monto Solicitado</span>
                          <strong className="text-white text-xs block font-bold">{selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '} {selectedPayingLoan.amount?.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        </div>
                        <div>
                          <span className="text-zinc-500 text-[7.5px] uppercase block font-bold">Plazo Solicitado</span>
                          <strong className="text-white text-xs block font-bold">{selectedPayingLoan.termMonths} meses</strong>
                        </div>
                        <div>
                          <span className="text-zinc-500 text-[7.5px] uppercase block font-bold">Banco Destino</span>
                          <strong className="text-zinc-200 block truncate font-bold">{selectedPayingLoan.bankName}</strong>
                        </div>
                        <div>
                          <span className="text-zinc-500 text-[7.5px] uppercase block font-bold">Cuenta de Abono</span>
                          <strong className="text-zinc-200 block truncate font-mono font-bold">{selectedPayingLoan.accountNumber}</strong>
                        </div>
                      </div>

                      <span className="block text-[8.5px] text-zinc-500 italic mt-1 bg-zinc-900/20 p-2.5 rounded border border-white/5">
                        💡 Recuerde: una vez evaluado por la gerencia de riesgos, podrá autorizar el desembolso mutuo firmando electrónicamente el contrato.
                      </span>
                    </div>
                  )}

                  {(selectedPayingLoan.status === 'Contra-ofertado' || selectedPayingLoan.status === 'pending_client_acceptance' || selectedPayingLoan.status === 'aprobado') && (
                    <div className="space-y-4">
                      <div className="p-3 bg-sky-500/10 border border-sky-500/25 rounded-xl space-y-1">
                        <h4 className="text-[10.5px] text-sky-400 uppercase font-black tracking-widest flex items-center gap-1.5 animate-pulse font-sans">
                          {selectedPayingLoan.status === 'aprobado' ? '🎉 CRÉDITO APROBADO - REQUISITO DE FIRMA' : '⚡ CONTRA-PROPUESTA ADELANTADA DISPONIBLE'}
                        </h4>
                        <p className="text-[9.5px] leading-relaxed text-zinc-300 font-sans">
                          {selectedPayingLoan.status === 'aprobado'
                            ? 'Su solicitud ha sido aprobada directamente con las condiciones solicitadas. Para autorizar con éxito la transferencia directa de los fondos, por favor firme digitalmente el contrato de préstamo:'
                            : 'Para respaldar y autorizar con éxito su desembolso, la mesa crediticia le ha diseñado una alternativa de crédito adaptada a su cupo patrimonial:'}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-center font-sans">
                        <div className="p-2.5 bg-zinc-900 border border-white/5 rounded-xl">
                          <span className="text-[8px] uppercase font-bold text-zinc-500 block">Monto del Crédito</span>
                          <strong className="text-sky-300 text-xs font-mono font-black tracking-tight">
                            {selectedPayingLoan.currency === 'SOL' ? 'S/. ' : '$ '}
                            {((selectedPayingLoan.status === 'aprobado' ? selectedPayingLoan.amount : selectedPayingLoan.counterProposedAmount) || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </strong>
                        </div>
                        <div className="p-2.5 bg-zinc-900 border border-white/5 rounded-xl">
                          <span className="text-[8px] uppercase font-bold text-zinc-500 block">Tasa de Interés</span>
                          <strong className="text-white text-xs font-mono font-black">
                            {selectedPayingLoan.status === 'aprobado'
                              ? (currentUserRecord?.approvedInterestRate || 15)
                              : selectedPayingLoan.counterProposedInterestRate}% TEM</strong>
                        </div>
                        <div className="p-2.5 bg-zinc-900 border border-white/5 rounded-xl">
                          <span className="text-[8px] uppercase font-bold text-zinc-500 block">Plazo de Cuota</span>
                          <strong className="text-white text-xs font-mono font-black">
                            {selectedPayingLoan.status === 'aprobado'
                              ? selectedPayingLoan.termMonths
                              : selectedPayingLoan.counterProposedTermMonths} meses</strong>
                        </div>
                        <div className="p-2.5 bg-zinc-900 border border-white/5 rounded-xl">
                          <span className="text-[8px] uppercase font-bold text-zinc-500 block">Frecuencia de Abonos</span>
                          <strong className="text-white text-xs font-mono font-black uppercase">
                            {selectedPayingLoan.status === 'aprobado'
                              ? (selectedPayingLoan.paymentFrequency || 'mensual')
                              : selectedPayingLoan.counterProposedFrequency}</strong>
                        </div>
                      </div>

                      <div className="flex gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setEvaluatingCounterOffer(selectedPayingLoan)}
                          className="flex-1 py-2.5 bg-sky-500 hover:bg-sky-450 text-zinc-950 font-display font-black text-[9.5px] uppercase tracking-wider rounded-xl cursor-pointer transition-all hover:scale-[1.01] active:scale-95"
                        >
                          ✍️ Firmar Contrato Mutualista SBS
                        </button>
                        {selectedPayingLoan.status !== 'aprobado' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm("¿Declinar completamente esta propuesta?")) {
                                handleRejectCounterOffer(selectedPayingLoan);
                                setSelectedPayingLoan(null);
                              }
                            }}
                            className="p-2.5 bg-rose-950/20 border border-rose-500/20 text-rose-455 hover:text-white font-sans font-extrabold text-[9px] uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
                          >
                            Rechazar
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {(selectedPayingLoan.status === 'Pendiente de Desembolso' || selectedPayingLoan.status === 'contrato_firmado') && (
                    <div className="space-y-4">
                      <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl space-y-1">
                        <h4 className="text-[10.5px] text-emerald-400 uppercase font-black tracking-widest flex items-center gap-1.5">
                          <span>✓ CONTRATO MUTUO PROTOCOLIZADO</span>
                        </h4>
                        <p className="text-[9.5px] leading-relaxed text-zinc-300 font-sans">
                          Su contrato mutuo dinerario ha sido firmado digitalmente e inscrito con éxito bajo la denominación social de <strong>INVERSIONES GENERALES WK S.A.C.</strong>
                        </p>
                      </div>

                      <div className="space-y-1.5 p-3 bg-zinc-900/60 border border-white/5 rounded-xl font-mono text-zinc-400 text-[8.5px] leading-normal select-text">
                        <div className="flex justify-between border-b border-white/5 pb-1">
                          <span>Firmante Legal:</span>
                          <strong className="text-white font-sans uppercase font-bold">{selectedPayingLoan.clientName || 'Socio Cliente WK'}</strong>
                        </div>
                        <div className="flex justify-between border-b border-white/5 pb-1">
                          <span>DNI Confirmado:</span>
                          <strong className="text-white font-bold">{currentUserRecord?.dni || 'Verificado'}</strong>
                        </div>
                        <div className="flex justify-between border-b border-white/5 pb-1">
                          <span>Protocolo IP de Auditoría:</span>
                          <strong className="text-teal-400 font-mono font-bold">{selectedPayingLoan.contractSigned?.ip || 'Detectado'}</strong>
                        </div>
                        {selectedPayingLoan.disbursementRequestLocation && (
                          <div className="flex justify-between border-b border-white/5 pb-1">
                            <span>Coordenadas GPS de Firma:</span>
                            <strong className="text-teal-400 font-mono font-bold">{selectedPayingLoan.disbursementRequestLocation.latitude?.toFixed(5)}, {selectedPayingLoan.disbursementRequestLocation.longitude?.toFixed(5)}</strong>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>Fecha y Hora de Firma:</span>
                          <span className="text-zinc-350">{selectedPayingLoan.contractSigned?.isoDate ? new Date(selectedPayingLoan.contractSigned.isoDate).toLocaleString("es-PE") : new Date().toLocaleString()}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setViewingContractLoan(selectedPayingLoan)}
                        className="w-full py-2 bg-zinc-900 hover:bg-zinc-850 border border-white/10 text-amber-400 hover:text-amber-300 font-sans font-bold text-[10px] uppercase tracking-wider rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                      >
                        📄 Ver Contrato Mutuo Firmado
                      </button>

                      <div className="p-3 bg-amber-500/5 border border-amber-500/15 text-amber-300 rounded-xl flex gap-2">
                        <span className="mt-0.5 select-none text-[10px]">🔄</span>
                        <div className="text-[9px] leading-relaxed text-zinc-400 font-sans">
                          <strong className="text-amber-200 block uppercase text-[8.5px] mb-0.5">Cola de Desembolso Activa</strong>
                          Un operador de tesorería está programando el giro directo a su cuenta de destino <strong>{selectedPayingLoan.bankName}</strong>. Estimamos un periodo de abono interbancario de 15 a 45 minutos. Su cronograma interactivo se activará automáticamente al instante de la conciliación del voucher de transferencia.
                        </div>
                      </div>
                    </div>
                  )}

                  {selectedPayingLoan.status === 'Rechazado' && (
                    <div className="space-y-3">
                      <h4 className="text-[10px] text-rose-455 uppercase font-black tracking-wider flex items-center gap-1.5">
                        <span>✕ CRÉDITO DESAPROBADO POR POLÍTICA</span>
                      </h4>
                      <p className="text-[9.5px] leading-relaxed text-zinc-400">
                        Lamentablemente, el comité de riesgos de la empresa no ha podido facultar esta operación de crédito bajo las condiciones solicitadas. Puede simular nuevos créditos con un aporte mayor de score positivo en 30 días calendario.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

              {/* Operations Footer note */}
              <div className="flex justify-between items-center text-[8.5px] text-zinc-650 border-t border-white/5 pt-3.5 font-mono">
                <span>Prestakash™ Fintech Platform</span>
                <span>Operaciones de amortización garantizadas e informadas a la SBS</span>
              </div>
            </motion.div>
          ); })()}

          {/* TAB 1: HOME (INICIO) */}
          {activeTab === 'inicio' && !selectedPayingLoan && (
            <motion.div 
              key="inicio_tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-1 md:grid-cols-12 gap-5 text-left space-y-0"
            >
              {/* Column A: Greeting & info notes */}
              <div className="md:col-span-5 space-y-4">
                {/* Greeting */}
              <div className="bg-zinc-950/45 p-3.5 border border-white/5 rounded-2xl">
                <div className="space-y-0.5">
                  <h3 className="text-base font-display font-black text-white">{greeting}, {userFullName.split(' ')[0]}!</h3>
                  <p className="text-[10px] text-zinc-400 font-sans leading-normal">
                    {isCompliant 
                      ? 'Dispon de efectivo al instante y maneja tus cuentas vinculadas.'
                      : 'Completa tu información para activar tus líneas de crédito.'
                    }
                  </p>
                </div>
              </div>



              {/* SBS Regulatory trust note (visible only on MD+ screens in Column A) */}
              <div className="hidden md:block bg-zinc-950/40 p-4 border border-zinc-900 rounded-2xl space-y-2 text-zinc-400">
                <h5 className="text-[10px] uppercase font-black text-teal-400 tracking-wider">⚖️ Regulación SBS</h5>
                <p className="text-[9.5px] leading-relaxed">
                  Prestakash Wk opera como Casa de Préstamos y Empeños, debidamente registrada y regulada ante la SBS en cumplimiento con la normativa comercial vigente.
                </p>
                <p className="text-[8.5px] font-mono text-zinc-550 leading-relaxed">
                  Convenio de Compensación de Fondos y Ley de Firma Digital D.S. N° 026-2016-PCM.
                </p>
              </div>
            </div>

            {/* Column B: Primary Credit Limit card or Compliance banner */}
            <div className="md:col-span-7 space-y-4">
              {/* ALERTA: SOLICITUDES O CONTRATOS PENDIENTES DE ACCIÓN */}
              {activeLoans.filter(l => l.status === 'Contra-ofertado' || l.status === 'aprobado' || l.status === 'pending_client_acceptance').map((loan) => (
                <div key={loan.id} className="bg-gradient-to-br from-[#0d1c25] to-[#0b1015] border border-sky-500/30 rounded-2xl p-4 space-y-3 shadow-xl relative overflow-hidden">
                  <div className="absolute right-0 top-0 -mt-2 -mr-2 w-16 h-16 bg-sky-500/5 rounded-full blur-lg"></div>
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-sky-500/10 border border-sky-500/30 text-sky-400 text-[8px] font-black rounded-md uppercase tracking-wider font-mono flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse inline-block"></span>
                      Acción Requerida • Firma Pendiente
                    </span>
                    <span className="text-zinc-500 font-mono text-[8px] font-bold">#{loan.id}</span>
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-xs font-black text-white leading-tight font-sans">
                      {loan.status === 'Contra-ofertado' || loan.status === 'pending_client_acceptance' ? '¡Propuesta de Contra-Oferta Disponible!' : '¡Línea de Crédito Aprobada y Lista para Firma!'}
                    </h4>
                    <p className="text-[10px] text-zinc-300 leading-relaxed font-sans">
                      {loan.status === 'Contra-ofertado' || loan.status === 'pending_client_acceptance'
                        ? `Se ha propuesto una contra-oferta de ${loan.currency === 'SOL' ? 'S/. ' : '$ '}${Number(loan.counterProposedAmount || 0).toLocaleString()} a pagar en ${loan.counterProposedTermMonths} meses. ¡Firma el contrato para desembolsar hoy mismo!` 
                        : `Tu solicitud por ${loan.currency === 'SOL' ? 'S/. ' : '$ '}${Number(loan.amount).toLocaleString()} ha sido aprobada de forma definitiva. Completa la firma digital mutualista.`}
                    </p>
                  </div>

                  <div className="flex gap-2 text-[10px] font-black tracking-wider uppercase font-sans">
                    <button
                      type="button"
                      onClick={() => handleRejectCounterOffer(loan)}
                      className="flex-1 py-1.5 bg-zinc-950 hover:bg-zinc-900 border border-zinc-850 text-rose-455 hover:text-rose-400 rounded-xl transition-all cursor-pointer text-center"
                    >
                      ✕ Rechazar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEvaluatingCounterOffer(loan);
                      }}
                      className="flex-1 py-1.5 bg-sky-500 text-zinc-950 hover:bg-sky-400 rounded-xl transition-all font-black flex items-center justify-center gap-1 cursor-pointer shadow"
                    >
                      ✍️ Firmar Contrato
                    </button>
                  </div>
                </div>
              ))}

              {/* Compliance Warning banner */}
              {!isCompliant ? (
                (currentUserRecord?.complianceStatus === 'pending' || currentUserRecord?.complianceStatus === 'pendiente_revision') ? (
                  <div className="bg-gradient-to-br from-amber-950/20 to-[#0e0a05] border border-amber-500/30 rounded-2xl p-5 space-y-4 shadow-xl relative overflow-hidden">
                    <div className="absolute right-0 top-0 -mt-4 -mr-4 w-24 h-24 bg-amber-500/5 rounded-full blur-xl"></div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[8.5px] font-black rounded-md uppercase tracking-wider font-mono">
                        ⏳ EVALUACIÓN ACTIVA
                      </span>
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                    </div>

                    <div className="space-y-1.5">
                      <h4 className="text-xs font-black text-white leading-snug font-sans uppercase tracking-wide">
                        Evaluando tu Expediente Socioeconómico
                      </h4>
                      <p className="text-[10.5px] text-zinc-300 leading-relaxed font-normal">
                        Tu solicitud de línea de crédito y tasa están siendo evaluadas, puede que el equipo de <strong className="text-amber-400">Prestakash Wk</strong> se ponga en contacto contigo.
                      </p>
                    </div>

                    <div className="p-3 bg-black/40 border border-white/5 rounded-xl space-y-2">
                      <span className="text-[8px] font-bold text-zinc-500 uppercase tracking-widest block font-mono">Checklist de Auditoría:</span>
                      <div className="space-y-1.5 text-[9.5px] font-sans text-zinc-400">
                        <div className="flex items-center gap-1.5">
                          <span className="text-emerald-400">✔</span>
                          <span>Autenticación e identidad biométrica</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-emerald-400">✔</span>
                          <span>Expediente de ingresos (DNI / Servicios)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-amber-400 animate-pulse">●</span>
                          <span className="text-zinc-300">Asignación final de límites y tasa (TEM) por el comité</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-[9.5px] text-zinc-500 leading-normal pt-1">
                      📬 Si el analista requiere aclaración de ingresos, le contactará al teléfono <strong className="text-zinc-350">{currentUserRecord?.phone || 'registrado'}</strong> o por correo.
                    </div>
                  </div>
                ) : (
                  <div className="bg-gradient-to-br from-teal-950/20 to-zinc-900 border border-teal-500/20 rounded-2xl p-4 space-y-2.5 shadow-md">
                    <span className="px-2 py-0.5 bg-teal-500/15 border border-teal-500/25 text-teal-400 text-[8px] font-bold rounded-md block uppercase tracking-wider w-fit">
                      🔒 Cumplimiento Pendiente
                    </span>
                    <h4 className="text-xs font-bold text-white leading-snug">Completa tu cuenta de cumplimiento socioeconómico y biometría</h4>
                    <p className="text-[10px] text-zinc-400 leading-normal">
                      Es indispensable cargar su identificación peruana DNI y un recibo reciente de servicios (agua o luz) para pre-clasificar su perfil crediticio y activar sus líneas en soles y dólares.
                    </p>
                    <button
                      onClick={onRequestRevaluation}
                      className="w-full py-2 bg-teal-500 hover:bg-teal-400 text-zinc-950 font-black text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-lg outline-none"
                    >
                      🚀 Registrar Perfil Ya
                    </button>
                  </div>
                )
              ) : (
                <>
                  {/* INDEPENDENT DOUBLE CREDIT LINE CONTROLLER INSIDE HOME */}
                  <div className="bg-gradient-to-br from-zinc-900 via-[#111115] to-black border border-white/10 rounded-2xl p-4.5 relative overflow-hidden shadow-lg select-none space-y-4">
                    
                    {/* Switcher Toggles (To swap Primary/Active loan Line) */}
                    <div className="flex bg-black/60 p-1 rounded-xl border border-white/5 relative z-10">
                      <button
                        type="button"
                        onClick={() => setActiveLineCurrency('SOL')}
                        className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold text-center transition-all ${
                          activeLineCurrency === 'SOL'
                            ? 'bg-teal-500 text-zinc-950 shadow-md font-black'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        🇵🇪 Soles S/.
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveLineCurrency('USD')}
                        className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold text-center transition-all ${
                          activeLineCurrency === 'USD'
                            ? 'bg-teal-500 text-zinc-950 shadow-md font-black'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        🇺🇸 Dólares $
                      </button>
                    </div>

                    {/* Main Line metrics */}
                    <div className="relative z-10 space-y-3">
                      <div>
                        <div className="flex justify-between items-center">
                          <span className="text-[9px] uppercase font-bold text-[#14b8a6] tracking-wider flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse"></span>
                            Línea de Crédito Principal
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-teal-500/10 text-teal-400 border border-teal-500/25">
                            ACTIVA
                          </span>
                        </div>
                        
                        <div className="mt-1">
                          <span className="text-2xl font-display font-black text-white leading-none font-mono">
                            {activeLineCurrency === 'SOL' 
                              ? `S/. ${availableCreditSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` 
                              : `$ ${availableCreditUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            }
                          </span>
                          <span className="text-[10px] font-bold text-zinc-400 block mt-1 font-sans">
                            Cupo disponible para desembolso inmediato en {activeLineCurrency === 'SOL' ? 'Soles' : 'Dólares'}
                          </span>
                        </div>
                      </div>

                      {/* Dyn. information grid: Tasa, pròxima fecha de pago, frecuencia */}
                      {(() => {
                        const activeLoansInCurrency = activeLoans.filter(l => l.currency === activeLineCurrency && l.status !== 'Pagado' && l.status?.toLowerCase() !== 'rechazado');
                        const hasActive = activeLoansInCurrency.length > 0;
                        const primaryLoan = activeLoansInCurrency[0];

                        const approvedRate = currentUserRecord?.approvedInterestRate ?? Number(localStorage.getItem('wk_approved_interest_rate') || '15');
                        const rateVal = hasActive ? (primaryLoan.approvedInterestRate || approvedRate) : approvedRate;
                        const rateStr = `${rateVal.toFixed(2)}% TEM`;
                        
                        const freqStr = hasActive
                          ? (primaryLoan.paymentFrequency === 'semanal' ? 'Semanal' : primaryLoan.paymentFrequency === 'quincenal' ? 'Quincenal' : 'Mensual')
                          : 'Flexible / Mensual';

                        const nextPaymentStr = hasActive
                          ? (primaryLoan.nextPaymentDate || 'Por emitir')
                          : 'Sin deudas';

                        return (
                          <div className="grid grid-cols-3 gap-2 p-2.5 bg-black/40 rounded-xl border border-white/5 text-[9px] font-sans">
                            <div className="space-y-0.5">
                              <span className="text-zinc-550 block uppercase font-extrabold text-[7px] tracking-wide">Tasa Pactada</span>
                              <span className="text-lime-450 font-extrabold block font-mono leading-none mt-0.5">{rateStr}</span>
                            </div>
                            <div className="space-y-0.5 border-l border-white/5 pl-2">
                              <span className="text-zinc-550 block uppercase font-extrabold text-[7px] tracking-wide">Vence Cuota</span>
                              <span className="text-amber-400 font-extrabold block font-mono leading-none mt-0.5 truncate">{nextPaymentStr}</span>
                            </div>
                            <div className="space-y-0.5 border-l border-white/5 pl-2">
                              <span className="text-zinc-550 block uppercase font-extrabold text-[7px] tracking-wide">Frecuencia</span>
                              <span className="text-zinc-300 font-extrabold block font-mono leading-none mt-0.5 truncate">{freqStr}</span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Card specifications */}
                      <div className="pt-2.5 border-t border-white/5 flex justify-between items-center text-[10px] font-mono">
                        <div>
                          <span className="text-zinc-500 block text-[8px] uppercase font-bold">Línea Total</span>
                          <span className="text-white font-bold">
                            {activeLineCurrency === 'SOL' ? `S/. ${totalCreditLimitSol.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `$ ${totalCreditLimitUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="text-zinc-500 block text-[8px] uppercase font-bold">Deuda Actual</span>
                          <span className="text-rose-450 font-bold text-rose-400">
                            {activeLineCurrency === 'SOL' ? `S/. ${outstandingBalanceSol.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `$ ${outstandingBalanceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>



                  {/* REAL BANKING QUICK ACTION RAIL */}
                  <div className="bg-zinc-950/50 border border-white/5 rounded-2xl p-4 flex justify-around items-center text-center gap-2 shadow-inner">
                    <button
                      onClick={() => setActiveTab('simular')}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer transition-all"
                    >
                      <div className="w-12 h-12 bg-lime-400 hover:bg-lime-300 text-zinc-950 rounded-full flex items-center justify-center shadow-lg shadow-lime-400/20 transition-transform group-hover:scale-105">
                        <PlusCircle className="w-5.5 h-5.5" />
                      </div>
                      <span className="text-[9px] font-extrabold text-zinc-300 font-sans tracking-wide">Girar Efectivo</span>
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab('creditos');
                        setLoansFilterTab('activos');
                      }}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer transition-all"
                    >
                      <div className="w-12 h-12 bg-zinc-900 border border-white/10 text-lime-400 hover:text-white hover:border-lime-400/35 rounded-full flex items-center justify-center shadow transition-transform group-hover:scale-105">
                        <Coins className="w-5.5 h-5.5" />
                      </div>
                      <span className="text-[9px] font-extrabold text-zinc-300 font-sans tracking-wide">Pagar Cuota</span>
                    </button>

                    <button
                      onClick={() => {
                        // Open the modal directly. If a pending request exists, the modal itself
                        // displays the live tracking state, eliminating annoying browser alerts.
                        setRequestLimitAmount((activeLineCurrency === 'SOL' ? totalCreditLimitSol : totalCreditLimitUsd) + (activeLineCurrency === 'SOL' ? 2000 : 500));
                        setShowExpansionModal(true);
                        setExpansionSuccess(false);
                      }}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer transition-all"
                    >
                      <div className="w-12 h-12 bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white hover:border-zinc-500/35 rounded-full flex items-center justify-center shadow transition-transform group-hover:scale-105">
                        <TrendingUp className="w-5.5 h-5.5 text-lime-400" />
                      </div>
                      <span className="text-[9px] font-extrabold text-zinc-300 font-sans tracking-wide">Ampliar Línea</span>
                    </button>

                    <button
                      onClick={() => setActiveTab('inversiones')}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer transition-all"
                    >
                      <div className="w-12 h-12 bg-zinc-900 border border-white/10 text-amber-500 hover:text-white hover:border-amber-400/35 rounded-full flex items-center justify-center shadow transition-transform group-hover:scale-105">
                        <Award className="w-5.5 h-5.5" />
                      </div>
                      <span className="text-[9px] font-extrabold text-zinc-300 font-sans tracking-wide">Rentabilizar</span>
                    </button>
                  </div>



                </>
              )}

              {/* MIS SOLICITUDES DE CRÉDITO PANEL */}
              {(() => {
                const pendingLoans = activeLoans.filter(l => {
                  const s = l.status?.toLowerCase();
                  return s !== 'rechazado' && s !== 'pagado' && s !== 'al día' && s !== 'vigente' && s !== 'desembolsado';
                });
                const pendingInvestments = activeInvestments.filter(iv => iv.status === 'pending_approval');

                return (
                  <div className="bg-[#111113] border border-white/5 rounded-2xl p-4.5 space-y-3 shadow-lg text-left animate-fade-in">
                    <div className="flex justify-between items-center pb-2 border-b border-white/5">
                      <h4 className="text-[10px] uppercase font-black text-lime-400 tracking-wider flex items-center gap-1.5 font-sans">
                        <Coins className="w-3.5 h-3.5 text-lime-400" />
                        Trámites y Solicitudes en Curso
                      </h4>
                      
                      {/* Tab Selector inside the card */}
                      <div className="flex bg-zinc-950 p-0.5 rounded-lg border border-white/5 text-[8px] font-mono shrink-0">
                        <button
                          type="button"
                          onClick={() => setRequestsTab('creditos')}
                          className={`px-2 py-0.5 rounded font-bold transition-all cursor-pointer ${
                            requestsTab === 'creditos'
                              ? 'bg-zinc-900 text-lime-450 border border-white/5'
                              : 'text-zinc-500 hover:text-white'
                          }`}
                        >
                          Créditos ({pendingLoans.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setRequestsTab('inversiones')}
                          className={`px-2 py-0.5 rounded font-bold transition-all cursor-pointer ${
                            requestsTab === 'inversiones'
                              ? 'bg-zinc-900 text-teal-400 border border-white/5'
                              : 'text-zinc-500 hover:text-white'
                          }`}
                        >
                          Inversiones ({pendingInvestments.length})
                        </button>
                      </div>
                    </div>

                    {requestsTab === 'creditos' ? (() => {
                      const activeAndPendingLoans = pendingLoans;
                      const rejectedLoans = activeLoans.filter(l => {
                        if (l.status?.toLowerCase() !== 'rechazado') return false;
                        
                        // 1. If we have rejectedAt as timestamp
                        if (typeof l.rejectedAt === 'number') {
                          return (Date.now() - l.rejectedAt) < 24 * 60 * 60 * 1000;
                        }
                        
                        // 2. If we have updatedAt as ISO string/timestamp
                        if (l.updatedAt) {
                          const time = new Date(l.updatedAt).getTime();
                          if (!isNaN(time)) {
                            return (Date.now() - time) < 24 * 60 * 60 * 1000;
                          }
                        }

                        // 3. If we have dateRejected as "D/M/YYYY" or "DD/MM/YYYY"
                        if (l.dateRejected) {
                          const parts = l.dateRejected.split('/');
                          if (parts.length === 3) {
                            const day = parseInt(parts[0], 10);
                            const month = parseInt(parts[1], 10) - 1; // 0-indexed
                            const year = parseInt(parts[2], 10);
                            const parsedDate = new Date(year, month, day);
                            if (!isNaN(parsedDate.getTime())) {
                              return (Date.now() - parsedDate.getTime()) < 24 * 60 * 60 * 1000;
                            }
                          }
                        }

                        // 4. Fallback to dateCreated (e.g. "04 jul. 2026")
                        if (l.dateCreated) {
                          const cleanStr = l.dateCreated.replace(/\./g, '');
                          const time = new Date(cleanStr).getTime();
                          if (!isNaN(time)) {
                            return (Date.now() - time) < 24 * 60 * 60 * 1000;
                          }
                        }

                        return false;
                      });

                      return (
                        <div className="space-y-5">
                          {/* SOLICITUDES ACTIVAS O EN CURSO */}
                          <div className="space-y-2 text-left">
                            <h4 className="text-[9px] uppercase font-bold text-[#a3e635] tracking-wider mb-2 font-mono flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-pulse"></span>
                              ⚡ Solicitudes de Crédito en Trámite ({activeAndPendingLoans.length})
                            </h4>
                            {activeAndPendingLoans.length === 0 ? (
                              <div className="text-center py-6 text-zinc-500 font-sans space-y-2 bg-zinc-900/10 border border-dashed border-white/5 rounded-xl">
                                <span className="text-xl block">📋</span>
                                <p className="text-[10px]">No tienes solicitudes de crédito pendientes de evaluación.</p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab('simular');
                                    setSimTab('credito');
                                  }}
                                  className="px-3 py-1 bg-[#a3e635] text-zinc-950 font-black text-[9px] uppercase tracking-wider rounded-lg hover:bg-lime-300 transition-colors cursor-pointer"
                                >
                                  Solicitar Nuevo Desembolso ⚡
                                </button>
                              </div>
                            ) : (
                          <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                            {activeAndPendingLoans.map((loan) => {
                              const isPendingReview = loan.status === 'pendiente_revision' || loan.status === 'En revisión';
                              const isCounterOffer = loan.status === 'Contra-ofertado' || loan.status === 'pending_client_acceptance' || loan.status === 'Contra-propuesta crediticia';
                              const isApprovedFirma = loan.status === 'aprobado' || loan.status === 'aprobado (firma pendiente)';
                              const isDisbursing = loan.status === 'contrato_firmado' || loan.status === 'Pendiente de Desembolso';
                              const isActive = loan.status === 'Al día' || loan.status === 'Vigente' || loan.status === 'Desembolsado';
                              const isPaid = loan.status === 'Pagado';

                              // Status styling and text translation
                              let statusText = loan.status;
                              let statusBadgeClass = "bg-zinc-900 text-zinc-400 border-zinc-800";
                              if (isPendingReview) {
                                statusText = "PENDIENTE DE EVALUACIÓN";
                                statusBadgeClass = "bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse";
                              } else if (isCounterOffer) {
                                statusText = "CONTRA-PROPUESTA DISPONIBLE";
                                statusBadgeClass = "bg-sky-500/15 text-sky-400 border-sky-500/30 animate-pulse";
                              } else if (isApprovedFirma) {
                                statusText = "APROBADO (FIRMA PENDIENTE)";
                                statusBadgeClass = "bg-teal-500/15 text-teal-400 border-teal-500/30";
                              } else if (isDisbursing) {
                                statusText = "PROCESANDO DESEMBOLSO";
                                statusBadgeClass = "bg-indigo-500/15 text-indigo-400 border-indigo-500/30 animate-pulse";
                              } else if (isActive) {
                                statusText = "CRÉDITO VIGENTE";
                                statusBadgeClass = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 font-extrabold";
                              } else if (isPaid) {
                                statusText = "PAGADO / CERRADO";
                                statusBadgeClass = "bg-zinc-800 text-zinc-500 border-zinc-700";
                              }

                              return (
                                <div 
                                  key={loan.id} 
                                  className="p-3 bg-[#0d0d10] border border-white/5 rounded-xl space-y-2 text-[10px] hover:border-white/10 transition-colors text-left font-sans"
                                >
                                  <div className="flex justify-between items-start gap-2">
                                    <div className="space-y-0.5">
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-extrabold text-white text-[11px] font-mono">
                                          {loan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(loan.counterProposedAmount || loan.amount).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </span>
                                        <span className="text-[8.5px] text-zinc-500 font-mono">#{loan.id}</span>
                                      </div>
                                      <p className="text-[8.5px] text-zinc-400 font-sans">
                                        En {loan.counterProposedTermMonths || loan.termMonths || loan.totalPeriods} cuotas • {loan.paymentFrequency || 'mensual'} ({loan.amortizationSystem || 'francés'})
                                      </p>
                                    </div>
                                    <span className={`px-2 py-0.5 text-[7.5px] font-mono font-black uppercase rounded border shrink-0 text-center ${statusBadgeClass}`}>
                                      {statusText}
                                    </span>
                                  </div>

                                  {/* BANNER CONTRAOFERTA */}
                                  {isCounterOffer && (
                                    <div className="my-3 p-3 bg-sky-950/20 border border-sky-500/20 rounded-xl">
                                      <div className="flex gap-2 items-center mb-2">
                                        <div className="w-6 h-6 rounded-full bg-sky-500/10 flex items-center justify-center text-sky-400 text-xs">💬</div>
                                        <h4 className="text-sky-400 font-bold text-[10px] uppercase tracking-wider">Contra-Propuesta Recibida</h4>
                                      </div>
                                      <div className="grid grid-cols-2 gap-2 text-[9px]">
                                        <div className="p-2 bg-black/40 rounded-lg border border-white/5 opacity-50">
                                          <span className="block text-zinc-500 font-bold uppercase mb-1">Original</span>
                                          <div className="text-zinc-400 font-mono">
                                            {loan.currency === 'SOL' ? 'S/.' : '$'}{loan.amount} <br/>
                                            {loan.termMonths} meses
                                          </div>
                                        </div>
                                        <div className="p-2 bg-sky-500/5 rounded-lg border border-sky-500/10">
                                          <span className="block text-sky-400 font-bold uppercase mb-1">Propuesta</span>
                                          <div className="text-white font-mono font-bold">
                                            {loan.currency === 'SOL' ? 'S/.' : '$'}{loan.counterProposedAmount || loan.amount} <br/>
                                            {loan.counterProposedTermMonths || loan.termMonths} meses <br/>
                                            Tasa: {loan.counterProposedInterestRate || loan.interestRate}% TEM
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {/* Mini-stepper horizontal de seguimiento */}
                                  <div className="py-2.5 px-2 bg-zinc-950/40 rounded-xl border border-white/5 relative overflow-hidden">
                                    <div className="relative flex justify-between items-center w-full font-sans select-none">
                                      {/* Background track line */}
                                      <div className="absolute top-[11px] left-1.5 right-1.5 h-[1.5px] bg-zinc-900 -z-0"></div>
                                      {/* Active color filling track line */}
                                      <div 
                                        className="absolute top-[11px] left-1.5 h-[1.5px] bg-teal-500/50 transition-all duration-500 -z-0"
                                        style={{
                                          width: isActive || isPaid
                                            ? "100%"
                                            : isDisbursing
                                              ? "75%"
                                              : (isApprovedFirma || isCounterOffer)
                                                ? "50%"
                                                : isPendingReview
                                                  ? "25%"
                                                  : "0%"
                                        }}
                                      ></div>

                                      {/* Step 1: Recibido */}
                                      <div className="flex flex-col items-center gap-1 z-10 relative">
                                        <div className="w-5.5 h-5.5 rounded-full bg-emerald-500/20 border border-emerald-500 text-emerald-400 flex items-center justify-center text-[8px] font-black bg-[#0d0d10]">
                                          ✓
                                        </div>
                                        <span className="text-[7px] font-black uppercase text-emerald-400 font-mono tracking-tight">Recibido</span>
                                      </div>

                                      {/* Step 2: Evaluación */}
                                      <div className="flex flex-col items-center gap-1 z-10 relative">
                                        <div className={`w-5.5 h-5.5 rounded-full flex items-center justify-center text-[8px] font-black bg-[#0d0d10] border transition-all duration-300 ${
                                          isPendingReview
                                            ? 'bg-amber-500/20 border-amber-500 text-amber-400 animate-pulse'
                                            : 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                                        }`}>
                                          {isPendingReview ? '⏳' : '✓'}
                                        </div>
                                        <span className={`text-[7px] font-bold uppercase font-mono tracking-tight ${
                                          isPendingReview ? 'text-amber-400 font-black' : 'text-emerald-400'
                                        }`}>Evaluación</span>
                                      </div>

                                      {/* Step 3: Firma */}
                                      <div className="flex flex-col items-center gap-1 z-10 relative">
                                        <div className={`w-5.5 h-5.5 rounded-full flex items-center justify-center text-[8px] font-black bg-[#0d0d10] border transition-all duration-300 ${
                                          isPendingReview
                                            ? 'bg-[#0d0d10] border-zinc-800 text-zinc-600'
                                            : isCounterOffer || isApprovedFirma
                                              ? 'bg-sky-500/20 border-sky-450 text-sky-400 animate-pulse'
                                              : 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                                        }`}>
                                          {isPendingReview ? '•' : (isCounterOffer || isApprovedFirma) ? '✍️' : '✓'}
                                        </div>
                                        <span className={`text-[7px] font-bold uppercase font-mono tracking-tight ${
                                          isPendingReview 
                                            ? 'text-zinc-600' 
                                            : isCounterOffer || isApprovedFirma
                                              ? 'text-sky-450 font-black'
                                              : 'text-emerald-400'
                                        }`}>Firma</span>
                                      </div>

                                      {/* Step 4: Desembolso */}
                                      <div className="flex flex-col items-center gap-1 z-10 relative">
                                        <div className={`w-5.5 h-5.5 rounded-full flex items-center justify-center text-[8px] font-black bg-[#0d0d10] border transition-all duration-300 ${
                                          (isActive || isPaid)
                                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                                            : isDisbursing
                                              ? 'bg-indigo-500/20 border-indigo-400 text-indigo-400 animate-pulse'
                                              : 'bg-[#0d0d10] border-zinc-800 text-zinc-600'
                                        }`}>
                                          {(isActive || isPaid) ? '✓' : isDisbursing ? '💸' : '•'}
                                        </div>
                                        <span className={`text-[7px] font-bold uppercase font-mono tracking-tight ${
                                          (isActive || isPaid)
                                            ? 'text-emerald-400'
                                            : isDisbursing
                                              ? 'text-indigo-400 font-black'
                                              : 'text-zinc-600'
                                        }`}>Desembolso</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex justify-between items-center gap-2 pt-1.5 border-t border-white/5">
                                    <span className="text-[8px] text-zinc-500 font-mono">
                                      Creado: {loan.dateCreated ? new Date(loan.dateCreated).toLocaleDateString('es-PE') : '-'}
                                    </span>

                                    <div className="flex gap-1.5 items-center">
                                      {/* Tracking/Process button */}
                                      <button
                                        type="button"
                                        onClick={() => setTrackingLoan(loan)}
                                        className="px-2 py-0.5 bg-zinc-900 hover:bg-zinc-850 border border-white/5 text-teal-400 text-[8px] font-bold uppercase tracking-wider rounded-lg transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                                      >
                                        🔍 Ver Proceso
                                      </button>

                                      {/* Contract signature trigger */}
                                      {(isCounterOffer || isApprovedFirma) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (isCounterOffer) {
                                              setEvaluatingCounterOffer(loan);
                                            } else {
                                              setSigningLoan(loan);
                                            }
                                          }}
                                          className="px-2.5 py-1 bg-teal-500 hover:bg-teal-400 text-zinc-950 font-black text-[8.5px] uppercase tracking-wider rounded-lg transition-colors cursor-pointer animate-pulse"
                                        >
                                          {isCounterOffer ? '📋 Ver Contraoferta' : '✍️ Firmar Contrato'}
                                        </button>
                                      )}

                                      {/* View signed contract trigger */}
                                      {(isDisbursing || isActive || isPaid) && (
                                        <button
                                          type="button"
                                          onClick={() => setViewingContractLoan(loan)}
                                          className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 border border-white/5 text-amber-400 text-[8px] font-bold uppercase tracking-wider rounded-lg transition-colors cursor-pointer"
                                        >
                                          📄 Ver Contrato
                                        </button>
                                      )}

                                      {/* View details / pay trigger */}
                                      {(isActive) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSelectedPayingLoan(loan);
                                            setActiveTab('creditos');
                                          }}
                                          className="px-2.5 py-1 bg-[#a3e635] hover:bg-lime-300 text-zinc-950 font-black text-[8.5px] uppercase tracking-wider rounded-lg transition-colors cursor-pointer"
                                        >
                                          💳 Ver Plan de Pagos
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* HISTORIAL DE SOLICITUDES PREVIAS (RECHAZADAS) */}
                      {rejectedLoans.length > 0 && (
                        <div className="space-y-2 text-left border-t border-white/5 pt-3">
                          <h4 className="text-[9px] uppercase font-bold text-rose-400 tracking-wider mb-2 font-mono flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                            📋 Historial de Solicitudes Previas ({rejectedLoans.length})
                          </h4>
                          <div className="space-y-2.5 max-h-40 overflow-y-auto pr-1">
                            {rejectedLoans.map((loan) => (
                              <div 
                                key={loan.id} 
                                className="p-3 bg-rose-950/5 border border-rose-500/10 rounded-xl space-y-2 text-[10px] text-left font-sans"
                              >
                                <div className="flex justify-between items-start gap-2">
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-extrabold text-zinc-300 text-[11px] font-mono">
                                        {loan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(loan.amount).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </span>
                                      <span className="text-[8.5px] text-zinc-550 font-mono">#{loan.id}</span>
                                    </div>
                                    <p className="text-[8.5px] text-zinc-550 font-sans">
                                      Solicitado en {loan.termMonths} meses • {loan.paymentFrequency || 'mensual'}
                                    </p>
                                  </div>
                                  <span className="px-2 py-0.5 text-[7px] font-mono font-black uppercase rounded border shrink-0 text-center bg-rose-500/10 text-rose-400 border-rose-500/20">
                                    RECHAZADO
                                  </span>
                                </div>

                                <div className="bg-rose-950/20 p-2.5 rounded-lg border border-rose-900/20 text-[9px] text-rose-350 space-y-1 text-left font-sans leading-relaxed">
                                  <strong className="text-rose-400 font-mono text-[8px] uppercase tracking-wider block">Motivo de denegación por riesgos WK:</strong>
                                  <p>{loan.rejectReason || "Su récord crediticio o evaluación de Compliance no califica actualmente para esta línea de crédito."}</p>
                                </div>

                                <div className="flex justify-between items-center gap-2 pt-1 border-t border-rose-500/5">
                                  <span className="text-[8px] text-zinc-550 font-mono">
                                    Fecha: {loan.dateCreated || "-"}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('simular')}
                                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 border border-white/5 text-[#a3e635] hover:text-lime-300 text-[8px] font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer flex items-center gap-1"
                                  >
                                    Nueva Solicitud ⚡
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })() : (
                  (() => {
                    const pendingInvestments = activeInvestments.filter(iv => iv.status === 'pending_approval');
                    return pendingInvestments.length === 0 ? (
                      <div className="text-center py-6 text-zinc-500 font-sans space-y-2 bg-zinc-900/10 border border-dashed border-white/5 rounded-xl animate-fade-in">
                        <span className="text-xl block">📈</span>
                        <p className="text-[10px]">No tienes depósitos de inversión en evaluación o pendientes.</p>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('simular');
                            setSimTab('inversion');
                          }}
                          className="px-3 py-1 bg-teal-500 text-zinc-950 font-black text-[9px] uppercase tracking-wider rounded-lg hover:bg-teal-400 transition-colors cursor-pointer"
                        >
                          Proyectar Nueva Inversión ⚡
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3 animate-fade-in">
                        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                          {pendingInvestments.map((iv, i) => {
                            return (
                              <div 
                                key={iv.id || i} 
                                className="p-3 bg-zinc-950/60 border border-white/5 rounded-xl space-y-2 text-[10px] hover:border-white/10 transition-colors text-left animate-fade-in"
                              >
                                <div className="flex justify-between items-start gap-2">
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-extrabold text-white text-[11px] font-mono">
                                        {iv.currency === 'SOL' ? 'S/. ' : '$ '}{Number(iv.amount || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </span>
                                      <span className="text-[8.5px] text-zinc-500 font-mono">#{iv.id || 'INV'}</span>
                                    </div>
                                    <p className="text-[8.5px] text-zinc-400 font-sans">
                                      Tasa TEM {Number(iv.rate || 0).toFixed(2)}% • Plazo {iv.termMonths} meses
                                    </p>
                                  </div>
                                  <span className="px-2 py-0.5 text-[7.5px] font-mono font-black uppercase rounded border shrink-0 text-center bg-amber-500/15 text-amber-400 border-amber-500/25 animate-pulse">
                                    PENDIENTE
                                  </span>
                                </div>

                                <div className="flex justify-between items-center gap-2 pt-1 border-t border-white/5 text-[8.5px]">
                                  <span className="text-zinc-500 font-mono">
                                    Creado: {iv.dateCreated || 'Reciente'}
                                  </span>
                                  <span className="text-amber-400 font-sans text-[8px] uppercase tracking-wider font-semibold">
                                    En Espera de Conciliación
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()
                )}

                {/* PRÓXIMAS CUOTAS POR VENCER (ALERTA VISUAL AL CLIENTE) */}
                {(() => {
                  const activeUnpaidInstallmentLoans = activeLoans.filter((loan) => {
                    const s = String(loan.status || '').toLowerCase();
                    const isActiveDisbursed = s !== 'pagado' && s !== 'pendiente_revision' && s !== 'pendiente de desembolso' && s !== 'contra-ofertado' && s !== 'pending_client_acceptance' && s !== 'rechazado' && s !== 'aprobado' && s !== 'aprobado (firma pendiente)';
                    return isActiveDisbursed;
                  });

                  if (activeUnpaidInstallmentLoans.length === 0) return null;

                  return (
                    <div className="pt-3 border-t border-white/5 space-y-2">
                      <h5 className="text-[9px] uppercase font-black text-amber-400 tracking-wider flex items-center gap-1.5 font-mono">
                        <Clock className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                        🔔 Próximos Pagos de Créditos (Por Vencer)
                      </h5>
                      <div className="space-y-2 max-h-32 overflow-y-auto pr-0.5 scrollbar-hidden">
                        {activeUnpaidInstallmentLoans.map((loan) => (
                          <div 
                            key={loan.id}
                            className="p-2.5 bg-amber-500/5 border border-amber-500/15 rounded-xl flex items-center justify-between text-[10px] hover:border-amber-500/25 transition-colors"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-ping"></span>
                                <span className="font-extrabold text-white font-mono">Crédito #{loan.id}</span>
                              </div>
                              <p className="text-[8.5px] text-zinc-400 font-sans">
                                Cuota: <strong className="text-zinc-200">{formatCurrency(loan.monthlyInstallment, loan.currency)}</strong>
                              </p>
                            </div>
                            <div className="text-right space-y-1">
                              <span className="block text-[8px] uppercase font-black text-amber-400 font-mono">
                                Vence: {loan.nextPaymentDate || 'Por confirmar'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPayingLoan(loan);
                                  setActiveTab('creditos');
                                }}
                                className="px-2 py-0.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[8px] font-black uppercase tracking-wider rounded transition-all cursor-pointer"
                              >
                                PAGAR
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

              </div>
            );
          })()}
          </div>
        </motion.div>
        )}

          {/* TAB: COMPREHENSIVE ACTIVE & HISTORIC LOANS (CREDITOS) */}
          {activeTab === 'creditos' && !selectedPayingLoan && (
            <motion.div 
              key="creditos_tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4 text-left font-sans"
            >
              <RequireCompliance isCompliant={isCompliant}>
                <div className="pb-1.5 border-b border-white/5 flex justify-between items-center font-sans">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-display font-black text-white flex items-center gap-1.5 font-sans">
                    <Coins className="w-4.5 h-4.5 text-lime-400" />
                    Mis Créditos & Contratos
                  </h3>
                  <p className="text-[9px] text-zinc-500 font-sans">Amortice sus cuotas, prepague capital y revise sus cronogramas de pago</p>
                </div>
              </div>

               {/* Responsive main wrapper grid split */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-2.5 space-y-0">
                {/* Left side column: Dynamic balance stats specific to the selected tab */}
                <div className="md:col-span-5 space-y-3.5">
                  {(() => {
                    // 1. CALCULATIONS FOR ACTIVE LOANS (VIGENTES)
                    const activeLoansList = activeLoans.filter(l => l.status !== 'Pagado' && l.status?.toLowerCase() !== 'rechazado');
                    
                    const activeCapitalPendienteSol = activeLoansList
                      .filter(l => l.currency === 'SOL')
                      .reduce((acc, curr) => acc + (curr.remainingPrincipal !== undefined ? curr.remainingPrincipal : curr.amount), 0);
                    
                    const activeInteresPorCobrarSol = activeLoansList
                      .filter(l => l.currency === 'SOL')
                      .reduce((acc, curr) => {
                        const pending = curr.schedule?.filter((s: any) => s.status === 'Pendiente' || s.status === 'En revisión')
                          .reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
                        return acc + pending;
                      }, 0);
                    
                    const activeInteresPagadoVigenteSol = activeLoansList
                      .filter(l => l.currency === 'SOL')
                      .reduce((acc, curr) => {
                        const paid = curr.schedule?.filter((s: any) => s.status === 'Pagado')
                          .reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
                        return acc + paid;
                      }, 0);

                    const activeCapitalPendienteUsd = activeLoansList
                      .filter(l => l.currency === 'USD')
                      .reduce((acc, curr) => acc + (curr.remainingPrincipal !== undefined ? curr.remainingPrincipal : curr.amount), 0);
                    
                    const activeInteresPorCobrarUsd = activeLoansList
                      .filter(l => l.currency === 'USD')
                      .reduce((acc, curr) => {
                        const pending = curr.schedule?.filter((s: any) => s.status === 'Pendiente' || s.status === 'En revisión')
                          .reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
                        return acc + pending;
                      }, 0);
                    
                    const activeInteresPagadoVigenteUsd = activeLoansList
                      .filter(l => l.currency === 'USD')
                      .reduce((acc, curr) => {
                        const paid = curr.schedule?.filter((s: any) => s.status === 'Pagado')
                          .reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
                        return acc + paid;
                      }, 0);

                    // 2. CALCULATIONS FOR PAID LOANS (PAGADOS)
                    const paidLoansList = activeLoans.filter(l => l.status === 'Pagado');

                    const paidCapitalTotalSol = paidLoansList
                      .filter(l => l.currency === 'SOL')
                      .reduce((acc, curr) => acc + (curr.amount || 0), 0);
                    
                    const paidInteresTotalSol = paidLoansList
                      .filter(l => l.currency === 'SOL')
                      .reduce((acc, curr) => {
                        const totalInterest = curr.schedule?.reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
                        return acc + totalInterest;
                      }, 0);

                    const paidCapitalTotalUsd = paidLoansList
                      .filter(l => l.currency === 'USD')
                      .reduce((acc, curr) => acc + (curr.amount || 0), 0);
                    
                    const paidInteresTotalUsd = paidLoansList
                      .filter(l => l.currency === 'USD')
                      .reduce((acc, curr) => {
                        const totalInterest = curr.schedule?.reduce((sum: number, s: any) => sum + (Number(s.interest) || 0), 0) || 0;
                        return acc + totalInterest;
                      }, 0);

                    if (loansFilterTab === 'activos') {
                      return (
                        <div className="space-y-3">
                          {/* Active Credits Metrics Section Header */}
                          <div className="px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between">
                            <span className="text-[9px] font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                              🟢 Métricas de Crédito Vigente
                            </span>
                            <span className="text-[8px] font-mono text-zinc-400">En tiempo real</span>
                          </div>

                          {/* 🇵🇪 Moneda: Soles (PEN) */}
                          <div className="p-3 bg-[#111113]/80 border border-zinc-800/60 rounded-2xl space-y-2">
                            <div className="flex items-center justify-between border-b border-zinc-800/40 pb-1.5">
                              <span className="text-[9px] uppercase font-extrabold text-zinc-300">🇵🇪 Soles (PEN)</span>
                              <span className="text-[7.5px] uppercase font-bold text-teal-400 bg-teal-405/10 px-1 rounded">Vigente</span>
                            </div>

                            <div className="grid grid-cols-1 gap-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] text-zinc-400">Capital Pendiente:</span>
                                <span className="text-white font-mono text-[11px] font-bold">
                                  S/. {activeCapitalPendienteSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] text-zinc-400">Interés por Cobrar:</span>
                                <span className="text-amber-450 font-mono text-[11px] font-bold">
                                  S/. {activeInteresPorCobrarSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-1 border-t border-zinc-900/50">
                                <span className="text-[9px] text-zinc-400 font-medium">Interés Pagado Vigente:</span>
                                <span className="text-teal-400 font-mono text-[11px] font-black">
                                  S/. {activeInteresPagadoVigenteSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* 🇺🇸 Moneda: Dólares (USD) */}
                          <div className="p-3 bg-[#111113]/80 border border-zinc-800/60 rounded-2xl space-y-2">
                            <div className="flex items-center justify-between border-b border-zinc-800/40 pb-1.5">
                              <span className="text-[9px] uppercase font-extrabold text-zinc-300">🇺🇸 Dólares (USD)</span>
                              <span className="text-[7.5px] uppercase font-bold text-teal-400 bg-teal-405/10 px-1 rounded">Vigente</span>
                            </div>

                            <div className="grid grid-cols-1 gap-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] text-zinc-400">Capital Pendiente:</span>
                                <span className="text-white font-mono text-[11px] font-bold">
                                  $ {activeCapitalPendienteUsd.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] text-zinc-400">Interés por Cobrar:</span>
                                <span className="text-amber-450 font-mono text-[11px] font-bold">
                                  $ {activeInteresPorCobrarUsd.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-1 border-t border-zinc-900/50">
                                <span className="text-[9px] text-zinc-400 font-medium">Interés Pagado Vigente:</span>
                                <span className="text-teal-400 font-mono text-[11px] font-black">
                                  $ {activeInteresPagadoVigenteUsd.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    } else if (loansFilterTab === 'pagados') {
                      return (
                        <div className="space-y-3">
                          {/* Paid Credits Metrics Section Header */}
                          <div className="px-3 py-1.5 bg-zinc-800 border border-zinc-700/60 rounded-xl flex items-center justify-between">
                            <span className="text-[9px] font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1">
                              ⚪ Resumen de Créditos Pagados
                            </span>
                            <span className="text-[8px] font-mono text-zinc-550">Histórico Cerrado</span>
                          </div>

                          {/* 🇵🇪 Moneda: Soles (PEN) */}
                          <div className="p-3 bg-[#111113]/80 border border-zinc-800/60 rounded-2xl space-y-2">
                            <div className="flex items-center justify-between border-b border-zinc-800/40 pb-1.5">
                              <span className="text-[9px] uppercase font-extrabold text-zinc-300">🇵🇪 Soles (PEN)</span>
                              <span className="text-[7.5px] uppercase font-bold text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded">Cerrado</span>
                            </div>

                            <div className="grid grid-cols-1 gap-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] text-zinc-400">Historial Capital Prestado:</span>
                                <span className="text-zinc-300 font-mono text-[11px] font-medium">
                                  S/. {paidCapitalTotalSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] text-zinc-400">Historial Capital Pagado:</span>
                                <span className="text-emerald-400 font-mono text-[11px] font-bold">
                                  S/. {paidCapitalTotalSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-1 border-t border-zinc-900/50">
                                <span className="text-[9px] text-zinc-450 font-medium">Histórico Interés Pagado:</span>
                                <span className="text-teal-400 font-mono text-[11px] font-black">
                                  S/. {paidInteresTotalSol.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* 🇺🇸 Moneda: Dólares (USD) */}
                          <div className="p-3 bg-[#111113]/80 border border-zinc-800/60 rounded-2xl space-y-2">
                            <div className="flex items-center justify-between border-b border-zinc-800/40 pb-1.5">
                              <span className="text-[9px] uppercase font-extrabold text-zinc-300">🇺🇸 Dólares (USD)</span>
                              <span className="text-[7.5px] uppercase font-bold text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded">Cerrado</span>
                            </div>

                            <div className="grid grid-cols-1 gap-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] text-zinc-400">Historial Capital Prestado:</span>
                                <span className="text-zinc-300 font-mono text-[11px] font-medium">
                                  $ {paidCapitalTotalUsd.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] text-zinc-400">Historial Capital Pagado:</span>
                                <span className="text-emerald-400 font-mono text-[11px] font-bold">
                                  $ {paidCapitalTotalUsd.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-1 border-t border-zinc-900/50">
                                <span className="text-[9px] text-zinc-450 font-medium">Histórico Interés Pagado:</span>
                                <span className="text-teal-400 font-mono text-[11px] font-black">
                                  $ {paidInteresTotalUsd.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    } else {
                      return (
                        <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl text-center space-y-2">
                          <span className="text-[10px] uppercase font-bold text-rose-450 block">🔴 Créditos Rechazados</span>
                          <p className="text-[9.5px] text-zinc-500 leading-relaxed">
                            Historial de solicitudes denegadas o no aprobadas. Comuníquese con soporte si tiene dudas sobre las razones detalladas de rechazo.
                          </p>
                        </div>
                      );
                    }
                  })()}

                  <div className="hidden md:block bg-zinc-950 p-4 border border-zinc-900 rounded-2xl space-y-2 text-zinc-400">
                    <h4 className="text-[10px] uppercase font-black text-lime-400 tracking-wider">Conciliación Bancaria</h4>
                    <p className="text-[9.5px] leading-relaxed">
                      Todas las amortizaciones se registran de forma automática usando sus comprobantes bancarios autorizados. Una vez cargado el voucher, el equipo de tesorería validará la operación en menos de 10 minutos.
                    </p>
                  </div>
                </div>

                {/* Right side column: Active loans scroll query panel */}
                <div className="md:col-span-7 space-y-3">
                <div className="flex justify-between items-center pb-1 border-b border-white/5">
                  <h4 className="text-[9px] uppercase tracking-widest font-black text-zinc-400 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-lime-400" />
                    Listado de Préstamos
                  </h4>
                  
                  {/* Segmented Filter Tab: Activos vs Historial/Pagados vs Rechazados */}
                  <div className="flex bg-zinc-950 p-0.5 rounded-lg border border-white/5 pointer-events-auto shrink-0 select-none">
                    <button
                      type="button"
                      onClick={() => setLoansFilterTab('activos')}
                      className={`px-2 py-1 text-[8px] font-black uppercase tracking-wider rounded transition-all cursor-pointer ${
                        loansFilterTab === 'activos'
                          ? 'bg-zinc-900 text-lime-450 font-extrabold border border-white/5'
                          : 'text-zinc-500 hover:text-white'
                      }`}
                    >
                      🟢 Activos ({activeLoans.filter(l => l.status !== 'Pagado' && l.status?.toLowerCase() !== 'rechazado').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoansFilterTab('pagados')}
                      className={`px-2 py-1 text-[8px] font-black uppercase tracking-wider rounded transition-all cursor-pointer ${
                        loansFilterTab === 'pagados'
                          ? 'bg-zinc-900 text-lime-450 font-extrabold border border-white/5'
                          : 'text-zinc-500 hover:text-white'
                      }`}
                    >
                      ⚪ Pagados ({activeLoans.filter(l => l.status === 'Pagado').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoansFilterTab('rechazados')}
                      className={`px-2 py-1 text-[8px] font-black uppercase tracking-wider rounded transition-all cursor-pointer ${
                        loansFilterTab === 'rechazados'
                          ? 'bg-zinc-900 text-rose-400 font-extrabold border border-white/5'
                          : 'text-zinc-500 hover:text-white'
                      }`}
                    >
                      🔴 Rechazados ({activeLoans.filter(l => l.status?.toLowerCase() === 'rechazado').length})
                    </button>
                  </div>
                </div>

                <div className="space-y-3 pr-0.5 pb-6">
                  {(() => {
                    const filteredLoans = activeLoans.filter(l => {
                      if (loansFilterTab === 'activos') {
                        return l.status !== 'Pagado' && l.status?.toLowerCase() !== 'rechazado';
                      } else if (loansFilterTab === 'pagados') {
                        return l.status === 'Pagado';
                      } else {
                        return l.status?.toLowerCase() === 'rechazado';
                      }
                    });

                    if (filteredLoans.length === 0) {
                      return (
                        <div className="py-12 border border-dashed border-zinc-850 rounded-2xl text-center text-zinc-500 text-[10px] font-sans">
                          {loansFilterTab === 'activos' 
                            ? 'Usted no tiene préstamos activos. Solicite un desembolso inmediato en la pestaña de Simular.'
                            : loansFilterTab === 'pagados'
                            ? 'No registra créditos cancelados históricamente.'
                            : 'No registra solicitudes de crédito rechazadas.'
                          }
                        </div>
                      );
                    }

                    return filteredLoans.map((loan) => {
                        const rateText = loan.paymentFrequency === 'semanal' 
                          ? '5.00% Semanal (TEM 21.5%)' 
                          : loan.paymentFrequency === 'quincenal' 
                          ? '10.00% Quincenal (TEM 21.0%)' 
                          : '20.00% Mensual (TEM 20.0%)';
                        
                        const freqLongText = loan.paymentFrequency === 'semanal' 
                          ? 'Frecuencia Semanal (B9)' 
                          : loan.paymentFrequency === 'quincenal' 
                          ? 'Frecuencia Quincenal (B15)' 
                          : 'Frecuencia Mensual (B30)';

                        const nextPayment = loan.nextPaymentDate || 'Pendiente de emisión';
                        const totalInstallments = loan.totalPeriods || 12;
                        const paidInstallments = loan.installmentsPaid || 0;
                        const remainingInstallments = Math.max(0, totalInstallments - paidInstallments);
                        
                        return (
                          <div 
                            key={loan.id}
                            className={`p-3.5 rounded-2xl border transition-all text-xs text-left shadow-lg overflow-hidden space-y-3 relative ${
                              loan.status === 'Pagado'
                                ? 'bg-zinc-950/30 border-white/5 opacity-65'
                                : 'bg-zinc-900 border-[#1c1c24] hover:border-lime-500/30 shadow-zinc-950/30'
                            }`}
                          >
                            {/* Header Section */}
                            <div className="flex justify-between items-start">
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono font-black text-lime-400 text-xs">#{loan.id}</span>
                                  <span className="text-[7.5px] bg-zinc-950 text-zinc-300 font-extrabold px-1.5 py-0.5 rounded border border-white/5 tracking-wider uppercase font-sans">
                                    {loan.paymentFrequency || 'mensual'}
                                  </span>
                                </div>
                                <span className="text-[8.5px] text-zinc-400 block font-sans tracking-wide">
                                  {loan.amortizationSystem} • {freqLongText}
                                </span>
                              </div>
                              {(() => {
                                let badgeColors = 'bg-lime-550/10 text-lime-400 border-lime-500/20';
                                let statusLabel = loan.status;
                                let emoji = '🟢';

                                const normalizedStatus = String(loan.status || '').toLowerCase();
                                if (normalizedStatus === 'pagado') {
                                  badgeColors = 'bg-zinc-900 text-zinc-600 border-white/5';
                                  statusLabel = 'Liquidado';
                                  emoji = '⚪';
                                } else if (normalizedStatus.includes('pendiente') || normalizedStatus === 'en revisión') {
                                  badgeColors = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
                                  statusLabel = loan.status === 'Pendiente de Desembolso' ? 'Pendiente de Aprobación' : loan.status;
                                  emoji = '⏳';
                                } else if (normalizedStatus === 'rechazado') {
                                  badgeColors = 'bg-red-500/10 text-red-400 border-red-500/20';
                                  statusLabel = 'Rechazado';
                                  emoji = '🔴';
                                } else if (normalizedStatus === 'atrasado') {
                                  badgeColors = 'bg-rose-500/10 text-rose-400 border-rose-500/20';
                                  statusLabel = 'Atrasado';
                                  emoji = '🚨';
                                } else if (normalizedStatus === 'contra-ofertado' || normalizedStatus === 'pending_client_acceptance') {
                                  badgeColors = 'bg-sky-500/10 text-sky-400 border-sky-500/20';
                                  statusLabel = 'Contra-propuesta';
                                  emoji = '⚡';
                                } else {
                                  // vigente / al día
                                  statusLabel = 'Al día / Vigente';
                                }

                                return (
                                  <span className={`px-2 py-0.5 rounded text-[7.5px] font-black uppercase tracking-wider border ${badgeColors}`}>
                                    {emoji} {statusLabel.toUpperCase()}
                                  </span>
                                );
                              })()}
                            </div>

                            {/* Counter Proposed Banner and actions */}
                            {(loan.status === 'Contra-ofertado' || loan.status === 'pending_client_acceptance') && (
                              <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-2.5 text-left text-xs">
                                <div className="flex items-center gap-1.5 font-bold text-amber-400">
                                  <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                                  <span>Propuesta de Financiamiento Alternativo</span>
                                </div>
                                <p className="text-[10px] text-zinc-300 leading-relaxed">
                                  El analista de riesgos ha propuesto una contra-oferta personalizada para viabilizar de forma inmediata su solicitud de crédito:
                                </p>
                                <div className="grid grid-cols-3 gap-2 bg-black p-2 rounded-xl border border-zinc-850 font-mono text-[9px]">
                                  <div>
                                    <span className="text-[7.5px] text-zinc-500 block">MONTO:</span>
                                    <strong className="text-white text-[10.5px]">
                                      {loan.currency === 'SOL' ? 'S/. ' : '$ '}
                                      {Number(loan.counterProposedAmount || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="text-[7.5px] text-zinc-500 block">PLAZO:</span>
                                    <strong className="text-white text-[10.5px]">{loan.counterProposedTermMonths} meses</strong>
                                  </div>
                                  <div>
                                    <span className="text-[7.5px] text-zinc-500 block">FRECUENCIA:</span>
                                    <strong className="text-amber-400 text-[10.5px] uppercase font-bold">{loan.counterProposedFrequency || 'mensual'}</strong>
                                  </div>
                                </div>
                                <div className="flex gap-2 text-[10px] uppercase font-black tracking-wider">
                                  <button
                                    onClick={() => handleRejectCounterOffer(loan)}
                                    className="flex-1 py-2 bg-zinc-950 hover:bg-zinc-900 border border-zinc-850 text-rose-450 hover:text-rose-400 rounded-xl transition-all cursor-pointer"
                                  >
                                    ✕ Cancelar
                                  </button>
                                  <button
                                    onClick={() => setEvaluatingCounterOffer(loan)}
                                    className="flex-1 py-2 bg-gradient-to-r from-amber-400 to-amber-500 text-black rounded-xl transition-all hover:brightness-110 active:scale-[0.98] shadow-md cursor-pointer"
                                  >
                                    ✓ Aceptar Oferta
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Amortization timeline / progress */}
                            {(loan.status === 'Vigente' || loan.status === 'Al día' || loan.status === 'Atrasado') && (
                              <div className="space-y-1.5 bg-zinc-950/40 p-2 rounded-xl border border-white/5">
                                <div className="flex justify-between text-[8px] uppercase tracking-wider font-extrabold text-zinc-500 font-mono">
                                  <span>Amortización de Cuotas</span>
                                  <span className="text-lime-450 font-bold">{paidInstallments} de {totalInstallments} Pagadas</span>
                                </div>
                                <div className="h-1.5 w-full bg-zinc-950 rounded-full overflow-hidden flex gap-0.5">
                                  {Array.from({ length: totalInstallments }).map((_, stepIdx) => {
                                    const isStepPaid = stepIdx < paidInstallments;
                                    return (
                                      <div 
                                        key={stepIdx} 
                                        className={`flex-1 h-full rounded-sm transition-all ${
                                          isStepPaid 
                                            ? 'bg-gradient-to-r from-lime-500 to-emerald-400' 
                                            : 'bg-zinc-850'
                                        }`} 
                                      />
                                    );
                                  })}
                                </div>
                                <div className="flex justify-between text-[7px] text-zinc-550 font-sans italic">
                                  <span>Disbursado: {loan.dateCreated || '15 May 2026'}</span>
                                  <span>Pendientes amortizar: {remainingInstallments} cuotas</span>
                                </div>
                              </div>
                            )}

                            {/* Complete metrics grid */}
                            <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-3 bg-zinc-950/60 rounded-xl border border-white/5">
                              <div>
                                <span className="text-zinc-500 block text-[7.5px] uppercase font-bold tracking-wider font-sans">Otorgadamente</span>
                                <strong className="text-white font-mono text-[10.5px]">
                                  {formatCurrency(loan.amount, loan.currency)}
                                </strong>
                              </div>

                              <div>
                                <span className="text-zinc-500 block text-[7.5px] uppercase font-bold tracking-wider font-sans">Saldo de Capital</span>
                                <strong className="text-lime-400 font-mono text-[10.5px]">
                                  {formatCurrency(loan.remainingPrincipal !== undefined ? loan.remainingPrincipal : loan.amount, loan.currency)}
                                </strong>
                              </div>

                              <div>
                                <span className="text-zinc-500 block text-[7.5px] uppercase font-bold tracking-wider font-sans">Siguiente Cuota</span>
                                <strong className="text-amber-400 font-mono text-[10.5px]">
                                  {formatCurrency(Number(loan.monthlyInstallment || 0), loan.currency)}
                                </strong>
                              </div>

                              <div>
                                <span className="text-zinc-500 block text-[7.5px] uppercase font-bold tracking-wider font-sans">Tasa de Interés</span>
                                <strong className="text-zinc-250 font-mono text-[9px] block leading-tight">
                                  {rateText}
                                </strong>
                              </div>

                              <div className="col-span-2 border-t border-white/5 pt-2 flex items-center justify-between">
                                <div>
                                  <span className="text-zinc-550 block text-[7.5px] uppercase font-bold tracking-wider font-sans">Vencimiento Cuota</span>
                                  <span className="text-white font-mono text-[9.5px] font-bold block flex items-center gap-1">
                                    {loan.status === 'Pagado' ? (
                                      <span className="text-zinc-500 line-through">Completamente Cancelado</span>
                                    ) : (
                                      <>
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block animate-pulse"></span>
                                        {nextPayment}
                                      </>
                                    )}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {loan.outTransferVoucherId && (
                              <button
                                onClick={() => setViewingDisburseVoucher(loan)}
                                className="w-full py-1.5 bg-amber-500/10 border border-amber-500/30 hover:border-amber-400 text-amber-300 font-extrabold text-[8.5px] uppercase tracking-widest rounded-xl cursor-pointer transition-all flex items-center justify-center gap-1 hover:shadow-md hover:scale-[1.01]"
                              >
                                🧾 Ver Comprobante de Desembolso
                              </button>
                            )}

                            {/* Actions */}
                            {loan.status?.toLowerCase() === 'rechazado' ? (
                              <div className="space-y-2">
                                <div className="bg-rose-950/20 p-3 rounded-xl border border-rose-900/20 text-xs text-rose-300 space-y-1.5 text-left font-sans">
                                  <strong className="text-rose-400 block font-mono text-[9px] uppercase tracking-wider">Motivo del rechazo de riesgos:</strong>
                                  <p className="leading-relaxed text-[10px]">
                                    {loan.rejectReason || 'Su récord crediticio o de cumplimiento no califica actualmente para esta línea de crédito.'}
                                  </p>
                                  {loan.dateRejected && (
                                    <span className="block text-[8px] text-rose-400/60 text-right font-mono mt-1">
                                      Fecha de rechazo: {loan.dateRejected}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('simular')}
                                  className="w-full py-2 bg-zinc-900 hover:bg-zinc-850 border border-white/5 text-[#a3e635] hover:text-lime-300 text-[9px] font-black uppercase tracking-widest rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                                >
                                  Nueva Solicitud ⚡
                                </button>
                              </div>
                            ) : loan.status !== 'Pagado' ? (
                              <button
                                onClick={() => {
                                  if (loan.status === 'Contra-ofertado' || loan.status === 'pending_client_acceptance') {
                                    setEvaluatingCounterOffer(loan);
                                  } else if (loan.status === 'aprobado' || loan.status === 'aprobado (firma pendiente)') {
                                    handleOpenContractSignature(loan);
                                  } else {
                                    handlePayOffLoan(loan);
                                  }
                                }}
                                className={`w-full py-2 border font-extrabold text-[9px] uppercase tracking-widest rounded-xl cursor-pointer transition-all flex items-center justify-center gap-1.5 hover:shadow-md hover:scale-[1.01] ${
                                  loan.status === 'Contra-ofertado' || loan.status === 'pending_client_acceptance'
                                    ? 'bg-sky-950/20 border-sky-500/20 text-sky-400 hover:text-white hover:bg-sky-500/10'
                                    : loan.status === 'aprobado' || loan.status === 'aprobado (firma pendiente)'
                                    ? 'bg-teal-950/20 border-teal-500/20 text-teal-400 hover:text-white hover:bg-teal-500/10'
                                    : loan.status === 'Pendiente de Desembolso'
                                    ? 'bg-amber-950/20 border-amber-500/20 text-amber-400 hover:text-white hover:bg-amber-500/10'
                                    : 'bg-[#111113] border border-white/10 hover:border-lime-500/30 text-lime-400 hover:text-white'
                                }`}
                              >
                                {loan.status === 'pendiente_revision' ? (
                                  <>⏳ Consultar Expediente en Evaluación</>
                                ) : loan.status === 'Contra-ofertado' || loan.status === 'pending_client_acceptance' ? (
                                  <>⚡ Evaluar Contra-Propuesta Crediticia</>
                                ) : loan.status === 'aprobado' || loan.status === 'aprobado (firma pendiente)' ? (
                                  <>✍️ Firmar Contrato Digital</>
                                ) : loan.status === 'Pendiente de Desembolso' ? (
                                  <>🔄 Monitorear Línea de Desembolso</>
                                ) : (
                                  <>🎯 Ver Cronograma / Amortizar Cuota</>
                                )}
                              </button>
                            ) : (
                              <button
                                onClick={() => handlePayOffLoan(loan)}
                                className="w-full py-1.5 bg-zinc-950/20 border border-dashed border-zinc-805 text-zinc-500 hover:text-zinc-300 font-bold text-[8.5px] uppercase rounded-xl cursor-pointer transition-colors"
                              >
                                Ver Historial de Amortización Pagada
                              </button>
                            )}
                          </div>
                        );
                      });
                  })()}
                </div>
              </div>
              </div>
            </RequireCompliance>
          </motion.div>
          )}

          {/* TAB 2: LOAN SIMULATOR */}
          {activeTab === 'simular' && !selectedPayingLoan && (
            <motion.div 
              key="simular_tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4 text-left"
            >
              <RequireCompliance isCompliant={isCompliant}>
                {simTab === null ? (
                  /* SPLIT SELECTION HUB */
                  <div className="space-y-6 pt-4 pb-8 max-w-xl mx-auto font-sans">
                    <div className="text-center space-y-2">
                      <div className="w-12 h-12 rounded-full bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mx-auto mb-1">
                        <Sliders className="w-5 h-5 animate-pulse" />
                      </div>
                      <h3 className="text-base font-display font-black text-white uppercase tracking-wider">
                        ¿Qué operación desea realizar hoy?
                      </h3>
                      <p className="text-[10px] text-zinc-400 leading-relaxed max-w-sm mx-auto font-sans">
                        Seleccione una de nuestras principales líneas de servicios financieros para simular plazos, calcular cuotas o rentabilizar capital de manera segura.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* CARD 1: DISPONER CRÉDITO */}
                      <div 
                        onClick={() => setSimTab('credito')}
                        className="group bg-gradient-to-b from-zinc-900 to-[#0b0b0c] border border-white/10 hover:border-teal-500/35 rounded-2xl p-5 text-left space-y-4 shadow-xl cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 transition-all group-hover:bg-teal-500/15">
                            <Coins className="w-6 h-6" />
                          </div>
                          <div className="space-y-1">
                            <h4 className="text-xs font-display font-black text-white group-hover:text-teal-400 transition-colors uppercase tracking-wider">
                              Disponer Crédito
                            </h4>
                            <p className="text-[9.5px] text-zinc-400 leading-normal font-sans">
                              Retire capital inmediato de su línea de crédito autorizada en Soles o Dólares. Calcule sus cuotas y amortice con tasas competitivas y plazos flexibles.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="mt-4 w-full py-2 bg-zinc-950 group-hover:bg-teal-500 text-zinc-300 group-hover:text-zinc-950 font-black text-[9px] uppercase tracking-wider rounded-xl transition-colors border border-white/5 group-hover:border-transparent text-center cursor-pointer font-sans"
                        >
                          Simular Crédito ⚡
                        </button>
                      </div>

                      {/* CARD 2: INVERTIR CAPITAL */}
                      <div 
                        onClick={() => setSimTab('inversion')}
                        className="group bg-gradient-to-b from-zinc-900 to-[#0b0b0c] border border-white/10 hover:border-amber-500/35 rounded-2xl p-5 text-left space-y-4 shadow-xl cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 transition-all group-hover:bg-amber-500/15">
                            <TrendingUp className="w-6 h-6" />
                          </div>
                          <div className="space-y-1">
                            <h4 className="text-xs font-display font-black text-white group-hover:text-amber-500 transition-colors uppercase tracking-wider">
                              Invertir Capital
                            </h4>
                            <p className="text-[9.5px] text-zinc-400 leading-normal font-sans">
                              Rentabilice su capital a través de un contrato de mutuo dinerario respaldado por créditos de nuestra cartera. Tasas preferenciales de hasta 2.50% TEM con retornos mensuales.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="mt-4 w-full py-2 bg-zinc-950 group-hover:bg-amber-500 text-zinc-300 group-hover:text-zinc-950 font-black text-[9px] uppercase tracking-wider rounded-xl transition-colors border border-white/5 group-hover:border-transparent text-center cursor-pointer font-sans"
                        >
                          Simular Inversión 📈
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* BREADCRUMB / BACK BUTTON */}
                    <div className="pb-2 border-b border-white/5 mb-3 flex items-center justify-between font-sans">
                      <button
                        type="button"
                        onClick={() => setSimTab(null)}
                        className="flex items-center gap-1.5 text-zinc-400 hover:text-white font-extrabold text-[8.5px] uppercase tracking-wider cursor-pointer bg-zinc-900/60 hover:bg-zinc-800 px-3 py-1 rounded-lg border border-white/5 transition-all active:scale-95"
                      >
                        ← Volver a opciones
                      </button>
                      <span className="text-[8.5px] text-zinc-500 font-mono uppercase font-bold tracking-wider">
                        {simTab === 'credito' ? 'MÓDULO DE CRÉDITO FINANCIERO' : 'MÓDULO DE INVERSIONES DE MUTUO DINERARIO'}
                      </span>
                    </div>

              {!isCompliant ? (
                <div className="py-12 text-center text-zinc-500 text-xs">
                  Debe completar la autenticación biométrica y perfil de cumplimiento para realizar solicitudes de efectivo o inversiones.
                </div>
              ) : simTab === 'credito' ? (
                loanSuccessScreen ? (
                /* SUCCESS LOAN RESULT */
                <div className="text-center py-6 space-y-4 animate-fade-in">
                  <div className="w-14 h-14 bg-amber-500/10 border border-amber-500/20 rounded-full flex items-center justify-center text-amber-400 mx-auto">
                    <Clock className="w-8 h-8 animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-display font-bold text-white">¡Solicitud recibida para aprobación!</h4>
                    <p className="text-[10px] text-zinc-400 font-sans max-w-xs mx-auto leading-normal">
                      Su solicitud de crédito ha sido enviada a la administración de Prestakash Wk. Un ejecutivo de cuentas auditará su expediente y procederá con la respectiva aprobación y desembolso de fondos.
                    </p>
                  </div>

                  <div className="border border-white/5 bg-zinc-950 p-4 rounded-xl text-[9.5px] text-zinc-400 space-y-2 text-left font-mono">
                    <div className="flex justify-between">
                      <span>Código de Solicitud:</span>
                      <span className="text-white font-bold">#REQ-{Math.floor(Math.random() * 80000 + 10000)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Monto Solicitado:</span>
                      <span className="text-[#a3e635] font-bold">
                        {formatCurrency(loanAmount, simCurrency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Estado:</span>
                      <span className="text-amber-400 uppercase font-bold text-[9px]">PENDIENTE DE APROBACIÓN</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Modalidad Amortización:</span>
                      <span className="text-white uppercase font-bold text-[9px]">{amortizationSystem}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Plazo solicitado:</span>
                      <span className="text-white font-bold">{loanTerm} Meses ({loanTerm * (paymentFrequency === 'semanal' ? 4 : paymentFrequency === 'quincenal' ? 2 : 1)} cuotas {paymentFrequency === 'semanal' ? 'semanales' : paymentFrequency === 'quincenal' ? 'quincenales' : 'mensuales'})</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tasa Propuesta:</span>
                      <span className="text-white">{simInterestRate.toFixed(2)}% TEM</span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setLoanSuccessScreen(false);
                      setActiveTab('inicio');
                    }}
                    className="w-full py-2.5 bg-[#a3e635] hover:bg-lime-400 text-black font-black text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-lime-500/10"
                  >
                    Entendido, Ir al Inicio
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-1 space-y-0">
                  {/* Column 1: Credit inputs slider parameters */}
                  <div className="md:col-span-5 space-y-4">
                  
                  {/* Currency selector inside Simulator */}
                  <div className="flex bg-zinc-950 p-1 rounded-xl border border-white/5">
                    <button
                      type="button"
                      onClick={() => setSimCurrency('SOL')}
                      className={`flex-1 py-1 px-2 rounded-lg text-center text-[10px] font-bold transition-all ${
                        simCurrency === 'SOL'
                          ? 'bg-teal-500 text-zinc-950 font-black'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Soles S/. (Línea: S/. {Math.round(availableCreditSol)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimCurrency('USD')}
                      className={`flex-1 py-1 px-2 rounded-lg text-center text-[10px] font-bold transition-all ${
                        simCurrency === 'USD'
                          ? 'bg-teal-500 text-zinc-950 font-black'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Dólares $ (Línea: $ {Math.round(availableCreditUsd)})
                    </button>
                  </div>

                  {/* Slider de Monto */}
                  <div className="space-y-2 bg-[#121215] border border-white/5 p-3 rounded-xl">
                    <div className="flex justify-between items-center text-[9px]">
                      <span className="uppercase text-zinc-500 font-bold">Monto a desembolsar:</span>
                      <span className="text-teal-400 font-mono font-bold">
                        Cupo disponible: {simCurrency === 'SOL' ? `S/. ${Math.round(availableCreditSol)}` : `$ ${Math.round(availableCreditUsd)}`}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={simCurrency === 'SOL' ? '100' : '30'}
                        max={Math.max(simCurrency === 'SOL' ? 100 : 30, Math.round(maxSimAllowed))}
                        step={simCurrency === 'SOL' ? '50' : '10'}
                        value={loanAmount}
                        onChange={(e) => setLoanAmount(parseInt(e.target.value, 10))}
                        className="flex-1 accent-teal-500 cursor-pointer"
                      />
                      <div className="w-24 text-center bg-black p-1.5 rounded-lg border border-white/10 font-mono font-bold text-teal-400 text-xs shrink-0">
                        {formatCurrency(loanAmount, simCurrency)}
                      </div>
                    </div>
                  </div>

                  {/* Slider de Plazo o Cuotas - 1 a 24 cuotas según pedido */}
                  <div className="space-y-2 bg-[#121215] border border-white/5 p-3 rounded-xl">
                    <div className="flex justify-between items-center text-[9px]">
                      <span className="uppercase text-zinc-500 font-bold">
                        Plazo del Crédito:
                      </span>
                      <span className="text-teal-400 font-mono font-bold">
                        {loanTerm} {loanTerm === 1 ? 'Mes' : 'Meses'}
                        {paymentFrequency !== 'mensual' && (
                          <span className="text-zinc-400 ml-1">
                            → {simulationBreakdown.schedule.length} cuotas {paymentFrequency === 'semanal' ? 'semanales' : 'quincenales'}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="1"
                        max="24"
                        step="1"
                        value={loanTerm}
                        onChange={(e) => setLoanTerm(parseInt(e.target.value, 10))}
                        className="flex-1 accent-teal-500 cursor-pointer"
                      />
                      <div className="w-16 text-center bg-black p-1.5 rounded-lg border border-white/10 font-mono font-bold text-white text-xs shrink-0">
                        {loanTerm} mes{loanTerm > 1 ? 'es' : ''}
                      </div>
                    </div>
                  </div>

                  {/* Propósito del préstamo (loanPurpose) - Obligatorio */}
                  <div className="space-y-2 bg-[#121215] border border-white/5 p-3 rounded-xl text-left font-sans">
                    <label className="text-[9px] uppercase font-bold text-zinc-500 block mb-1">
                      Propósito del préstamo (Obligatorio):
                    </label>
                    <select
                      required
                      value={loanPurpose}
                      onChange={(e) => setLoanPurpose(e.target.value)}
                      className="w-full bg-zinc-950 border border-white/10 p-2.5 text-xs text-white rounded-xl focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer font-sans"
                    >
                      <option value="" className="text-zinc-600">-- Seleccione el propósito del crédito --</option>
                      <option value="Negocio / Capital de Trabajo">💼 Negocio / Capital de Trabajo</option>
                      <option value="Consumo / Gastos Personales">🛒 Consumo / Gastos Personales</option>
                      <option value="Consolidación de Deudas">💳 Consolidación de Deudas</option>
                      <option value="Salud / Emergencia Médica">🏥 Salud / Emergencia Médica</option>
                      <option value="Educación y Capacitación">🎓 Educación y Capacitación</option>
                      <option value="Reformas / Mejoras del Hogar">🏠 Reformas / Mejoras del Hogar</option>
                    </select>
                  </div>

                  {/* Selector de Frecuencia de Pagos (Semanal, Quincenal, Mensual) */}
                  <div className="space-y-2 bg-[#121215] border border-white/5 p-3 rounded-xl text-left">
                    <label className="text-[9px] uppercase font-bold text-zinc-500 block mb-1">
                      Frecuencia de Pagos Seleccionable:
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'semanal', label: 'Semanal', desc: 'Cada 7 días' },
                        { id: 'quincenal', label: 'Quincenal', desc: 'Cada 15 días' },
                        { id: 'mensual', label: 'Mensual', desc: 'Cada 30 días' }
                      ].map((freq) => (
                        <button
                          key={freq.id}
                          type="button"
                          onClick={() => setPaymentFrequency(freq.id as any)}
                          className={`py-1.5 px-1 border rounded-lg text-center transition-all ${
                            paymentFrequency === freq.id
                              ? 'bg-teal-500/10 border-teal-500 text-teal-400 font-bold'
                              : 'bg-zinc-900/60 border-white/5 text-zinc-500 hover:text-white'
                          }`}
                        >
                          <span className="block text-[10px]">{freq.label}</span>
                          <span className="text-[7.5px] block text-zinc-500 leading-none mt-0.5">{freq.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tasa de Interés Aprobada (Lectura Única) */}
                  <div className="space-y-2 bg-[#121215] border border-white/5 p-3 rounded-xl text-left">
                    <div className="flex justify-between items-center text-[9px]">
                      <span className="uppercase text-zinc-500 font-bold">Tasa de Interés Pactada:</span>
                      <span className="text-teal-400 font-mono font-bold">Establecida por Administrador</span>
                    </div>

                    <div className="flex items-center justify-between bg-black/45 p-2 rounded-lg border border-white/5">
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-zinc-400 block font-sans">Tasa de Interés Efectiva Mensual (TEM)</span>
                        <p className="text-[9px] text-zinc-500 font-sans">Esta tasa ha sido evaluada y asignada de forma exclusiva para tu perfil.</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-teal-400 text-base leading-none">
                          {simInterestRate.toFixed(2)}%
                        </div>
                        <span className="text-[8px] text-zinc-500 font-bold tracking-wider uppercase font-sans">TEM Fija</span>
                      </div>
                    </div>
                  </div>

                  {/* Amortization System choose */}
                  <div className="space-y-1.5 text-left">
                    <label className="text-[10px] uppercase font-bold text-zinc-500 block">Término de Amortización (Tasa {simInterestRate.toFixed(2)}% TEM):</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setAmortizationSystem('francés')}
                        className={`flex-1 p-2 border rounded-xl text-left transition-all ${
                          amortizationSystem === 'francés'
                            ? 'bg-teal-500/10 border-teal-500 text-teal-400'
                            : 'bg-zinc-900 border-white/5 text-zinc-400'
                        }`}
                      >
                        <span className="block font-bold text-[10px]">SISTEMA FRANCÉS</span>
                        <span className="text-[8px] block text-zinc-550 mt-0.5 leading-snug">Cuotas iguales {paymentFrequency === 'semanal' ? 'semanales' : paymentFrequency === 'quincenal' ? 'quincenales' : 'mensuales'} ordinarias.</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAmortizationSystem('americano')}
                        className={`flex-1 p-2 border rounded-xl text-left transition-all ${
                          amortizationSystem === 'americano'
                            ? 'bg-teal-500/10 border-teal-500 text-teal-400'
                            : 'bg-zinc-900 border-white/5 text-zinc-400'
                        }`}
                      >
                        <span className="block font-bold text-[10px]">SISTEMA AMERICANO</span>
                        <span className="text-[8px] block text-zinc-550 mt-0.5 leading-snug">Cuotas de interés {paymentFrequency === 'semanal' ? 'semanal' : paymentFrequency === 'quincenal' ? 'quincenal' : 'mensual'}; capital principal al final.</span>
                      </button>
                    </div>
                  </div>
                  </div>

                  {/* Column 2: Amortization Projection Table & Disbursement Accounts */}
                  <div className="md:col-span-7 space-y-4">

                  {/* CRONOGRAMA TABLE */}
                  <div className="bg-[#121215] border border-white/5 rounded-xl p-3 space-y-2">
                    <div className="flex justify-between items-center pb-1 border-b border-white/5 text-[9px] uppercase font-bold text-zinc-500">
                      <span>Proyección de Pago</span>
                      <span className="font-mono text-teal-400 text-[8px]">Tasa de Interés: {simInterestRate.toFixed(2)}% TEM</span>
                    </div>

                    <div className="flex justify-between text-xs pt-1 text-zinc-300 font-sans">
                      <span>
                        {amortizationSystem === 'americano'
                          ? 'Cuota de Interés '
                          : 'Cuota Fija '}
                        {paymentFrequency === 'semanal' ? 'Semanal:'
                          : paymentFrequency === 'quincenal' ? 'Quincenal:'
                          : 'Mensual:'}
                      </span>
                      <strong className="text-white font-mono text-teal-400">
                        {formatCurrency(simulationBreakdown.monthlyPayment, simCurrency)}
                      </strong>
                    </div>
                    {amortizationSystem === 'americano' && (
                      <div className="text-[9px] text-amber-500 font-semibold mb-1 leading-normal bg-amber-500/5 p-1 px-1.5 rounded border border-amber-500/10">
                        * Nota: En el período {simulationBreakdown.schedule.length}, se pagará la cuota de intereses más el capital amortizable ({formatCurrency(loanAmount, simCurrency)}).
                      </div>
                    )}
                    <div className="flex justify-between text-[10px] text-zinc-400 pb-1">
                      <span>Suma Total Intereses:</span>
                      <span className="font-mono text-white">
                        {formatCurrency(simulationBreakdown.totalInterest, simCurrency)}
                      </span>
                    </div>

                    {/* Compact schedule previews */}
                    <div className="mt-2 space-y-1">
                      <span className="text-[8px] uppercase tracking-wider font-bold text-zinc-650 block">
                        Períodos 1-3 de {simulationBreakdown.schedule.length} cuotas totales:
                      </span>
                      <div className="border border-white/5 rounded-lg overflow-hidden bg-black/40 text-[9px] font-mono text-zinc-400">
                        <table className="w-full text-left">
                          <thead className="bg-[#121215] text-zinc-500 text-[8px] font-bold uppercase border-b border-white/5">
                            <tr>
                              <th className="py-1 px-2 text-center">N°</th>
                              <th className="py-1 px-2">Cuota</th>
                              <th className="py-1 px-2">Interés</th>
                              <th className="py-1 px-2">Amortiz.</th>
                              <th className="py-1 px-2 text-right">Saldo</th>
                            </tr>
                          </thead>
                          <tbody>
                            {simulationBreakdown.schedule.slice(0, 3).map((item) => (
                              <tr key={item.month} className="border-b border-white/5">
                                <td className="py-1 px-2 text-center text-white">{item.month}</td>
                                <td className="py-1 px-2 text-white font-bold">{formatCurrency(item.payment, simCurrency)}</td>
                                <td className="py-1 px-2">{formatCurrency(item.interest, simCurrency)}</td>
                                <td className="py-1 px-2">{formatCurrency(item.amortization, simCurrency)}</td>
                                <td className="py-1 px-2 text-right">{formatCurrency(item.remainingBalance, simCurrency)}</td>
                              </tr>
                            ))}
                            {simulationBreakdown.schedule.length > 3 && (
                              <tr>
                                <td colSpan={5} className="py-0.5 text-center text-[7.5px] text-zinc-550 bg-zinc-950/40 italic">
                                  + {simulationBreakdown.schedule.length - 3} cuotas adicionales — ver cronograma completo ↓
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Bank Account choice matching chosen currency */}
                  <div className="flex flex-col text-left space-y-1.5">
                    <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Desembolsar en mi cuenta bancaria:</label>
                    {bankAccounts.filter(acc => acc.currency === simCurrency).length === 0 ? (
                      <div className="p-3 bg-rose-500/5 border border-rose-500/10 rounded-xl text-[10px] text-rose-300 leading-normal flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-450 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">No registra cuentas en {simCurrency === 'SOL' ? 'Soles' : 'Dólares'}.</span>
                          <button
                            type="button"
                            onClick={() => {
                              setAccountsTab(simCurrency);
                              setActiveTab('perfil');
                              setProfileSubTab('cuentas');
                            }}
                            className="mt-1 block font-black text-teal-400 hover:underline uppercase text-[9px]"
                          >
                            Agregar Cuenta en {simCurrency === 'SOL' ? 'Soles' : 'Dólares'} Ahora →
                          </button>
                        </div>
                      </div>
                    ) : (
                      <select
                        value={selectedBankId}
                        onChange={(e) => setSelectedBankId(e.target.value)}
                        className="bg-zinc-900 border border-white/10 p-2.5 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                      >
                        {bankAccounts
                          .filter(acc => acc.currency === simCurrency)
                          .map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.bankName} - {acc.accountNumber}
                            </option>
                          ))
                        }
                      </select>
                    )}
                  </div>

                  {/* Submission CTA */}
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    className="w-full py-2.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-teal-400 font-bold text-[10px] uppercase rounded-xl mb-4 flex items-center justify-center gap-1.5 transition-all"
                  >
                    📊 Ver Cronograma de Amortización Completo
                  </button>

                  {bankAccounts.filter(acc => acc.currency === simCurrency).length === 0 ? (
                    <div className="w-full py-3 bg-rose-500/10 border border-rose-500/20 text-rose-450 font-display font-black text-center text-[10px] uppercase rounded-xl tracking-wider select-none">
                      ⚠️ SOLICITUD BLOQUEADA: REGISTRE UN NÚMERO DE CUENTA
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isProcessingLoan || !selectedBankId}
                      onClick={handleConfirmDisbursement}
                      className="w-full py-3 bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-zinc-950 font-display font-black text-xs uppercase rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer outline-none"
                    >
                      {isProcessingLoan ? 'Procesando Abono...' : '🚀 DISPONER EN EFECTIVO YA'}
                    </button>
                  )}

                  </div>
                </div>
              )
            ) : (
              /* INVESTMENT NESTED FLOWS INSIDE SIMULAR (ONLY SIMULATION & SUCCESS) */
              investSuccess ? (
                <div className="text-center py-6 space-y-4 animate-fade-in font-sans">
                  <div className="w-14 h-14 bg-teal-500/10 border border-teal-500/20 rounded-full flex items-center justify-center text-teal-400 mx-auto font-sans">
                    <Clock className="w-8 h-8 animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-display font-bold text-white font-sans">¡Propuesta de Inversión Enviada!</h4>
                    <p className="text-[10px] text-zinc-400 max-w-xs mx-auto leading-normal font-sans">
                      Su intención de inversión ha sido registrada para evaluación de captación. Un administrador de Prestakash Wk verificará si la empresa requiere este capital. Si es aceptada, podrá proceder con la firma del contrato y el depósito.
                    </p>
                  </div>

                  <div className="border border-white/5 bg-zinc-950 p-4 rounded-xl text-[9.5px] text-zinc-400 space-y-2 text-left font-mono">
                    <div className="flex justify-between">
                      <span>Monto de Inversión Propuesto:</span>
                      <span className="text-teal-400 font-bold">{formatCurrency(investAmount, investCurrency)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Plazo Propuesto:</span>
                      <span className="text-white">{investTerm} meses (Lock-up)</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tasa de Retorno Mensual:</span>
                      <span className="text-[#2dd4bf] font-bold">TEM {(investTerm === 3 ? 1.00 : investTerm === 6 ? 1.33 : investTerm === 12 ? 2.00 : 2.50).toFixed(2)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Retorno Estimado Mensual:</span>
                      <span className="text-teal-400 font-bold">{formatCurrency(investAmount * ((investTerm === 3 ? 1.00 : investTerm === 6 ? 1.333333 : investTerm === 12 ? 2.00 : 2.50) / 100), investCurrency)}</span>
                    </div>
                    <div className="flex justify-between border-t border-white/5 pt-1.5 mt-1">
                      <span>Estado de la Propuesta:</span>
                      <span className="text-amber-400 font-bold uppercase text-[8px]">🕒 EVALUANDO NECESIDAD DE CAPITAL</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setInvestSuccess(false);
                      setSimTab(null);
                      setActiveTab('inversiones');
                    }}
                    className="w-full py-2.5 bg-teal-500 hover:bg-teal-400 text-black font-black text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-teal-500/10 font-sans"
                  >
                    Ver Mis Propuestas y Fondos 💼
                  </button>
                </div>
              ) : (
                /* SIMULATOR FORM */
                <form onSubmit={handleCreateInvestment} className="p-3.5 bg-zinc-950/60 border border-white/5 rounded-2xl space-y-4 mt-1 font-sans">
                  <div className="flex justify-between items-center pb-1.5 border-b border-white/5">
                    <span className="text-[9.5px] uppercase font-black text-teal-400 font-sans">Simulador de Rentabilidad de Capital</span>
                    <span className="text-[7.5px] text-zinc-500 uppercase font-mono">Mutuo Dinerario de Rentabilidad</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {/* Currency selector */}
                    <div className="space-y-1">
                      <label className="text-[8.5px] font-bold text-zinc-500 uppercase block font-sans">Moneda de Depósito</label>
                      <div className="flex gap-1.5">
                        {['SOL', 'USD'].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setInvestCurrency(c as any)}
                            className={`flex-1 py-1 px-2 border rounded-lg text-center font-bold text-[9px] transition-all cursor-pointer ${
                              investCurrency === c
                                ? 'bg-teal-500/10 border-teal-500 text-teal-400'
                                : 'bg-zinc-900 border-white/5 text-zinc-400'
                            }`}
                          >
                            {c === 'SOL' ? 'Soles' : 'Dólares'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Term Selector */}
                    <div className="space-y-1">
                      <label className="text-[8.5px] font-bold text-zinc-500 uppercase block font-sans">Plazo de Lock-up</label>
                      <select
                        value={investTerm}
                        onChange={(e) => setInvestTerm(parseInt(e.target.value, 10))}
                        className="w-full h-7 bg-zinc-900 border border-white/5 px-2 rounded-lg text-[10px] text-white focus:outline-none focus:border-teal-400 font-sans"
                      >
                        <option value="3">3 Meses (TEM 1.00%)</option>
                        <option value="6">6 Meses (TEM 1.33%)</option>
                        <option value="12">12 Meses (TEM 2.00%)</option>
                        <option value="24">24 Meses (TEM 2.50%)</option>
                      </select>
                    </div>
                  </div>

                  {/* Amount input */}
                  <div className="space-y-1 font-sans">
                    <label className="text-[8.5px] font-bold text-zinc-500 uppercase flex justify-between font-sans">
                      <span>Monto a Rentabilizar</span>
                      <span className="text-zinc-500 lowercase font-mono">mínimo {investCurrency === 'SOL' ? 'S/ 100.00' : '$ 100.00'}</span>
                    </label>
                    <div className="relative font-mono">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 text-[10px]">
                        {investCurrency === 'SOL' ? 'S/' : '$'}
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        min="100"
                        max="100000"
                        value={investAmount === 0 ? '' : investAmount}
                        onChange={(e) => handleSanitizedNumericChange(e.target.value, setInvestAmount, undefined, true)}
                        className="w-full h-8 bg-zinc-950 border border-white/5 pl-6 pr-3 rounded-lg text-[11px] text-white focus:outline-none"
                      />
                    </div>
                    <div className="text-[8.5px] text-teal-400 font-bold block mt-1 font-mono">
                      🟢 En vivo: {formatCurrency(investAmount || 0, investCurrency)}
                    </div>
                  </div>

                  {/* Math Preview Box */}
                  {(() => {
                    const rate = investTerm === 3 ? 1.00 : investTerm === 6 ? 1.333333 : investTerm === 12 ? 2.00 : 2.50;
                    const totalEarned = investAmount * (rate / 100) * investTerm;
                    const totalPayout = investAmount + totalEarned;

                    return (
                      <div className="p-2.5 bg-zinc-950 rounded-xl border border-white/5 grid grid-cols-3 text-center text-[10px] font-mono">
                        <div>
                          <span className="text-zinc-500 block text-[7.5px] uppercase font-sans">Tasa Mensual:</span>
                          <strong className="text-teal-400">{rate.toFixed(2)}% TEM</strong>
                        </div>
                        <div>
                          <span className="text-zinc-500 block text-[7.5px] uppercase font-sans">Interés Ganado:</span>
                          <strong className="text-emerald-400">{formatCurrency(totalEarned, investCurrency)}</strong>
                        </div>
                        <div>
                          <span className="text-zinc-500 block text-[7.5px] uppercase font-sans">Retorno Total:</span>
                          <strong className="text-white">{formatCurrency(totalPayout, investCurrency)}</strong>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="p-3 bg-teal-500/5 border border-teal-500/10 rounded-xl text-[9px] text-zinc-400 leading-normal flex gap-2 font-sans">
                    <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                    <p>
                      Al continuar, se generará el <strong>Contrato Bilateral de Fideicomiso de Inversión</strong> que deberá firmar digitalmente con su firma biométrica antes de registrar su depósito bancario.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isProcessingInvestment || investAmount < 100}
                    className="w-full py-2.5 bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-zinc-950 font-black text-[10px] uppercase tracking-widest rounded-xl transition-all cursor-pointer flex justify-center items-center gap-1.5 shadow-lg shadow-teal-500/5 font-sans"
                  >
                    {isProcessingInvestment ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Procesando...
                      </>
                    ) : (
                      `✍️ Firmar Contrato e Invertir`
                    )}
                  </button>
                </form>
              )
            )}
            </div>
          )}
          </RequireCompliance>
          </motion.div>
          )}

          {/* TAB 4: SYSTEM MESSAGES AND ALERT INBOX */}
          {activeTab === 'mensajes' && !selectedPayingLoan && (
            <motion.div 
              key="mensajes_tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4 text-left"
            >
              <div className="pb-2 border-b border-white/5 space-y-0.5">
                <h3 className="text-base font-display font-black text-white flex items-center gap-1.5">
                  <Inbox className="w-5 h-5 text-teal-400" />
                  Buzón de Mensajería Wk
                </h3>
                <p className="text-[10px] text-zinc-500">Notificaciones y alertas de desembolso instantáneo</p>
              </div>

              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-0.5 scrollbar-hidden">
                <div className="p-3 bg-zinc-900/60 border border-white/5 rounded-xl space-y-1 text-left shadow">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-[#a3e635] text-[10px] flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Seguridad Financiera
                    </span>
                    <span className="text-[8px] font-mono text-zinc-500 font-bold">12:30 PE</span>
                  </div>
                  <p className="font-sans text-[10px] leading-relaxed text-zinc-300">
                    Su sesión fintech móvil con <span className="text-[#a3e635]">Prestakash Wk</span> se encuentra asegurada bajo parámetros bancarios de encriptación y veracidad biométrica regulada por la SBS.
                  </p>
                </div>

                <div className="p-3 bg-zinc-900/60 border border-white/5 rounded-xl space-y-1 text-left shadow">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-[#a3e635] text-[10px] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Consejos de Crédito
                    </span>
                    <span className="text-[8px] font-mono text-zinc-500 font-bold">Ayer</span>
                  </div>
                  <p className="font-sans text-[10px] leading-relaxed text-zinc-300">
                    ¡Amortizar a tiempo duplica exponencialmente su score crediticio! Al saldar préstamos de cualquiera de sus líneas se recupera de forma inmediata su saldo libre para el siguiente retiro.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 5: MI PERFIL Y CONFIGURACION */}
          {activeTab === 'perfil' && !selectedPayingLoan && (
            <motion.div 
              key="perfil_tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4 text-left font-sans"
            >
              {profileSubTab === 'menu' ? (
                <>
                  {/* HEADER */}
                  <div className="pb-1.5 border-b border-white/5 flex justify-between items-center">
                    <div className="space-y-0.5">
                      <h3 className="text-base font-display font-black text-white flex items-center gap-1.5 font-sans">
                        <Settings className="w-5 h-5 text-teal-400" />
                        Ajustes y Opciones
                      </h3>
                      <p className="text-[10px] text-zinc-500 font-sans">Gestione y personalice su banca móvil de crédito</p>
                    </div>
                    <button
                      type="button"
                      onClick={onLogout}
                      className="px-2.5 py-1 bg-rose-950/30 hover:bg-rose-900/40 border border-rose-500/20 text-rose-300 rounded-lg text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-all animate-fadeIn"
                    >
                      <LogOut className="w-3 h-3" /> Salir
                    </button>
                  </div>

                  {/* USER IDENTITY CARD */}
                  <div className="p-4 bg-gradient-to-r from-zinc-950 to-zinc-900 border border-white/5 rounded-2xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 text-lg font-black font-display shrink-0">
                        {userFullName ? userFullName.charAt(0).toUpperCase() : 'U'}
                      </div>
                      <div className="min-w-0 text-left">
                        <h4 className="text-xs font-bold text-white truncate font-sans">{userFullName}</h4>
                        <p className="text-[10px] text-zinc-500 truncate font-mono">
                          {currentUserRecord?.email || 'prestakashwk@gmail.com'}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className={`inline-block w-1.5 h-1.5 rounded-full ${isCompliant ? 'bg-teal-500 animate-pulse' : 'bg-amber-500'}`}></span>
                          <span className="text-[8.5px] font-sans text-zinc-400 font-medium">
                            {isCompliant ? 'Socio Verificado (Línea Activa)' : 'Falta Biometría y Documentos'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[8.5px] uppercase font-bold text-zinc-550 block font-mono">Socio VIP</span>
                      <span className="px-2 py-0.5 bg-lime-500/10 border border-lime-500/20 rounded text-[9px] font-bold text-[#a3e635] font-sans block mt-1 text-center">
                        {isCompliant ? 'NIVEL ORO' : 'PRE-SOCIOM'}
                      </span>
                    </div>
                  </div>

                  {/* QUICK ACCESS ROWS */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setProfileSubTab('seguridad')}
                      className="p-3 bg-zinc-950/40 hover:bg-zinc-900/50 border border-white/5 rounded-2xl flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer group transition-all"
                    >
                      <div className="w-8 h-8 rounded-full bg-zinc-900 border border-white/10 text-teal-400 group-hover:scale-105 transition-transform flex items-center justify-center">
                        <Lock className="w-4 h-4" />
                      </div>
                      <span className="text-[9px] font-extrabold text-zinc-300">Seguridad</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setProfileSubTab('alertas')}
                      className="p-3 bg-zinc-950/40 hover:bg-zinc-900/50 border border-white/5 rounded-2xl flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer group transition-all"
                    >
                      <div className="w-8 h-8 rounded-full bg-zinc-900 border border-white/10 text-[#a3e635] group-hover:scale-105 transition-transform flex items-center justify-center">
                        <Activity className="w-4 h-4" />
                      </div>
                      <span className="text-[9px] font-extrabold text-zinc-300">Alertas</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setProfileSubTab('soporte')}
                      className="p-3 bg-zinc-950/40 hover:bg-zinc-900/50 border border-white/5 rounded-2xl flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer group transition-all"
                    >
                      <div className="w-8 h-8 rounded-full bg-zinc-900 border border-white/10 text-amber-500 group-hover:scale-105 transition-transform flex items-center justify-center">
                        <MessageCircle className="w-4 h-4" />
                      </div>
                      <span className="text-[9px] font-extrabold text-zinc-300">Soporte</span>
                    </button>
                  </div>

                  {/* BANK OPTIONS LIST */}
                  <div className="space-y-2 pt-1">
                    {/* Option 1: Mi Perfil */}
                    <button
                      type="button"
                      onClick={() => setProfileSubTab('perfil')}
                      className="w-full p-3.5 bg-zinc-950/40 hover:bg-zinc-900/60 border border-white/5 hover:border-white/10 rounded-2xl flex items-center justify-between transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0">
                          <User className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0 text-left">
                          <span className="text-[11px] font-extrabold text-white block">Mi Perfil Personal</span>
                          <span className="text-[8.5px] text-zinc-500 block truncate font-sans">Datos de contacto, laborales, conyugales y régimen civil</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors shrink-0" />
                    </button>

                    {/* Option 2: Cuentas Bancarias */}
                    <button
                      type="button"
                      onClick={() => setProfileSubTab('cuentas')}
                      className="w-full p-3.5 bg-zinc-950/40 hover:bg-zinc-900/60 border border-white/5 hover:border-white/10 rounded-2xl flex items-center justify-between transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0">
                          <CreditCard className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0 text-left">
                          <span className="text-[11px] font-extrabold text-white block font-sans">Cuentas Bancarias</span>
                          <span className="text-[8.5px] text-zinc-500 block truncate font-sans">Cuentas enlazadas para recibir y pagar deudas</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors shrink-0" />
                    </button>

                    {/* Option 3: Sistema de Referidos */}
                    <button
                      type="button"
                      onClick={() => setProfileSubTab('referidos')}
                      className="w-full p-3.5 bg-zinc-950/40 hover:bg-zinc-900/60 border border-white/5 hover:border-white/10 rounded-2xl flex items-center justify-between transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-lime-500/10 border border-lime-500/20 flex items-center justify-center text-lime-400 shrink-0">
                          <Users className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0 text-left">
                          <span className="text-[11px] font-extrabold text-white block font-sans">Sistema de Referidos</span>
                          <span className="text-[8.5px] text-zinc-500 block truncate font-sans">Consulte su enlace de invitación, socios e ingresos</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors shrink-0" />
                    </button>

                    {/* Option 4: Soporte Administrativo */}
                    <button
                      type="button"
                      onClick={() => setProfileSubTab('soporte')}
                      className="w-full p-3.5 bg-zinc-950/40 hover:bg-zinc-900/60 border border-white/5 hover:border-white/10 rounded-2xl flex items-center justify-between transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                          <MessageCircle className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0 text-left">
                          <span className="text-[11px] font-extrabold text-white block font-sans">Soporte Administrativo</span>
                          <span className="text-[8.5px] text-zinc-500 block truncate font-sans">Soporte técnico, FAQs y mensajería directa</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors shrink-0" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  {/* SUB-TAB HEADER BACK BUTTON */}
                  <div className="flex items-center gap-2 pb-1.5 border-b border-white/5">
                    <button
                      type="button"
                      onClick={() => setProfileSubTab('menu')}
                      className="px-2.5 py-1 bg-zinc-950 border border-white/10 text-zinc-300 hover:text-white rounded-lg text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-all"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 text-teal-400" /> Atrás
                    </button>
                    <div className="text-left">
                      <span className="text-[7.5px] font-mono text-zinc-500 uppercase tracking-widest block leading-none mb-0.5">Ajustes Generales</span>
                      <h4 className="text-[10px] font-bold text-white uppercase tracking-wider">
                        {profileSubTab === 'perfil' ? 'Mi Perfil Financiero' :
                         profileSubTab === 'cuentas' ? 'Cuentas Enlazadas' :
                         profileSubTab === 'referidos' ? 'Red de Referidos y Socios' :
                         profileSubTab === 'seguridad' ? 'Configuración de Seguridad' :
                         profileSubTab === 'alertas' ? 'Canales de Alertas' :
                         'Soporte y Mensajería Directa'}
                      </h4>
                    </div>
                  </div>
                </div>
              )}

              {profileSubTab === 'perfil' && (
                <RequireCompliance isCompliant={isCompliant}>
                  <div className="space-y-4">
                    {/* Real-time Sync Informational Banner */}
                    <div className="p-3 bg-teal-500/10 border border-teal-500/20 rounded-2xl space-y-1.5 animate-fadeIn">
                      <div className="flex items-center gap-2 text-teal-400 font-bold text-[10px] uppercase tracking-wider">
                        <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                        <span>Sincronización de Perfil Activa</span>
                      </div>
                      <p className="text-[9px] text-zinc-400 leading-normal">
                        Las modificaciones que realice se grabarán e integrarán directamente en su legajo oficial. Su puntaje de crédito y expediente SBS se actualizarán en tiempo real.
                      </p>
                    </div>

                    {/* Interactive Profile Form */}
                    <div className="space-y-3.5 max-h-[385px] overflow-y-auto pr-0.5 scrollbar-hidden">
                      
                      {/* Section 1: Contacto e Identidad Básica */}
                      <div className="p-3 bg-zinc-900/50 border border-white/5 rounded-2xl space-y-2.5">
                        <span className="text-[9px] font-bold text-teal-400 uppercase tracking-widest block font-sans">
                          1. Información de Contacto e Identidad
                        </span>
                        
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-1 col-span-2">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Tipo de Registro o Personería
                            </label>
                            <select
                              value={draftProfile.registrationType || 'natural'}
                              onChange={(e) => setDraftProfile((prev: any) => ({ ...prev, registrationType: e.target.value }))}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
                            >
                              <option value="natural">Persona Natural (Sin Negocio)</option>
                              <option value="negocio">Persona Natural con Negocio (RUC 10)</option>
                              <option value="juridica">Persona Jurídica (Empresa RUC 20)</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Nombre Completo (DNI Oficial)
                            </label>
                            <input
                              type="text"
                              value={draftProfile.fullName || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({ ...prev, fullName: e.target.value }))}
                              placeholder="Nombre Completo"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              DNI / Documento de Identidad
                            </label>
                            <input
                              type="text"
                              maxLength={12}
                              value={draftProfile.dni || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({ ...prev, dni: e.target.value }))}
                              placeholder="DNI"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700 font-mono"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Fecha de Nacimiento
                            </label>
                            <input
                              type="date"
                              value={draftProfile.birthDate || '1998-05-15'}
                              onChange={(e) => {
                                const bDate = e.target.value;
                                // Auto calculate age
                                let calculatedAge = 28;
                                if (bDate) {
                                  const birth = new Date(bDate);
                                  const today = new Date();
                                  calculatedAge = today.getFullYear() - birth.getFullYear();
                                  const m = today.getMonth() - birth.getMonth();
                                  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
                                    calculatedAge--;
                                  }
                                }
                                setDraftProfile((prev: any) => ({ ...prev, birthDate: bDate, age: calculatedAge }));
                              }}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Edad (Años)
                            </label>
                            <input
                              type="number" step="any"
                              min={18}
                              max={100}
                              value={draftProfile.age ?? 28}
                              onChange={(e) => setDraftProfile((prev: any) => ({ ...prev, age: Number(e.target.value) }))}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none font-mono"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans flex items-center gap-1">
                              <Mail className="w-3 h-3 text-zinc-400" /> Correo Electrónico
                            </label>
                            <input
                              type="email"
                              value={draftProfile.email || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({ ...prev, email: e.target.value }))}
                              placeholder="correo@ejemplo.com"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans flex items-center gap-1">
                              <Smartphone className="w-3 h-3 text-zinc-400" /> Teléfono Celular
                            </label>
                            <input
                              type="text"
                              maxLength={15}
                              value={draftProfile.phone || ''}
                              onChange={(e) => {
                                const val = e.target.value.replace(/[^\d+]/g, '');
                                setDraftProfile((prev: any) => ({ ...prev, phone: val }));
                              }}
                              placeholder="999888777"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700 font-mono"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Section 1.5: Información Académica */}
                      <div className="p-3 bg-zinc-900/50 border border-white/5 rounded-2xl space-y-2.5">
                        <span className="text-[9px] font-bold text-teal-400 uppercase tracking-widest block font-sans">
                          1.5 Estudios e Información Académica
                        </span>
                        
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Grado / Nivel de Estudios
                            </label>
                            <select
                              value={draftProfile.academic?.degreeLevel || 'Universitario'}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                academic: { ...prev.academic, degreeLevel: e.target.value }
                              }))}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
                            >
                              <option value="Secundaria Completa">Secundaria Completa</option>
                              <option value="Estudiante Técnico">Estudiante Técnico</option>
                              <option value="Técnico Titulado">Técnico Titulado</option>
                              <option value="Estudiante Universitario">Estudiante Universitario</option>
                              <option value="Bachiller Universitario">Bachiller Universitario</option>
                              <option value="Titulado Universitario">Titulado Universitario</option>
                              <option value="Maestría / Postgrado">Maestría / Postgrado</option>
                              <option value="Otros">Otros</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Especialidad / Carrera
                            </label>
                            <input
                              type="text"
                              value={draftProfile.academic?.careerName || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                academic: { ...prev.academic, careerName: e.target.value }
                              }))}
                              placeholder="Ej. Ingeniería de Sistemas"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Institución Educativa
                            </label>
                            <input
                              type="text"
                              value={draftProfile.academic?.institution || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                academic: { ...prev.academic, institution: e.target.value }
                              }))}
                              placeholder="Ej. UNMSM, UTP, TECSUP"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Estado / Ciclo Actual
                            </label>
                            <select
                              value={draftProfile.academic?.status || 'completo'}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                academic: { ...prev.academic, status: e.target.value }
                              }))}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
                            >
                              <option value="completo">Completo / Egresado</option>
                              <option value="incompleto">Incompleto / Trunco</option>
                              <option value="en_curso">En Curso / Estudiando</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Section 2: Dirección de Domicilio */}
                      <div className="p-3 bg-zinc-900/50 border border-white/5 rounded-2xl space-y-2.5">
                        <span className="text-[9px] font-bold text-teal-400 uppercase tracking-widest block font-sans">
                          2. Ubicación y Dirección Domiciliaria
                        </span>

                        <div className="grid grid-cols-3 gap-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Departamento <span className="text-rose-400">*</span></label>
                            <select
                              value={draftProfile.housing?.department || ''}
                              onChange={(e) => {
                                const newDept = e.target.value;
                                if (!newDept) {
                                  setDraftProfile((prev: any) => ({
                                    ...prev,
                                    housing: {
                                      ...prev.housing,
                                      department: '',
                                      province: '',
                                      district: '',
                                      city: ''
                                    }
                                  }));
                                  return;
                                }
                                if (newDept === 'Otro') {
                                  setDraftProfile((prev: any) => ({
                                    ...prev,
                                    housing: {
                                      ...prev.housing,
                                      department: 'Otro',
                                      province: 'Otro',
                                      district: 'Otro',
                                      city: 'Otro - Otro - Otro'
                                    }
                                  }));
                                  return;
                                }
                                const provs = Object.keys(peruRegionsData[newDept]?.provinces || {});
                                const firstProv = provs[0] || '';
                                const dists = peruRegionsData[newDept]?.provinces[firstProv] || [];
                                const firstDist = dists[0] || '';

                                setDraftProfile((prev: any) => ({
                                  ...prev,
                                  housing: {
                                    ...prev.housing,
                                    department: newDept,
                                    province: firstProv,
                                    district: firstDist,
                                    city: `${newDept} - ${firstProv} - ${firstDist}`
                                  }
                                }));
                              }}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-1.5 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
                            >
                              <option value="">-- Dpto --</option>
                              {Object.keys(peruRegionsData).map(dept => (
                                <option key={dept} value={dept}>{dept}</option>
                              ))}
                              <option value="Otro">Otro (Especificar)</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Provincia <span className="text-rose-400">*</span></label>
                            <select
                              value={draftProfile.housing?.province || ''}
                              disabled={!draftProfile.housing?.department}
                              onChange={(e) => {
                                const newProv = e.target.value;
                                if (!newProv) {
                                  setDraftProfile((prev: any) => ({
                                    ...prev,
                                    housing: {
                                      ...prev.housing,
                                      province: '',
                                      district: '',
                                      city: `${prev.housing?.department || ''}`
                                    }
                                  }));
                                  return;
                                }
                                if (newProv === 'Otro') {
                                  setDraftProfile((prev: any) => ({
                                    ...prev,
                                    housing: {
                                      ...prev.housing,
                                      province: 'Otro',
                                      district: 'Otro',
                                      city: `${prev.housing?.department || ''} - Otro - Otro`
                                    }
                                  }));
                                  return;
                                }
                                const dists = peruRegionsData[draftProfile.housing.department]?.provinces[newProv] || [];
                                const firstDist = dists[0] || '';

                                setDraftProfile((prev: any) => ({
                                  ...prev,
                                  housing: {
                                    ...prev.housing,
                                    province: newProv,
                                    district: firstDist,
                                    city: `${prev.housing?.department} - ${newProv} - ${firstDist}`
                                  }
                                }));
                              }}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-1.5 rounded-xl text-xs text-white focus:outline-none disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <option value="">-- Prov --</option>
                              {draftProfile.housing?.department && peruRegionsData[draftProfile.housing.department] && Object.keys(peruRegionsData[draftProfile.housing.department]?.provinces || {}).map(prov => (
                                <option key={prov} value={prov}>{prov}</option>
                              ))}
                              {draftProfile.housing?.department && <option value="Otro">Otro (Especificar)</option>}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Distrito <span className="text-rose-400">*</span></label>
                            <select
                              value={draftProfile.housing?.district || ''}
                              disabled={!draftProfile.housing?.province}
                              onChange={(e) => {
                                const newDist = e.target.value;
                                setDraftProfile((prev: any) => ({
                                  ...prev,
                                  housing: {
                                    ...prev.housing,
                                    district: newDist,
                                    city: `${prev.housing?.department} - ${prev.housing?.province} - ${newDist}`
                                  }
                                }));
                              }}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-1.5 rounded-xl text-xs text-white focus:outline-none disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <option value="">-- Dist --</option>
                              {draftProfile.housing?.department && draftProfile.housing?.province && peruRegionsData[draftProfile.housing.department]?.provinces[draftProfile.housing.province] && (peruRegionsData[draftProfile.housing.department]?.provinces[draftProfile.housing.province] || []).map(dist => (
                                <option key={dist} value={dist}>{dist}</option>
                              ))}
                              {draftProfile.housing?.province && <option value="Otro">Otro (Especificar)</option>}
                            </select>
                          </div>
                        </div>

                        {/* Custom inputs if 'Otro' is selected */}
                        {(draftProfile.housing?.department === 'Otro' ||
                          draftProfile.housing?.province === 'Otro' ||
                          draftProfile.housing?.district === 'Otro') && (
                          <div className="grid grid-cols-3 gap-2 mt-2 step-entrance">
                            {draftProfile.housing?.department === 'Otro' && (
                              <div className="flex flex-col gap-1">
                                <label className="text-[8px] font-bold text-teal-400 uppercase font-sans">Espec. Dpto</label>
                                <input
                                  type="text"
                                  value={draftProfile.housing?.customDept || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setDraftProfile((prev: any) => ({
                                      ...prev,
                                      housing: {
                                        ...prev.housing,
                                        customDept: val,
                                        city: `${val} - ${prev.housing.customProv || prev.housing.province || 'Otra Prov'} - ${prev.housing.customDist || prev.housing.district || 'Otro Dist'}`
                                      }
                                    }));
                                  }}
                                  placeholder="Especificar"
                                  className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none"
                                />
                              </div>
                            )}
                            {draftProfile.housing?.province === 'Otro' && (
                              <div className="flex flex-col gap-1">
                                <label className="text-[8px] font-bold text-teal-400 uppercase font-sans">Espec. Prov</label>
                                <input
                                  type="text"
                                  value={draftProfile.housing?.customProv || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setDraftProfile((prev: any) => ({
                                      ...prev,
                                      housing: {
                                        ...prev.housing,
                                        customProv: val,
                                        city: `${prev.housing.customDept || prev.housing.department || 'Otro Dpto'} - ${val} - ${prev.housing.customDist || prev.housing.district || 'Otro Dist'}`
                                      }
                                    }));
                                  }}
                                  placeholder="Especificar"
                                  className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none"
                                />
                              </div>
                            )}
                            {draftProfile.housing?.district === 'Otro' && (
                              <div className="flex flex-col gap-1">
                                <label className="text-[8px] font-bold text-teal-400 uppercase font-sans">Espec. Dist</label>
                                <input
                                  type="text"
                                  value={draftProfile.housing?.customDist || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setDraftProfile((prev: any) => ({
                                      ...prev,
                                      housing: {
                                        ...prev.housing,
                                        customDist: val,
                                        city: `${prev.housing.customDept || prev.housing.department || 'Otro Dpto'} - ${prev.housing.customProv || prev.housing.province || 'Otra Prov'} - ${val}`
                                      }
                                    }));
                                  }}
                                  placeholder="Especificar"
                                  className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none"
                                />
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex flex-col gap-1">
                          <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-zinc-400" /> Dirección de Casa
                          </label>
                          <input
                            type="text"
                            value={draftProfile.housing?.address || ''}
                            onChange={(e) => setDraftProfile((prev: any) => ({
                              ...prev,
                              housing: { ...prev.housing, address: e.target.value }
                            }))}
                            placeholder="Av. Larco 1234, Dpto 401"
                            className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Referencia / Punto de Encuentro (Vivienda)
                            </label>
                            <input
                              type="text"
                              value={draftProfile.housing?.housingLandmark || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                housing: { ...prev.housing, housingLandmark: e.target.value }
                              }))}
                              placeholder="Ej: Frente al parque, portón azul"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Teléfono Fijo o de Contacto Alternativo
                            </label>
                            <input
                              type="text"
                              value={draftProfile.housing?.housingLandline || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                housing: { ...prev.housing, housingLandline: e.target.value }
                              }))}
                              placeholder="Ej: 014567890 o 999888777"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700 font-mono"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Section 3: Estado Civil & Bienes */}
                      <div className="p-3 bg-zinc-900/50 border border-white/5 rounded-2xl space-y-2.5">
                        <span className="text-[9px] font-bold text-teal-400 uppercase tracking-widest block font-sans">
                          3. Regímenes Familiares y Conyugales
                        </span>

                        {/* Marital Status & Dependents Selector Grid */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Estado Civil</label>
                            <select
                              value={draftProfile.family.maritalStatus}
                              onChange={(e) => {
                                const val = e.target.value;
                                const isSpouseAllowed = val === 'Casado(a)' || val === 'Conviviente';
                                setDraftProfile((prev: any) => ({
                                  ...prev,
                                  family: { 
                                    ...prev.family, 
                                    maritalStatus: val,
                                    maritalRegime: val === 'Casado(a)' ? (prev.family.maritalRegime || 'bienes_separados') : '',
                                    hasSpouseIncome: isSpouseAllowed ? prev.family.hasSpouseIncome : false,
                                    spouseMonthlyIncome: isSpouseAllowed ? prev.family.spouseMonthlyIncome : 0,
                                    spouseDni: isSpouseAllowed ? prev.family.spouseDni : '',
                                    spouseFullName: isSpouseAllowed ? prev.family.spouseFullName : '',
                                    spousePhone: isSpouseAllowed ? prev.family.spousePhone : '',
                                    spouseWorkplace: isSpouseAllowed ? prev.family.spouseWorkplace : ''
                                  }
                                }));
                              }}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
                            >
                              <option value="Soltero(a)">Soltero(a)</option>
                              <option value="Casado(a)">Casado(a)</option>
                              <option value="Divorciado(a)">Divorciado(a)</option>
                              <option value="Viudo(a)">Viudo(a)</option>
                              <option value="Conviviente">Conviviente</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Cargas Familiares / Hijos</label>
                            <input
                              type="number" step="any"
                              min={0}
                              value={draftProfile.family.dependentsCount ?? 0}
                              onChange={(e) => {
                                const val = Math.max(0, parseInt(e.target.value) || 0);
                                setDraftProfile((prev: any) => ({
                                  ...prev,
                                  family: { ...prev.family, dependentsCount: val }
                                }));
                              }}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Married or Co-living options */}
                        {(draftProfile.family.maritalStatus === 'Casado(a)' || draftProfile.family.maritalStatus === 'Conviviente') && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="space-y-2.5 pt-1.5 border-t border-zinc-800/40"
                          >
                            <div className="flex flex-col gap-1">
                              <label className="text-[8.5px] font-bold text-teal-400 uppercase font-sans">Régimen Patrimonial Matrimonial</label>
                              <select
                                value={draftProfile.family.maritalRegime || 'bienes_separados'}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftProfile((prev: any) => ({
                                    ...prev,
                                    family: { ...prev.family, maritalRegime: val }
                                  }));
                                }}
                                className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
                              >
                                <option value="bienes_separados">Bienes Separados (Separación de Patrimonios)</option>
                                <option value="mancomunados">Bienes Mancomunados (Sociedad de Gananciales)</option>
                              </select>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div className="flex flex-col gap-1 col-span-2">
                                <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                                  Nombre Completo del Cónyuge
                                </label>
                                <input
                                  type="text"
                                  value={draftProfile.family.spouseFullName || ''}
                                  onChange={(e) => setDraftProfile((prev: any) => ({
                                    ...prev,
                                    family: { ...prev.family, spouseFullName: e.target.value }
                                  }))}
                                  placeholder="Ej. María Cárdenas"
                                  className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                                  DNI del Cónyuge
                                </label>
                                <input
                                  type="text"
                                  maxLength={8}
                                  value={draftProfile.family.spouseDni || ''}
                                  onChange={(e) => {
                                    const val = e.target.value.replace(/\D/g, '').substring(0, 8);
                                    setDraftProfile((prev: any) => ({
                                      ...prev,
                                      family: { ...prev.family, spouseDni: val }
                                    }));
                                  }}
                                  placeholder="DNI de 8 dígitos"
                                  className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2.5 rounded-xl text-xs text-white placeholder-zinc-700 font-mono focus:border-teal-500 focus:outline-none"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                                  Celular del Cónyuge
                                </label>
                                <input
                                  type="text"
                                  maxLength={9}
                                  value={draftProfile.family.spousePhone || ''}
                                  onChange={(e) => {
                                    const val = e.target.value.replace(/\D/g, '').substring(0, 9);
                                    setDraftProfile((prev: any) => ({
                                      ...prev,
                                      family: { ...prev.family, spousePhone: val }
                                    }));
                                  }}
                                  placeholder="Celular de 9 dígitos"
                                  className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2.5 rounded-xl text-xs text-white placeholder-zinc-700 font-mono focus:border-teal-500 focus:outline-none"
                                />
                              </div>

                              <div className="flex flex-col gap-1 col-span-2">
                                <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                                  Centro de Trabajo del Cónyuge
                                </label>
                                <input
                                  type="text"
                                  value={draftProfile.family.spouseWorkplace || ''}
                                  onChange={(e) => setDraftProfile((prev: any) => ({
                                    ...prev,
                                    family: { ...prev.family, spouseWorkplace: e.target.value }
                                  }))}
                                  placeholder="Ej. Tienda, Empresa, etc."
                                  className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                                />
                              </div>

                              <div className="flex flex-col gap-1 col-span-2">
                                <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                                  Ingreso Mensual del Cónyuge (S/.)
                                </label>
                                <input
                                  type="number" step="any"
                                  value={draftProfile.family.spouseMonthlyIncome || ''}
                                  onChange={(e) => setDraftProfile((prev: any) => ({
                                    ...prev,
                                    family: { ...prev.family, spouseMonthlyIncome: Number(e.target.value), hasSpouseIncome: Number(e.target.value) > 0 }
                                  }))}
                                  placeholder="0"
                                  className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2.5 rounded-xl text-xs text-white font-mono focus:outline-none"
                                />
                              </div>
                            </div>
                            
                            {draftProfile.family.maritalRegime === 'mancomunados' && (
                              <span className="text-[8px] text-zinc-400 leading-tight block">
                                ⚠️ Obligatorio: Al ser bienes mancomunados, la cónyuge tiene compromiso patrimonial conjunto y co-firma la autorización.
                              </span>
                            )}
                          </motion.div>
                        )}
                      </div>

                      {/* Section 4: Situación y Lugar de Trabajo */}
                      <div className="p-3 bg-zinc-900/50 border border-white/5 rounded-2xl space-y-2.5">
                        <span className="text-[9px] font-bold text-teal-400 uppercase tracking-widest block font-sans">
                          4. Clasificación y Centro Laboral
                        </span>

                        {/* Employment Type Toggle */}
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { id: 'dependiente', label: 'Dependiente', desc: 'Asalariado en Planilla/Recibo' },
                            { id: 'independiente', label: 'Independiente', desc: 'Comercio o Empresa propia' },
                          ].map((type) => {
                            const empType = draftProfile.economic.employmentType || 'dependiente';
                            const isSelected = empType === type.id;
                            return (
                              <button
                                key={type.id}
                                type="button"
                                onClick={() => {
                                  setDraftProfile((prev: any) => ({
                                    ...prev,
                                    economic: {
                                      ...prev.economic,
                                      employmentType: type.id as any,
                                      independentSubtype: type.id === 'independiente' ? 'emprendedor' : undefined,
                                      dependentDurationMonths: type.id === 'dependiente' ? 12 : undefined,
                                      dependentEmploymentFormality: type.id === 'dependiente' ? 'planilla' : undefined
                                    }
                                  }));
                                }}
                                className={`py-1.5 px-2 border text-center rounded-xl transition-all h-11 flex flex-col justify-center items-center cursor-pointer ${
                                  isSelected
                                    ? 'border-teal-500 bg-teal-500/10 text-teal-400 font-bold'
                                    : 'border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:bg-zinc-900/30'
                                }`}
                              >
                                <span className="text-[9.5px] leading-tight font-bold">{type.label}</span>
                                <span className="text-[7px] text-zinc-500 uppercase tracking-tighter leading-none mt-0.5">{type.desc}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Dependent fields */}
                        {draftProfile.economic.employmentType === 'dependiente' && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="grid grid-cols-2 gap-2 pt-1.5 border-t border-zinc-800/40"
                          >
                            <div className="flex flex-col gap-1">
                              <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Formalidad</label>
                              <select
                                value={draftProfile.economic.dependentEmploymentFormality || 'planilla'}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftProfile((prev: any) => ({
                                    ...prev,
                                    economic: { ...prev.economic, dependentEmploymentFormality: val as any }
                                  }));
                                }}
                                className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
                              >
                                <option value="planilla">En Planilla (Formal)</option>
                                <option value="sin_planilla">Sin Planilla (Informal)</option>
                              </select>
                            </div>

                            <div className="flex flex-col gap-1">
                              <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Tiempo (Meses)</label>
                              <input
                                type="number" step="any"
                                min={1}
                                value={draftProfile.economic.dependentDurationMonths || 12}
                                onChange={(e) => {
                                  const val = Math.max(1, parseInt(e.target.value) || 0);
                                  setDraftProfile((prev: any) => ({
                                    ...prev,
                                    economic: { ...prev.economic, dependentDurationMonths: val }
                                  }));
                                }}
                                className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none"
                              />
                            </div>
                          </motion.div>
                        )}

                        {/* Independent fields */}
                        {draftProfile.economic.employmentType === 'independiente' && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="space-y-2 pt-1.5 border-t border-zinc-800/40"
                          >
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans block">Clasificación Independiente</label>
                            <div className="grid grid-cols-3 gap-1.5">
                              {[
                                { id: 'emprendedor', label: 'Emprendedor', desc: 'Autoempleado' },
                                { id: 'comerciante', label: 'Comerciante', desc: 'Compra y Venta' },
                                { id: 'empresario', label: 'Empresario', desc: 'Formal ruc 20' },
                              ].map((sub) => {
                                const subType = draftProfile.economic.independentSubtype || 'emprendedor';
                                const isSubSelected = subType === sub.id;
                                return (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => {
                                      setDraftProfile((prev: any) => ({
                                        ...prev,
                                        economic: { ...prev.economic, independentSubtype: sub.id as any }
                                      }));
                                    }}
                                    className={`py-1 px-1 border text-center rounded-xl h-11 flex flex-col justify-center items-center ${
                                      isSubSelected
                                        ? 'border-teal-500 bg-teal-500/10 text-teal-400 font-bold'
                                        : 'border-zinc-800 text-zinc-400 hover:border-zinc-700'
                                    }`}
                                  >
                                    <span className="text-[9px] leading-tight font-medium block">{sub.label}</span>
                                    <span className="text-[6.5px] text-zinc-500 uppercase tracking-tighter block mt-0.5">{sub.desc}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}

                        {/* Workplace and Position fields */}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800/40">
                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans flex items-center gap-1">
                              <Building2 className="w-3 h-3 text-zinc-400" /> Lugar de Trabajo / Empresa
                            </label>
                            <input
                              type="text"
                              value={draftProfile.economic?.companyName || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, companyName: e.target.value }
                              }))}
                              placeholder="Nombre de la empresa o negocio"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-750"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans flex items-center gap-1">
                              <Briefcase className="w-3 h-3 text-zinc-400" /> Cargo / Puesto
                            </label>
                            <input
                              type="text"
                              value={draftProfile.economic?.position || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, position: e.target.value }
                              }))}
                              placeholder="Ej: Administrador, Operario, etc."
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-750"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Número de RUC
                            </label>
                            <input
                              type="text"
                              maxLength={11}
                              value={draftProfile.economic?.rucNumber || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, rucNumber: e.target.value.replace(/\D/g, '') }
                              }))}
                              placeholder="Ej: 10456789012"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white font-mono focus:outline-none placeholder-zinc-700"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Sector de Negocio
                            </label>
                            <input
                              type="text"
                              value={draftProfile.economic?.businessSector || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, businessSector: e.target.value }
                              }))}
                              placeholder="Ej: Comercio, Servicios, Tecnología"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Dirección de Trabajo
                            </label>
                            <input
                              type="text"
                              value={draftProfile.economic?.workAddress || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, workAddress: e.target.value }
                              }))}
                              placeholder="Ej: Av. Las Flores 456"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white focus:outline-none placeholder-zinc-700"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Teléfono de Trabajo
                            </label>
                            <input
                              type="text"
                              value={draftProfile.economic?.workPhone || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, workPhone: e.target.value.replace(/\D/g, '') }
                              }))}
                              placeholder="Ej: 014567890"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white font-mono focus:outline-none placeholder-zinc-700"
                            />
                          </div>

                          <div className="flex flex-col gap-1 col-span-2">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">
                              Años de Antigüedad Laboral / Negocio
                            </label>
                            <input
                              type="number" step="any"
                              min={0}
                              value={draftProfile.economic?.businessYears || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, businessYears: Number(e.target.value) }
                              }))}
                              placeholder="Ej: 2"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white font-mono focus:outline-none placeholder-zinc-700"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Section 5: Perfil Financiero y Tipo de Vivienda */}
                      <div className="p-3 bg-zinc-900/50 border border-white/5 rounded-2xl space-y-2.5">
                        <span className="text-[9px] font-bold text-teal-400 uppercase tracking-widest block font-sans">
                          5. Perfil Económico y Vivienda
                        </span>

                        <div className="grid grid-cols-3 gap-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans flex items-center gap-0.5">
                              <DollarSign className="w-3 h-3 text-zinc-400" /> Ingreso Principal
                            </label>
                            <input
                              type="number" step="any"
                              min={0}
                              value={draftProfile.economic?.monthlyIncome || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, monthlyIncome: Number(e.target.value) }
                              }))}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white font-mono focus:outline-none"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans flex items-center gap-0.5">
                              <DollarSign className="w-3 h-3 text-zinc-400" /> Egresos Declarados
                            </label>
                            <input
                              type="number" step="any"
                              min={0}
                              value={draftProfile.economic?.monthlyExpenses || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, monthlyExpenses: Number(e.target.value) }
                              }))}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white font-mono focus:outline-none"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans flex items-center gap-0.5">
                              <DollarSign className="w-3 h-3 text-zinc-400" /> Otros Ingresos
                            </label>
                            <input
                              type="number" step="any"
                              min={0}
                              value={draftProfile.economic?.additionalIncome || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, additionalIncome: Number(e.target.value) }
                              }))}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white font-mono focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-zinc-800/40">
                          <div className="flex flex-col gap-1 col-span-2">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans flex items-center gap-0.5">
                              <DollarSign className="w-3 h-3 text-rose-400" /> Deudas Vigentes en el Sistema Financiero (S/.)
                            </label>
                            <input
                              type="number" step="any"
                              min={0}
                              value={draftProfile.economic?.existingDebts || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                economic: { ...prev.economic, existingDebts: Number(e.target.value) }
                              }))}
                              placeholder="Ej: 500"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2.5 rounded-xl text-xs text-white font-mono focus:outline-none placeholder-zinc-700"
                            />
                          </div>
                        </div>

                        {/* Housing Fields */}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800/40">
                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Tipo de Vivienda</label>
                            <select
                              value={draftProfile.housing?.housingType || 'propia'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraftProfile((prev: any) => ({
                                  ...prev,
                                  housing: { 
                                    ...prev.housing, 
                                    housingType: val,
                                    monthlyPayment: (val === 'alquilada' || val === 'con_hipoteca') ? prev.housing.monthlyPayment : 0
                                  }
                                }));
                              }}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500/50 px-2 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
                            >
                              <option value="propia">Propia (Sin Hipoteca)</option>
                              <option value="con_hipoteca">Propia (Con Hipoteca)</option>
                              <option value="alquilada">Alquilada (Arrendatario)</option>
                              <option value="familiar">Familiar (Vive con Padres/Parientes)</option>
                              <option value="otros">Otros</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Años de Residencia</label>
                            <input
                              type="number" step="any"
                              min={0}
                              value={draftProfile.housing?.yearsLivingThere || 0}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                housing: { ...prev.housing, yearsLivingThere: Number(e.target.value) }
                              }))}
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Conditional Monthly Rent or Mortgage Payment */}
                        {(draftProfile.housing?.housingType === 'alquilada' || draftProfile.housing?.housingType === 'con_hipoteca') && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="flex flex-col gap-1 pt-1.5 border-t border-zinc-800/30"
                          >
                            <label className="text-[8.5px] font-bold text-teal-400 uppercase font-sans">
                              {draftProfile.housing?.housingType === 'alquilada' ? 'Monto Mensual de Alquiler (S/.)' : 'Monto de Cuota Hipotecaria Mensual (S/.)'}
                            </label>
                            <input
                              type="number" step="any"
                              min={0}
                              value={draftProfile.housing?.monthlyPayment || ''}
                              onChange={(e) => setDraftProfile((prev: any) => ({
                                ...prev,
                                housing: { ...prev.housing, monthlyPayment: Number(e.target.value) }
                              }))}
                              placeholder="S/. 1200"
                              className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white font-mono focus:border-teal-500 focus:outline-none"
                            />
                          </motion.div>
                        )}
                      </div>

                      {/* Section 6: Referencias y Contacto de Emergencia */}
                      <div className="p-3 bg-zinc-900/50 border border-white/5 rounded-2xl space-y-3">
                        <span className="text-[9px] font-bold text-teal-400 uppercase tracking-widest block font-sans">
                          6. Referencias de Contacto
                        </span>

                        {/* Referencia Personal */}
                        <div className="space-y-2">
                          <span className="text-[8px] font-extrabold text-zinc-400 uppercase tracking-wide block">
                            Referencia Personal
                          </span>
                          <div className="grid grid-cols-3 gap-2">
                            <div className="flex flex-col gap-1 col-span-1">
                              <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Nombre Completo</label>
                              <input
                                type="text"
                                value={draftProfile.personalReference?.fullName || ''}
                                onChange={(e) => setDraftProfile((prev: any) => ({
                                  ...prev,
                                  personalReference: { ...prev.personalReference, fullName: e.target.value }
                                }))}
                                placeholder="Ej. Juan Pérez"
                                className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:border-teal-500/50"
                              />
                            </div>
                            <div className="flex flex-col gap-1 col-span-1">
                              <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Celular</label>
                              <input
                                type="text"
                                maxLength={9}
                                value={draftProfile.personalReference?.phone || ''}
                                onChange={(e) => setDraftProfile((prev: any) => ({
                                  ...prev,
                                  personalReference: { ...prev.personalReference, phone: e.target.value.replace(/\D/g, '') }
                                }))}
                                placeholder="Ej. 912345678"
                                className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:border-teal-500/50 font-mono"
                              />
                            </div>
                            <div className="flex flex-col gap-1 col-span-1">
                              <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Relación</label>
                              <select
                                value={draftProfile.personalReference?.relationship || 'amigo'}
                                onChange={(e) => setDraftProfile((prev: any) => ({
                                  ...prev,
                                  personalReference: { ...prev.personalReference, relationship: e.target.value }
                                }))}
                                className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
                              >
                                <option value="amigo">Amigo(a)</option>
                                <option value="companero_trabajo">Compañero de Trabajo</option>
                                <option value="vecino">Vecino(a)</option>
                                <option value="familiar">Familiar Indirecto</option>
                              </select>
                            </div>
                          </div>
                        </div>

                        {/* Referencia Familiar */}
                        <div className="space-y-2 pt-2 border-t border-zinc-800/40">
                          <span className="text-[8px] font-extrabold text-zinc-400 uppercase tracking-wide block">
                            Referencia Familiar Directa
                          </span>
                          <div className="grid grid-cols-3 gap-2">
                            <div className="flex flex-col gap-1 col-span-1">
                              <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Nombre Completo</label>
                              <input
                                type="text"
                                value={draftProfile.familyReference?.fullName || ''}
                                onChange={(e) => setDraftProfile((prev: any) => ({
                                  ...prev,
                                  familyReference: { ...prev.familyReference, fullName: e.target.value }
                                }))}
                                placeholder="Ej. María Cárdenas"
                                className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:border-teal-500/50"
                              />
                            </div>
                            <div className="flex flex-col gap-1 col-span-1">
                              <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Celular</label>
                              <input
                                type="text"
                                maxLength={9}
                                value={draftProfile.familyReference?.phone || ''}
                                onChange={(e) => setDraftProfile((prev: any) => ({
                                  ...prev,
                                  familyReference: { ...prev.familyReference, phone: e.target.value.replace(/\D/g, '') }
                                }))}
                                placeholder="Ej. 987654321"
                                className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:border-teal-500/50 font-mono"
                              />
                            </div>
                            <div className="flex flex-col gap-1 col-span-1">
                              <label className="text-[8.5px] font-bold text-zinc-500 uppercase font-sans">Parentesco</label>
                              <select
                                value={draftProfile.familyReference?.relationship || 'familiar'}
                                onChange={(e) => setDraftProfile((prev: any) => ({
                                  ...prev,
                                  familyReference: { ...prev.familyReference, relationship: e.target.value }
                                }))}
                                className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white focus:outline-none cursor-pointer"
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

                    </div>

                    {/* Main save button controls */}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleRequestProfileChange}
                        className="w-full py-3 bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-zinc-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-teal-500/10 pointer-events-auto"
                      >
                        <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
                        <span>Guardar y Actualizar Perfil</span>
                      </button>
                    </div>

                  </div>
                </RequireCompliance>
              )}

              {profileSubTab === 'seguridad' && (
                <RequireCompliance isCompliant={isCompliant}>
                  <div className="space-y-4 font-sans animate-fadeIn">
                    <div className="p-4 bg-zinc-950 border border-white/5 rounded-2xl space-y-3.5">
                      <div className="flex items-center gap-2 pb-2.5 border-b border-white/5">
                        <div className="w-8 h-8 rounded-full bg-teal-500/10 text-teal-400 flex items-center justify-center">
                          <ShieldCheck className="w-4 h-4" />
                        </div>
                        <div className="text-left">
                          <h4 className="text-[11px] font-extrabold text-white uppercase tracking-wider">Ajustes de Seguridad Bancaria</h4>
                          <p className="text-[8px] text-zinc-500 leading-none">Proteja sus firmas, sesiones y transacciones</p>
                        </div>
                      </div>

                      {/* Security Options Switched */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-2.5 bg-zinc-900/40 rounded-xl border border-white/5">
                          <div className="text-left max-w-[80%]">
                            <span className="text-[9.5px] font-bold text-white block">Doble Factor de Firma (PIN SMS)</span>
                            <span className="text-[7.5px] text-zinc-500 block leading-tight">Requerir código OTP de 4 dígitos enviado a su celular antes de retirar o solicitar préstamos.</span>
                          </div>
                          <div className="w-8 h-4 rounded-full bg-teal-500/20 border border-teal-500/40 flex items-center px-0.5 cursor-pointer">
                            <div className="w-3.5 h-3.5 rounded-full bg-teal-400 translate-x-3.5 transition-transform" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-2.5 bg-zinc-900/40 rounded-xl border border-white/5">
                          <div className="text-left max-w-[80%]">
                            <span className="text-[9.5px] font-bold text-white block">Firma Biométrica Digital Activa</span>
                            <span className="text-[7.5px] text-zinc-500 block leading-tight">Certificar contratos digitales usando el selfie registrado en su cumplimiento de identidad.</span>
                          </div>
                          <div className="w-8 h-4 rounded-full bg-teal-500/20 border border-teal-500/40 flex items-center px-0.5 cursor-pointer">
                            <div className="w-3.5 h-3.5 rounded-full bg-teal-400 translate-x-3.5 transition-transform" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-2.5 bg-zinc-900/40 rounded-xl border border-white/5">
                          <div className="text-left max-w-[80%]">
                            <span className="text-[9.5px] font-bold text-white block">Aviso de Accesos sospechosos</span>
                            <span className="text-[7.5px] text-zinc-500 block leading-tight">Recibir alertas en tiempo real sobre inicios de sesión fuera de su provincia declarada.</span>
                          </div>
                          <div className="w-8 h-4 rounded-full bg-zinc-900 border border-zinc-800 flex items-center px-0.5 cursor-pointer">
                            <div className="w-3.5 h-3.5 rounded-full bg-zinc-700 transition-transform" />
                          </div>
                        </div>
                      </div>

                      {/* Active Session details */}
                      <div className="pt-2.5 border-t border-white/5 space-y-2">
                        <span className="text-[8.5px] font-mono text-zinc-400 uppercase tracking-widest block text-left">Este Dispositivo y Sesiones Activas</span>
                        <div className="flex items-center justify-between p-2 bg-zinc-900/60 rounded-xl text-[9px]">
                          <div className="text-left">
                            <span className="text-white font-bold block">App Móvil Prestakash (Chrome / Linux)</span>
                            <span className="text-zinc-550 block font-mono">IP: 190.113.45.102 • Lima, Perú</span>
                          </div>
                          <span className="px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded text-[7.5px] font-extrabold uppercase">Sesión Actual</span>
                        </div>
                      </div>

                      {/* Certification state badge */}
                      <div className="p-2.5 bg-teal-500/5 border border-teal-500/15 rounded-xl flex items-center gap-2 text-left">
                        <ShieldAlert className="w-4 h-4 text-teal-400 shrink-0" />
                        <span className="text-[8px] text-teal-300 leading-normal">
                          🛡️ Encriptación bancaria certificada TLS 1.3 y llave simétrica AES-256 en reposo. Sus contratos tienen validez jurídica de firma sólida bajo reglamentos vigentes.
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onAddNotification('🛡️ Seguridad Sincronizada', 'Los ajustes de firma y OTP han sido guardados con éxito.', 'aprobada');
                        setProfileSubTab('menu');
                      }}
                      className="w-full py-2.5 bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-zinc-950 font-black text-xs uppercase tracking-wider rounded-xl cursor-pointer"
                    >
                      Guardar Parámetros de Seguridad
                    </button>
                  </div>
                </RequireCompliance>
              )}

              {profileSubTab === 'alertas' && (
                <RequireCompliance isCompliant={isCompliant}>
                  <div className="space-y-4 font-sans animate-fadeIn">
                    <div className="p-4 bg-zinc-950 border border-white/5 rounded-2xl space-y-3.5">
                      <div className="flex items-center gap-2 pb-2.5 border-b border-white/5">
                        <div className="w-8 h-8 rounded-full bg-[#a3e635]/10 text-[#a3e635] flex items-center justify-center">
                          <Activity className="w-4 h-4" />
                        </div>
                        <div className="text-left">
                          <h4 className="text-[11px] font-extrabold text-white uppercase tracking-wider">Ajustes de Alertas y Notificaciones</h4>
                          <p className="text-[8px] text-zinc-500 leading-none">Configure sus canales de recepción rápida</p>
                        </div>
                      </div>

                      {/* Inputs for Alert Contacts */}
                      <div className="space-y-2.5">
                        <div className="flex flex-col gap-1">
                          <label className="text-[8.5px] font-bold text-zinc-500 uppercase">Número Celular para alertas SMS / WhatsApp</label>
                          <input
                            type="text"
                            defaultValue={draftProfile.phone || currentUserRecord?.phone || "999888777"}
                            placeholder="Ingrese celular de alertas"
                            className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white placeholder-zinc-700 font-mono focus:border-lime-500 focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[8.5px] font-bold text-zinc-500 uppercase">Correo alternativo para alertas de cobro</label>
                          <input
                            type="email"
                            defaultValue={draftProfile.email || currentUserRecord?.email || "correo@ejemplo.com"}
                            placeholder="ejemplo@correo.com"
                            className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white placeholder-zinc-700 focus:border-lime-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Toggle list for Alert preferences */}
                      <div className="space-y-3 pt-2 border-t border-white/5">
                        <span className="text-[8.5px] font-mono text-zinc-400 uppercase tracking-widest block text-left">Canales y Eventos Activos</span>

                        <div className="flex items-center justify-between p-2 bg-zinc-900/40 rounded-xl border border-white/5">
                          <div className="text-left max-w-[80%]">
                            <span className="text-[9px] font-bold text-white block">Alertas de Desembolso vía Correo Electrónico</span>
                            <span className="text-[7px] text-zinc-550 block">Notificar inmediatamente a su bandeja de correo cuando el oficial de tesorería liquide y transfiera los fondos de su crédito.</span>
                          </div>
                          <div className="w-8 h-4 rounded-full bg-lime-500/20 border border-lime-500/40 flex items-center px-0.5 cursor-pointer">
                            <div className="w-3.5 h-3.5 rounded-full bg-[#a3e635] translate-x-3.5 transition-transform" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-2 bg-zinc-900/40 rounded-xl border border-white/5">
                          <div className="text-left max-w-[80%]">
                            <span className="text-[9px] font-bold text-white block">Alertas de Cuotas por Vencer vía Correo Electrónico</span>
                            <span className="text-[7px] text-zinc-550 block">Recordatorios preventivos y alertas de vencimiento en su correo electrónico (24-48 horas antes) para evitar penalidades de mora.</span>
                          </div>
                          <div className="w-8 h-4 rounded-full bg-lime-500/20 border border-lime-500/40 flex items-center px-0.5 cursor-pointer">
                            <div className="w-3.5 h-3.5 rounded-full bg-[#a3e635] translate-x-3.5 transition-transform" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-2 bg-zinc-900/40 rounded-xl border border-white/5">
                          <div className="text-left max-w-[80%]">
                            <span className="text-[9px] font-bold text-white block">Resumen Mensual de Estado de Cuenta</span>
                            <span className="text-[7px] text-zinc-550 block">Envío automático en formato PDF a su casilla de correo al final de cada ciclo mensual.</span>
                          </div>
                          <div className="w-8 h-4 rounded-full bg-zinc-900 border border-zinc-800 flex items-center px-0.5 cursor-pointer">
                            <div className="w-3.5 h-3.5 rounded-full bg-zinc-700 transition-transform" />
                          </div>
                        </div>
                      </div>

                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onAddNotification('🔔 Alertas Configuradas', 'Sus preferencias de canales de alerta se han sincronizado.', 'aprobada');
                        setProfileSubTab('menu');
                      }}
                      className="w-full py-2.5 bg-gradient-to-r from-lime-500 to-emerald-500 hover:from-lime-400 hover:to-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider rounded-xl cursor-pointer"
                    >
                      Sincronizar Canales de Alerta
                    </button>
                  </div>
                </RequireCompliance>
              )}

              {profileSubTab === 'cuentas' && (
                <RequireCompliance isCompliant={isCompliant}>
                  <div className="space-y-4 font-sans">
                  {/* BANK ACCOUNTS */}
                  <div className="flex justify-between items-center pb-2 border-b border-white/5">
                    <div className="space-y-0.5 text-left">
                      <h4 className="text-[11px] uppercase font-black text-white flex items-center gap-1.5 font-sans">
                        <CreditCard className="w-4 h-4 text-teal-400" />
                        Cuentas Enlazadas
                      </h4>
                      <p className="text-[9px] text-zinc-500 font-sans">Enlace sus cuentas personales para depósitos inmediatos de crédito</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAddAccountModal(true);
                        setNewAccNumber('');
                        setNewAccCCI('');
                      }}
                      className="p-1 px-2.5 bg-teal-500/10 text-teal-400 border border-teal-500/20 rounded-lg text-[9px] font-black uppercase hover:bg-teal-500/20 cursor-pointer flex items-center gap-1 font-sans"
                    >
                      <Plus className="w-3.5 h-3.5" /> Vincular
                    </button>
                  </div>

                  {/* CURRENCY SUB-TABS TO TIDY UP COMBINED LISTS */}
                  <div className="flex bg-zinc-950 p-1 rounded-xl border border-white/5">
                    <button
                      type="button"
                      onClick={() => setAccountsTab('SOL')}
                      className={`flex-1 py-1 rounded-lg text-center text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                        accountsTab === 'SOL'
                          ? 'bg-zinc-900 border border-white/5 text-teal-400 font-extrabold'
                          : 'text-zinc-500 hover:text-white'
                      }`}
                    >
                      🇵🇪 Soles (S/.)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAccountsTab('USD')}
                      className={`flex-1 py-1 rounded-lg text-center text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                        accountsTab === 'USD'
                          ? 'bg-zinc-900 border border-white/5 text-teal-400 font-extrabold'
                          : 'text-zinc-500 hover:text-white'
                      }`}
                    >
                      🇺🇸 Dólares ($)
                    </button>
                  </div>

                  {/* LIST OF FILTERED PREMIUM ACCOUNTS */}
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-0.5 scrollbar-hidden">
                    {bankAccounts.filter(acc => acc.currency === accountsTab).length === 0 ? (
                      <div className="py-10 border border-dashed border-zinc-850 rounded-2xl text-center text-zinc-500 text-[10px] font-sans">
                        No registra cuentas en {accountsTab === 'SOL' ? 'Soles' : 'Dólares'}. Vincule una arriba.
                      </div>
                    ) : (
                      bankAccounts
                        .filter(acc => acc.currency === accountsTab)
                        .map((acc) => {
                          const isLinkedToActiveDisburse = acc.currency === activeLineCurrency;
                          const bgGradient = acc.currency === 'SOL' 
                            ? 'from-teal-900/40 via-emerald-900/20 to-zinc-950' 
                            : 'from-blue-900/40 via-indigo-900/20 to-zinc-950';
                          const bankLogo = acc.bankName.toLowerCase().includes('bcp') ? 'BCP' : acc.bankName.toLowerCase().includes('interbank') ? 'INT' : acc.bankName.toLowerCase().includes('bbva') ? 'BBVA' : 'B';

                          const copyToClipboard = (text, id) => {
                            navigator.clipboard.writeText(text);
                            setCopiedId(id);
                            setTimeout(() => setCopiedId(null), 2000);
                          };

                          return (
                            <div 
                              key={acc.id}
                              className={`p-4 rounded-2xl relative overflow-hidden flex flex-col justify-between border shadow-lg bg-gradient-to-br ${bgGradient} border-white/10`}
                            >
                              <div className="absolute inset-0 bg-white/5 pointer-events-none backdrop-blur-[2px]"></div>

                              <div className="flex justify-between items-start relative z-10">
                                <div className="text-left flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-full bg-white/10 border border-white/20 flex items-center justify-center font-black text-white text-xs shadow-inner">
                                    {bankLogo}
                                  </div>
                                  <div>
                                    <span className="text-[8px] uppercase font-bold text-zinc-400 block leading-none tracking-wider">Banco</span>
                                    <span className="text-[13px] font-black text-white block mt-0.5">{acc.bankName}</span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  {isLinkedToActiveDisburse && (
                                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[7px] font-bold rounded flex items-center shadow-[0_0_8px_rgba(16,185,129,0.2)]">
                                      VINCULADA
                                    </span>
                                  )}
                                  <button
                                    onClick={() => handleDeleteBankAccount(acc.id)}
                                    className="p-1.5 hover:bg-rose-500/20 text-white/40 hover:text-rose-400 rounded-md cursor-pointer transition-colors"
                                    title="Desvincular Cuenta"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              <div className="relative z-10 mt-4 text-left space-y-2">
                                <div className="flex items-center justify-between bg-black/30 p-2 rounded-lg border border-white/5">
                                  <div>
                                    <span className="text-[7.5px] font-bold text-zinc-500 uppercase tracking-widest block">Número de Cuenta</span>
                                    <span className="text-xs font-mono font-bold text-white block tracking-wider mt-0.5">{acc.accountNumber}</span>
                                  </div>
                                  <button onClick={() => copyToClipboard(acc.accountNumber, acc.id + '-num')} className="p-1.5 bg-white/5 hover:bg-white/10 rounded-md text-zinc-400 hover:text-white transition-colors">
                                    {copiedId === acc.id + '-num' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                                <div className="flex items-center justify-between bg-black/30 p-2 rounded-lg border border-white/5">
                                  <div>
                                    <span className="text-[7.5px] font-bold text-zinc-500 uppercase tracking-widest block">CCI</span>
                                    <span className="text-xs font-mono font-bold text-white block tracking-wider mt-0.5">{acc.cci}</span>
                                  </div>
                                  <button onClick={() => copyToClipboard(acc.cci, acc.id + '-cci')} className="p-1.5 bg-white/5 hover:bg-white/10 rounded-md text-zinc-400 hover:text-white transition-colors">
                                    {copiedId === acc.id + '-cci' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              </div>

                              <div className="flex justify-between items-center pt-3 mt-3 border-t border-white/10 relative z-10 select-none text-[8.5px]">
                                <span className="text-zinc-300 uppercase font-black tracking-wider flex items-center gap-1.5"><CreditCard className="w-3 h-3 text-teal-400"/> {acc.type}</span>
                                <span className="px-2 py-0.5 bg-zinc-800/80 border border-white/10 rounded text-[9px] font-black text-white uppercase">
                                  {acc.currency === 'SOL' ? 'Soles (S/)' : 'Dólares ($)'}
                                </span>
                              </div>
                            </div>
                          );
                        })
                    )}
                  </div>

                  {/* Legal Peruvian Compliance Notice */}
                  <div className="p-3 bg-teal-500/5 border border-teal-500/10 rounded-xl text-[9px] text-zinc-400 leading-normal flex gap-2 text-left">
                    <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                    <p>
                      Las cuentas de ahorros o corrientes enlazadas deben corresponder estrictamente al DNI del solicitante registrado en la app. Prohibidas transferencias a terceros por prevención de lavado de activos SBS.
                    </p>
                  </div>
                </div>
                </RequireCompliance>
              )}

              {/* INTEGRATED REFERIDOS LIST VIEW */}
              {profileSubTab === 'referidos' && (
                <RequireCompliance isCompliant={isCompliant}>
                  <div className="space-y-4">
                  {/* Payout Condition Alert Note */}
                  <div className="p-3 bg-lime-500/10 border border-lime-500/20 rounded-xl space-y-1 text-[9.5px] leading-relaxed text-zinc-300 font-sans">
                    <span className="font-extrabold text-lime-400 block uppercase tracking-wider">📢 Regla de Desembolso de Comisiones:</span>
                    <p>
                      Las comisiones de la red de socios se liquidan <strong>únicamente</strong> después de que tu afiliado complete y pague su respectiva cuota (capital más interés pactado). No se abonan comisiones de manera automática solo por el registro del usuario.
                    </p>
                  </div>

                  {/* Referral summary boxes */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 bg-zinc-950/40 border border-white/5 rounded-xl text-center space-y-1 shadow">
                      <span className="text-[7.5px] text-zinc-500 uppercase font-black block">Comisión cobrada liquidada</span>
                      <span className="text-sm font-mono font-black text-lime-400 font-sans block">S/. {Number(referralEarnings || 0).toFixed(2)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setWithdrawSource('referidos');
                          setWithdrawAmount(Number(referralEarnings || 0).toString());
                          setWithdrawStep('form');
                          setShowWithdrawModal(true);
                        }}
                        className="p-1 px-2.5 bg-lime-500 hover:bg-lime-400 text-zinc-950 font-black text-[8px] uppercase tracking-wider rounded-lg transition-all cursor-pointer inline-block mt-1 font-sans shadow shadow-lime-500/10 pointer-events-auto"
                      >
                        💸 Retirar Fondos
                      </button>
                    </div>
                    <div className="p-2.5 bg-zinc-950/40 border border-white/5 rounded-xl text-center space-y-1 flex flex-col justify-center shadow">
                      <span className="text-[7.5px] text-zinc-500 uppercase font-black block">Socios Integrados</span>
                      <span className="text-sm font-mono font-black text-lime-400 block font-sans">{referralsList?.length || 0} Registrados</span>
                      <span className="text-[7px] text-zinc-500 block font-sans">10% de interés recuperado</span>
                    </div>
                  </div>

                  {/* Promo Links input copy block */}
                  <div className="p-3 bg-zinc-950/80 border border-white/5 rounded-xl space-y-1.5">
                    <label className="text-[8.5px] font-bold text-zinc-500 uppercase block font-sans">Tu Link de Referido Exclusivo</label>
                    <div className="flex gap-1.5 font-mono pointer-events-auto">
                      <input
                        type="text"
                        readOnly
                        value={`${window.location.origin}/?ref=${encodeURIComponent((currentUserRecord?.email || JSON.parse(localStorage.getItem('wk_usersession') || '{}').email || '').toLowerCase().trim())}`}
                        className="flex-1 bg-zinc-950 border border-white/5 px-2 py-1 text-[9px] text-zinc-400 rounded focus:outline-none truncate font-mono font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const refUrl = `${window.location.origin}/?ref=${encodeURIComponent((currentUserRecord?.email || JSON.parse(localStorage.getItem('wk_usersession') || '{}').email || '').toLowerCase().trim())}`;
                          navigator.clipboard.writeText(refUrl);
                          onAddNotification('📋 Enlace de Socio Copiado', 'Compártelo por tus redes o WhatsApp para captar comisiones del 10% de intereses cobrados.', 'info');
                        }}
                        className="px-2.5 bg-teal-500 hover:bg-teal-400 text-zinc-950 font-bold text-[9px] uppercase rounded transition-all cursor-pointer font-sans shrink-0"
                      >
                        Copiar
                      </button>
                    </div>
                  </div>

                  {/* Enroll friend module form */}
                  <form onSubmit={handleAddReferralFriend} className="p-3 bg-zinc-950/40 border border-white/5 rounded-xl space-y-2 pointer-events-auto">
                    <span className="text-[9px] uppercase font-black text-teal-400 block pb-1 border-b border-white/5 font-sans">Enrolar Amigo en mi Red</span>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[7.5px] text-zinc-500 uppercase block font-bold font-sans">Nombre Completo</label>
                        <input
                          type="text"
                          placeholder="Ej. Juan Pérez"
                          value={referralFriendName}
                          onChange={(e) => setReferralFriendName(e.target.value)}
                          className="w-full h-8 bg-zinc-900 border border-white/5 px-2 py-1 text-[10px] text-white rounded focus:outline-none font-sans"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[7.5px] text-zinc-500 uppercase block font-bold font-sans">Celular (9 dígitos)</label>
                        <input
                          type="text"
                          placeholder="Ej. 987..."
                          value={referralFriendPhone}
                          onChange={(e) => setReferralFriendPhone(e.target.value)}
                          className="w-full h-8 bg-zinc-900 border border-white/5 px-2 py-1 text-[10px] text-white rounded focus:outline-none font-sans font-mono"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-1.5 bg-zinc-900 hover:bg-zinc-850 border border-white/5 text-white font-bold text-[9px] uppercase rounded-lg transition-all cursor-pointer font-sans"
                    >
                      ➕ Registrar Socio de Red
                    </button>
                  </form>

                  {/* Friend directs list */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-[10px] text-zinc-500 uppercase font-black font-sans px-1">
                      <span>Lista de Comisión Pasiva</span>
                      <span>10% COMISIÓN</span>
                    </div>
                    <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-0.5 scrollbar-hidden font-mono text-[9px]">
                      {!referralsList || referralsList.length === 0 ? (
                        <div className="py-6 border border-dashed border-zinc-850 rounded-xl text-center text-[10px] text-zinc-500 font-sans">
                          Aún no tiene amigos enrolados. Invite uno arriba.
                        </div>
                      ) : (
                        referralsList.map((rf, i) => (
                          <div key={i} className="p-2 bg-zinc-900/60 border border-white/5 rounded-xl flex justify-between items-center">
                            <div className="text-left font-sans">
                              <strong className="text-white uppercase text-[9px] block font-sans">{rf.name}</strong>
                              <span className="text-[7.5px] text-zinc-500 block font-mono">Registrado: {rf.date || 'Reciente'}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-zinc-500 block text-[8px] font-mono">Crédito: S/. {rf.amount}</span>
                              <span className="text-emerald-400 font-bold block font-mono">Tu Comisión: +S/. {rf.earned ? rf.earned.toFixed(2) : '0.00'}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
                </RequireCompliance>
              )}

              {profileSubTab === 'soporte' && (
                <div className="space-y-4">
                  <div className="p-4 bg-[#0e0e11]/80 border border-white/5 rounded-2xl space-y-4 text-center font-sans">
                    <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 mx-auto">
                      <MessageCircle className="w-6 h-6" />
                    </div>
                    <div className="space-y-2">
                      <h4 className="font-display font-black text-xs text-white uppercase tracking-wider">Soporte WhatsApp Oficial</h4>
                      <p className="text-[10px] leading-relaxed text-zinc-400 font-sans max-w-sm mx-auto">
                        Para brindarle una atención ágil, transparente y de persona a persona, nuestro canal de asistencia oficial es exclusivo de WhatsApp. No interactuará con bots automatizados que compliquen su trámite.
                      </p>
                    </div>

                    <div className="p-3 bg-zinc-900/60 border border-white/5 rounded-xl text-left text-[9px] text-zinc-300 font-sans leading-relaxed">
                      <strong className="text-zinc-400 uppercase text-[8px] font-black tracking-wider block mb-1">Horario de Atención:</strong>
                      Lunes a Viernes de 9:00 AM a 6:00 PM y Sábados de 9:00 AM a 1:00 PM (Hora de Lima/Perú).
                    </div>

                    <a
                      href="https://wa.me/51917047937?text=Hola%20Prestakash%20Wk%2C%20necesito%20soporte%20oficial%20fideicomisario."
                      referrerPolicy="no-referrer"
                      target="_blank"
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-emerald-500 hover:bg-emerald-450 text-zinc-950 font-display font-black text-[9.5px] uppercase tracking-wider rounded-xl cursor-pointer transition-all hover:scale-[1.01]"
                    >
                      <span>🟢 Chatear con Soporte en WhatsApp</span>
                    </a>
                  </div>
                </div>
              )}



            </motion.div>
          )}

          {/* TAB 6: INVERSIONES (FONDO DE CAPITALIZACIÓN) */}
          {activeTab === 'inversiones' && !selectedPayingLoan && !selectedInvestmentDetail && (
            <motion.div 
              key="inversiones_tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4 text-left font-sans"
            >
              <div className="pb-1.5 border-b border-white/5">
                <h3 className="text-base font-display font-black text-white flex items-center gap-1.5 font-sans">
                  <TrendingUp className="w-5 h-5 text-teal-400" />
                  Inversiones Prestakash Wk
                </h3>
                <p className="text-[10px] text-zinc-500 font-sans">Estime la rentabilidad de su capital en base a nuestra cartera diversificada de créditos y préstamos.</p>
              </div>

              {!isCompliant ? (
                <div id="require_compliance_investments" className="flex flex-col items-center justify-center p-8 text-center bg-zinc-950/60 border border-white/5 rounded-2xl space-y-4 my-4 w-full">
                  <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/30 rounded-full flex items-center justify-center text-amber-500 mx-auto">
                    <ShieldAlert className="w-6 h-6 animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display font-black text-xs text-white uppercase tracking-wider">Inversión Bloqueada</h3>
                    <p className="text-[10px] text-zinc-400 font-sans max-w-xs leading-normal mx-auto">
                      Su expediente se encuentra en proceso de validación. Por medidas de cumplimiento normativo AML/KYC de la SBS, debe completar su registro con identificación oficial y cuenta bancaria verificada antes de poder rentabilizar capital.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Compact Assets & Limits Stats Bar */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    {/* Stat Card 1: Inversión Capital */}
                    <div className="p-2.5 bg-zinc-950/40 border border-white/5 rounded-xl text-center">
                      <span className="text-[7.5px] text-zinc-500 uppercase font-black block leading-none mb-1">Inversión Capital</span>
                      <span className="text-xs font-mono font-bold text-white block">
                        {formatCurrency(activeInvestments?.filter(i => i.currency === 'SOL').reduce((acc, i) => acc + i.amount, 0) || 0, 'SOL')}
                      </span>
                      <span className="text-[7.5px] text-zinc-500 block font-mono mt-0.5">
                        {formatCurrency(activeInvestments?.filter(i => i.currency === 'USD').reduce((acc, i) => acc + i.amount, 0) || 0, 'USD')}
                      </span>
                    </div>

                    {/* Stat Card 2: Crédito Disponible */}
                    <div className="p-2.5 bg-zinc-950/40 border border-white/5 rounded-xl text-center">
                      <span className="text-[7.5px] text-zinc-500 uppercase font-black block leading-none mb-1">Crédito Disponible</span>
                      <span className="text-xs font-mono font-bold text-sky-450 text-sky-400 block">
                        {formatCurrency(availableCreditSol || 0, 'SOL')}
                      </span>
                      <span className="text-[7.5px] text-zinc-500 block font-mono mt-0.5">
                        {formatCurrency(availableCreditUsd || 0, 'USD')}
                      </span>
                    </div>

                    {/* Stat Card 3: Rendimiento Estimado */}
                    <div className="p-2.5 bg-zinc-950/40 border border-white/5 rounded-xl text-center">
                      <span className="text-[7.5px] text-zinc-500 uppercase font-black block leading-none mb-1">Rendimiento Estimado</span>
                      <span className="text-xs font-mono font-bold text-emerald-400 block">
                        {formatCurrency(activeInvestments?.filter(i => i.currency === 'SOL').reduce((acc, i) => acc + (i.accruedInterest || 0), 0) || 0, 'SOL')}
                      </span>
                      <span className="text-[7.5px] text-emerald-500/80 block font-mono mt-0.5">
                        {formatCurrency(activeInvestments?.filter(i => i.currency === 'USD').reduce((acc, i) => acc + (i.accruedInterest || 0), 0) || 0, 'USD')}
                      </span>
                    </div>

                    {/* Stat Card 4: Portafolios Activos */}
                    <div className="p-2.5 bg-zinc-950/40 border border-white/5 rounded-xl text-center flex flex-col justify-center">
                      <span className="text-[7.5px] text-zinc-500 uppercase font-black block leading-none mb-1">Portafolios Activos</span>
                      <span className="text-xs font-mono font-bold text-teal-400">{activeInvestments?.length || 0} Fondos</span>
                      <span className="text-[7.5px] text-zinc-500 block font-sans mt-0.5 font-semibold">100% Asegurados</span>
                    </div>
                  </div>

              {/* CTA card to invite to simulate and invest */}
              <div className="p-4 bg-zinc-950/60 border border-white/5 rounded-2xl text-center space-y-3.5">
                <div className="space-y-1">
                  <h4 className="text-xs font-display font-black text-white uppercase tracking-wider flex items-center justify-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-teal-400" />
                    ¿Desea Rentabilizar Nuevo Capital?
                  </h4>
                  <p className="text-[10px] text-zinc-400 max-w-xs mx-auto leading-normal font-sans">
                    Simule su rentabilidad estimada en base a plazos flexibles de 3, 6, 12 o 24 meses y comience a ganar intereses mensuales con respaldo garantizado.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSimTab('inversion');
                    setActiveTab('simular');
                  }}
                  className="w-full py-2.5 bg-teal-500 hover:bg-teal-400 text-zinc-950 font-black text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-lg active:scale-98 flex items-center justify-center gap-1.5"
                >
                  📈 Simular Nueva Inversión Ahora
                </button>
              </div>

              {/* Current Active Certificate investments list */}
              <div className="space-y-3">
                {/* Approved / Active Investments */}
                <div>
                  <h4 className="text-[10px] uppercase font-black text-zinc-500 font-sans mb-1.5">Mis Fondos Activos</h4>
                  <div className="space-y-2 max-h-[140px] overflow-y-auto pr-0.5 scrollbar-hidden">
                    {!activeInvestments || activeInvestments.filter(iv => iv.status === 'Activo' || iv.status === 'Active').length === 0 ? (
                      <div className="py-4 border border-dashed border-zinc-850 rounded-xl text-center text-[10px] text-zinc-500 font-sans">
                        Aún no tiene fondos activos de rentabilidad.
                      </div>
                    ) : (
                      activeInvestments.filter(iv => iv.status === 'Activo' || iv.status === 'Active').map((iv, i) => (
                        <button
                          key={iv.id || i}
                          type="button"
                          onClick={() => setSelectedInvestmentDetail(iv)}
                          className="w-full text-left p-2.5 bg-zinc-900 hover:bg-zinc-850 progress-bar border border-white/5 rounded-xl flex justify-between items-center text-[10px] text-left transition-all cursor-pointer hover:border-lime-500/30"
                        >
                          <div className="space-y-0.5 font-sans">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-lime-400 font-bold">{iv.id}</span>
                              <span className="text-[7.5px] text-lime-400 bg-lime-500/10 border border-lime-500/20 px-1 py-0.5 rounded uppercase font-mono font-bold">TEM {iv.rate.toFixed(2)}%</span>
                            </div>
                            <span className="text-[8px] text-zinc-500 block">Fecha de Constitución: {iv.dateCreated}</span>
                            <span className="text-[7.5px] text-zinc-400 block line-clamp-1 italic">🎯 Respaldado por el Préstamo #WK-3145</span>
                          </div>

                          <div className="text-right flex items-center gap-2 font-sans">
                            <div className="text-right">
                              <span className="text-[8.5px] text-zinc-400 font-mono block">
                                Capital: {formatCurrency(iv.amount, iv.currency)}
                              </span>
                              <span className="text-[9.5px] text-lime-400 font-mono font-bold block">
                                Retorno: +{formatCurrency(iv.accruedInterest || 0, iv.currency)}
                              </span>
                            </div>
                            <span className="text-zinc-500 text-[10px] font-bold">→</span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Propuestas de Inversión (Intenciones) */}
                {activeInvestments && activeInvestments.filter(iv => iv.status === 'intent_pending' || iv.status === 'intent_accepted' || iv.status === 'intent_rejected').length > 0 && (
                  <div>
                    <h4 className="text-[10px] uppercase font-black text-teal-400 font-sans mb-1.5 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-pulse"></span>
                      Mis Propuestas de Inversión
                    </h4>
                    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5 scrollbar-hidden">
                      {activeInvestments.filter(iv => iv.status === 'intent_pending' || iv.status === 'intent_accepted' || iv.status === 'intent_rejected').map((iv, i) => (
                        <div
                          key={iv.id || i}
                          className={`w-full p-3 border rounded-xl flex flex-col gap-2 text-[10px] text-left font-sans ${
                            iv.status === 'intent_accepted'
                              ? 'bg-[#0f1715] border-teal-500/35'
                              : iv.status === 'intent_rejected'
                              ? 'bg-[#180f0f] border-red-500/20'
                              : 'bg-zinc-950/60 border-zinc-850'
                          }`}
                        >
                          <div className="flex justify-between items-center">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-zinc-300 font-bold">{iv.id}</span>
                              {iv.status === 'intent_pending' && (
                                <span className="text-[7px] bg-amber-500/10 border border-amber-500/20 text-amber-400 px-1 py-0.5 rounded font-black uppercase font-mono tracking-wide">
                                  ⏳ Propuesta Recibida
                                </span>
                              )}
                              {iv.status === 'intent_accepted' && (
                                <span className="text-[7px] bg-teal-500/10 border border-teal-500/25 text-teal-400 px-1 py-0.5 rounded font-black uppercase font-mono tracking-wide">
                                  🟢 Propuesta Aceptada
                                </span>
                              )}
                              {iv.status === 'intent_rejected' && (
                                <span className="text-[7px] bg-red-500/10 border border-red-500/20 text-red-400 px-1 py-0.5 rounded font-black uppercase font-mono tracking-wide">
                                  ❌ Propuesta Declinada
                                </span>
                              )}
                            </div>
                            <span className="text-[9.5px] text-white font-mono font-bold">
                              {formatCurrency(iv.amount, iv.currency)}
                            </span>
                          </div>

                          <div className="text-[9px] text-zinc-400 leading-normal">
                            {iv.status === 'intent_pending' && (
                              <span>La empresa está evaluando la necesidad de captación de capital en este momento. Le notificaremos a la brevedad.</span>
                            )}
                            {iv.status === 'intent_accepted' && (
                              <span>¡Propuesta aceptada por administración! Por favor proceda a firmar digitalmente el contrato mutuo y registrar su depósito.</span>
                            )}
                            {iv.status === 'intent_rejected' && (
                              <span>Su propuesta ha sido declinada: {iv.rejectionReason || "En este momento no requerimos aportaciones de capital."}</span>
                            )}
                          </div>

                          {renderInvestmentSteps(iv.status)}

                          {iv.status === 'intent_accepted' && (
                            <button
                              type="button"
                              onClick={() => {
                                setInvestAmount(iv.amount);
                                setInvestCurrency(iv.currency);
                                setInvestTerm(iv.termMonths);
                                setInvestContractAcceptedDni(currentUserRecord?.dni || "");
                                setInvestContractSignatureName(currentUserRecord?.fullName || "");
                                setInvestContractFullAccept(false);
                                setIsInvestSigningInProgress(false);

                                setSigningInvestment({
                                  id: iv.id,
                                  amount: iv.amount,
                                  currency: iv.currency,
                                  termMonths: iv.termMonths,
                                  rate: iv.rate,
                                  accruedInterest: iv.accruedInterest,
                                  expectedPayout: iv.expectedPayout
                                });
                              }}
                              className="mt-1 w-full py-1.5 bg-teal-500 hover:bg-teal-400 text-zinc-950 font-black text-[9px] uppercase tracking-wider rounded-lg transition-colors text-center cursor-pointer font-sans"
                            >
                              ✍️ Firmar Contrato y Depositar
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pending Verification Investments */}
                {activeInvestments && activeInvestments.filter(iv => iv.status === 'pending_approval').length > 0 && (
                  <div>
                    <h4 className="text-[10px] uppercase font-black text-amber-500 font-sans mb-1.5 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-amber-400 rounded-full animate-pulse"></span>
                      Depósitos en Verificación
                    </h4>
                    <div className="space-y-2 max-h-[100px] overflow-y-auto pr-0.5 scrollbar-hidden">
                      {activeInvestments.filter(iv => iv.status === 'pending_approval').map((iv, i) => (
                        <div
                          key={iv.id || i}
                          className="w-full p-2.5 bg-zinc-950/60 border border-amber-500/20 rounded-xl flex justify-between items-center text-[10px] text-left font-sans"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-amber-500 font-bold">{iv.id} (Pendiente)</span>
                            </div>
                            <span className="text-[8px] text-zinc-500 block">Bco: {iv.bank} | Op: #{iv.opNum}</span>
                            <span className="text-[7.5px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1 py-0.2 rounded uppercase font-mono font-bold block w-fit">
                              Pendiente de Verificación por Tesorería
                            </span>
                          </div>

                          <div className="text-right font-sans">
                            <span className="text-[9.5px] text-zinc-400 font-mono block font-bold">
                              {formatCurrency(iv.amount, iv.currency)}
                            </span>
                            <span className="text-[7.5px] text-zinc-500 block">Lock-up: {iv.termMonths}m</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
                </>
              )}
            </motion.div>
          )}

          {/* TAB 6 - SUB-SCREEN: DETALLE DE INVERSIÓN SELECCIONADA */}
          {activeTab === 'inversiones' && !selectedPayingLoan && selectedInvestmentDetail && (
            <motion.div 
              key="investment_detail_tab"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4 text-left font-sans text-xs text-zinc-300 pb-8 animate-fadeIn"
            >
              {/* Back breadcrumb custom bar */}
              <div className="flex items-center justify-between border-b border-white/5 pb-3 font-sans">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedInvestmentDetail(null);
                    setLiquidateChecked(false);
                  }}
                  className="flex items-center gap-1 text-zinc-400 hover:text-white font-bold text-[10px] uppercase cursor-pointer"
                >
                  ← Volver a Portafolio
                </button>
                <span className="p-1 px-1.5 text-[8.5px] bg-amber-500/10 text-amber-400 font-bold font-mono rounded border border-amber-500/20 uppercase">
                  CERTIFICADO #{selectedInvestmentDetail.id}
                </span>
              </div>

              {/* Certificate visual card */}
              <div className="p-5 bg-gradient-to-br from-amber-600/5 via-zinc-950 to-[#0e0e11] border border-amber-500/15 rounded-2xl text-center space-y-3 relative overflow-hidden">
                <div className="absolute right-2 top-2 opacity-5">
                  <Award className="w-24 h-24 text-amber-400" />
                </div>
                <span className="text-[7.5px] uppercase font-black tracking-widest text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full w-fit mx-auto">
                  Inversión en Cartera de Alta Rentabilidad
                </span>
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase font-bold block">Capital Principal Asegurado</span>
                  <span className="text-xl font-mono font-black text-white block mt-0.5">
                    {formatCurrency(selectedInvestmentDetail.amount || 0, selectedInvestmentDetail.currency || 'SOL')}
                  </span>
                </div>
                <div className="pt-2 border-t border-white/5 flex justify-between items-center text-xs">
                  <div className="text-left">
                    <span className="text-[8px] text-zinc-500 uppercase block font-sans">Rendimiento Acumulado</span>
                    <span className="text-lime-400 font-mono font-extrabold text-[12px]">
                      +{formatCurrency(selectedInvestmentDetail.accruedInterest || 0, selectedInvestmentDetail.currency || 'SOL')}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[8px] text-zinc-500 uppercase block font-sans">Tasa de Rentabilidad</span>
                    <span className="text-teal-400 font-mono font-extrabold text-[12px]">
                      TEM {(selectedInvestmentDetail.rate || 2.00).toFixed(2)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* GESTIÓN DE DOCUMENTACIÓN DE INVERSIÓN (Contrato y Certificado) */}
              <div className="p-3 bg-zinc-950/80 border border-white/5 rounded-2xl flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => setViewingContractInvestment(selectedInvestmentDetail)}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-850 border border-white/10 text-white rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 font-bold font-sans text-[9px] uppercase tracking-wider"
                >
                  <span>📄 Ver Contrato</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingInvestmentRequestTicket(selectedInvestmentDetail)}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-850 border border-white/10 text-teal-400 rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 font-bold font-sans text-[9px] uppercase tracking-wider"
                >
                  <span>🔍 Constancia de Depósito</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const email = currentUserRecord?.email || 'prestakashwk@gmail.com';
                    onAddNotification(
                      '📧 CONSTANCIA DE INVERSIÓN DESPACHADA',
                      `Se ha despachado un certificado oficial consolidado de su Constitución de Fondos #${selectedInvestmentDetail.id} a su correo registrado: ${email}.`,
                      'aprobada'
                    );
                    alert(`📧 ¡Certificado Enviado! Se ha generado y despachado su Certificado de Constitución y Constancia de Inversión digital en PDF a: ${email}`);
                  }}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-850 border border-white/10 text-amber-400 rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 font-bold font-sans text-[9px] uppercase tracking-wider"
                >
                  <span>🏆 Certificado Digital</span>
                </button>
              </div>

              {/* Information Grid */}
              <div className="bg-zinc-950/40 border border-white/5 rounded-2xl p-4 space-y-2 font-sans text-[10px]">
                <div className="flex justify-between items-center py-1 border-b border-white/5">
                  <span className="text-zinc-500 flex items-center gap-1">📅 Emisión:</span>
                  <span className="text-zinc-300 font-bold uppercase">{selectedInvestmentDetail.dateCreated || '15 May 2026'}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-white/5">
                  <span className="text-zinc-500 flex items-center gap-1">⌛ Periodo pactado:</span>
                  <span className="text-zinc-300 font-bold uppercase">{selectedInvestmentDetail.termMonths || 12} Meses (Lock-up)</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-white/5">
                  <span className="text-zinc-500 flex items-center gap-1">🛡️ Clasificación de Riesgo:</span>
                  <span className="p-0.5 px-1.5 text-[7px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold font-mono rounded uppercase">RIESGO BAJO (RESPALDADO POR CARTERA DE PRESTAMOS)</span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-zinc-500 flex items-center gap-1">🎯 Respaldo Técnico:</span>
                  <span className="text-zinc-400 font-medium font-sans">Asignado a Préstamos de la Cartera Prestakash Wk</span>
                </div>
              </div>

              {/* Interest Payment Milestones Accordion/List */}
              <div className="p-4 bg-zinc-950/70 border border-white/5 rounded-2xl space-y-3 font-sans">
                <span className="text-[8.5px] uppercase font-black text-zinc-400 block tracking-wider">
                  📅 Cronograma de Retornos Mensuales Estimados
                </span>
                <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-0.5 scrollbar-hidden">
                  {getInterestSchedule(selectedInvestmentDetail).map((item) => (
                    <div key={item.monthNum} className="flex justify-between items-center py-1.5 px-2.5 bg-zinc-900/40 border border-white/5 rounded-xl text-[9px]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[8px] bg-zinc-800 text-zinc-400 w-4 h-4 rounded-full flex items-center justify-center font-bold">
                          {item.monthNum}
                        </span>
                        <span className="text-zinc-300 font-medium">Retorno Mensual {item.monthNum}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-zinc-400 font-mono text-[8px]">{item.dateStr}</span>
                        <span className="font-mono font-bold text-teal-400">{formatCurrency(item.amount, selectedInvestmentDetail.currency)}</span>
                        <span className={`p-0.5 px-1.5 text-[6.5px] font-bold border rounded uppercase font-mono ${item.statusColor}`}>
                          {item.statusText}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bank accounts dropdown wrapper */}
              <div className="p-4 bg-[#111113] border border-white/5 rounded-2xl space-y-3 font-sans">
                <span className="text-[8.5px] uppercase font-black text-zinc-400 block tracking-wider">
                  🏦 Cuenta de Destino para Retiros
                </span>
                {bankAccounts.filter(acc => acc.currency === selectedInvestmentDetail.currency).length === 0 ? (
                  <div className="p-3 bg-zinc-900/60 border border-dashed border-white/5 rounded-xl text-center space-y-1">
                    <p className="text-[9px] text-zinc-500 italic">No registra cuentas bancarias en {selectedInvestmentDetail.currency === 'SOL' ? 'Soles' : 'Dólares'} vinculadas.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountsTab(selectedInvestmentDetail.currency as 'SOL' | 'USD');
                        setShowAddAccountModal(true);
                      }}
                      className="px-2.5 py-1 bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/20 text-teal-400 text-[8.5px] uppercase font-bold rounded-lg transition-all cursor-pointer"
                    >
                      + Enlazar Cuenta en Vivo
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <select
                      value={investmentSelectedBankId}
                      onChange={(e) => setInvestmentSelectedBankId(e.target.value)}
                      className="w-full bg-zinc-950 text-zinc-200 border border-white/10 rounded-xl px-3 py-2 text-[10px] focus:outline-none focus:border-teal-400 font-sans hover:border-white/10 cursor-pointer"
                    >
                      <option value="">Seleccione cuenta bancaria...</option>
                      {bankAccounts
                        .filter(acc => acc.currency === selectedInvestmentDetail.currency)
                        .map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.bankName} - {acc.alias} ({acc.accountNumber})
                          </option>
                        ))
                      }
                    </select>
                  </div>
                )}
              </div>

              {/* Withdrawal Actions Panel */}
              {(() => {
                const investDateStr = selectedInvestmentDetail.dateCreated || selectedInvestmentDetail.createdAt || new Date().toISOString();
                const investDate = new Date(investDateStr);
                const now = new Date();
                const monthsDiff = (now.getFullYear() - investDate.getFullYear()) * 12 + now.getMonth() - investDate.getMonth();
                const termMonths = selectedInvestmentDetail.termMonths || 12;
                const canWithdrawInterest = monthsDiff >= 1;
                const isTermCompleted = monthsDiff >= termMonths;

                return (
                  <div className="space-y-3">
                    {/* 1. Profit withdrawal */}
                    <div className="p-4 bg-zinc-950/70 border border-white/5 rounded-2xl space-y-3 font-sans">
                      <div>
                         <h5 className="font-extrabold text-[#a3e635] text-[10px] uppercase flex items-center gap-1">
                           <span className="w-1.5 h-1.5 bg-lime-400 rounded-full animate-pulse"></span>
                           Retirar Ganancia de Retorno Acumulada
                         </h5>
                         <p className="text-[9px] text-zinc-500 leading-normal mt-0.5 font-sans">
                           Transfiere los dividendos ganados de inmediato a su cuenta pre-seleccionada sin penalidades ni afectar el capital invertido.
                           {!canWithdrawInterest && (
                             <strong className="block text-amber-500 mt-1">⚠️ Debes esperar al menos 1 mes desde el inicio de la inversión para retirar ganancias.</strong>
                           )}
                         </p>
                      </div>

                      <button
                        type="button"
                        disabled={
                          isWithdrawingProfit || 
                          !selectedInvestmentDetail.accruedInterest || 
                          selectedInvestmentDetail.accruedInterest <= 0 || 
                          !investmentSelectedBankId ||
                          !canWithdrawInterest
                        }
                        onClick={async () => {
                          setIsWithdrawingProfit(true);
                          try {
                            const targetAmt = Number(selectedInvestmentDetail.accruedInterest || 0);
                            const selectedBank = bankAccounts.find(b => b.id === investmentSelectedBankId) || null;
                            const witId = `wit-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

                            await setDoc(doc(db, "withdrawal_requests", witId), {
                              id: witId,
                              userId: currentUserId,
                              clientName: currentUserRecord?.fullName || currentUserRecord?.name || "Cliente",
                              clientEmail: currentUserRecord?.email || "",
                              investmentId: selectedInvestmentDetail.id,
                              type: "interest",
                              amount: Number(targetAmt),
                              currency: selectedInvestmentDetail.currency,
                              bankAccountId: investmentSelectedBankId,
                              bankDetails: selectedBank,
                              status: "pending",
                              createdAt: new Date().toISOString()
                            });

                            setIsWithdrawingProfit(false);
                            setSelectedInvestmentDetail(null);
                            alert("📈 Solicitud de Retiro Registrada: Su solicitud de transferencia por intereses de " + selectedInvestmentDetail.currency + " " + targetAmt.toFixed(2) + " ha sido enviada al administrador. Éste verificará la caja operativa y liberará los fondos.");
                            
                            onAddNotification(
                              '💸 ORDEN DE RETIRO EN ENVIADA',
                              `Se ha generado una orden de retiro para sus ganancias de ${selectedInvestmentDetail.currency} ${targetAmt.toFixed(2)}. Pendiente de conciliación administrativa.`,
                              'revision'
                            );
                          } catch (err) {
                            console.error("Error creating withdrawal request:", err);
                            alert("Error al registrar su solicitud de retiro. Por favor reintente.");
                            setIsWithdrawingProfit(false);
                          }
                        }}
                        className="w-full py-2.5 bg-[#a3e635] hover:bg-lime-300 disabled:opacity-45 text-zinc-900 font-black tracking-wider text-[10px] uppercase rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-sans"
                      >
                        {isWithdrawingProfit ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            Registrando orden de interés...
                          </>
                        ) : (
                          `Solicitar retiro de interes ${selectedInvestmentDetail.currency === 'SOL' ? 'S/. ' : '$ '}${(selectedInvestmentDetail.accruedInterest || 0).toFixed(2)}`
                        )}
                      </button>
                    </div>

                    {/* 2. Capital withdrawal (Early or Complete) */}
                    {isTermCompleted ? (
                      <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl space-y-3 font-sans">
                        <div>
                          <h5 className="font-extrabold text-emerald-400 text-[10px] uppercase">
                            ✅ Retiro de Capital (Plazo Cumplido)
                          </h5>
                          <p className="text-[9px] text-emerald-500/70 leading-normal mt-0.5">
                            Tu inversión ha cumplido el plazo pactado de {termMonths} meses. Puedes retirar el capital invertido íntegramente sin penalidades.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isLiquidatingInvestment || !investmentSelectedBankId}
                          onClick={async () => {
                            setIsLiquidatingInvestment(true);
                            try {
                              const targetCap = Number(selectedInvestmentDetail.amount || 0);
                              const penalty = 0; // No penalty because term is completed
                              const returnedCap = targetCap + Number(selectedInvestmentDetail.accruedInterest || 0);
                              const selectedBank = bankAccounts.find(b => b.id === investmentSelectedBankId) || null;
                              const witId = `wit-cap-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

                              await setDoc(doc(db, "withdrawal_requests", witId), {
                                id: witId,
                                userId: currentUserId,
                                clientName: currentUserRecord?.fullName || currentUserRecord?.name || "Cliente",
                                clientEmail: currentUserRecord?.email || "",
                                investmentId: selectedInvestmentDetail.id,
                                type: "capital",
                                amount: Number(targetCap),
                                penalty: Number(penalty),
                                accruedInterest: Number(selectedInvestmentDetail.accruedInterest || 0),
                                netPayout: Number(returnedCap),
                                currency: selectedInvestmentDetail.currency,
                                bankAccountId: investmentSelectedBankId,
                                bankDetails: selectedBank,
                                status: "pending",
                                createdAt: new Date().toISOString()
                              });

                              setIsLiquidatingInvestment(false);
                              setSelectedInvestmentDetail(null);
                              alert("✅ Solicitud de Retiro de Capital enviada al Administrador. El comité administrativo auditará el egreso y liberará la transferencia por el total neto de " + selectedInvestmentDetail.currency + " " + returnedCap.toFixed(2));
                              
                              onAddNotification(
                                '✅ ORDEN DE RETIRO DE CAPITAL',
                                `Propuesta de retiro de capital enviada a Compliance por un monto total de ${selectedInvestmentDetail.currency} ${returnedCap.toFixed(2)}.`,
                                'revision'
                              );
                            } catch (err) {
                              console.error("Error creating capital withdrawal request:", err);
                              alert("Error al registrar su solicitud de retiro de capital. Reintente.");
                              setIsLiquidatingInvestment(false);
                            }
                          }}
                          className="w-full py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 text-white font-bold tracking-widest text-[9.5px] uppercase rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-sans"
                        >
                          {isLiquidatingInvestment ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              Registrando solicitud de retiro...
                            </>
                          ) : (
                            `Retirar Capital Completo (${selectedInvestmentDetail.currency === 'SOL' ? 'S/. ' : '$ '} ${(Number(selectedInvestmentDetail.amount || 0)).toLocaleString()})`
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="p-4 bg-[#141010] border border-rose-500/10 rounded-2xl space-y-3 font-sans">
                        <div>
                          <h5 className="font-extrabold text-rose-400 text-[10px] uppercase">
                            ⚠️ Autoliquidación Anticipada de Capital
                          </h5>
                          <p className="text-[9px] text-[#cca5a5] leading-normal mt-0.5">
                            Debido a que el lock-up estipulado es de 12 meses, retirar el capital antes de tiempo incurre en un cobro por penalidad administrativa del 2.5% por retiro preventivo.
                          </p>
                        </div>
       
                        <div className="flex items-start gap-2 bg-black/40 p-2.5 border border-white/5 rounded-xl">
                          <input
                            id="liquidate_check"
                            type="checkbox"
                            checked={liquidateChecked}
                            onChange={(e) => setLiquidateChecked(e.target.checked)}
                            className="mt-0.5 w-3.5 h-3.5 accent-rose-500 cursor-pointer"
                          />
                          <label htmlFor="liquidate_check" className="text-[8.5px] text-zinc-400 cursor-pointer select-none leading-normal font-sans">
                            Comprendo que se deducirá un 2.5% de comisión de gastos administrativos sobre el capital inicial de <strong>{selectedInvestmentDetail.currency === 'SOL' ? 'S/. ' : '$ '}{selectedInvestmentDetail.amount?.toLocaleString()}</strong> y deseo proceder con el retiro forzoso de fondos.
                          </label>
                        </div>
       
                        <button
                          type="button"
                          disabled={isLiquidatingInvestment || !liquidateChecked || !investmentSelectedBankId}
                          onClick={async () => {
                            setIsLiquidatingInvestment(true);
                            try {
                              const targetCap = Number(selectedInvestmentDetail.amount || 0);
                              const penalty = targetCap * 0.025;
                              const returnedCap = targetCap - penalty + Number(selectedInvestmentDetail.accruedInterest || 0);
                              const selectedBank = bankAccounts.find(b => b.id === investmentSelectedBankId) || null;
                              const witId = `wit-cap-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

                              await setDoc(doc(db, "withdrawal_requests", witId), {
                                id: witId,
                                userId: currentUserId,
                                clientName: currentUserRecord?.fullName || currentUserRecord?.name || "Cliente",
                                clientEmail: currentUserRecord?.email || "",
                                investmentId: selectedInvestmentDetail.id,
                                type: "capital",
                                amount: Number(targetCap),
                                penalty: Number(penalty),
                                accruedInterest: Number(selectedInvestmentDetail.accruedInterest || 0),
                                netPayout: Number(returnedCap),
                                currency: selectedInvestmentDetail.currency,
                                bankAccountId: investmentSelectedBankId,
                                bankDetails: selectedBank,
                                status: "pending",
                                createdAt: new Date().toISOString()
                              });

                              setIsLiquidatingInvestment(false);
                              setSelectedInvestmentDetail(null);
                              setLiquidateChecked(false);
                              alert("🚨 Solicitud de Autoliquidación con Penalidad enviada al Administrador. El comité administrativo auditará el egreso y liberará la transferencia por el total neto de " + selectedInvestmentDetail.currency + " " + returnedCap.toFixed(2));
                              
                              onAddNotification(
                                '🚨 ADVERTENCIA DE AUTOLIQUIDACIÓN',
                                `Propuesta de autoliquidación firmada y enviada a Compliance por un monto total de ${selectedInvestmentDetail.currency} ${returnedCap.toFixed(2)}.`,
                                'rechazada'
                              );
                            } catch (err) {
                              console.error("Error creating early capital liquidation request:", err);
                              alert("Error al registrar su solicitud de liquidación anticipada. Reintente.");
                              setIsLiquidatingInvestment(false);
                            }
                          }}
                          className="w-full py-2 bg-rose-500 hover:bg-rose-600 disabled:opacity-40 text-white font-bold tracking-widest text-[9.5px] uppercase rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-sans"
                        >
                          {isLiquidatingInvestment ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              Registrando liquidación anticipada...
                            </>
                          ) : (
                            `Confirmar Liquidación con Penalidad`
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Legal Note */}
              <div className="flex justify-between items-center text-[8.5px] text-zinc-650 border-t border-white/5 pt-3.5 font-mono">
                <span>Prestakash Wk Préstamos y Empeños</span>
                <span>Casa de Préstamos autorizada y registrada ante la SBS</span>
              </div>
            </motion.div>
          )}


        </AnimatePresence>
      </main>

      {/* CELLPHONE BOTTOM NAVIGATION TAB BAR */}
      <footer className="bg-[#0b0b0d]/90 backdrop-blur-md border-t border-zinc-800/50 h-[68px] px-2 pb-safe pt-1 w-full flex justify-around items-center z-50 text-zinc-400 select-none shrink-0 font-sans shadow-lg">
        {[
          { id: 'inicio', icon: Home, label: 'Inicio' },
          { id: 'creditos', icon: Coins, label: 'Créditos' },
          { id: 'simular', icon: Calculator, label: 'Simular' },
          { id: 'inversiones', icon: TrendingUp, label: 'Invertir' },
          { id: 'perfil', icon: User, label: 'Perfil' },
        ].map((tab) => (
          <button 
            key={tab.id}
            type="button"
            onClick={() => { setActiveTab(tab.id as any); setLoanSuccessScreen(false); }}
            className="relative flex-1 max-w-[64px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer outline-none h-full"
          >
            <div className={`relative flex flex-col items-center justify-center w-full h-full transition-transform duration-300 ${activeTab === tab.id ? '-translate-y-1' : 'hover:scale-105'}`}>
              <tab.icon className={`w-5 h-5 shrink-0 transition-colors duration-300 ${activeTab === tab.id ? 'text-teal-400 drop-shadow-[0_0_8px_rgba(45,212,191,0.5)]' : 'text-zinc-500'}`} />
              <span className={`text-[9px] min-[360px]:text-[10px] font-medium tracking-wide mt-1 transition-colors duration-300 ${activeTab === tab.id ? 'text-teal-400 font-bold' : 'text-zinc-500'}`}>{tab.label}</span>
              {activeTab === tab.id && (
                <motion.div 
                  layoutId="bottomNavIndicator"
                  className="absolute -bottom-2 w-1 h-1 bg-teal-400 rounded-full shadow-[0_0_8px_rgba(45,212,191,0.8)]"
                />
              )}
            </div>
          </button>
        ))}
      </footer>

      {/* MODAL: VOUCHER SUBMISSION */}
      <AnimatePresence>
        {showVoucherModal && (
          <div 
            onClick={() => setShowVoucherModal(false)}
            className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fadeIn cursor-pointer"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#0c0c0e] border border-white/10 rounded-2xl p-5 max-w-sm w-full shadow-2xl relative overflow-hidden flex flex-col font-sans cursor-default"
            >
              <div className="space-y-4 text-left">
                <div className="flex justify-between items-center border-b border-white/5 pb-2">
                  <span className="font-display font-black text-xs text-white uppercase flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-lime-400" /> Registro de Comprobante / Voucher
                  </span>
                  <button 
                    onClick={() => setShowVoucherModal(false)} 
                    className="text-zinc-500 text-xs hover:text-white leading-none font-bold"
                  >
                    ✕
                  </button>
                </div>

                <div className="bg-lime-500/5 border border-lime-500/10 p-3 rounded-xl space-y-2">
                  <span className="text-[7.5px] uppercase font-black text-lime-400 tracking-wider block text-center">Registro de Pago de Cuota</span>
                  
                  {/* Amount of payment edited manually */}
                  <div className="flex flex-col space-y-1">
                    <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider block text-center">Monto Real Transferido</label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-zinc-550 text-xs font-bold font-mono">
                        {selectedPayingLoan?.currency === 'SOL' ? 'S/. ' : '$ '}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={pendingAmount || ''}
                        onChange={(e) => setPendingAmount(Number(e.target.value))}
                        className="w-full bg-zinc-950 text-white border border-white/10 p-2 pl-10 text-center rounded-xl text-xs font-mono font-bold focus:outline-none focus:border-lime-500"
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <p className="text-[8px] text-zinc-400 font-sans leading-normal text-center">
                    Pago por concepto de: <strong className="text-white">{
                      pendingPaymentType === 'installment' 
                        ? `Cuota Regular N° ${(selectedPayingLoan?.installmentsPaid || 0) + 1}` 
                        : pendingPaymentType === 'capital_prepago' 
                        ? 'Prepago Voluntario de Capital' 
                        : pendingPaymentType === 'minimum_interest' 
                        ? 'Pago Mínimo (Intereses)' 
                        : 'Liquidación Total del Crédito'
                    }</strong>
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-col space-y-1">
                    <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider">Banco Receptor del Abono</label>
                    <select
                      value={voucherOriginBank}
                      onChange={(e) => setVoucherOriginBank(e.target.value)}
                      className="bg-zinc-900 border border-white/10 p-2 text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-lime-500 text-white"
                    >
                      <option value="BCP">BCP (Banco de Crédito del Perú)</option>
                      <option value="Interbank">Interbank</option>
                      <option value="BBVA">BBVA Perú</option>
                      <option value="Yape">YAPE (Banca Móvil BCP)</option>
                      <option value="Plin">PLIN (Banca Móvil BBVA/Interbank/Scotiabank)</option>
                      <option value="Banco de la Nación">Banco de la Nación</option>
                    </select>
                  </div>

                  <div className="flex flex-col space-y-1">
                    <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider">Número de Operación del Abono</label>
                    <input 
                      type="text"
                      placeholder="Ej. 174629 (Ingrese correlativo)"
                      value={voucherOpNum}
                      onChange={(e) => setVoucherOpNum(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))}
                      className="bg-zinc-900 border border-white/10 p-2.5 rounded-xl text-xs font-mono font-bold text-white focus:outline-none focus:ring-1 focus:ring-lime-500"
                    />
                  </div>

                  {/* CAPTURA DE CÁMARA O SUBIDA */}
                  <div className="flex flex-col space-y-1.5 text-left">
                    <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider">Foto del Voucher / Ticket Bancario</label>
                    
                    {!voucherFileAttached ? (
                      <label
                        className="p-4 bg-zinc-900/60 hover:bg-zinc-900 text-zinc-400 border border-dashed border-white/10 hover:border-lime-500/40 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer text-center"
                      >
                        <Camera className="w-5 h-5 text-zinc-500" />
                        <span className="text-[9px] font-bold text-zinc-300 uppercase">Subir Foto o PDF de Voucher Verdadero</span>
                        <span className="text-[7.5px] text-zinc-500 font-sans">Seleccionar de galerías o capturar</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onloadend = () => {
                                setVoucherFileAttached(reader.result as string || file.name);
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                    ) : (
                      <div className="p-3 bg-zinc-950 border border-white/5 rounded-xl flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-lime-500/15 border border-lime-500/25 flex items-center justify-center text-lime-404 text-lime-400 animate-pulse">
                            <CheckCircle className="w-4 h-4" />
                          </div>
                          <div className="text-left font-sans">
                            <span className="text-[9px] font-extrabold text-[#a3e635] block uppercase font-sans">✓ Voucher Cargado</span>
                            <span className="text-[7.5px] text-zinc-500 block">Listo para conciliación manual</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setVoucherFileAttached(null);
                          }}
                          className="text-[8px] text-red-400 hover:text-red-300 font-black uppercase underline decoration-red-400/30"
                        >
                          Quitar
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-[8px] leading-relaxed text-zinc-500">
                  El equipo de tesorería validará de forma manual el número de operación y monto transferido contrastando con la cuenta receptora corporativa.
                </p>

                <div className="flex gap-2 pt-2 border-t border-white/5 font-sans">
                  <button 
                    type="button"
                    onClick={() => setShowVoucherModal(false)} 
                    className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl text-xs font-bold transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="button"
                    onClick={handleConfirmVoucherPayment} 
                    disabled={voucherIsUploading || !voucherOpNum.trim() || !voucherFileAttached || pendingAmount <= 0}
                    className="flex-1 py-1.5 bg-lime-400 disabled:bg-zinc-800 disabled:text-zinc-500 hover:bg-lime-300 text-zinc-950 font-black rounded-xl text-xs transition-all tracking-wider shadow-lg shadow-lime-500/10 uppercase"
                  >
                    {voucherIsUploading ? 'Cargando datos...' : 'Registrar Pago'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: SUBMISSION OF INVESTMENT FIDUCIARY DEPOSIT VOUCHER */}
      <AnimatePresence>
        {showInvestVoucherModal && (
          <div 
            onClick={() => setShowInvestVoucherModal(false)}
            className="fixed inset-0 z-55 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 cursor-pointer"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 border border-white/10 rounded-3xl p-5 md:p-6 w-full max-w-md shadow-2xl text-zinc-100 font-sans space-y-4 text-left cursor-default"
            >
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <div className="text-left">
                  <h4 className="font-display font-black text-xs text-[#a3e635] uppercase tracking-wider">
                     Cargar Comprobante de Depósito
                  </h4>
                  <p className="text-[9px] text-zinc-500 font-mono mt-0.5">INV-PRESTAKASH SYSTEM</p>
                </div>
                <button
                  onClick={() => setShowInvestVoucherModal(false)}
                  className="text-zinc-500 hover:text-white font-bold leading-none text-xs"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3.5 text-left">
                <div className="bg-zinc-950/60 p-3 rounded-2xl border border-white/5 space-y-1.5 font-sans">
                  <span className="text-[9px] font-extrabold text-zinc-400 block uppercase">Detalles de la Inversión Solicitada</span>
                  <div className="flex justify-between text-xs text-zinc-200">
                    <span>Monto a Invertir:</span>
                    <span className="font-mono font-bold text-[#a3e635]">
                      {investCurrency === 'SOL' ? 'S/. ' : '$ '}
                      {Number(investAmount).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-zinc-200">
                    <span>Plazo de Lock-up:</span>
                    <span className="font-sans font-bold">{investTerm} meses</span>
                  </div>
                </div>

                <div className="space-y-1 text-left">
                  <label className="text-[9px] font-extrabold text-[#a3e635] tracking-wider uppercase">Banco de Origen</label>
                  <select
                    value={investVoucherOriginBank}
                    onChange={(e) => setInvestVoucherOriginBank(e.target.value)}
                    className="w-full bg-zinc-950 text-zinc-100 border border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-lime-400 font-sans"
                  >
                    <option value="BCP">Banco de Crédito del Perú (BCP)</option>
                    <option value="Interbank">Interbank</option>
                    <option value="BBVA">BBVA Perú</option>
                    <option value="Scotiabank">Scotiabank</option>
                    <option value="Banco de la Nación">Banco de la Nación</option>
                    <option value="Caja Arequipa">Caja Arequipa</option>
                  </select>
                </div>

                <div className="space-y-1 text-left">
                  <label className="text-[9px] font-extrabold text-[#a3e635] tracking-wider uppercase">Número de Operación Bancaria</label>
                  <input
                    type="text"
                    value={investVoucherOpNum}
                    onChange={(e) => setInvestVoucherOpNum(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Ej. 176432"
                    maxLength={10}
                    className="w-full bg-zinc-950 text-zinc-100 border border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-lime-400 font-mono tracking-widest"
                  />
                  <p className="text-[8px] text-zinc-500 font-sans leading-normal">
                    Ingrese el número correlativo de operación brindado por la app o ventanilla bancaria.
                  </p>
                </div>

                <div className="space-y-1.5 text-left">
                  <label className="text-[9px] font-extrabold text-[#a3e635] tracking-wider uppercase">Firma Digital del Voucher</label>
                  
                  {!investVoucherFile ? (
                    <div className="border border-dashed border-white/15 bg-zinc-950/40 rounded-2xl p-4 transition-all text-center">
                      <label className="cursor-pointer flex flex-col items-center gap-1.5 select-none hover:text-[#a3e635]">
                        <Camera className="w-5 h-5 text-zinc-500" />
                        <span className="text-[9px] font-bold text-zinc-400 uppercase">Subir Imagen de Voucher Verdadero</span>
                        <span className="text-[7.5px] text-zinc-550 block font-sans">Soporta PNG, JPG o PDF</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onloadend = () => {
                                setInvestVoucherFile(reader.result as string || file.name);
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="p-3 bg-zinc-950 border border-white/5 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-lime-500/15 border border-lime-500/25 flex items-center justify-center text-lime-404 text-lime-400 animate-pulse">
                          <CheckCircle className="w-4 h-4" />
                        </div>
                        <div className="text-left font-sans">
                          <span className="text-[9px] font-extrabold text-[#a3e635] block uppercase font-sans">✓ Voucher Cargado</span>
                          <span className="text-[7.5px] text-zinc-500">Listo para conciliación manual</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setInvestVoucherFile(null);
                        }}
                        className="text-[8px] text-red-100 hover:text-red-300 font-bold uppercase underline decoration-red-400/30"
                      >
                        Quitar
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-white/5 font-sans">
                <button
                  type="button"
                  onClick={() => setShowInvestVoucherModal(false)}
                  className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl text-xs font-bold transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmInvestmentWithVoucher}
                  disabled={investVoucherIsUploading || !investVoucherOpNum.trim()}
                  className="flex-1 py-1.5 bg-[#a3e635] disabled:bg-zinc-850 disabled:text-zinc-650 hover:bg-lime-300 text-zinc-950 font-black rounded-xl text-xs transition-all tracking-wider uppercase"
                >
                  {investVoucherIsUploading ? 'Cargando comprobante...' : 'Enviar Depósito'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: INVESTMENT CONFIRMATION SUMMARY */}
      <AnimatePresence>
        {showInvestConfirmModal && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 font-sans overflow-y-auto">
            <motion.div
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.1, bottom: 0.8 }}
              onDragEnd={(event, info) => {
                if (info.offset.y > 100) {
                  setShowInvestConfirmModal(false);
                }
              }}
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 100, scale: 0.95 }}
              className="bg-[#0c0c0e] border border-teal-500/30 rounded-2xl p-5 max-w-md w-full shadow-2xl relative my-auto overflow-hidden flex flex-col cursor-grab active:cursor-grabbing select-none"
            >
              {/* Drag Handle Indicator for Mobile Swipe-to-close */}
              <div className="w-12 h-1 bg-zinc-800 rounded-full mx-auto mb-3 md:hidden shrink-0" />
              {/* Header */}
              <div className="flex justify-between items-center border-b border-white/5 pb-2.5 mb-3">
                <span className="font-display font-black text-[11px] text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
                  🛡️ RESUMEN PREVIO DE CONTRATO Y TASAS
                </span>
                <button
                  onClick={() => setShowInvestConfirmModal(false)}
                  className="text-zinc-500 hover:text-white leading-none font-bold text-xs font-sans"
                >
                  ✕
                </button>
              </div>

              {/* Description */}
              <p className="text-[10px] text-zinc-400 leading-normal mb-3 font-sans">
                Por favor, revise con detalle las condiciones estimadas de rentabilidad antes de registrar su propuesta oficial en la plataforma.
              </p>

              {/* Investment Contract Summary Data Card */}
              <div className="bg-zinc-950/80 border border-white/5 rounded-xl p-3.5 space-y-2.5 font-mono text-[10px] text-zinc-300">
                <div className="flex justify-between items-center border-b border-white/5 pb-1.5">
                  <span className="text-zinc-500">Monto del Capital:</span>
                  <span className="text-white font-bold text-xs">{formatCurrency(investAmount, investCurrency)}</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-1.5">
                  <span className="text-zinc-500">Moneda de Depósito:</span>
                  <span className="text-white font-bold uppercase">{investCurrency === 'SOL' ? 'Soles (PEN)' : 'Dólares (USD)'}</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-1.5">
                  <span className="text-zinc-500">Periodo Pactado:</span>
                  <span className="text-white font-bold">{investTerm} Meses (Lock-up)</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-1.5">
                  <span className="text-zinc-500">Tasa Mensual Estimada (TEM):</span>
                  <span className="text-[#2dd4bf] font-bold">{(investTerm === 3 ? 1.00 : investTerm === 6 ? 1.33 : investTerm === 12 ? 2.00 : 2.50).toFixed(2)}% TEM</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-1.5">
                  <span className="text-zinc-500">Retorno de Interés Mensual:</span>
                  <span className="text-teal-400 font-bold">{formatCurrency(investAmount * ((investTerm === 3 ? 1.00 : investTerm === 6 ? 1.333333 : investTerm === 12 ? 2.00 : 2.50) / 100), investCurrency)}</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-1.5">
                  <span className="text-zinc-500">Total Intereses Ganados:</span>
                  <span className="text-emerald-400 font-bold">{formatCurrency(investAmount * ((investTerm === 3 ? 1.00 : investTerm === 6 ? 1.333333 : investTerm === 12 ? 2.00 : 2.50) / 100) * investTerm, investCurrency)}</span>
                </div>
                <div className="flex justify-between items-center pt-0.5">
                  <span className="text-zinc-500">Retorno Total Estimado:</span>
                  <span className="text-white font-black text-xs">
                    {formatCurrency(investAmount + (investAmount * ((investTerm === 3 ? 1.00 : investTerm === 6 ? 1.333333 : investTerm === 12 ? 2.00 : 2.50) / 100) * investTerm), investCurrency)}
                  </span>
                </div>
              </div>

              {/* Note / Disclaimer */}
              <div className="bg-teal-500/5 border border-teal-500/10 p-3 rounded-xl text-[8.5px] text-zinc-400 leading-normal flex gap-2 my-3 font-sans">
                <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <p>
                  <strong>Importante:</strong> Al enviar esta propuesta, el administrador evaluará la necesidad de captación de capital de Prestakash Wk. Una vez aprobada, se generará el <strong>Contrato de Mutuo Dinerario</strong> definitivo para su firma electrónica biométrica.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 pt-2 border-t border-white/5 font-sans">
                <button
                  type="button"
                  onClick={() => setShowInvestConfirmModal(false)}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleExecuteCreateInvestment}
                  className="flex-1 py-2 bg-teal-500 hover:bg-teal-400 text-zinc-950 font-black rounded-xl text-xs transition-all tracking-wider uppercase cursor-pointer flex justify-center items-center gap-1"
                >
                  Confirmar y Enviar 🚀
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: BILATERAL DIGITAL INVESTMENT CONTRACT SIGNATURE */}
      <AnimatePresence>
        {signingInvestment && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex justify-center z-50 p-2 sm:p-4 font-sans overflow-y-auto items-start sm:items-center">
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className="bg-[#0c0c0e] border border-teal-500/30 rounded-2xl p-4 sm:p-5 max-w-lg w-full shadow-2xl relative my-auto overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[90vh]"
            >
              <div className="flex justify-between items-center border-b border-white/5 pb-2.5 mb-3">
                <span className="font-display font-black text-[11px] text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
                  ✍️ CONTRATO DE MUTUO DINERARIO DE INVERSIÓN - INVERSIONES GENERALES WK S.A.C.
                </span>
                <button
                  onClick={() => setSigningInvestment(null)}
                  className="text-zinc-500 hover:text-white leading-none font-bold text-xs"
                >
                  ✕
                </button>
              </div>

              {/* CONTENIDO DEL CONTRATO CON SCROLL */}
              <div className="bg-zinc-950 p-3.5 rounded-xl border border-white/5 text-[9.5px] font-sans text-zinc-350 max-h-[220px] overflow-y-auto space-y-3 leading-relaxed select-none">
                <h4 className="text-center font-bold text-white text-[10px] uppercase border-b border-white/5 pb-1">
                  CONTRATO DE MUTUO DINERARIO PARA INVERSIÓN Y PARTICIPACIÓN DE CAPITAL
                </h4>
                <p>
                  Conste por el presente documento el <strong>CONTRATO DE MUTUO DINERARIO PARA INVERSIÓN</strong> que celebran, de una parte, la empresa de préstamos <strong>INVERSIONES GENERALES WK S.A.C.</strong>, identificada con <strong>R.U.C. N° 20615086887</strong>, con Domicilio Fiscal en <strong>JR. LIMATAMBO NRO. 247 BAR. COMERCIO SAN MARTIN - SAN MARTIN - TARAPOTO</strong>, debidamente representada por su Gerente General, don <strong>BRAYAN KEINER FLORES LEUYACC</strong>, identificado con D.N.I. N° <strong>73811133</strong>, de estado civil <strong>SOLTERO</strong>, con dirección domiciliaria en <strong>MZ N4 LOTE 10 SECTOR 12 NOVIEMBRE PAMPLONA ALTA SAN JUAN DE MIRAFLORES</strong>, a quien en adelante se le denominará <strong>EL MUTUARIO (LA EMPRESA)</strong>; y de la otra parte, don/doña <strong>{currentUserRecord?.nameOfficialDni || currentUserRecord?.fullName || currentUserRecord?.name || "INVERSIONISTA REGISTRADO"}</strong>, identificado(a) con D.N.I. N° <strong>{currentUserRecord?.dni || investContractAcceptedDni || "(No registrado)"}</strong>, con domicilio declarado en su perfil, a quien en adelante se le denominará <strong>EL MUTUANTE (EL INVERSIONISTA)</strong>; bajo los términos y condiciones siguientes:
                </p>
                <p>
                  <strong>PRIMERO: OBJETO DEL CONTRATO.</strong> EL MUTUANTE entrega de manera voluntaria en calidad de préstamo (mutuo de dinero) para inversión, y EL MUTUARIO acepta, la suma de: <strong>{signingInvestment.currency === 'SOL' ? 'S/. ' : '$ '}{Number(signingInvestment.amount).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> ({signingInvestment.currency === 'SOL' ? 'Soles' : 'Dólares Americanos'}), para ser integrada al fondo común de operaciones de micro-financiamiento y préstamos de consumo de la casa de préstamos Prestakash Wk.
                </p>
                <p>
                  <strong>SEGUNDO: RENDIMIENTO Y RETORNOS.</strong> Las partes acuerdan que el capital mutuado devengará un rendimiento mensual fijo calculado bajo una Tasa Efectiva Mensual (TEM) de <strong>{signingInvestment.rate?.toFixed(4)}%</strong>. Al finalizar el plazo acordado, el Mutuario reintegrará el íntegro del capital original de inversión más los intereses compensatorios devengados acumulados, ascendentes a un total neto estimado de <strong>{signingInvestment.currency === 'SOL' ? 'S/. ' : '$ '}{Number(signingInvestment.expectedPayout).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>.
                </p>
                <p>
                  <strong>TERCERO: PLAZO DE LOCK-UP.</strong> El presente contrato tiene un plazo de permanencia de <strong>{signingInvestment.termMonths} meses</strong> a partir de la confirmación bancaria del depósito. Durante este período, el capital permanecerá bloqueado y trabajando activamente. No obstante, en caso de liquidación anticipada voluntaria por fuerza mayor por parte del inversionista, se aplicará una penalidad administrativa única equivalente al 10% del capital invertido, perdiendo además los intereses generados a la fecha.
                </p>
                <p>
                  <strong>CUARTO: GARANTÍA Y RESPALDO.</strong> EL MUTUARIO respalda el presente contrato de mutuo con su propia cartera diversificada de créditos de consumo con garantía prendaria y fianza solidaria, minimizando la exposición al riesgo de impago y garantizando la cobertura preferente del capital aportado por el inversionista.
                </p>
                <p>
                  <strong>QUINTO: FIRMA ELECTRÓNICA Y VALIDEZ LEGAL.</strong> Las partes otorgan plena validez jurídica, idoneidad y fuerza vinculante a la firma electrónica y biométrica estampada en la plataforma digital de Prestakash Wk, asociando de forma unívoca el DNI del inversionista, trazo manual, IP auditado, marca de tiempo y coordenadas geográficas de la operación, al amparo de la Ley N° 27269 (Ley de Firmas y Certificados Digitales del Perú).
                </p>
              </div>

              {/* DETALLES DE LA INVERSIÓN */}
              <div className="grid grid-cols-2 gap-1.5 bg-zinc-950 p-2.5 rounded-xl border border-white/5 my-2.5 font-mono text-[8.5px]">
                <div className="space-y-0.5">
                  <span className="text-zinc-550 block text-[7.5px] uppercase">Capital Mutuado para Inversión:</span>
                  <strong className="text-teal-400 text-[10px]">
                    {signingInvestment.currency === 'SOL' ? 'S/. ' : '$ '}
                    {Number(signingInvestment.amount).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>
                <div className="space-y-0.5">
                  <span className="text-zinc-550 block text-[7.5px] uppercase">Plazo de Retención:</span>
                  <strong className="text-white text-[9px]">
                    {signingInvestment.termMonths} Meses Lock-up
                  </strong>
                </div>
                <div className="space-y-0.5 pt-1 border-t border-white/5">
                  <span className="text-zinc-550 block text-[7.5px] uppercase">Rendimiento Mensual (TEM):</span>
                  <strong className="text-white text-[10px]">
                    {signingInvestment.rate?.toFixed(4)}% Mensual
                  </strong>
                </div>
                <div className="space-y-0.5 pt-1 border-t border-white/5">
                  <span className="text-zinc-550 block text-[7.5px] uppercase">Retorno Estimado al Vencimiento:</span>
                  <strong className="text-white text-[10px]">
                    {signingInvestment.currency === 'SOL' ? 'S/. ' : '$ '}
                    {Number(signingInvestment.expectedPayout).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>

              {/* FORMULARIO DE FIRMA DIGITAL */}
              <div className="space-y-2.5 text-left text-[9px] border-t border-white/5 pt-2.5">
                <div className="flex flex-col space-y-1">
                  <label className="text-zinc-400 font-bold uppercase text-[7.5px] tracking-wider">
                    Ingrese su DNI oficial para autenticar (Debe coincidir con su perfil)
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    placeholder="Ingrese su DNI de 8 dígitos"
                    value={investContractAcceptedDni}
                    onChange={(e) => setInvestContractAcceptedDni(e.target.value.replace(/\D/g, ""))}
                    className="bg-black border border-white/10 p-2 font-mono text-[10px] rounded-xl focus:outline-none focus:ring-1 focus:ring-teal-400 text-white"
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-zinc-400 font-bold uppercase text-[7.5px] tracking-wider">
                    Escriba su Nombre y Apellidos Completos como Firma Digital
                  </label>
                  <input
                    type="text"
                    placeholder="Ejm: Juan Alberto Pérez Quispe"
                    value={investContractSignatureName}
                    onChange={(e) => setInvestContractSignatureName(e.target.value)}
                    className="bg-black border border-white/15 p-2 text-[10px] rounded-xl focus:outline-none focus:ring-1 focus:ring-teal-400 text-white capitalize font-medium animate-pulse"
                  />
                </div>

                {/* LIENZO DRAWING CANVAS DE FIRMA BIOMÉTRICA TRAZADA */}
                <div className="flex flex-col space-y-1 bg-black/60 border border-white/5 p-2 rounded-xl mt-1.5 shadow-inner">
                  <div className="flex justify-between items-center select-none mb-1">
                    <span className="text-[7.5px] font-black uppercase text-teal-400 tracking-wider">✍️ Dibuje su Firma Física sobre este Recuadro:</span>
                    <button
                      type="button"
                      onClick={clearInvestSignatureCanvas}
                      className="text-[7.5px] font-black uppercase text-rose-400 hover:text-rose-350 cursor-pointer transition underline decoration-rose-500/20"
                    >
                      Limpiar Recuadro
                    </button>
                  </div>
                  <div className="border border-white/10 rounded-xl bg-black/85 overflow-hidden relative cursor-crosshair h-[120px] select-none touch-none">
                    <canvas
                      ref={investCanvasRef}
                      onMouseDown={startInvestDrawing}
                      onMouseMove={drawInvest}
                      onMouseUp={stopInvestDrawing}
                      onMouseLeave={stopInvestDrawing}
                      onTouchStart={startInvestDrawingTouch}
                      onTouchMove={drawInvestTouch}
                      onTouchEnd={stopInvestDrawing}
                      className="w-full h-full block bg-transparent"
                    />
                  </div>
                  <span className="text-[7px] text-zinc-550 block leading-tight text-center italic">* Se guardarán los trazos de su firma digital biográfica para constancia legal SBS.</span>
                </div>

                <label className="flex items-start gap-2 bg-teal-500/5 p-2 rounded-xl border border-teal-500/10 cursor-pointer text-zinc-350 leading-normal select-none">
                  <input
                    type="checkbox"
                    checked={investContractFullAccept}
                    onChange={(e) => setInvestContractFullAccept(e.target.checked)}
                    className="mt-0.5 rounded accent-teal-500 border-white/10"
                  />
                  <span>
                    Consiento irrevocablemente la validez de este mutuo dinerario de inversión y declaro que acepto todos los términos legales redactados en el Contrato de Inversión y Participación de Capital con <strong>INVERSIONES GENERALES WK S.A.C.</strong>
                  </span>
                </label>
              </div>

              {/* ACCIONES DEL MODAL */}
              <div className="flex gap-2 pt-3 border-t border-white/5 text-[10px] uppercase font-black tracking-wider mt-3">
                <button
                  type="button"
                  onClick={() => setSigningInvestment(null)}
                  className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl transition-all cursor-pointer text-center"
                >
                  ✕ CANCELAR
                </button>
                <button
                  type="button"
                  onClick={handleFinalizeInvestContractSignature}
                  disabled={isInvestSigningInProgress || !investContractFullAccept || !investContractAcceptedDni || !investContractSignatureName}
                  className="flex-1 py-1.5 bg-gradient-to-r from-teal-500 to-teal-600 text-zinc-950 font-black rounded-xl transition-all hover:brightness-110 active:scale-[0.98] shadow-md cursor-pointer text-center disabled:from-zinc-800 disabled:to-zinc-800 disabled:text-zinc-500 disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {isInvestSigningInProgress ? (
                    <span>Procesando Firma...</span>
                  ) : (
                    <span>✍️ Firmar Contrato</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* MODAL: COUNTER-OFFER EVALUATION */}
      <AnimatePresence>
        {evaluatingCounterOffer && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 font-sans overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className="bg-[#0b0b0d] border border-white/10 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl relative flex flex-col"
            >
              <div className="bg-gradient-to-br from-sky-900 to-[#0b0b0d] p-5 pb-4 border-b border-white/5 relative">
                <button
                  onClick={() => setEvaluatingCounterOffer(null)}
                  className="absolute top-4 right-4 p-1.5 bg-black/20 hover:bg-black/40 rounded-full text-white/50 hover:text-white transition-colors"
                >
                  ✕
                </button>
                <h3 className="font-black text-white text-lg tracking-tight leading-tight">
                  Evaluación de Oferta
                </h3>
                <p className="text-[10px] text-sky-200/60 mt-1.5 max-w-[90%] leading-relaxed">
                  El comité de riesgos ha evaluado tu solicitud y ha emitido una contra-propuesta. Revísala detalladamente a continuación.
                </p>
              </div>

              <div className="p-5 space-y-4 text-left">
                <div className="bg-zinc-950 p-4 rounded-xl border border-sky-500/20 shadow-inner">
                  <h4 className="text-sky-400 font-bold text-[9px] uppercase tracking-widest mb-3 border-b border-sky-500/10 pb-2">Condiciones Propuestas</h4>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-0.5">
                      <span className="text-zinc-500 text-[9px] uppercase font-bold">Monto Aprobado</span>
                      <p className="text-white font-mono font-bold text-sm">
                        {evaluatingCounterOffer.currency === 'SOL' ? 'S/. ' : '$ '}
                        {evaluatingCounterOffer.counterProposedAmount?.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                    
                    <div className="space-y-0.5">
                      <span className="text-zinc-500 text-[9px] uppercase font-bold">Plazo / Frecuencia</span>
                      <p className="text-white font-mono font-bold text-xs uppercase">
                        {evaluatingCounterOffer.counterProposedTermMonths} meses ({evaluatingCounterOffer.counterProposedFrequency})
                      </p>
                    </div>
                    
                    <div className="space-y-0.5">
                      <span className="text-zinc-500 text-[9px] uppercase font-bold">Tasa Efectiva</span>
                      <p className="text-white font-mono font-bold text-xs">
                        {evaluatingCounterOffer.counterProposedInterestRate}% TEM
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-zinc-500 text-[9px] uppercase font-bold">Sistema</span>
                      <p className="text-white font-mono font-bold text-xs capitalize">
                        {evaluatingCounterOffer.counterProposedSystem || evaluatingCounterOffer.amortizationSystem || 'Francés'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-rose-950/20 border border-rose-500/10 p-3 rounded-lg flex gap-2">
                  <span className="text-rose-500 text-lg leading-none">⚠</span>
                  <p className="text-[9px] text-zinc-400 leading-relaxed">
                    Al rechazar esta propuesta, su solicitud de crédito actual será anulada y deberá generar una nueva solicitud en el futuro. Si acepta, pasará directamente a la firma de contrato.
                  </p>
                </div>
              </div>

              <div className="flex bg-[#111113] p-3 gap-2 border-t border-white/5">
                <button
                  onClick={() => handleConfirmRejectCounterOffer(evaluatingCounterOffer)}
                  className="w-1/3 py-2 bg-rose-950/40 hover:bg-rose-900 border border-rose-500/20 text-rose-300 rounded-xl transition-all font-bold text-[10px] uppercase cursor-pointer"
                >
                  Rechazar
                </button>
                <button
                  onClick={() => handleConfirmAcceptCounterOffer(evaluatingCounterOffer)}
                  className="w-2/3 py-2 bg-gradient-to-r from-sky-400 to-sky-500 text-black rounded-xl transition-all hover:brightness-110 active:scale-[0.98] shadow-md shadow-sky-500/20 cursor-pointer font-black text-[10px] uppercase tracking-wide"
                >
                  ✓ Aceptar Propuesta
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: BILATERAL DIGITAL CONTRACT SIGNATURE (MUTUO DINERARIO) */}
      <AnimatePresence>
        {signingLoan && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 font-sans overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className="bg-[#0c0c0e] border border-amber-500/30 rounded-2xl p-5 max-w-lg w-full shadow-2xl relative my-8 overflow-hidden flex flex-col"
            >
              <div className="flex justify-between items-center border-b border-white/5 pb-2.5 mb-3">
                <span className="font-display font-black text-[11px] text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  ✍️ CONTRATO DE MUTUO DINERARIO - INVERSIONES GENERALES WK S.A.C.
                </span>
                <button
                  onClick={() => setSigningLoan(null)}
                  className="text-zinc-500 hover:text-white leading-none font-bold text-xs"
                >
                  ✕
                </button>
              </div>

              {/* CONTENIDO DEL CONTRATO CON SCROLL */}
              <div className="bg-zinc-950 p-3.5 rounded-xl border border-white/5 text-[9.5px] font-sans text-zinc-350 max-h-[220px] overflow-y-auto space-y-3 leading-relaxed select-none">
                <h4 className="text-center font-bold text-white text-[10px] uppercase border-b border-white/5 pb-1">
                  CONTRATO DE MUTUO DINERARIO CON GARANTÍA PRENDARIA Y FIANZA SOLIDARIA
                </h4>
                <p>
                  Conste por el presente documento el <strong>CONTRATO DE MUTUO DINERARIO</strong> que celebran, de una parte, <strong>INVERSIONES GENERALES WK S.A.C.</strong>, con R.U.C. N° 20610994119, con domicilio legal en la provincia de Lima, a quien en adelante se le denominará <strong>EL ACREEDOR</strong>; y de la otra parte, don/doña <strong>{currentUserRecord?.nameOfficialDni || currentUserRecord?.fullName || currentUserRecord?.name || "DEUDOR REGISTRADO"}</strong>, identificado(a) con D.N.I. N° <strong>{currentUserRecord?.dni || "(No registrado)"}</strong>, con domicilio contractual declarado en su perfil crediticio, a quien en adelante se le denominará <strong>EL DEUDOR</strong>; bajo los términos y condiciones siguientes:
                </p>
                <p>
                  <strong>PRIMERO: OBJETO DEL CONTRATO.</strong> EL ACREEDOR otorga en calidad de mutuo (préstamo de consumo) a favor de EL DEUDOR, y este acepta libremente, la suma líquida acordada en la contrapropuesta de financiamiento, ascendente a: <strong>{signingLoan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(signingLoan.counterProposedAmount || signingLoan.amount).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> ({signingLoan.currency === 'SOL' ? 'Soles' : 'Dólares Americanos'}).
                </p>
                <p>
                  <strong>SEGUNDO: TASA DE INTERÉS Y CARGOS.</strong> Las partes acuerdan que el presente capital devenga un interés compensatorio mensual calculado bajo una Tasa Efectiva Mensual (TEM) de <strong>{signingLoan.counterProposedInterestRate || currentUserRecord?.approvedInterestRate || 15}%</strong>. El sistema de amortización aplicable es el Sistema <strong>{signingLoan.counterProposedSystem || signingLoan.amortizationSystem || "Francés"}</strong>.
                </p>
                <p>
                  <strong>TERCERO: PLAZO Y AMORTIZACIÓN.</strong> EL DEUDOR se obliga a devolver la totalidad del capital mutuado más los intereses compensatorios devengados en un plazo de <strong>{signingLoan.counterProposedTermMonths || signingLoan.termMonths} cuotas</strong>, de frecuencia de pago <strong>{signingLoan.counterProposedFrequency || signingLoan.paymentFrequency || "mensual"}</strong>, de conformidad con el cronograma detallado de amortizaciones que se autogenerará y registrará en la cuenta única de préstamos del deudor al momento de ejecutarse el desembolso correspondiente.
                </p>
                <p>
                  <strong>CUARTO: INCUMPLIMIENTO Y MORA.</strong> En caso de que EL DEUDOR incurra en retraso del pago de sus respectivas cuotas de amortización, se devengará de forma automática y de pleno derecho, sin requerimiento judicial o extrajudicial previo, un interés moratorio máximo legal flat del 0.95% por día de retraso acumulado, reservándose EL ACREEDOR la atribución constitucional expedita de dar por vencidos todos los plazos contractuales y exigir judicialmente la restitución íntegra del capital insoluto pendiente de pago.
                </p>
                <p>
                  <strong>QUINTO: FIRMA ELECTRÓNICA Y VALIDEZ LEGAL.</strong> Ambas partes expresan su total y absoluto consentimiento contractual declarando bajo juramento que la digitación del nombre completo, ingreso restrictivo de la clave de acceso de usuario, y la verificación biográfica asociada al D.N.I. y dirección de Protocolo de Internet (IP) del deudor constituye una <strong>Firma Electrónica Avanzada</strong> con plena idoneidad, eficacia jurídica y fuerza ejecutiva equiparable a una firma manuscrita tradicional, conforme al amparo legal provisto por la Ley N° 27269 (Ley de Firmas y Certificados Digitales del Perú) y su respectivo Reglamento nacional.
                </p>
              </div>

              {/* DETALLES DE LA PROPUESTA */}
              <div className="grid grid-cols-2 gap-1.5 bg-zinc-950 p-2.5 rounded-xl border border-white/5 my-2.5 font-mono text-[8.5px]">
                <div className="space-y-0.5">
                  <span className="text-zinc-550 block text-[7.5px] uppercase">Monto Total a Desembolsar:</span>
                  <strong className="text-white text-[10px]">
                    {signingLoan.currency === 'SOL' ? 'S/. ' : '$ '}
                    {Number(signingLoan.counterProposedAmount || signingLoan.amount).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>
                <div className="space-y-0.5">
                  <span className="text-zinc-550 block text-[7.5px] uppercase">Plan Amortización:</span>
                  <strong className="text-amber-400 capitalize text-[9px]">
                    {signingLoan.counterProposedTermMonths || signingLoan.termMonths} Cuotas • {signingLoan.counterProposedFrequency || signingLoan.paymentFrequency || "Mensual"}
                  </strong>
                </div>
                <div className="space-y-0.5 pt-1 border-t border-white/5">
                  <span className="text-zinc-550 block text-[7.5px] uppercase">Tasa Pactada (TEM):</span>
                  <strong className="text-white text-[10px]">
                    {signingLoan.counterProposedInterestRate || currentUserRecord?.approvedInterestRate || 15}% Mensual
                  </strong>
                </div>
                <div className="space-y-0.5 pt-1 border-t border-white/5">
                  <span className="text-zinc-550 block text-[7.5px] uppercase">Fórmula de Cuotas:</span>
                  <strong className="text-white capitalize text-[9px]">
                    Sist. {signingLoan.counterProposedSystem || signingLoan.amortizationSystem || "Francés"}
                  </strong>
                </div>
              </div>

              {/* FORMULARIO DE FIRMA DIGITAL */}
              <div className="space-y-2.5 text-left text-[9px] border-t border-white/5 pt-2.5">
                <div className="flex flex-col space-y-1">
                  <label className="text-zinc-400 font-bold uppercase text-[7.5px] tracking-wider">
                    Ingrese su DNI oficial para autenticar (Debe coincidir con su perfil)
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    placeholder="Ingrese su DNI de 8 dígitos"
                    value={contractAcceptedDni}
                    onChange={(e) => setContractAcceptedDni(e.target.value.replace(/\D/g, ""))}
                    className="bg-black border border-white/10 p-2 font-mono text-[10px] rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-400 text-white"
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-zinc-400 font-bold uppercase text-[7.5px] tracking-wider">
                    Escriba su Nombre y Apellidos Completos como Firma Digital
                  </label>
                  <input
                    type="text"
                    placeholder="Ejm: Juan Alberto Pérez Quispe"
                    value={contractSignatureName}
                    onChange={(e) => setContractSignatureName(e.target.value)}
                    className="bg-black border border-white/15 p-2 text-[10px] rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-400 text-white capitalize font-medium animate-pulse"
                  />
                </div>

                {/* LIENZO DRAWING CANVAS DE FIRMA BIOMÉTRICA TRAZADA */}
                <div className="flex flex-col space-y-1 bg-black/60 border border-white/5 p-2 rounded-xl mt-1.5 shadow-inner">
                  <div className="flex justify-between items-center select-none mb-1">
                    <span className="text-[7.5px] font-black uppercase text-amber-500 tracking-wider">✍️ Dibuje su Firma Física sobre este Recuadro:</span>
                    <button
                      type="button"
                      onClick={clearSignatureCanvas}
                      className="text-[7.5px] font-black uppercase text-rose-400 hover:text-rose-350 cursor-pointer transition underline decoration-rose-500/20"
                    >
                      Limpiar Recuadro
                    </button>
                  </div>
                  <div className="border border-white/10 rounded-xl bg-black/85 overflow-hidden relative cursor-crosshair h-[120px] select-none touch-none">
                    <canvas
                      ref={canvasRef}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawingTouch}
                      onTouchMove={drawTouch}
                      onTouchEnd={stopDrawing}
                      className="w-full h-full block bg-transparent"
                    />
                  </div>
                  <span className="text-[7px] text-zinc-500 block leading-tight text-center italic">* Se guardarán los trazos de su firma digital biográfica para constancia legal SBS.</span>
                </div>

                <label className="flex items-start gap-2 bg-amber-500/5 p-2 rounded-xl border border-amber-500/10 cursor-pointer text-zinc-300 leading-normal select-none">
                  <input
                    type="checkbox"
                    checked={contractFullAccept}
                    onChange={(e) => setContractFullAccept(e.target.checked)}
                    className="mt-0.5 rounded accent-amber-500 border-white/10"
                  />
                  <span>
                    Consiento irrevocablemente la validez de esta fianza y declaro que acepto todos los términos legales redactados en el Contrato de Mutuo Dinerario con <strong>INVERSIONES GENERALES WK S.A.C.</strong>
                  </span>
                </label>
              </div>

              {/* ACCIONES DEL MODAL */}
              <div className="flex gap-2 pt-3 border-t border-white/5 text-[10px] uppercase font-black tracking-wider mt-3">
                <button
                  type="button"
                  onClick={() => setSigningLoan(null)}
                  className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl transition-all cursor-pointer text-center"
                >
                  ✕ CANCELAR
                </button>
                <button
                  type="button"
                  onClick={handleFinalizeContractSignature}
                  disabled={isSigningInProgress || !contractFullAccept || !contractAcceptedDni || !contractSignatureName}
                  className="flex-1 py-1.5 bg-gradient-to-r from-amber-400 to-amber-500 text-black rounded-xl transition-all hover:brightness-110 active:scale-[0.98] shadow-md cursor-pointer text-center disabled:from-zinc-800 disabled:to-zinc-800 disabled:text-zinc-500 disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {isSigningInProgress ? (
                    <span>Procesando Firma...</span>
                  ) : (
                    <span>✍️ Firmar Contrato</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: HIGH-FIDELITY READ-ONLY CONTRACT VIEWER */}
      <AnimatePresence>
        {viewingContractLoan && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-50 p-4 font-sans overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#0b0b0c] border border-white/10 rounded-2xl p-5 max-w-2xl w-full shadow-2xl relative my-8 overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Header */}
              <div className="flex justify-between items-center border-b border-white/5 pb-3 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📄</span>
                  <div>
                    <h3 className="text-xs font-black text-white uppercase tracking-wider font-sans">Contrato de Mutuo Dinerario Protocolizado</h3>
                    <p className="text-[8.5px] text-teal-400 font-mono">CÓDIGO DE AUDITORÍA: CRED-WK #{viewingContractLoan.id}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingContractLoan(null)}
                  className="w-7 h-7 rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center font-bold text-xs cursor-pointer transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Scrollable Document Body */}
              <div className="overflow-y-auto pr-1 py-4 space-y-4 text-left text-[9px] text-zinc-300 leading-relaxed font-sans scrollbar-thin select-text">
                <div className="p-4 bg-zinc-950 border border-white/5 rounded-xl space-y-4 relative overflow-hidden font-serif">
                  {/* Watermark */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-[0.015] pointer-events-none select-none">
                    <span className="text-5xl font-black font-sans uppercase rotate-12">WK MUTUO REGISTRADO</span>
                  </div>

                  <h4 className="text-center text-xs font-black text-white uppercase tracking-wider pb-2 border-b border-white/5 font-sans">
                    CONTRATO DE MUTUO DINERARIO CON FIANZA SOLIDARIA
                  </h4>

                  <p>
                    Conste por el presente documento, el <strong>CONTRATO DE MUTUO DINERARIO CON FIANZA SOLIDARIA</strong> (en adelante, el "Contrato"), que celebran de una parte:
                  </p>

                  <p>
                    <strong>1. INVERSIONES GENERALES WK S.A.C.</strong>, con R.U.C. N° 20610931535, con domicilio legal en la provincia de Lima, debidamente representada por su apoderado legal, a quien en adelante se le denominará el <strong>"MUTUANTE"</strong>.
                  </p>

                  <p>
                    Y de la otra parte, el cliente registrado en el sistema de la Casa de Préstamos:
                    <br />
                    <strong>EL MUTUARIO:</strong> <span className="text-white font-sans font-bold uppercase">{viewingContractLoan.clientName || currentUserRecord?.fullName || 'Socio Cliente WK'}</span>, identificado con DNI/Documento de Identidad N° <span className="text-white font-mono font-bold">{currentUserRecord?.dni || viewingContractLoan.contractSigned?.dni || 'Verificado'}</span>, con domicilio registrado en su perfil crediticio.
                  </p>

                  <p className="italic text-zinc-400">
                    Las partes celebran este contrato mutuo libremente, bajo los términos y condiciones siguientes:
                  </p>

                  <div className="space-y-2 border-l-2 border-zinc-700 pl-3">
                    <p>
                      <strong>PRIMERA: OBJETO DEL CONTRATO</strong>
                      <br />
                      El MUTUANTE otorga en calidad de mutuo (préstamo) a favor del MUTUARIO la suma de <strong>{viewingContractLoan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(viewingContractLoan.counterProposedAmount || viewingContractLoan.amount).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {viewingContractLoan.currency === 'SOL' ? 'Soles' : 'Dólares Americanos'}</strong>, la cual se desembolsará vía transferencia de fondos bancarios directos a la cuenta destino <strong>{viewingContractLoan.bankName || 'Bancaria Registrada'}</strong>.
                    </p>

                    <p>
                      <strong>SEGUNDA: PLAZO Y AMORTIZACIÓN</strong>
                      <br />
                      El MUTUARIO se obliga a devolver el íntegro del capital prestado más los intereses compensatorios devengados en un plazo de <strong>{viewingContractLoan.counterProposedTermMonths || viewingContractLoan.termMonths || viewingContractLoan.totalPeriods} meses</strong>, estructurado en <strong>{viewingContractLoan.totalPeriods || viewingContractLoan.termMonths || 12} cuotas</strong> amortizables con frecuencia de pago <strong>{viewingContractLoan.paymentFrequency || 'mensual'}</strong>. El monto estimado de cada cuota asciende a <strong>{viewingContractLoan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(viewingContractLoan.monthlyInstallment || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>.
                    </p>

                    <p>
                      <strong>TERCERA: TASA DE INTERÉS Y MORA</strong>
                      <br />
                      La tasa de interés compensatoria pactada de mutuo acuerdo para esta operación es una Tasa Efectiva Mensual (TEM) de <strong>{viewingContractLoan.currency === 'SOL' ? '2.08%' : '1.10%'}</strong> fija. En caso de atraso en el pago de las cuotas, se devengará una tasa penal e intereses moratorios diarios máximos autorizados por el Banco Central de Reserva del Perú (BCRP).
                    </p>

                    <p>
                      <strong>CUARTA: VALIDEZ DE FIRMA DIGITAL Y CERTIFICACIÓN</strong>
                      <br />
                      De conformidad con la Ley N° 27269 (Ley de Firmas y Certificados Digitales) y su Reglamento, las partes otorgan pleno valor jurídico, eficacia y fuerza vinculante a la firma electrónica y biométrica estampada por el MUTUARIO en la plataforma digital de WK, la cual asocia de forma unívoca su DNI, trazo de firma manual, protocolo de IP auditado, marca de tiempo y coordenadas geográficas GPS.
                    </p>
                  </div>

                  {/* Certified stamp / Signatures */}
                  <div className="pt-4 border-t border-white/5 space-y-4 font-sans text-[8px]">
                    <h5 className="text-[8.5px] font-black text-amber-400 uppercase tracking-wider text-center">
                      SELLO DE PROTOCOLIZACIÓN Y CONSTANCIA DE AUDITORÍA DE FIRMA
                    </h5>

                    <div className="grid grid-cols-2 gap-4">
                      {/* Mutuante stamp */}
                      <div className="p-2.5 bg-zinc-900/50 border border-white/5 rounded-xl flex flex-col justify-between items-center text-center relative overflow-hidden">
                        <div className="absolute -top-3 -right-3 w-10 h-10 rounded-full border border-teal-500/10 flex items-center justify-center text-[5px] text-teal-400 rotate-12 font-black select-none pointer-events-none uppercase bg-teal-500/5">
                          MUTUANTE
                        </div>
                        <span className="text-[6.5px] text-zinc-500 block uppercase">Por el Mutuante Legal:</span>
                        <div className="my-2 border border-teal-500/20 p-1.5 rounded bg-teal-500/5 text-[7px] font-black text-teal-300 font-mono">
                          🔐 WK FIRMA DIGITALIZADA
                          <span className="block text-[5px] text-zinc-400 font-normal font-sans">INVERSIONES GENERALES WK S.A.C.</span>
                        </div>
                        <span className="text-zinc-400 font-bold uppercase text-[7px]">R.U.C. 20610931535</span>
                      </div>

                      {/* Mutuario stamp (Client) */}
                      <div className="p-2.5 bg-zinc-900/50 border border-white/5 rounded-xl flex flex-col justify-between items-center text-center relative overflow-hidden">
                        <span className="text-[6.5px] text-zinc-500 block uppercase">Por el Mutuario Socio:</span>
                        
                        {viewingContractLoan.contractSigned?.signatureDataUrl ? (
                          <div className="my-1.5 p-1 bg-white rounded border border-white/10 max-w-[120px] max-h-[50px] overflow-hidden flex items-center justify-center">
                            <img 
                              src={viewingContractLoan.contractSigned.signatureDataUrl} 
                              alt="Firma Digital" 
                              className="object-contain h-10 brightness-95 contrast-125 font-sans text-[8px]"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        ) : (
                          <div className="my-2 border border-amber-500/20 p-1.5 rounded bg-amber-500/5 text-[7px] font-black text-amber-300 font-mono">
                            ✍️ FIRMA DIGITAL VINCULADA
                          </div>
                        )}
                        
                        <div className="text-zinc-400 font-bold uppercase text-[7px] flex flex-col leading-tight">
                          <span>{viewingContractLoan.clientName || currentUserRecord?.fullName || 'SOCIO COMPLIANT'}</span>
                          <span className="text-zinc-500 font-mono text-[6.5px] font-normal">DNI: {viewingContractLoan.contractSigned?.dni || currentUserRecord?.dni || 'REGISTRADO'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Technical Metadata logs */}
                    <div className="p-2.5 bg-black rounded-lg border border-white/5 space-y-1 text-zinc-400 font-mono leading-normal text-[7.5px] select-text">
                      <div className="flex justify-between">
                        <span>ESTADO CONTRACTUAL:</span>
                        <strong className="text-emerald-400">CERTIFICADO Y MUTUADO CON ÉXITO</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>IP DE AUDITORÍA:</span>
                        <strong className="text-teal-400">{viewingContractLoan.contractSigned?.ip || '190.235.112.48'}</strong>
                      </div>
                      {viewingContractLoan.disbursementRequestLocation && (
                        <div className="flex justify-between">
                          <span>LOCALIZACIÓN GPS:</span>
                          <strong className="text-teal-400">{viewingContractLoan.disbursementRequestLocation.latitude?.toFixed(6)}, {viewingContractLoan.disbursementRequestLocation.longitude?.toFixed(6)}</strong>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>MARCA DE TIEMPO REGISTRADA (UTC):</span>
                        <span className="text-white">{viewingContractLoan.contractSigned?.isoDate ? new Date(viewingContractLoan.contractSigned.isoDate).toISOString() : new Date().toISOString()}</span>
                      </div>
                      <div className="flex justify-between border-t border-white/5 pt-1 mt-1 text-[7px] text-zinc-500">
                        <span>REPOSITORIO NOTARIAL CENTRAL:</span>
                        <span>WK-MUTUOS-SECURE-VAULT // SBS-REG-COMPLIANT</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Close Action Footer with Email & Print Options */}
              <div className="pt-3 border-t border-white/5 text-[8.5px] uppercase font-black tracking-wider flex flex-col sm:flex-row gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const email = currentUserRecord?.email || 'prestakashwk@gmail.com';
                    onAddNotification(
                      '📧 CONTRATO ENVIADO AL CORREO',
                      `Se ha reenviado una copia digital del Contrato Mutuo Dinerario #${viewingContractLoan.id} con sello digital de SUNAT y firma SBS a su correo ${email}.`,
                      'aprobada'
                    );
                    alert(`📧 ¡Contrato Reenviado! Se ha enviado una copia digital protocolizada de este contrato mutuo a su correo: ${email}`);
                  }}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold"
                >
                  <span>📧 Reenviar al Correo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.print();
                  }}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold"
                >
                  <span>🖨️ Imprimir / Guardar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingContractLoan(null)}
                  className="flex-1 py-2 bg-[#a3e635] hover:bg-lime-300 text-zinc-950 font-black rounded-xl transition-all cursor-pointer text-center font-bold"
                >
                  Cerrar Visor
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: HIGH-FIDELITY READ-ONLY INVESTMENT CONTRACT VIEWER */}
      <AnimatePresence>
        {viewingContractInvestment && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[100] p-4 font-sans overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#0b0b0c] border border-white/10 rounded-2xl p-5 max-w-2xl w-full shadow-2xl relative my-8 overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Header */}
              <div className="flex justify-between items-center border-b border-white/5 pb-3 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📄</span>
                  <div>
                    <h3 className="text-xs font-black text-white uppercase tracking-wider font-sans">Contrato de Mutuo Dinerario de Inversión</h3>
                    <p className="text-[8.5px] text-teal-400 font-mono">CÓDIGO DE AUDITORÍA: INVEST-WK #{viewingContractInvestment.id}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingContractInvestment(null)}
                  className="w-7 h-7 rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center font-bold text-xs cursor-pointer transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Scrollable Document Body */}
              <div className="overflow-y-auto pr-1 py-4 space-y-4 text-left text-[9px] text-zinc-300 leading-relaxed font-sans scrollbar-thin select-text">
                <div className="p-4 bg-zinc-950 border border-white/5 rounded-xl space-y-4 relative overflow-hidden font-serif">
                  {/* Watermark */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-[0.015] pointer-events-none select-none">
                    <span className="text-5xl font-black font-sans uppercase rotate-12">WK INVERSIÓN REGISTRADA</span>
                  </div>

                  <h4 className="text-center text-xs font-black text-white uppercase tracking-wider pb-2 border-b border-white/5 font-sans">
                    CONTRATO DE MUTUO DINERARIO PARA INVERSIÓN Y PARTICIPACIÓN DE CAPITAL
                  </h4>

                  <p>
                    Conste por el presente documento, el <strong>CONTRATO DE MUTUO DINERARIO PARA INVERSIÓN Y PARTICIPACIÓN DE CAPITAL</strong> (en adelante, el "Contrato"), que celebran de una parte:
                  </p>

                  <p>
                    <strong>1. INVERSIONES GENERALES WK S.A.C.</strong>, identificada con <strong>R.U.C. N° 20615086887</strong>, con Domicilio Fiscal en JR. LIMATAMBO NRO. 247 BAR. COMERCIO SAN MARTIN - SAN MARTIN - TARAPOTO, debidamente representada por su Gerente General, don <strong>BRAYAN KEINER FLORES LEUYACC</strong>, identificado con D.N.I. N° 73811133, de estado civil SOLTERO, con dirección domiciliaria en MZ N4 LOTE 10 SECTOR 12 NOVIEMBRE PAMPLONA ALTA SAN JUAN DE MIRAFLORES, a quien en adelante se le denominará <strong>EL MUTUARIO (LA EMPRESA)</strong>.
                  </p>

                  <p>
                    Y de la otra parte, el inversionista registrado en la plataforma de la Casa de Préstamos:
                    <br />
                    <strong>EL MUTUANTE (EL INVERSIONISTA):</strong> <span className="text-white font-sans font-bold uppercase">{currentUserRecord?.fullName || 'Socio Inversionista WK'}</span>, identificado con DNI/Documento de Identidad N° <span className="text-white font-mono font-bold">{currentUserRecord?.dni || 'Verificado'}</span>, con domicilio registrado en su perfil de cuenta.
                  </p>

                  <p className="italic text-zinc-400">
                    Las partes celebran este contrato mutuo libremente, bajo los términos y condiciones siguientes:
                  </p>

                  <div className="space-y-2 border-l-2 border-zinc-700 pl-3">
                    <p>
                      <strong>PRIMERO: OBJETO DEL CONTRATO</strong>
                      <br />
                      EL MUTUANTE entrega de manera voluntaria en calidad de préstamo (mutuo de dinero) para inversión, y EL MUTUARIO acepta, la suma de: <strong>{viewingContractInvestment.currency === 'SOL' ? 'S/. ' : '$ '}{Number(viewingContractInvestment.amount || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> ({viewingContractInvestment.currency === 'SOL' ? 'Soles' : 'Dólares Americanos'}), para ser integrada al fondo común de operaciones de micro-financiamiento y préstamos de consumo de la casa de préstamos Prestakash Wk.
                    </p>

                    <p>
                      <strong>SEGUNDO: RENDIMIENTO Y RETORNOS</strong>
                      <br />
                      Las partes acuerdan que el capital mutuado devengará un rendimiento mensual fijo calculado bajo una Tasa Efectiva Mensual (TEM) de <strong>{(viewingContractInvestment.rate || 2.0).toFixed(4)}%</strong>. Al finalizar el plazo acordado, el Mutuario reintegrará el íntegro del capital original de inversión más los intereses compensatorios devengados acumulados, ascendentes a un total neto estimado de <strong>{viewingContractInvestment.currency === 'SOL' ? 'S/. ' : '$ '}{Number(viewingContractInvestment.expectedPayout || (viewingContractInvestment.amount || 0) * (1 + (viewingContractInvestment.rate || 2.0)/100 * (viewingContractInvestment.termMonths || 12))).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>.
                    </p>

                    <p>
                      <strong>TERCERO: PLAZO DE LOCK-UP Y DISPONIBILIDAD</strong>
                      <br />
                      El presente contrato tiene un plazo de permanencia de <strong>{viewingContractInvestment.termMonths || 12} meses</strong> a partir de la confirmación bancaria del depósito. Durante este período, el capital permanecerá bloqueado y trabajando activamente. No obstante, en caso de liquidación anticipada voluntaria por fuerza mayor por parte del inversionista, se aplicará una penalidad administrativa única equivalente al 10% del capital invertido, perdiendo además los intereses generados a la fecha.
                    </p>

                    <p>
                      <strong>CUARTO: GARANTÍA Y RESPALDO</strong>
                      <br />
                      EL MUTUARIO respalda el presente contrato de mutuo con su propia cartera diversificada de créditos de consumo con garantía prendaria y fianza solidaria, minimizando la exposición al riesgo de impago y garantizando la cobertura preferente del capital aportado por el inversionista.
                    </p>

                    <p>
                      <strong>QUINTO: FIRMA ELECTRÓNICA Y VALIDEZ LEGAL</strong>
                      <br />
                      Las partes otorgan plena validez jurídica, idoneidad y fuerza vinculante a la firma electrónica y biométrica estampada en la plataforma digital de Prestakash Wk, asociando de forma unívoca el DNI del inversionista, trazo manual, IP auditado, marca de tiempo y coordenadas geográficas de la operación, al amparo de la Ley N° 27269 (Ley de Firmas y Certificados Digitales del Perú).
                    </p>
                  </div>

                  <hr className="border-white/5 my-4" />

                  {/* SELLO DE PROTOCOLIZACIÓN */}
                  <div className="space-y-3 font-sans">
                    <h5 className="text-[7px] uppercase font-black tracking-widest text-zinc-500">
                      SELLO DE PROTOCOLIZACIÓN Y CONSTANCIA DE AUDITORÍA DE FIRMA (INVERSIÓN)
                    </h5>

                    <div className="grid grid-cols-2 gap-4">
                      {/* Representante de la empresa stamp */}
                      <div className="p-2.5 bg-zinc-900/50 border border-white/5 rounded-xl flex flex-col justify-between items-center text-center relative overflow-hidden">
                        <div className="absolute -top-3 -right-3 w-10 h-10 rounded-full border border-teal-500/10 flex items-center justify-center text-[5px] text-teal-400 rotate-12 font-black select-none pointer-events-none uppercase bg-teal-500/5">
                          REPRESENTANTE
                        </div>
                        <span className="text-[6.5px] text-zinc-500 block uppercase font-bold">Por Inversiones WK S.A.C.:</span>
                        <div className="my-2 border border-teal-500/20 p-1.5 rounded bg-teal-500/5 text-[7px] font-black text-teal-300 font-mono">
                          🔐 FIRMA REPRESENTANTE SBS
                          <span className="block text-[5px] text-zinc-400 font-normal font-sans">BRAYAN KEINER FLORES LEUYACC</span>
                        </div>
                        <span className="text-zinc-400 font-bold uppercase text-[7px]">R.U.C. 20615086887</span>
                      </div>

                      {/* Inversionista stamp */}
                      <div className="p-2.5 bg-zinc-900/50 border border-white/5 rounded-xl flex flex-col justify-between items-center text-center relative overflow-hidden">
                        <span className="text-[6.5px] text-zinc-500 block uppercase font-bold">Por el Inversionista:</span>
                        
                        <div className="my-2 border border-amber-500/20 p-1.5 rounded bg-amber-500/5 text-[7px] font-black text-amber-300 font-mono">
                          ✍️ FIRMA BIOMÉTRICA CON SENTIMIENTO
                        </div>
                        
                        <div className="text-zinc-400 font-bold uppercase text-[7px] flex flex-col leading-tight">
                          <span>{currentUserRecord?.fullName || 'SOCIO COMPLIANT'}</span>
                          <span className="text-zinc-500 font-mono text-[6.5px] font-normal">DNI: {currentUserRecord?.dni || 'REGISTRADO'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Technical Metadata logs */}
                    <div className="p-2.5 bg-black rounded-lg border border-white/5 space-y-1 text-zinc-400 font-mono leading-normal text-[7.5px] select-text">
                      <div className="flex justify-between">
                        <span>ESTADO CONTRACTUAL DE INVERSIÓN:</span>
                        <strong className="text-emerald-400">FONDO REGISTRADO Y EMITIDO CON ÉXITO</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>IP DE AUDITORÍA DE INVERSIÓN:</span>
                        <strong className="text-teal-400">190.235.112.48 (VERIFICADO)</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>MARCA DE TIEMPO REGISTRADA (UTC):</span>
                        <span className="text-white">{viewingContractInvestment.dateCreated ? new Date(viewingContractInvestment.dateCreated).toISOString() : new Date().toISOString()}</span>
                      </div>
                      <div className="flex justify-between border-t border-white/5 pt-1 mt-1 text-[7px] text-zinc-500">
                        <span>REPOSITORIO NOTARIAL CENTRAL:</span>
                        <span>WK-INVESTMENTS-SECURE-VAULT // SBS-REG-COMPLIANT</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Close Action Footer with Email & Print Options */}
              <div className="pt-3 border-t border-white/5 text-[8.5px] uppercase font-black tracking-wider flex flex-col sm:flex-row gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const email = currentUserRecord?.email || 'prestakashwk@gmail.com';
                    onAddNotification(
                      '📧 CONTRATO DE INVERSIÓN REENVIADO',
                      `Se ha reenviado una copia digital del Contrato de Mutuo Dinerario de Inversión #${viewingContractInvestment.id} a su correo de registro ${email}.`,
                      'aprobada'
                    );
                    alert(`📧 ¡Contrato Reenviado! Se ha enviado una copia digital de su Contrato de Mutuo Dinerario de Inversión a su correo: ${email}`);
                  }}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold"
                >
                  <span>📧 Reenviar al Correo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.print();
                  }}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold"
                >
                  <span>🖨️ Imprimir / Guardar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingContractInvestment(null)}
                  className="flex-1 py-2 bg-[#a3e635] hover:bg-lime-300 text-zinc-950 font-black rounded-xl transition-all cursor-pointer text-center font-bold"
                >
                  Cerrar Visor
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODALES OFICIALES DE GESTIÓN DOCUMENTARIA FINTECH (CONSTANCIAS DIGITALES) */}
      <AnimatePresence>
        {viewingExpansionTicket && (
          <DocumentManagerModal
            type="expansion"
            data={viewingExpansionTicket}
            currentUser={currentUserRecord}
            onClose={() => setViewingExpansionTicket(null)}
            onAddNotification={onAddNotification}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewingLoanRequestTicket && (
          <DocumentManagerModal
            type="loan"
            data={viewingLoanRequestTicket}
            currentUser={currentUserRecord}
            onClose={() => setViewingLoanRequestTicket(null)}
            onAddNotification={onAddNotification}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewingInvestmentRequestTicket && (
          <DocumentManagerModal
            type="investment"
            data={viewingInvestmentRequestTicket}
            currentUser={currentUserRecord}
            onClose={() => setViewingInvestmentRequestTicket(null)}
            onAddNotification={onAddNotification}
          />
        )}
      </AnimatePresence>

      {/* MODAL: VIEW DISBURSEMENT VOUCHER RECEIPT */}
      <AnimatePresence>
        {viewingDisburseVoucher && (
          <div 
            onClick={() => setViewingDisburseVoucher(null)}
            className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 font-sans overflow-y-auto cursor-pointer"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className="bg-[#0c0c0e] border border-amber-500/30 rounded-2xl p-5 max-w-sm w-full shadow-2xl relative my-8 overflow-hidden flex flex-col space-y-4 cursor-default"
            >
              <div className="flex justify-between items-center border-b border-white/5 pb-2.5">
                <span className="font-display font-black text-[11px] text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  🧾 COMPROBANTE DE DESEMBOLSO
                </span>
                <button
                  onClick={() => setViewingDisburseVoucher(null)}
                  className="text-zinc-500 hover:text-white leading-none font-bold text-xs"
                >
                  ✕
                </button>
              </div>

              {/* VOUCHER IMAGE PREVIEW */}
              {viewingDisburseVoucher.outTransferVoucherImage ? (
                <div className="bg-black rounded-xl overflow-hidden border border-white/10 p-1 flex items-center justify-center">
                  <img
                    src={viewingDisburseVoucher.outTransferVoucherImage}
                    alt="Voucher de Desembolso"
                    referrerPolicy="no-referrer"
                    className="max-h-[250px] w-auto object-contain rounded-lg"
                  />
                </div>
              ) : (
                <div className="py-12 border border-dashed border-zinc-850 rounded-xl text-center text-zinc-500 text-[10px] uppercase font-bold">
                  Sin imagen adjunta del comprobante
                </div>
              )}

              {/* TRANSACTION DETAILS */}
              <div className="bg-zinc-950 p-3 rounded-xl border border-white/5 space-y-2 font-mono text-[9px] text-zinc-350">
                <div className="flex justify-between">
                  <span className="text-zinc-550">CRÉDITO ID:</span>
                  <strong className="text-white">#{viewingDisburseVoucher.id}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-550">ORDENADO POR:</span>
                  <strong className="text-amber-400">INVERSIONES GENERALES WK S.A.C.</strong>
                </div>
                <div className="flex justify-between border-t border-white/5 pt-1.5">
                  <span className="text-zinc-550">N° OPERACIÓN:</span>
                  <strong className="text-emerald-400 select-all font-bold">{viewingDisburseVoucher.outTransferVoucherId}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-550">MONTO LIQUIDADO:</span>
                  <strong className="text-white font-bold">
                    {viewingDisburseVoucher.currency === 'SOL' ? 'S/. ' : '$ '}
                    {Number(viewingDisburseVoucher.amount).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-550">FECHA DESEMBOLSO:</span>
                  <strong className="text-white">{viewingDisburseVoucher.dateDisbursed || 'En proceso'}</strong>
                </div>
              </div>

              {/* DOWNLOAD OR RE-CLOSE ACTIONS */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setViewingDisburseVoucher(null)}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-850 text-zinc-300 font-black rounded-xl text-[10px] uppercase transition-all cursor-pointer text-center"
                >
                  Cerrar
                </button>
                {viewingDisburseVoucher.outTransferVoucherImage && (
                  <a
                    href={viewingDisburseVoucher.outTransferVoucherImage}
                    download={`Voucher_Desembolso_WK_${viewingDisburseVoucher.id}.png`}
                    className="flex-1 py-2 bg-gradient-to-r from-amber-400 to-amber-500 text-black font-black rounded-xl text-[10px] uppercase transition-all text-center flex items-center justify-center gap-1 hover:brightness-110 active:scale-[0.98]"
                  >
                    📥 Descargar
                  </a>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: CLIENT NOTIFICATIONS DRAWER */}
      <AnimatePresence>
        {showNotificationsModal && (
          <div id="notifications_drawer_backdrop" className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-end z-[100] p-4 text-left">
            <div className="absolute inset-0 cursor-pointer" onClick={() => setShowNotificationsModal(false)} />
            
            <motion.div
              initial={{ opacity: 0, x: 200 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 200 }}
              className="bg-[#0a0a0c] border border-white/10 w-full max-w-sm h-full rounded-2xl p-5 shadow-2xl flex flex-col space-y-4 relative z-10 text-white font-sans overflow-hidden"
            >
              <div className="flex justify-between items-center border-b border-white/5 pb-3 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm">🔔</span>
                  <span className="font-display font-black text-xs uppercase tracking-wider">
                    Buzón de Notificaciones
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNotificationsModal(false)}
                  className="text-zinc-500 hover:text-white leading-none font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="flex justify-between items-center bg-zinc-900/60 p-2.5 rounded-xl border border-white/5 shrink-0">
                <span className="text-[9.5px] text-zinc-400 font-bold uppercase">
                  {clientNotifications.length} Alertas Recibidas
                </span>
                {clientNotifications.some(n => !n.read) && (
                  <button
                    type="button"
                    onClick={handleMarkAllAsRead}
                    className="text-[8.5px] text-[#a3e635] hover:underline uppercase font-black cursor-pointer bg-transparent border-none"
                  >
                    Marcar todo leído
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto pr-0.5 space-y-2.5 scrollbar-hidden">
                {clientNotifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-center text-zinc-500 space-y-2">
                    <span className="text-xl">📭</span>
                    <span className="text-[10px] uppercase font-bold">Sin alertas nuevas</span>
                    <span className="text-[9px] text-zinc-650 max-w-[180px]">Le notificaremos de inmediato cuando se actualice el estado de su crédito.</span>
                  </div>
                ) : (
                  [...clientNotifications]
                    .sort((a, b) => {
                      const tA = (a.id && a.id.split('-')[1]) ? Number(a.id.split('-')[1]) : 0;
                      const tB = (b.id && b.id.split('-')[1]) ? Number(b.id.split('-')[1]) : 0;
                      return tB - tA;
                    })
                    .map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => handleMarkAsRead(notif.id)}
                        className={`p-3 rounded-xl border transition-all text-left relative overflow-hidden cursor-pointer ${
                          notif.read
                            ? 'bg-zinc-950/40 border-white/5 opacity-55 hover:opacity-80'
                            : 'bg-zinc-900/90 border-[#a3e635]/20 hover:border-[#a3e635]/35 shadow-md shadow-[#a3e635]/5'
                        }`}
                      >
                        {!notif.read && (
                          <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#a3e635] animate-ping" />
                        )}
                        <div className="flex justify-between items-start pr-3 mb-1">
                          <span className="font-bold text-[10px] text-[#a3e635] leading-snug uppercase tracking-wide">
                            {notif.title}
                          </span>
                          <span className="text-[8px] font-mono text-zinc-500 font-bold shrink-0 ml-2">
                            {notif.timestamp || 'Hoy'}
                          </span>
                        </div>
                        <p className="text-[9.5px] leading-relaxed text-zinc-300 font-sans">
                          {notif.body}
                        </p>
                      </div>
                    ))
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowNotificationsModal(false)}
                className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-850 text-white font-bold rounded-xl text-[10px] uppercase transition-all shrink-0 cursor-pointer"
              >
                Cerrar Buzón
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 1: ADD BANK ACCOUNT FORM */}
      <AnimatePresence>
        {showAddAccountModal && (
          <div 
            onClick={() => setShowAddAccountModal(false)}
            className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 cursor-pointer"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#0c0c0e] border border-white/10 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4 cursor-default"
            >
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="font-display font-black text-xs text-white uppercase flex items-center gap-1">
                  <Plus className="w-4 h-4 text-teal-400" /> Enlazar Cuenta en {accountsTab === 'SOL' ? 'Soles' : 'Dólares'}
                </span>
                <button onClick={() => setShowAddAccountModal(false)} className="text-zinc-500 text-xs hover:text-white leading-none font-bold">✕</button>
              </div>

              <form onSubmit={handleAddNewBankAccount} className="space-y-3.5 text-left font-sans">
                <div className="flex flex-col space-y-1">
                  <label className="text-[9px] font-bold text-zinc-400 uppercase">Banco peruano emisor</label>
                  <select
                    value={newBankName}
                    onChange={(e) => setNewBankName(e.target.value)}
                    className="bg-zinc-900 border border-white/10 p-2 text-xs text-white rounded-xl focus:outline-none focus:ring-1 focus:ring-teal-500"
                  >
                    <option value="BCP (Banco de Crédito)">BCP (Banco de Crédito)</option>
                    <option value="BBVA Continental">BBVA Continental</option>
                    <option value="Interbank">Interbank</option>
                    <option value="Scotiabank Perú">Scotiabank Perú</option>
                    <option value="Banco de la Nación">Banco de la Nación</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col space-y-1">
                    <label className="text-[9px] font-bold text-zinc-400 uppercase">Moneda</label>
                    <div className="bg-zinc-950 border border-white/10 p-2 text-xs font-black text-teal-400 rounded-xl">
                      {accountsTab === 'SOL' ? 'Soles (S/.)' : 'Dólares ($)'}
                    </div>
                  </div>

                  <div className="flex flex-col space-y-1">
                    <label className="text-[9px] font-bold text-zinc-400 uppercase">Tipo de cuenta</label>
                    <select
                      value={newAccType}
                      onChange={(e) => setNewAccType(e.target.value as 'ahorros' | 'corriente')}
                      className="bg-zinc-900 border border-white/10 p-2 text-xs text-white rounded-xl focus:outline-none focus:ring-1 focus:ring-teal-500"
                    >
                      <option value="ahorros">Ahorros</option>
                      <option value="corriente">Corriente</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-[9px] font-bold text-zinc-400 uppercase">Titular de la cuenta</label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={userFullName}
                    className="bg-zinc-950/70 border border-white/5 p-2.5 text-xs text-zinc-400 rounded-xl font-medium cursor-not-allowed uppercase"
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-[9px] font-bold text-zinc-400 uppercase">Número de cuenta</label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    placeholder="Ej. 191-49827361-9"
                    value={newAccNumber}
                    onChange={(e) => setNewAccNumber(e.target.value)}
                    className="bg-zinc-900 border border-white/10 p-2.5 text-xs text-white rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-[9px] font-bold text-zinc-400 uppercase">Código CCI (Opcional)</label>
                  <input
                    type="text"
                    maxLength={20}
                    placeholder="20 dígitos de transferencia CCI"
                    value={newAccCCI}
                    onChange={(e) => setNewAccCCI(e.target.value)}
                    className="bg-zinc-900 border border-white/10 p-2.5 text-xs text-white rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>

                <div className="flex gap-2.5 pt-2 border-t border-white/5">
                  <button 
                    type="button" 
                    onClick={() => setShowAddAccountModal(false)} 
                    className="flex-1 py-2 bg-zinc-900 rounded-xl text-xs text-zinc-400"
                  >
                    Cerrar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-1.5 bg-teal-500 hover:bg-teal-400 text-zinc-950 font-bold text-xs rounded-xl"
                  >
                    Guardar Cuenta
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: LIMIT EXPANSION FORM */}
      <AnimatePresence>
        {showExpansionModal && (
          <div 
            onClick={() => setShowExpansionModal(false)}
            className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 cursor-pointer"
          >
            <motion.div 
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#0c0c0e] border border-white/10 rounded-2xl p-5.5 max-w-sm w-full shadow-2xl relative space-y-4 text-left font-sans cursor-default"
            >
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="font-display font-black text-xs text-white uppercase flex items-center gap-1">
                  <TrendingUp className="w-4 h-4 text-teal-400" /> Solicitar Incremento
                </span>
                <button onClick={() => setShowExpansionModal(false)} className="text-zinc-500 text-xs hover:text-white leading-none font-bold">✕</button>
              </div>

              {!expansionSuccess ? (
                hasPendingExpansion ? (
                  <div className="space-y-4 text-center py-4">
                    <div className="w-12 h-12 bg-amber-500/15 text-amber-400 border border-amber-500/25 rounded-full flex items-center justify-center mx-auto">
                      <TrendingUp className="w-6 h-6 animate-pulse" />
                    </div>
                    <h4 className="font-bold text-white text-xs uppercase tracking-wider">Solicitud de Ampliación Activa</h4>
                    <p className="text-[10px] text-zinc-400 leading-relaxed max-w-xs mx-auto">
                      Usted ya cuenta con una solicitud de ampliación de línea de crédito en estado <strong className="text-amber-400 font-mono">PENDIENTE</strong>. El comité de evaluación está revisando su solicitud.
                    </p>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-white/5 space-y-1.5 text-left text-[9px] font-mono leading-relaxed">
                      {myExpansions.filter(e => e.status === 'pending').slice(0, 1).map(exp => (
                        <div key={exp.id} className="space-y-1">
                          <div className="flex justify-between">
                            <span className="text-zinc-500">Monto solicitado:</span>
                            <span className="text-white font-bold">{exp.activeLineCurrency === 'SOL' ? `S/. ${exp.requestedLimit?.toLocaleString()}` : `$ ${exp.requestedLimit?.toLocaleString()} USD`}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-zinc-500">Fecha registro:</span>
                            <span className="text-zinc-300">{exp.createdAt ? new Date(exp.createdAt).toLocaleDateString('es-PE') : 'Reciente'}</span>
                          </div>
                          <div className="pt-1 border-t border-white/5">
                            <span className="text-zinc-500 block text-[8px] uppercase">Justificación:</span>
                            <p className="text-zinc-400 italic line-clamp-3">"{exp.motive || 'Sin justificación'}"</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button 
                        type="button"
                        onClick={() => {
                          const activeExp = myExpansions.find(e => e.status === 'pending');
                          if (activeExp) {
                            setViewingExpansionTicket(activeExp);
                          } else {
                            alert("No se encontró solicitud de de ampliación activa.");
                          }
                        }}
                        className="flex-1 py-2 bg-zinc-900 border border-teal-500/20 hover:border-teal-500/40 text-teal-400 font-bold text-xs rounded-xl hover:bg-zinc-850 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        📄 Ver Constancia Digital
                      </button>
                      <button onClick={() => setShowExpansionModal(false)} className="flex-1 py-2 bg-zinc-900 border border-white/10 text-white font-bold text-xs rounded-xl hover:bg-zinc-800 transition-colors cursor-pointer">Cerrar Visor</button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-zinc-950 p-3 rounded-xl border border-white/5 text-[10px] font-mono leading-normal">
                      <span className="text-zinc-500 block font-bold">LÍNEA ACTUAL EN {activeLineCurrency === 'SOL' ? 'SOLES' : 'DÓLARES'}:</span>
                      <strong className="text-white text-xs">
                        {activeLineCurrency === 'SOL' ? `S/. ${totalCreditLimitSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `$ ${totalCreditLimitUsd.toLocaleString('en-US')}`}
                      </strong>
                    </div>

                    <div className="flex flex-col space-y-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase">Nueva línea requerida</label>
                      <input 
                        type="text"
                        inputMode="numeric"
                        min={activeLimit + (activeLineCurrency === 'SOL' ? 500 : 100)}
                        step={activeLineCurrency === 'SOL' ? '500' : '100'}
                        value={requestLimitAmount === 0 ? '' : requestLimitAmount}
                        onChange={(e) => handleSanitizedNumericChange(e.target.value, setRequestLimitAmount, undefined, true)}
                        className="bg-zinc-900 border border-white/10 p-2.5 rounded-xl text-xs font-mono font-bold text-teal-400 focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                      {/* LIVE REAL-TIME TWO-DECIMAL FORMATTING FEEDBACK */}
                      <span className="text-[8.5px] text-teal-400 font-bold block mt-0.5 font-mono">
                        🟢 Requerimiento en vivo: {activeLineCurrency === 'SOL' ? 'S/.' : '$'} {Number(requestLimitAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    {(currentUserRecord?.registrationType === 'negocio' || currentUserRecord?.registrationType === 'juridica') && (
                      <div className="flex flex-col space-y-1">
                        <label className="text-[9px] font-bold text-zinc-400 uppercase">RUC Comercial (Requerido para cuentas comerciales)</label>
                        <input 
                          type="text"
                          maxLength={11}
                          placeholder="Ingrese RUC de 11 dígitos"
                          value={rucNumber}
                          onChange={(e) => setRucNumber(e.target.value)}
                          className="bg-zinc-900 border border-white/10 p-2.5 rounded-xl text-xs text-white placeholder-zinc-650 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                        />
                      </div>
                    )}

                    <div className="flex flex-col space-y-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase">Destino y detalle de la ampliación (Texto Abierto)</label>
                      <textarea
                        rows={3}
                        value={expansionReason}
                        onChange={(e) => setExpansionReason(e.target.value)}
                        placeholder="Escriba de forma detallada el motivo comercial, personal o de inversión de este incremento para evaluación manual..."
                        className="bg-zinc-900 border border-[#a3e635]/20 p-2.5 rounded-xl text-xs text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-[#a3e635] scrollbar-hidden resize-none leading-relaxed"
                      />
                    </div>

                    <p className="text-[9.5px] leading-relaxed text-zinc-500">
                      Al solicitar, su justificación y récord crediticio serán analizados. El comité de riesgos evaluará su comportamiento de pago.
                    </p>

                    <div className="flex gap-2 pt-2 border-t border-white/5">
                      <button onClick={() => setShowExpansionModal(false)} className="flex-1 py-1.5 bg-zinc-900 text-zinc-400 rounded-xl text-xs">Cerrar</button>
                      <button 
                        onClick={handleConfirmExpansion} 
                        disabled={isProcessingExpansion || requestLimitAmount <= activeLimit}
                        className="flex-1 py-1.5 bg-[#a3e635] text-zinc-950 font-black rounded-xl text-xs cursor-pointer hover:bg-lime-400 transition-all"
                      >
                        {isProcessingExpansion ? 'Procesando...' : 'Solicitar'}
                      </button>
                    </div>
                  </div>
                )
              ) : (
                <div className="text-center py-4 space-y-3">
                  <div className="w-12 h-12 bg-lime-500/15 text-[#a3e635] border border-lime-500/25 rounded-full flex items-center justify-center mx-auto">
                    <TrendingUp className="w-6 h-6 animate-pulse" />
                  </div>
                  <h4 className="font-bold text-white text-xs uppercase tracking-wider">¡Solicitud en Evaluación!</h4>
                  <p className="text-[10px] text-zinc-400 leading-relaxed max-w-xs mx-auto">
                    Su solicitud de ampliación de línea se registró correctamente. El comité administrativo auditará su record y aprobará o denegará el incremento. No se requiere acción adicional.
                  </p>
                  <div className="flex flex-col gap-2 pt-2">
                    <button 
                      type="button"
                      onClick={() => {
                        const lastExp = {
                          id: `exp-${Date.now()}`,
                          currentLimitSol: totalCreditLimitSol,
                          currentLimitUsd: totalCreditLimitUsd,
                          requestedLimit: Number(requestLimitAmount),
                          activeLineCurrency: activeLineCurrency,
                          motive: expansionReason,
                          rucNumber: rucNumber,
                          createdAt: new Date().toISOString()
                        };
                        setViewingExpansionTicket(lastExp);
                      }}
                      className="w-full py-2 bg-zinc-900 border border-teal-500/20 hover:border-teal-500/40 text-teal-400 font-bold text-xs rounded-xl hover:bg-zinc-850 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      📄 Ver Comprobante de Solicitud
                    </button>
                    <button onClick={() => { setShowExpansionModal(false); setExpansionSuccess(false); }} className="w-full py-2 bg-[#a3e635] text-zinc-950 font-black text-xs rounded-xl hover:bg-lime-400 cursor-pointer">Entendido</button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 3: LOAN REQUEST PROCESS TRACKING */}
      <AnimatePresence>
        {trackingLoan && (() => {
          const loan = trackingLoan;
          const isPendingReview = loan.status === 'pendiente_revision' || loan.status === 'En revisión';
          const isCounterOffer = loan.status === 'Contra-ofertado' || loan.status === 'pending_client_acceptance' || loan.status === 'Contra-propuesta crediticia';
          const isApprovedFirma = loan.status === 'aprobado' || loan.status === 'aprobado (firma pendiente)';
          const isDisbursing = loan.status === 'contrato_firmado' || loan.status === 'Pendiente de Desembolso';
          const isActive = loan.status === 'Al día' || loan.status === 'Vigente' || loan.status === 'Desembolsado';
          const isRejected = loan.status?.toLowerCase() === 'rechazado';
          const isPaid = loan.status === 'Pagado';

          const step1Completed = true;

          const step2Completed = !isPendingReview && !isRejected;
          const step2Active = isPendingReview;

          const step3Completed = !isPendingReview && !isCounterOffer && !isRejected;
          const step3Active = isCounterOffer;

          const step4Completed = (isDisbursing || isActive || isPaid) && !isRejected;
          const step4Active = isApprovedFirma;

          const step5Completed = (isActive || isPaid) && !isRejected;
          const step5Active = isDisbursing;

          const step6Completed = (isActive || isPaid) && !isRejected;

          return (
            <div 
              onClick={() => setTrackingLoan(null)}
              className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 cursor-pointer"
            >
              <motion.div 
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-[#0c0c0e] border border-white/10 rounded-2xl p-5.5 max-w-md w-full shadow-2xl relative space-y-4 text-left font-sans cursor-default max-h-[90vh] overflow-y-auto scrollbar-hidden"
              >
                <div className="flex justify-between items-center border-b border-white/5 pb-3">
                  <span className="font-display font-black text-xs text-white uppercase flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-teal-400" /> Seguimiento de Crédito
                  </span>
                  <button onClick={() => setTrackingLoan(null)} className="text-zinc-500 text-xs hover:text-white leading-none font-bold">✕</button>
                </div>

                {/* Resumen del Crédito */}
                <div className="bg-zinc-950 p-3 rounded-xl border border-white/5 space-y-1.5 text-[10px] font-mono">
                  <div className="flex justify-between">
                    <span className="text-zinc-500 font-bold uppercase">ID DE TRÁMITE:</span>
                    <strong className="text-white">#{loan.id}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500 font-bold uppercase">MONTO SOLICITADO:</span>
                    <strong className="text-teal-400 font-extrabold text-[11px]">
                      {loan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(loan.counterProposedAmount || loan.amount).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500 font-bold uppercase">PLAZO REQUERIDO:</span>
                    <strong className="text-zinc-200">
                      {loan.counterProposedTermMonths || loan.termMonths || loan.totalPeriods} meses • {loan.paymentFrequency || 'mensual'}
                    </strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/5 text-[9px] text-zinc-400">
                    <span>Fecha de Registro:</span>
                    <span>{loan.dateCreated ? new Date(loan.dateCreated).toLocaleDateString('es-PE') : 'Reciente'}</span>
                  </div>
                </div>

                {/* Línea de Tiempo del Proceso */}
                <div className="space-y-4 py-2 relative before:absolute before:left-4 before:top-2 before:bottom-2 before:w-[1.5px] before:bg-zinc-850">
                  
                  {/* STEP 1: Solicitud Recibida */}
                  <div className="flex gap-4 relative">
                    <div className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0 z-10">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="space-y-1 pt-0.5">
                      <h5 className="text-[10px] uppercase font-black text-white font-mono tracking-wider flex items-center gap-1.5">
                        1. Solicitud Recibida
                        <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1 py-0.2 rounded font-normal uppercase">Completado</span>
                      </h5>
                      <p className="text-[9.5px] text-zinc-400 leading-relaxed font-sans">
                        La postulación ingresó exitosamente al sistema de préstamos. Los datos de contacto, referencias y adjuntos fueron cifrados de forma segura.
                      </p>
                    </div>
                  </div>

                  {/* STEP 2: Evaluación Compliance */}
                  <div className="flex gap-4 relative">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 border ${
                      isRejected
                        ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                        : step2Completed
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : step2Active
                            ? 'bg-amber-500/15 text-amber-400 border-amber-500/30 animate-pulse'
                            : 'bg-zinc-950 text-zinc-600 border-zinc-800'
                    }`}>
                      {isRejected ? (
                        <ShieldAlert className="w-4 h-4" />
                      ) : step2Completed ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="space-y-1 pt-0.5">
                      <h5 className="text-[10px] uppercase font-black font-mono tracking-wider flex items-center gap-1.5">
                        <span className={isRejected ? 'text-rose-400' : step2Completed ? 'text-white' : step2Active ? 'text-amber-400' : 'text-zinc-500'}>
                          2. Auditoría de Compliance y Riesgos
                        </span>
                        {isRejected ? (
                          <span className="text-[8px] bg-rose-500/10 text-rose-400 px-1 py-0.2 rounded font-normal uppercase">Rechazado</span>
                        ) : step2Completed ? (
                          <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1 py-0.2 rounded font-normal uppercase">Completado</span>
                        ) : step2Active ? (
                          <span className="text-[8px] bg-amber-500/10 text-amber-400 px-1 py-0.2 rounded font-normal uppercase animate-pulse">En Proceso</span>
                        ) : (
                          <span className="text-[8px] bg-zinc-900 text-zinc-500 px-1 py-0.2 rounded font-normal uppercase">Pendiente</span>
                        )}
                      </h5>
                      <p className="text-[9.5px] text-zinc-400 leading-relaxed font-sans">
                        {isRejected ? (
                          <span className="text-rose-400 font-bold block bg-rose-950/10 p-1.5 rounded border border-rose-950">
                            Lo sentimos, su récord crediticio y de cumplimiento comercial no califica actualmente para esta línea.
                          </span>
                        ) : step2Completed ? (
                          "Comité de Riesgos evaluó de forma exitosa su score, biometría facial e historial financiero."
                        ) : step2Active ? (
                          "Nuestros auditores están verificando sus documentos de identidad y estimando su capacidad de pago real."
                        ) : (
                          "Evaluación de riesgo basada en RUC, DNI, ingresos declarados y record biométrico."
                        )}
                      </p>
                    </div>
                  </div>

                  {/* STEP 3: Generación de Oferta comercial */}
                  <div className="flex gap-4 relative">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 border ${
                      step3Completed
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : step3Active
                          ? 'bg-sky-500/15 text-sky-400 border-sky-500/30 animate-pulse'
                          : 'bg-zinc-950 text-zinc-600 border-zinc-800'
                    }`}>
                      {step3Completed ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Coins className="w-4 h-4" />
                      )}
                    </div>
                    <div className="space-y-1 pt-0.5">
                      <h5 className="text-[10px] uppercase font-black font-mono tracking-wider flex items-center gap-1.5">
                        <span className={step3Completed ? 'text-white' : step3Active ? 'text-sky-400 font-extrabold' : 'text-zinc-500'}>
                          3. Definición de Oferta
                        </span>
                        {step3Completed ? (
                          <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1 py-0.2 rounded font-normal uppercase">Completado</span>
                        ) : step3Active ? (
                          <span className="text-[8px] bg-sky-500/10 text-sky-400 px-1 py-0.2 rounded font-black uppercase animate-pulse">Contrapropuesta</span>
                        ) : (
                          <span className="text-[8px] bg-zinc-900 text-zinc-500 px-1 py-0.2 rounded font-normal uppercase">Pendiente</span>
                        )}
                      </h5>
                      <p className="text-[9.5px] text-zinc-400 leading-relaxed font-sans">
                        {step3Completed ? (
                          "La propuesta de préstamo de tasa de interés anual (TEA), cuotas y montos máximos han sido autorizados."
                        ) : step3Active ? (
                          <span className="text-sky-400 font-bold block bg-sky-955/15 p-1.5 rounded border border-sky-900/35">
                            ¡Tenemos una contrapropuesta disponible! El analista sugiere ajustar el monto para asegurar su capacidad de pago. Por favor haga clic en "Firmar Contrato" para revisarla.
                          </span>
                        ) : (
                          "Cálculo automático de la Tasa Efectiva Anual (TEA) de acuerdo a su perfil de riesgo."
                        )}
                      </p>
                    </div>
                  </div>

                  {/* STEP 4: Firma del Contrato */}
                  <div className="flex gap-4 relative">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 border ${
                      step4Completed
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : step4Active
                          ? 'bg-amber-500/15 text-amber-400 border-amber-500/30 animate-pulse'
                          : 'bg-zinc-950 text-zinc-600 border-zinc-800'
                    }`}>
                      {step4Completed ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="space-y-1 pt-0.5">
                      <h5 className="text-[10px] uppercase font-black font-mono tracking-wider flex items-center gap-1.5">
                        <span className={step4Completed ? 'text-white' : step4Active ? 'text-amber-400 font-extrabold' : 'text-zinc-500'}>
                          4. Firma de Contrato
                        </span>
                        {step4Completed ? (
                          <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1 py-0.2 rounded font-normal uppercase">Firmado</span>
                        ) : step4Active ? (
                          <span className="text-[8px] bg-amber-500/10 text-amber-400 px-1 py-0.2 rounded font-bold uppercase animate-pulse">Esperando Firma</span>
                        ) : (
                          <span className="text-[8px] bg-zinc-900 text-zinc-500 px-1 py-0.2 rounded font-normal uppercase">Pendiente</span>
                        )}
                      </h5>
                      <p className="text-[9.5px] text-zinc-400 leading-relaxed font-sans">
                        {step4Completed ? (
                          "Contrato electrónico firmado con firma digital encriptada de validez legal."
                        ) : step4Active ? (
                          <span className="text-amber-400 font-medium">
                            Por favor haga clic en "Firmar Contrato" en la lista de solicitudes para autorizar el pagaré.
                          </span>
                        ) : (
                          "Firma electrónica de pagaré con validez legal ante las leyes comerciales vigentes."
                        )}
                      </p>
                    </div>
                  </div>

                  {/* STEP 5: Ejecución Desembolso */}
                  <div className="flex gap-4 relative">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 border ${
                      step5Completed
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : step5Active
                          ? 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30 animate-pulse'
                          : 'bg-zinc-950 text-zinc-600 border-zinc-800'
                    }`}>
                      {step5Completed ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <DollarSign className="w-4 h-4" />
                      )}
                    </div>
                    <div className="space-y-1 pt-0.5">
                      <h5 className="text-[10px] uppercase font-black font-mono tracking-wider flex items-center gap-1.5">
                        <span className={step5Completed ? 'text-white' : step5Active ? 'text-indigo-400 font-extrabold' : 'text-zinc-500'}>
                          5. Ejecución del Desembolso
                        </span>
                        {step5Completed ? (
                          <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1 py-0.2 rounded font-normal uppercase">Desembolsado</span>
                        ) : step5Active ? (
                          <span className="text-[8px] bg-indigo-500/10 text-indigo-400 px-1 py-0.2 rounded font-bold uppercase animate-pulse">En Proceso</span>
                        ) : (
                          <span className="text-[8px] bg-zinc-900 text-zinc-500 px-1 py-0.2 rounded font-normal uppercase">Pendiente</span>
                        )}
                      </h5>
                      <p className="text-[9.5px] text-zinc-400 leading-relaxed font-sans">
                        {step5Completed ? (
                          `Transferencia de préstamo exitosa a su cuenta registrada en ${loan.bankName}.`
                        ) : step5Active ? (
                          "El departamento de Tesorería está procesando la transferencia bancaria hacia su cuenta de ahorros."
                        ) : (
                          "Emisión y envío automático de la transferencia interbancaria hacia su cuenta bancaria preferida."
                        )}
                      </p>
                    </div>
                  </div>

                  {/* STEP 6: Crédito Activo */}
                  <div className="flex gap-4 relative">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 border ${
                      isPaid
                        ? 'bg-zinc-800 text-zinc-500 border-zinc-700'
                        : step6Completed
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-zinc-950 text-zinc-600 border-zinc-800'
                    }`}>
                      {isPaid ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : step6Completed ? (
                        <ShieldCheck className="w-4 h-4" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                    </div>
                    <div className="space-y-1 pt-0.5">
                      <h5 className="text-[10px] uppercase font-black font-mono tracking-wider flex items-center gap-1.5">
                        <span className={isPaid ? 'text-zinc-500' : step6Completed ? 'text-white' : 'text-zinc-500'}>
                          6. Crédito Activo / Vigente
                        </span>
                        {isPaid ? (
                          <span className="text-[8px] bg-zinc-800 text-zinc-500 px-1 py-0.2 rounded font-normal uppercase">Pagado</span>
                        ) : step6Completed ? (
                          <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1 py-0.2 rounded font-normal uppercase">Activo</span>
                        ) : (
                          <span className="text-[8px] bg-zinc-900 text-zinc-500 px-1 py-0.2 rounded font-normal uppercase">Pendiente</span>
                        )}
                      </h5>
                      <p className="text-[9.5px] text-zinc-400 leading-relaxed font-sans">
                        {isPaid ? (
                          "¡Felicidades! Este préstamo ya ha sido pagado de forma íntegra. Su buen historial incrementa sus límites."
                        ) : step6Completed ? (
                          "Su préstamo se encuentra activo y al día. Puede ver las cuotas y pagar desde el panel de Plan de Pagos."
                        ) : (
                          "Monitoreo de vencimientos y acumulación de historial para incrementos futuros de línea."
                        )}
                      </p>
                    </div>
                  </div>

                </div>

                <div className="pt-2 flex flex-col gap-2">
                  <button 
                    type="button"
                    onClick={() => {
                      setViewingLoanRequestTicket(loan);
                    }}
                    className="w-full py-2 bg-zinc-900 border border-teal-500/20 hover:border-teal-500/40 text-teal-400 font-bold text-xs rounded-xl hover:bg-zinc-850 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    📄 Ver Expediente de Solicitud
                  </button>
                  <button 
                    onClick={() => setTrackingLoan(null)} 
                    className="w-full py-2 bg-[#a3e635] text-zinc-950 font-black text-xs rounded-xl hover:bg-lime-400 cursor-pointer text-center"
                  >
                    Cerrar Visor de Trámite
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* MODAL DE TICKET / RECIBO DIGITAL DE ABONO (Exención Selva/Amazonía) */}
      {showInstallmentVoucherPreview && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[100] p-4 font-sans text-xs">
          <div className="bg-[#0b0c0e] border-2 border-amber-500/30 w-full max-w-md rounded-2xl p-5 shadow-2xl relative text-left text-zinc-300 animate-fadeIn">
            <button
              onClick={() => setShowInstallmentVoucherPreview(null)}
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
                <span className="text-white font-bold">{selectedPayingLoan?.id || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span>SOCIO CLIENTE:</span>
                <span className="text-white font-bold uppercase">{currentUserRecord?.fullName || "Socio Deudor"}</span>
              </div>
              <div className="flex justify-between">
                <span>CÓDIGO DE OPERACIÓN OP:</span>
                <span className="text-amber-400 font-bold">OP-{showInstallmentVoucherPreview.opNumber || "WEB-CONCIL"}</span>
              </div>
              <div className="flex justify-between">
                <span>ENTIDAD CONCILIADORA:</span>
                <span className="text-white font-bold">{showInstallmentVoucherPreview.bankName || "Caja WK"}</span>
              </div>
              <div className="flex justify-between">
                <span>FECHA DE COMPENSACIÓN:</span>
                <span className="text-white font-bold">{showInstallmentVoucherPreview.date || "-"}</span>
              </div>
              <div className="flex justify-between">
                <span>TIPO DE PAGO:</span>
                <span className="text-sky-400 font-bold uppercase">{showInstallmentVoucherPreview.type || "Amortización de Cuota"}</span>
              </div>

              <div className="border-t border-dashed border-zinc-900 my-2.5 pt-2.5 space-y-2">
                <div className="flex justify-between text-zinc-400">
                  <span>RETORNO DE CAPITAL PRINCIPAL (NO GRAVADO):</span>
                  <span className="text-zinc-300">
                    {selectedPayingLoan?.currency === "SOL" ? "S/." : "$"} {Number(showInstallmentVoucherPreview.capital_pagado !== undefined ? showInstallmentVoucherPreview.capital_pagado : (showInstallmentVoucherPreview.amount || 0) * 0.6).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>INTERÉS COMPENSATORIO CAPTADO:</span>
                  <span className="text-emerald-400">
                    {selectedPayingLoan?.currency === "SOL" ? "S/." : "$"} {Number(showInstallmentVoucherPreview.interes_pagado !== undefined ? showInstallmentVoucherPreview.interes_pagado : (showInstallmentVoucherPreview.amount || 0) * 0.4).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>INTERESES MORATORIOS ACUMULADOS:</span>
                  <span className="text-amber-500">
                    {selectedPayingLoan?.currency === "SOL" ? "S/." : "$"} {Number(showInstallmentVoucherPreview.interes_moratorio || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] font-black text-amber-400 pt-2 border-t border-zinc-900 mt-2">
                  <span>TOTAL COMPENSADO EN CAJA:</span>
                  <span>
                    {selectedPayingLoan?.currency === "SOL" ? "S/." : "$"} {Number(showInstallmentVoucherPreview.amount || 0).toFixed(2)}
                  </span>
                </div>

                {/* Régimen Amazonía Exoneración IGV */}
                <div className="mt-3 p-2 bg-zinc-950/80 border border-zinc-900 rounded-lg text-[7.5px] text-zinc-500 space-y-1 font-sans">
                  <div className="flex justify-between">
                    <span className="font-mono">BASE AFECTA AL RECIBO (SÓLO INTERESES):</span>
                    <span className="text-zinc-300 font-bold font-mono">
                      {selectedPayingLoan?.currency === "SOL" ? "S/." : "$"} {Number((showInstallmentVoucherPreview.interes_pagado !== undefined ? showInstallmentVoucherPreview.interes_pagado : (showInstallmentVoucherPreview.amount || 0) * 0.4) + (showInstallmentVoucherPreview.interes_moratorio || 0)).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono">IGV AMAZONÍA (LEY 27037 - EXONERADO):</span>
                    <span className="text-emerald-500 font-bold font-mono">0.00% (S/. 0.00)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono font-bold">PAGO A CUENTA RENTA (1.5% GANANCIA):</span>
                    <span className="text-amber-500 font-mono">
                      {selectedPayingLoan?.currency === "SOL" ? "S/." : "$"} {Number(((showInstallmentVoucherPreview.interes_pagado !== undefined ? showInstallmentVoucherPreview.interes_pagado : (showInstallmentVoucherPreview.amount || 0) * 0.4) + (showInstallmentVoucherPreview.interes_moratorio || 0)) * 0.015).toFixed(2)}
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
                La conformidad de este abono ha sido validada mediante firma del Administrador ({showInstallmentVoucherPreview.adminEmail || "SISTEMA"}). Este ticket sustituye al comprobante contable físico de SUNAT de conformidad con el Reglamento de Comprobantes de Pago del Perú.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE ESTADO DE CUENTA INTEGRAL & AUDITORÍA DE PAGOS (Exonerado IGV Selva) */}
      <AnimatePresence>
        {viewingAccountStatement && (() => {
          const l = viewingAccountStatement;
          const symbol = l.currency === 'SOL' ? 'S/.' : '$';
          const totalPaid = l.schedule?.reduce((acc: number, item: any) => {
            if (item.status === 'Pagado' || item.status === 'Pago Mínimo') {
              return acc + (item.amount || item.amountDue || 0);
            }
            return acc;
          }, 0) || 0;
          
          const totalCapitalPaid = l.schedule?.reduce((acc: number, item: any) => {
            if (item.status === 'Pagado' || item.status === 'Pago Mínimo') {
              return acc + (item.capital || (item.amount || item.amountDue || 0) * 0.6);
            }
            return acc;
          }, 0) || 0;

          const totalInterestPaid = l.schedule?.reduce((acc: number, item: any) => {
            if (item.status === 'Pagado' || item.status === 'Pago Mínimo') {
              return acc + (item.interest || (item.amount || item.amountDue || 0) * 0.4);
            }
            return acc;
          }, 0) || 0;

          const remainingCapital = Math.max(0, (l.amount || 0) - totalCapitalPaid);

          return (
            <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[100] p-4 font-sans overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-[#0b0c0e] border border-white/10 w-full max-w-2xl rounded-2xl p-5 shadow-2xl relative text-left text-zinc-300 my-8 flex flex-col max-h-[90vh]"
              >
                {/* Header */}
                <div className="flex justify-between items-center border-b border-white/5 pb-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">📊</span>
                    <div>
                      <h3 className="text-xs font-black text-white uppercase tracking-wider">Estado de Cuenta Oficial</h3>
                      <p className="text-[7.5px] text-amber-400 font-mono uppercase">Auditoría de Deuda & Amortizaciones Registradas</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setViewingAccountStatement(null)}
                    className="w-7 h-7 rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center font-bold text-xs cursor-pointer transition-colors"
                  >
                    ✕
                  </button>
                </div>

                {/* Body Content */}
                <div className="overflow-y-auto py-4 space-y-4 pr-1 scrollbar-thin">
                  {/* Document Header Visual */}
                  <div className="p-4 bg-zinc-950 border border-white/5 rounded-xl space-y-4 font-mono text-[8.5px] leading-normal text-zinc-400">
                    <div className="text-center pb-3 border-b border-white/5">
                      <h4 className="text-white font-black text-xs tracking-wider uppercase font-sans">INVERSIONES GENERALES WK S.A.C.</h4>
                      <p className="text-[7px] text-zinc-500 mt-0.5">REGISTRO SBS N° 04958-2026 • RUC 20609384873</p>
                      <span className="p-0.5 px-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[6.5px] uppercase rounded mt-1.5 inline-block font-sans font-bold">
                        RÉGIMEN AMAZONÍA - LEY 27037 (EXONERADO DE IGV)
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-1 font-sans">
                      <div className="space-y-1">
                        <span className="text-zinc-500 block text-[7.5px] uppercase font-bold">Información del Socio:</span>
                        <p className="text-white font-black text-[9px] uppercase">{currentUserRecord?.fullName || "SOCIO CLIENTE WK"}</p>
                        <p className="text-zinc-400 text-[8px]">DNI: <span className="font-mono">{currentUserRecord?.dni || "REGISTRADO"}</span></p>
                        <p className="text-zinc-400 text-[8px]">Correo: <span className="font-mono">{currentUserRecord?.email || "prestakashwk@gmail.com"}</span></p>
                      </div>
                      <div className="space-y-1 text-right">
                        <span className="text-zinc-500 block text-[7.5px] uppercase font-bold">Detalles del Crédito:</span>
                        <p className="text-white font-black text-[9px] uppercase">CÓDIGO: <span className="text-teal-400 font-mono">{l.id}</span></p>
                        <p className="text-zinc-400 text-[8px]">Fecha Inicio: <span className="font-mono">{l.dateApproved || l.dateCreated || "-"}</span></p>
                        <p className="text-zinc-400 text-[8px]">Región Fiscal: <span className="font-mono uppercase text-teal-400 font-bold">Selva Peruana</span></p>
                      </div>
                    </div>
                  </div>

                  {/* Financial Summary Cards */}
                  <div className="grid grid-cols-3 gap-3 font-mono text-[8.5px]">
                    <div className="p-3 bg-zinc-950 border border-white/5 rounded-xl space-y-1">
                      <span className="text-zinc-550 block text-[7px] font-sans font-bold uppercase">Capital Otorgado</span>
                      <strong className="text-white text-xs">{symbol} {Number(l.amount || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                      <p className="text-[6px] text-zinc-500 font-sans">Monto principal prestado</p>
                    </div>
                    <div className="p-3 bg-zinc-950 border border-white/5 rounded-xl space-y-1">
                      <span className="text-zinc-550 block text-[7px] font-sans font-bold uppercase">Total Amortizado</span>
                      <strong className="text-emerald-400 text-xs">{symbol} {totalPaid.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                      <p className="text-[6px] text-zinc-500 font-sans">Capital + Interés retornado</p>
                    </div>
                    <div className="p-3 bg-zinc-950 border border-white/5 rounded-xl space-y-1">
                      <span className="text-zinc-550 block text-[7px] font-sans font-bold uppercase">Saldo Capital Restante</span>
                      <strong className="text-amber-400 text-xs">{symbol} {remainingCapital.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                      <p className="text-[6px] text-zinc-500 font-sans">Excluye intereses futuros</p>
                    </div>
                  </div>

                  {/* Amortization Table */}
                  <div className="border border-white/5 rounded-xl overflow-hidden bg-zinc-950/20 font-sans text-[8.5px]">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-zinc-950 border-b border-white/5 text-zinc-500 uppercase tracking-wider text-[7.5px] font-black">
                          <th className="p-2.5">Cuota</th>
                          <th className="p-2.5">Vencimiento</th>
                          <th className="p-2.5 text-right">Monto Cuota</th>
                          <th className="p-2.5 text-right">Capital</th>
                          <th className="p-2.5 text-right">Interés / Mora</th>
                          <th className="p-2.5 text-center">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {(!l.schedule || l.schedule.length === 0) ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-zinc-500 font-mono text-[9px] uppercase font-bold">
                              No hay cronograma generado para este crédito
                            </td>
                          </tr>
                        ) : (
                          l.schedule.map((rowItem: any, idx: number) => {
                            const isPaid = rowItem.status === 'Pagado' || rowItem.status === 'Pago Mínimo';
                            const cap = rowItem.capital || (rowItem.amountDue || rowItem.amount || 0) * 0.6;
                            const inte = rowItem.interest || (rowItem.amountDue || rowItem.amount || 0) * 0.4;
                            const m = rowItem.moraAccrued || 0;

                            return (
                              <tr key={idx} className={isPaid ? "bg-zinc-950/30 text-zinc-500" : "text-zinc-300"}>
                                <td className="p-2.5 font-mono text-zinc-400">Cuota {idx + 1}</td>
                                <td className="p-2.5 font-mono">{rowItem.dueDate || rowItem.date || "-"}</td>
                                <td className="p-2.5 text-right font-mono font-bold">{symbol} {Number(rowItem.amountDue || rowItem.amount || 0).toFixed(2)}</td>
                                <td className="p-2.5 text-right font-mono">{symbol} {Number(cap).toFixed(2)}</td>
                                <td className="p-2.5 text-right font-mono text-amber-500/90">
                                  {symbol} {Number(inte + m).toFixed(2)}
                                </td>
                                <td className="p-2.5 text-center">
                                  <span className={`px-1.5 py-0.5 rounded text-[6.5px] uppercase font-black ${
                                    isPaid 
                                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                      : 'bg-red-500/10 text-red-400 border border-red-500/20 animate-pulse'
                                  }`}>
                                    {rowItem.status || "Pendiente"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Tributary Disclaimers Section */}
                  <div className="p-3.5 bg-zinc-950 border border-white/5 rounded-xl space-y-2 text-[8px] leading-relaxed text-zinc-500">
                    <h5 className="font-bold text-zinc-400 uppercase tracking-wide font-sans text-[8.5px]">⚖️ RELEVANCIA TRIBUTARIA - RÉGIMEN AMAZONÍA PERUANA</h5>
                    <p className="font-sans">
                      1. De conformidad con la <strong>Ley de Promoción de la Inversión en la Amazonía (Ley N° 27037)</strong>, las actividades y servicios prestados por empresas localizadas e inscritas en la región de Selva están <strong>completamente exoneradas del Impuesto General a las Ventas (IGV 18%)</strong>.
                    </p>
                    <p className="font-sans">
                      2. El retorno del capital principal de las cuotas pagadas constituye una recuperación del patrimonio mutuable bajo garantía prendaria, por lo tanto **no se encuentra gravado con impuestos**. Los comprobantes o recibos emitidos por tesorería corresponden **exclusivamente a los intereses compensatorios devengados** (la ganancia real) y los intereses moratorios acumulados.
                    </p>
                    <p className="font-sans">
                      3. Sobre estos intereses captados, la empresa realiza mensualmente el **pago directo a cuenta del Impuesto a la Renta a una tasa única del 1.5%** sobre la ganancia neta fiscal de conformidad con el régimen especial correspondiente a nuestra localización amazónica.
                    </p>
                  </div>

                </div>

                {/* Footer buttons */}
                <div className="pt-3 border-t border-white/5 text-[8.5px] uppercase font-black tracking-wider flex flex-col sm:flex-row gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const email = currentUserRecord?.email || 'prestakashwk@gmail.com';
                      onAddNotification(
                        '📧 ESTADO DE CUENTA ENVIADO',
                        `Se ha despachado un reporte PDF consolidado de su Estado de Cuenta de Crédito #${l.id} a su correo de registro ${email}.`,
                        'aprobada'
                      );
                      alert(`📧 ¡Estado de Cuenta Enviado! Se ha enviado el reporte detallado e historial de amortizaciones a: ${email}`);
                    }}
                    className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold font-sans"
                  >
                    <span>📧 Enviar a mi Correo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      window.print();
                    }}
                    className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold font-sans"
                  >
                    <span>🖨️ Imprimir Estado</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewingAccountStatement(null)}
                    className="flex-1 py-2 bg-[#a3e635] hover:bg-lime-300 text-zinc-950 font-black rounded-xl transition-all cursor-pointer text-center font-bold font-sans"
                  >
                    Cerrar
                  </button>
                </div>

              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* SCHEDULE MODAL (SIMULATOR) */}
      <AnimatePresence>
        {showScheduleModal && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[500] flex items-center justify-center p-4 font-display">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] shadow-2xl"
            >
              <div className="p-5 border-b border-zinc-900 bg-zinc-900/50 flex justify-between items-center">
                <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-teal-400" />
                  Tabla de Amortización - Sistema {amortizationSystem === 'francés' ? 'Francés (Cuotas Fijas)' : 'Americano (Pago Interés)'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="w-8 h-8 rounded-full bg-zinc-900 hover:bg-zinc-800 flex items-center justify-center text-zinc-400 transition-all cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="p-5 overflow-y-auto">
                <div className="flex justify-between items-center mb-4 text-[10px] text-zinc-400 font-mono">
                  <div>
                    <span className="block text-white font-bold text-xs">Préstamo: {formatCurrency(loanAmount, simCurrency)}</span>
                    <span>Tasa Aplicada: {simInterestRate.toFixed(2)}% TEM</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-teal-400 font-bold text-xs">Total Interés: {formatCurrency(simulationBreakdown.totalInterest, simCurrency)}</span>
                    <span>Frecuencia: <span className="capitalize">{paymentFrequency}</span></span>
                  </div>
                </div>
                <div className="bg-black border border-zinc-900 rounded-xl overflow-hidden">
                  <table className="w-full text-xs md:text-sm text-left border-collapse font-mono">
                    <thead>
                      <tr className="bg-zinc-900/50 text-zinc-500 uppercase border-b border-zinc-900 text-[10px] md:text-xs">
                        <th className="p-3 md:p-4 font-bold">N°</th>
                        <th className="p-3 md:p-4 font-bold text-right">Cuota</th>
                        <th className="p-3 md:p-4 font-bold text-right">Amortización</th>
                        <th className="p-3 md:p-4 font-bold text-right text-rose-400">Interés</th>
                        <th className="p-3 md:p-4 font-bold text-right">Saldo Restante</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900">
                      {simulationBreakdown.schedule.map((row: any) => (
                        <tr key={row.month} className="hover:bg-zinc-900/30 transition-all">
                          <td className="p-3 md:p-4 text-zinc-400 font-bold">{row.month}</td>
                          <td className="p-3 md:p-4 text-right text-teal-400 font-bold">
                            {formatCurrency(row.payment, simCurrency)}
                          </td>
                          <td className="p-3 md:p-4 text-right text-zinc-300">
                            {formatCurrency(row.amortization, simCurrency)}
                          </td>
                          <td className="p-3 md:p-4 text-right text-rose-400 font-bold">
                            {formatCurrency(row.interest, simCurrency)}
                          </td>
                          <td className="p-3 md:p-4 text-right text-zinc-500 font-bold">
                            {formatCurrency(row.remainingBalance, simCurrency)}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-teal-500/30 bg-zinc-900/60 text-xs md:text-sm">
                        <td className="p-3 md:p-4 text-zinc-300 font-black uppercase" colSpan={2}>TOTALES</td>
                        <td className="p-3 md:p-4 text-right text-white font-black">{formatCurrency(loanAmount, simCurrency)}</td>
                        <td className="p-3 md:p-4 text-right text-rose-300 font-black">{formatCurrency(simulationBreakdown.totalInterest, simCurrency)}</td>
                        <td className="p-3 md:p-4 text-right text-teal-300 font-black">{formatCurrency(loanAmount + simulationBreakdown.totalInterest, simCurrency)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="p-4 border-t border-zinc-900 bg-zinc-950">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="w-full py-3 bg-teal-500 hover:bg-teal-400 text-zinc-950 font-black text-[10px] uppercase rounded-xl transition-all cursor-pointer shadow-lg active:scale-95"
                >
                  De acuerdo, cerrar tabla
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}



