import React, { useState, useMemo } from "react";
import {
  X,
  FileText,
  Coins,
  TrendingUp,
  Sliders,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Phone,
  Mail,
  MapPin,
  ExternalLink,
  DollarSign,
  Briefcase,
  User,
  Building,
  Check,
  Plus,
  ArrowLeft,
  ChevronRight,
  Sparkles,
  Info,
  Clock,
  Printer,
  ChevronDown,
  MessageSquare,
  AlertCircle,
  Scale
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { db } from "../lib/firebase";
import { doc, updateDoc } from "firebase/firestore";

interface ValidatedClientProfileModalProps {
  user: any;
  loans: any[];
  investments: any[];
  onClose: () => void;
  onAddCollectorNote: (userId: string, noteText: string) => Promise<void>;
  onUpdateLimits: (userId: string, sol: number, usd: number, rate: number) => Promise<void>;
  onViewImage?: (imageUrl: string) => void;
  onAddCustomTag?: (userId: string, tag: string) => Promise<void>;
  onRemoveCustomTag?: (userId: string, tag: string) => Promise<void>;
  onUpdateDossier?: (userId: string, fields: any) => Promise<void>;
  initialSelectedLoanId?: string | null;
  initialSelectedInvestmentId?: string | null;
  cajas?: any[];
  onSendCounterOffer?: (loanId: string, amount: number, termMonths: number, rate: number, frequency: string, system: string) => Promise<void>;
  onUpdateLoanStatus?: (loanId: string, status: string) => Promise<void>;
  onDisburseLoanWithCaja?: (loanId: string, cajaId: string, opNum: string, voucherDataUrl: string) => Promise<void>;
  onApproveInvestment?: (invId: string, realAmount: number, opNum: string, bankName: string, cajaId: string) => Promise<void>;
  onRejectInvestment?: (invId: string, reason: string) => Promise<void>;
}

export const ValidatedClientProfileModal: React.FC<ValidatedClientProfileModalProps> = ({
  user,
  loans,
  investments,
  onClose,
  onAddCollectorNote,
  onUpdateLimits,
  onViewImage,
  onAddCustomTag,
  onRemoveCustomTag,
  onUpdateDossier,
  initialSelectedLoanId,
  initialSelectedInvestmentId,
  cajas = [],
  onSendCounterOffer,
  onUpdateLoanStatus,
  onDisburseLoanWithCaja,
  onApproveInvestment,
  onRejectInvestment,
}) => {
  // Navigation: Dossier SBS, Credits, Investments, Governance, Contracts
  const [activeTab, setActiveTab] = useState<'dossier' | 'credits' | 'paid_credits' | 'investments' | 'limits' | 'locations' | 'contracts'>('dossier');
  
  // State for viewing signed contracts inside modal
  const [viewingContractLoan, setViewingContractLoan] = useState<any | null>(null);
  const [viewingContractInvestment, setViewingContractInvestment] = useState<any | null>(null);
  
  // Statistics Currency Filter: 'PEN' | 'USD'
  const [statsCurrency, setStatsCurrency] = useState<'PEN' | 'USD'>('PEN');
  
  // Installments Details view state
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);

  // States for inline credit counter-offer / approval / disbursement
  const [counterAmt, setCounterAmt] = useState<string>("");
  const [counterTrm, setCounterTrm] = useState<string>("");
  const [counterRt, setCounterRt] = useState<string>("");
  const [counterFreq, setCounterFreq] = useState<string>("mensual");
  const [counterSys, setCounterSys] = useState<string>("francés");
  const [disburseCaja, setDisburseCaja] = useState<string>("");
  const [disburseOp, setDisburseOp] = useState<string>("");
  const [disburseVoucher, setDisburseVoucher] = useState<string>("");

  // States for inline investment verification
  const [inlineInvestAmounts, setInlineInvestAmounts] = useState<Record<string, string>>({});
  const [inlineInvestOps, setInlineInvestOps] = useState<Record<string, string>>({});
  const [inlineInvestBanks, setInlineInvestBanks] = useState<Record<string, string>>({});
  const [inlineInvestRejections, setInlineInvestRejections] = useState<Record<string, string>>({});
  const [inlineAllocationCajaId, setInlineAllocationCajaId] = useState<Record<string, string>>({});

  React.useEffect(() => {
    if (initialSelectedLoanId) {
      setSelectedLoanId(initialSelectedLoanId);
      setActiveTab('credits');
    } else if (initialSelectedInvestmentId) {
      setActiveTab('investments');
    }
  }, [initialSelectedLoanId, initialSelectedInvestmentId]);
  
  // Amortization Schedule Tab: 'plan' | 'historial' | 'gestiones' (Inspired by Image 4)
  const [scheduleSubTab, setScheduleSubTab] = useState<'plan' | 'historial' | 'gestiones'>('plan');
  
  // Installments active Filter: 'all' | 'pending' | 'paid' | 'late' (Inspired by Image 4)
  const [installmentFilter, setInstallmentFilter] = useState<'all' | 'pending' | 'paid' | 'late'>('all');

  // Collector Note state
  const [newNote, setNewNote] = useState("");
  const [isSubmittingNote, setIsSubmittingNote] = useState(false);

  // Limits & Governance adjustment states
  const [limitSol, setLimitSol] = useState<number>(user.creditLimitSol || 0);
  const [limitUsd, setLimitUsd] = useState<number>(user.creditLimitUsd || 0);
  const [rate, setRate] = useState<number>((user.approvedInterestRate !== undefined && user.approvedInterestRate !== null) ? user.approvedInterestRate : 15);
  const [isUpdatingLimits, setIsUpdatingLimits] = useState(false);
  const [limitsSuccess, setLimitsSuccess] = useState(false);

  // local dossier editing states
  const [isEditingDossier, setIsEditingDossier] = useState(false);
  const [dossierForm, setDossierForm] = useState<any>({});
  const [isSavingDossier, setIsSavingDossier] = useState(false);

  // Ticket receipt viewing state
  const [viewingReceiptInstallment, setViewingReceiptInstallment] = useState<any | null>(null);

  // Location History custom tagging local state
  const [editingLocId, setEditingLocId] = useState<string | null>(null);
  const [locTagInput, setLocTagInput] = useState<string>("");
  const [isSavingLocTag, setIsSavingLocTag] = useState<boolean>(false);

  const handleUpdateLocationTag = async (logId: string, currentHistory: any[]) => {
    setIsSavingLocTag(true);
    try {
      const updatedHistory = currentHistory.map((item: any) => {
        if (item.id === logId) {
          return { ...item, tag: locTagInput.trim() };
        }
        return item;
      });

      const userRef = doc(db, "users", user.id);
      await updateDoc(userRef, {
        loginLocationHistory: updatedHistory
      });

      setEditingLocId(null);
    } catch (err: any) {
      console.error("Error updating location tag in Firestore:", err);
      alert("Error al actualizar etiqueta: " + err.message);
    } finally {
      setIsSavingLocTag(false);
    }
  };

  // Sync state when prop user changes
  React.useEffect(() => {
    setLimitSol(user.creditLimitSol || 0);
    setLimitUsd(user.creditLimitUsd || 0);
    setRate((user.approvedInterestRate !== undefined && user.approvedInterestRate !== null) ? user.approvedInterestRate : 15);
  }, [user]);

  // Filter global loans/investments for the current active user
  const userLoans = useMemo(() => loans.filter((l) => l.userId === user.id), [loans, user.id]);
  const userInvestments = useMemo(() => 
    investments.filter(
      (i) => i.userId === user.id || i.clientEmail?.toLowerCase() === user.email?.toLowerCase()
    ), [investments, user.id, user.email]
  );

  // Compute Used vs Remaining Credit lines
  const creditLineStats = useMemo(() => {
    const approvedSol = Number(user.creditLimitSol || 0);
    const approvedUsd = Number(user.creditLimitUsd || 0);

    const activeLoans = userLoans.filter(l => l.status !== "Pagado" && l.status !== "denegado");

    const usedSol = activeLoans
      .filter(l => l.currency === "SOL" || l.currency === "soles" || l.currency === "PEN")
      .reduce((sum, l) => sum + Number(l.amount || 0), 0);

    const usedUsd = activeLoans
      .filter(l => l.currency === "USD" || l.currency === "dólares" || l.currency === "dollars")
      .reduce((sum, l) => sum + Number(l.amount || 0), 0);

    const remainingSol = Math.max(0, approvedSol - usedSol);
    const remainingUsd = Math.max(0, approvedUsd - usedUsd);

    return {
      approvedSol,
      approvedUsd,
      usedSol,
      usedUsd,
      remainingSol,
      remainingUsd,
    };
  }, [userLoans, user.creditLimitSol, user.creditLimitUsd]);

  // Start Dossier Edit
  const handleStartEditDossier = () => {
    setDossierForm({
      fullName: user.fullName || "",
      dni: user.dni || "",
      phone: user.phone || "",
      
      academicDegree: user.academic?.degreeLevel || "Profesional",
      careerName: user.academic?.careerName || "",
      institution: user.academic?.institution || "",
      academicStatus: user.academic?.status || "",

      maritalStatus: user.family?.maritalStatus || "Soltero(a)",
      dependentsCount: user.family?.dependentsCount || 0,
      spouseFullName: user.family?.spouseFullName || "",
      spouseDni: user.family?.spouseDni || "",
      spouseWorkplace: user.family?.spouseWorkplace || "",
      spouseMonthlyIncome: user.family?.spouseMonthlyIncome || 0,

      personalRefName: user.personalReference?.fullName || "",
      personalRefPhone: user.personalReference?.phone || "",
      personalRefRel: user.personalReference?.relationship || "",

      familyRefName: user.familyReference?.fullName || "",
      familyRefPhone: user.familyReference?.phone || "",
      familyRefRel: user.familyReference?.relationship || "",

      monthlyIncome: user.economic?.monthlyIncome || 0,
      additionalIncome: user.economic?.additionalIncome || 0,
      monthlyExpenses: user.economic?.monthlyExpenses || 0,
      existingDebts: user.economic?.existingDebts || 0,
      employmentType: user.economic?.employmentType || "Otros",
      rucNumber: user.economic?.rucNumber || "",
      occupation: user.economic?.occupation || "",
      businessSector: user.economic?.businessSector || "",
      companyName: user.economic?.companyName || "",
      workAddress: user.economic?.workAddress || "",
      workPhone: user.economic?.workPhone || "",
      businessYears: user.economic?.businessYears || 0,

      address: user.housing?.address || "",
      district: user.housing?.district || "",
      city: user.housing?.city || "",
      housingType: user.housing?.housingType || "",
      province: user.housing?.province || "",
      department: user.housing?.department || "",
      monthlyRent: user.housing?.monthlyRent || 0,
      timeLiving: user.housing?.timeLiving || "",
    });
    setIsEditingDossier(true);
  };

  // Save Dossier edits
  const handleSaveDossier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateDossier) return;
    setIsSavingDossier(true);
    try {
      await onUpdateDossier(user.id, dossierForm);
      setIsEditingDossier(false);
    } catch (err) {
      console.error("Error saving dossier fields inside modal:", err);
      alert("Error al guardar cambios: " + (err as any).message);
    } finally {
      setIsSavingDossier(false);
    }
  };

  // Automatically deselect loan if it disappears from the active view
  React.useEffect(() => {
    const filteredLoans = userLoans.filter(l => {
      if (activeTab === 'paid_credits') {
        return l.status === "Pagado";
      } else {
        return l.status !== "Pagado";
      }
    });
    
    if (selectedLoanId) {
      const isStillInList = filteredLoans.some(l => l.id === selectedLoanId);
      if (!isStillInList) {
        setSelectedLoanId(null);
      }
    }
  }, [userLoans, activeTab]);

  // Handle note submission for collector/caller actions
  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    setIsSubmittingNote(true);
    try {
      await onAddCollectorNote(user.id, newNote);
      setNewNote("");
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmittingNote(false);
    }
  };

  // Handle Governance (Limits & Personal interest rate) updates
  const handleLimitsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingLimits(true);
    setLimitsSuccess(false);
    try {
      await onUpdateLimits(user.id, Number(limitSol), Number(limitUsd), Number(rate));
      setLimitsSuccess(true);
      setTimeout(() => setLimitsSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdatingLimits(false);
    }
  };

  // Find Currently Selected Loan Details
  const activeLoan = useMemo(() => userLoans.find(l => l.id === selectedLoanId), [userLoans, selectedLoanId]);

  React.useEffect(() => {
    if (activeLoan) {
      setCounterAmt(activeLoan.amount?.toString() || "");
      setCounterTrm(activeLoan.termMonths?.toString() || "");
      setCounterRt((activeLoan.interestRate || user.approvedInterestRate || 15).toString());
      setCounterFreq(activeLoan.paymentFrequency || "mensual");
      setCounterSys(activeLoan.amortizationSystem || "francés");
      setDisburseCaja("");
      setDisburseOp("");
      setDisburseVoucher("");
    }
  }, [activeLoan, user]);

  // Compute dynamic loan totals for Image 3 Progress Bar
  const computedLoanStats = useMemo(() => {
    if (!activeLoan) return null;
    const schedule = activeLoan.schedule || [];
    const totalInstallments = schedule.length;
    const paidInstallments = schedule.filter((i: any) => i.status === "Pagado").length;
    
    // Sum schedule payments for accurate numbers
    const totalAmount = schedule.reduce((sum: number, i: any) => sum + Number(i.payment || 0), 0) || (activeLoan.amount * (1 + (activeLoan.interestRate || 20) / 100));
    const paidAmount = schedule.filter((i: any) => i.status === "Pagado").reduce((sum: number, i: any) => sum + Number(i.payment || 0), 0);
    const progressPercent = totalAmount > 0 ? Math.round((paidAmount / totalAmount) * 100) : 0;

    return {
      totalInstallments,
      paidInstallments,
      totalAmount,
      paidAmount,
      progressPercent
    };
  }, [activeLoan]);

  const isPendingCredit = useMemo(() => activeLoan && (activeLoan.status === 'pendiente_revision' || activeLoan.status === 'Pendiente'), [activeLoan]);
  const isUnderOffer = useMemo(() => activeLoan && (activeLoan.status === 'pending_client_acceptance' || activeLoan.status === 'Contra-ofertado'), [activeLoan]);
  const isPendingDisbursement = useMemo(() => activeLoan && (activeLoan.status === 'Pendiente de Desembolso' || activeLoan.status === 'aprobado'), [activeLoan]);

  // Filters the installments of the selected loan based on pill selection (Inspired by Image 4)
  const filteredInstallments = useMemo(() => {
    if (!activeLoan || !activeLoan.schedule) return [];
    return activeLoan.schedule.filter((inst: any) => {
      if (installmentFilter === 'all') return true;
      if (installmentFilter === 'pending') return inst.status === "Pendiente" || inst.status === "En revisión";
      if (installmentFilter === 'paid') return inst.status === "Pagado";
      if (installmentFilter === 'late') return inst.status === "Atrasado";
      return true;
    });
  }, [activeLoan, installmentFilter]);

  // Compute overall totals for interest and principal across all loans
  const globalCreditStats = useMemo(() => {
    let pendingCapitalSol = 0;
    let pendingCapitalUsd = 0;
    let pendingInterestSol = 0;
    let pendingInterestUsd = 0;
    
    let activePaidInterestSol = 0;
    let activePaidInterestUsd = 0;
    let activePaidCapitalSol = 0;
    let activePaidCapitalUsd = 0;

    let overdueCapitalSol = 0;
    let overdueCapitalUsd = 0;
    let overdueInterestSol = 0;
    let overdueInterestUsd = 0;

    let totalPaidInterestSol = 0;
    let totalPaidInterestUsd = 0;
    let totalBorrowedSol = 0;
    let totalBorrowedUsd = 0;
    let completedLoansCountSol = 0;
    let completedLoansCountUsd = 0;

    let totalPaidInstallmentsSol = 0;
    let totalPaidInstallmentsUsd = 0;
    let totalOverdueInstallmentsSol = 0;
    let totalOverdueInstallmentsUsd = 0;
    let totalVigenteInstallmentsSol = 0;
    let totalVigenteInstallmentsUsd = 0;

    userLoans.forEach(loan => {
      const isPaid = loan.status === "Pagado";
      const isDenied = loan.status === "denegado" || loan.status === "rechazado";
      const isPendingRevision = loan.status === "pendiente_revision" || loan.status === "Pendiente" || loan.status === "Solicitado";
      const isUsd = loan.currency === "USD" || loan.currency === "dólares" || loan.currency === "dollars";

      const schedule = loan.schedule || [];

      if (isPaid) {
        // Only for fully paid loans, calculate total borrowed and paid interest
        if (isUsd) {
          completedLoansCountUsd++;
          totalBorrowedUsd += Number(loan.amount || 0);
        } else {
          completedLoansCountSol++;
          totalBorrowedSol += Number(loan.amount || 0);
        }

        if (schedule.length > 0) {
          schedule.forEach((inst: any) => {
            const int = Number(inst.interest || inst.interes || inst.payment * 0.2 || 0);
            if (inst.status === "Pagado") {
              if (isUsd) {
                totalPaidInterestUsd += int;
              } else {
                totalPaidInterestSol += int;
              }
            }
          });
        } else {
          const calculatedInt = Number(loan.amount || 0) * (Number(loan.interestRate || 15) / 100);
          if (isUsd) {
            totalPaidInterestUsd += calculatedInt;
          } else {
            totalPaidInterestSol += calculatedInt;
          }
        }
      } else if (!isDenied && !isPendingRevision) {
        // Active loans (not paid, not denied, not pending revision)
        if (schedule.length > 0) {
          schedule.forEach((inst: any) => {
            const cap = Number(inst.capital || inst.principal || inst.payment * 0.8 || 0);
            const int = Number(inst.interest || inst.interes || inst.payment * 0.2 || 0);
            const isOverdue = inst.status === "Vencido" || inst.status === "Mora" || inst.status === "vencido" || inst.status === "mora";
            
            if (isUsd) {
              totalVigenteInstallmentsUsd++;
            } else {
              totalVigenteInstallmentsSol++;
            }

            if (inst.status === "Pagado") {
              if (isUsd) {
                totalPaidInstallmentsUsd++;
                activePaidCapitalUsd += cap;
                activePaidInterestUsd += int;
              } else {
                totalPaidInstallmentsSol++;
                activePaidCapitalSol += cap;
                activePaidInterestSol += int;
              }
            } else {
              // Unpaid amounts
              if (isUsd) {
                pendingCapitalUsd += cap;
                pendingInterestUsd += int;
                if (isOverdue) {
                  overdueCapitalUsd += cap;
                  overdueInterestUsd += int;
                  totalOverdueInstallmentsUsd++;
                }
              } else {
                pendingCapitalSol += cap;
                pendingInterestSol += int;
                if (isOverdue) {
                  overdueCapitalSol += cap;
                  overdueInterestSol += int;
                  totalOverdueInstallmentsSol++;
                }
              }
            }
          });
        } else {
          if (isUsd) {
            pendingCapitalUsd += Number(loan.amount || 0);
            pendingInterestUsd += Number(loan.amount || 0) * (Number(loan.interestRate || 15) / 100);
          } else {
            pendingCapitalSol += Number(loan.amount || 0);
            pendingInterestSol += Number(loan.amount || 0) * (Number(loan.interestRate || 15) / 100);
          }
        }
      }
    });

    const totalCalculatedBillsSol = totalPaidInstallmentsSol + totalOverdueInstallmentsSol;
    const punctualityScoreSol = totalCalculatedBillsSol > 0
      ? Math.round((totalPaidInstallmentsSol / totalCalculatedBillsSol) * 100)
      : 100;

    const totalCalculatedBillsUsd = totalPaidInstallmentsUsd + totalOverdueInstallmentsUsd;
    const punctualityScoreUsd = totalCalculatedBillsUsd > 0
      ? Math.round((totalPaidInstallmentsUsd / totalCalculatedBillsUsd) * 100)
      : 100;

    const averageLoanAmountSol = completedLoansCountSol > 0 ? totalBorrowedSol / completedLoansCountSol : 0;
    const averageLoanAmountUsd = completedLoansCountUsd > 0 ? totalBorrowedUsd / completedLoansCountUsd : 0;
    const totalReturnedSol = totalBorrowedSol + totalPaidInterestSol;
    const totalReturnedUsd = totalBorrowedUsd + totalPaidInterestUsd;

    return {
      pendingCapitalSol,
      pendingCapitalUsd,
      pendingInterestSol,
      pendingInterestUsd,
      activePaidInterestSol,
      activePaidInterestUsd,
      activePaidCapitalSol,
      activePaidCapitalUsd,
      overdueCapitalSol,
      overdueCapitalUsd,
      overdueInterestSol,
      overdueInterestUsd,
      totalPaidInterestSol,
      totalPaidInterestUsd,
      totalBorrowedSol,
      totalBorrowedUsd,
      completedLoansCountSol,
      completedLoansCountUsd,
      averageLoanAmountSol,
      averageLoanAmountUsd,
      totalReturnedSol,
      totalReturnedUsd,
      totalPaidInstallmentsSol,
      totalPaidInstallmentsUsd,
      totalOverdueInstallmentsSol,
      totalOverdueInstallmentsUsd,
      totalVigenteInstallmentsSol,
      totalVigenteInstallmentsUsd,
      punctualityScoreSol,
      punctualityScoreUsd
    };
  }, [userLoans]);

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-start sm:items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto font-sans cursor-pointer"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="bg-[#0b0b0d] border border-zinc-850 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden relative flex flex-col my-4 text-zinc-300 text-xs cursor-default"
      >
        
        {/* 1. COMPACT NATIVE HEADER BLOCK (Inspired by Image 3) */}
        <div className="p-5 border-b border-zinc-900 bg-zinc-950 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative">
          
          <div className="flex items-center gap-3.5">
            {/* Back Arrow button */}
            <button
              onClick={onClose}
              className="p-2.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-teal-400 hover:text-teal-300 rounded-2xl transition cursor-pointer"
              title="Cerrar Panel"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            
            <div className="text-left">
              <span className="text-[8px] font-black tracking-widest text-[#4ade80] bg-[#116a54]/15 border border-[#1b856b]/25 px-2 py-0.5 rounded-full uppercase font-mono">
                Socio Activo
              </span>
              <h2 className="text-base font-black text-white uppercase tracking-tight mt-1 flex items-baseline gap-1.5">
                {user.fullName}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 mt-1 font-mono text-[9.5px] text-zinc-400">
                <span>DNI: <strong className="text-white">{user.dni || "-"}</strong></span>
                <span className="text-zinc-700">•</span>
                <span>ID: <strong className="text-teal-400">{user.id?.substring(0, 8)}</strong></span>
              </div>
            </div>
          </div>

          {/* Quick Contact & Info Actions row */}
          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            {user.phone && (
              <a
                href={`https://api.whatsapp.com/send?phone=${user.phone.replace(/\+/g, "").replace(/\s+/g, "").replace(/-/g, "")}&text=Hola%20${encodeURIComponent(user.fullName || "")},%20te%20escribimos%20desde%20la%2520administraci%C3%B3n%20de%20Prestakash.`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 sm:flex-initial py-2.5 px-4 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-400 font-bold rounded-2xl transition text-center flex items-center justify-center gap-1.5"
              >
                💬 WhatsApp
              </a>
            )}
            
            {/* Selfie Avatar display on top right (Inspired by Image 3) */}
            {user.documents?.selfie ? (
              <img
                src={user.documents.selfie}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-2xl object-cover border border-zinc-800"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#116a54]/25 to-[#0d4f3d]/25 text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-black text-lg">
                {user.fullName ? user.fullName[0].toUpperCase() : "S"}
              </div>
            )}
          </div>
        </div>

        {/* 2. TAB NAV PILLS (Inspired by Image 3 tab bar) */}
        <div className="flex flex-row flex-nowrap bg-[#111115] border-b border-zinc-900 p-1.5 overflow-x-auto scrollbar-x-visible gap-1 pb-2">
          <button
            onClick={() => setActiveTab('dossier')}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'dossier'
                ? "bg-zinc-900 text-white border border-zinc-800"
                : "text-zinc-400 hover:text-white border border-transparent bg-transparent"
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-sky-400" />
            Expediente SBS
          </button>
          
          <button
            onClick={() => {
              setActiveTab('credits');
              const activeLoans = userLoans.filter(l => l.status !== "Pagado");
              if (activeLoans.length > 0) {
                setSelectedLoanId(activeLoans[0].id);
              } else {
                setSelectedLoanId(null);
              }
            }}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'credits'
                ? "bg-zinc-900 text-white border border-zinc-800"
                : "text-zinc-400 hover:text-white border border-transparent bg-transparent"
            }`}
          >
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            Créditos Activos ({userLoans.filter(l => l.status !== "Pagado").length})
          </button>

          <button
            onClick={() => {
              setActiveTab('paid_credits');
              const paidLoans = userLoans.filter(l => l.status === "Pagado");
              if (paidLoans.length > 0) {
                setSelectedLoanId(paidLoans[0].id);
              } else {
                setSelectedLoanId(null);
              }
            }}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'paid_credits'
                ? "bg-zinc-900 text-white border border-zinc-800"
                : "text-zinc-400 hover:text-white border border-transparent bg-transparent"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            Créditos Pagados ({userLoans.filter(l => l.status === "Pagado").length})
          </button>
          
          <button
            onClick={() => setActiveTab('investments')}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'investments'
                ? "bg-zinc-900 text-white border border-zinc-800"
                : "text-zinc-400 hover:text-white border border-transparent bg-transparent"
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-[#4ade80]" />
            Inversiones ({userInvestments.length})
          </button>
          
          <button
            onClick={() => setActiveTab('limits')}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'limits'
                ? "bg-zinc-900 text-white border border-zinc-800"
                : "text-zinc-400 hover:text-white border border-transparent bg-transparent"
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-teal-400" />
            Gobernanza & Tasas
          </button>

          <button
            onClick={() => setActiveTab('locations')}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'locations'
                ? "bg-zinc-900 text-white border border-zinc-800"
                : "text-zinc-400 hover:text-white border border-transparent bg-transparent"
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-rose-400" />
            Historial GPS ({user.loginLocationHistory?.length || 0})
          </button>

          <button
            onClick={() => setActiveTab('contracts')}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'contracts'
                ? "bg-zinc-900 text-white border border-zinc-800"
                : "text-zinc-400 hover:text-white border border-transparent bg-transparent"
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-indigo-400" />
            Contratos ({userLoans.length + userInvestments.length})
          </button>
        </div>

        {/* COMPACT DEBT LIMITS & STATS BAR (Requested by User) */}
        {(activeTab === 'credits' || activeTab === 'paid_credits' || activeTab === 'limits') && (
          <div className="mx-5 mt-4 p-4.5 bg-gradient-to-r from-zinc-950 to-[#0e0e11] border border-zinc-900 rounded-2xl flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 w-full">
              {/* Soles Limit Card */}
              <div className="space-y-1 text-left">
                <div className="text-[8.5px] uppercase font-bold text-zinc-400 flex items-center gap-1">
                  <Coins className="w-3 h-3 text-[#4ade80]" /> Línea Soles (PEN)
                </div>
                <div className="text-sm font-black text-white font-mono">
                  S/. {creditLineStats.approvedSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="flex justify-between text-[8px] font-mono text-zinc-500 pt-0.5">
                  <span>Usado: S/. {creditLineStats.usedSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  <span className="text-emerald-400 font-bold">Disponible: S/. {creditLineStats.remainingSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>

              {/* Dollars Limit Card */}
              <div className="space-y-1 text-left">
                <div className="text-[8.5px] uppercase font-bold text-zinc-400 flex items-center gap-1">
                  <DollarSign className="w-3 h-3 text-sky-400" /> Línea Dólares (USD)
                </div>
                <div className="text-sm font-black text-white font-mono">
                  $ {creditLineStats.approvedUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="flex justify-between text-[8px] font-mono text-zinc-500 pt-0.5">
                  <span>Usado: $ {creditLineStats.usedUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  <span className="text-sky-400 font-bold">Disponible: $ {creditLineStats.remainingUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>

              {/* General TEM Interest Rate & Quick Actions */}
              <div className="col-span-2 sm:col-span-1 flex flex-row sm:flex-col justify-between items-center sm:items-start gap-2 border-t sm:border-t-0 sm:border-l border-zinc-900 pt-2 sm:pt-0 sm:pl-4">
                <div className="text-left">
                  <div className="text-[8.5px] uppercase font-bold text-zinc-400">
                    Tasa Pre-Establecida
                  </div>
                  <div className="text-sm font-black text-emerald-400 font-mono">
                    {rate}% TEM
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('limits')}
                  className="py-1.5 px-3 bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30 text-teal-400 font-bold rounded-xl transition cursor-pointer text-[8px] uppercase tracking-wider font-mono shrink-0"
                >
                  ⚙️ Cambiar Tasa/Línea
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. CORE MODAL INTERFACE BODY */}
        <div className="p-5 flex-1 overflow-y-visible md:overflow-y-auto max-h-none md:max-h-[68vh] bg-[#0b0b0d]">
          <AnimatePresence mode="wait">
            
            {/* TAB A: DOSSIER SBS DETAILS */}
            {activeTab === 'dossier' && (
              <motion.div
                key="dossier"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="w-full text-left"
              >
                {isEditingDossier ? (
                  <form onSubmit={handleSaveDossier} className="w-full space-y-5 text-left font-sans text-xs">
                    <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
                      <div>
                        <h3 className="text-sm font-black text-white uppercase tracking-tight flex items-center gap-1.5 font-mono">
                          ✏️ Editar Expediente / Formulario Completo
                        </h3>
                        <p className="text-[9.5px] text-zinc-500 font-sans mt-0.5">
                          Modifique los datos declarados por el cliente para el expediente de riesgo SBS.
                        </p>
                      </div>
                      <div className="flex gap-2 font-mono">
                        <button
                          type="button"
                          onClick={() => setIsEditingDossier(false)}
                          className="px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-400 font-bold rounded-xl text-[9px] uppercase cursor-pointer transition"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={isSavingDossier}
                          className="px-4 py-1.5 bg-teal-400 hover:bg-teal-300 text-zinc-950 font-black rounded-xl text-[9px] uppercase cursor-pointer transition flex items-center gap-1.5 shadow-lg shadow-teal-500/10"
                        >
                          {isSavingDossier ? "Guardando..." : "Guardar Cambios"}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {/* 1. Datos Personales */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5">
                        <span className="text-[9px] font-mono font-black text-sky-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          👤 Datos Personales
                        </span>
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label className="text-zinc-500 text-[9px] uppercase font-bold">Nombre Completo:</label>
                            <input
                              type="text"
                              value={dossierForm.fullName}
                              onChange={(e) => setDossierForm({ ...dossierForm, fullName: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                              className="w-full bg-black border border-zinc-850 focus:border-sky-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              required
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-zinc-500 text-[9px] uppercase font-bold">DNI / Documento:</label>
                            <input
                              type="text"
                              value={dossierForm.dni}
                              onChange={(e) => setDossierForm({ ...dossierForm, dni: e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() })}
                              className="w-full bg-black border border-zinc-850 focus:border-sky-500/50 rounded-xl px-3 py-2 text-white font-mono text-[11px]"
                              required
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-zinc-500 text-[9px] uppercase font-bold">Celular:</label>
                            <input
                              type="text"
                              value={dossierForm.phone}
                              onChange={(e) => setDossierForm({ ...dossierForm, phone: e.target.value.replace(/\D/g, '') })}
                              className="w-full bg-black border border-zinc-850 focus:border-sky-500/50 rounded-xl px-3 py-2 text-white font-mono text-[11px]"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 2. Información Académica */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5">
                        <span className="text-[9px] font-mono font-black text-amber-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          🎓 Información Académica
                        </span>
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label className="text-zinc-500 text-[9px] uppercase font-bold">Grado/Nivel:</label>
                            <select
                              value={dossierForm.academicDegree}
                              onChange={(e) => setDossierForm({ ...dossierForm, academicDegree: e.target.value })}
                              className="w-full bg-black border border-zinc-850 focus:border-amber-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                            >
                              <option value="Técnico">Técnico</option>
                              <option value="Universitario">Universitario</option>
                              <option value="Profesional">Profesional</option>
                              <option value="Maestría/Sujeto">Maestría / Postgrado</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-zinc-500 text-[9px] uppercase font-bold">Carrera:</label>
                            <input
                              type="text"
                              value={dossierForm.careerName}
                              onChange={(e) => setDossierForm({ ...dossierForm, careerName: e.target.value.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ .,\/-]/g, '') })}
                              className="w-full bg-black border border-zinc-850 focus:border-amber-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-zinc-500 text-[9px] uppercase font-bold">Institución:</label>
                            <input
                              type="text"
                              value={dossierForm.institution}
                              onChange={(e) => setDossierForm({ ...dossierForm, institution: e.target.value.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ .,\/-]/g, '') })}
                              className="w-full bg-black border border-zinc-850 focus:border-amber-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-zinc-500 text-[9px] uppercase font-bold">Estado:</label>
                            <input
                              type="text"
                              value={dossierForm.academicStatus}
                              onChange={(e) => setDossierForm({ ...dossierForm, academicStatus: e.target.value.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ .,\/-]/g, '') })}
                              placeholder="Egresado, Bachiller, Titulado..."
                              className="w-full bg-black border border-zinc-850 focus:border-amber-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 3. Situación Familiar */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5">
                        <span className="text-[9px] font-mono font-black text-teal-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          👥 Situación Familiar
                        </span>
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label className="text-zinc-500 text-[9px] uppercase font-bold">Estado Civil:</label>
                            <select
                              value={dossierForm.maritalStatus}
                              onChange={(e) => setDossierForm({ ...dossierForm, maritalStatus: e.target.value })}
                              className="w-full bg-black border border-zinc-850 focus:border-teal-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                            >
                              <option value="Soltero(a)">Soltero(a)</option>
                              <option value="Casado(a)">Casado(a)</option>
                              <option value="Divorciado(a)">Divorciado(a)</option>
                              <option value="Viudo(a)">Viudo(a)</option>
                              <option value="Conviviente">Conviviente</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-zinc-500 text-[9px] uppercase font-bold">Carga Familiar (Dependientes):</label>
                            <input
                              type="number" step="any"
                              value={dossierForm.dependentsCount}
                              onChange={(e) => setDossierForm({ ...dossierForm, dependentsCount: Number(e.target.value) })}
                              className="w-full bg-black border border-zinc-850 focus:border-teal-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              min="0"
                            />
                          </div>
                          {dossierForm.maritalStatus === "Casado(a)" && (
                            <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl space-y-2.5">
                              <span className="text-[8px] text-zinc-550 uppercase font-mono font-bold block">Datos del Cónyuge:</span>
                              <div className="space-y-1">
                                <label className="text-zinc-555 text-[8px] uppercase">Nombre Cónyuge:</label>
                                <input
                                  type="text"
                                  value={dossierForm.spouseFullName}
                                  onChange={(e) => setDossierForm({ ...dossierForm, spouseFullName: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                                  className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white text-[10.5px]"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-zinc-555 text-[8px] uppercase">DNI:</label>
                                <input
                                  type="text"
                                  value={dossierForm.spouseDni}
                                  onChange={(e) => setDossierForm({ ...dossierForm, spouseDni: e.target.value.replace(/\D/g, '') })}
                                  className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white font-mono text-[10.5px]"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 4. Perfil Económico */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5 col-span-1 md:col-span-2 lg:col-span-3">
                        <span className="text-[9px] font-mono font-black text-[#4ade80] uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          💼 Perfil Económico y Capacidad de Pago
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4.5">
                          <div className="space-y-3">
                            <div className="space-y-1">
                              <label className="text-zinc-500 text-[9px] uppercase font-bold">Sueldo Principal (S/.):</label>
                              <input
                                type="number" step="any"
                                value={dossierForm.monthlyIncome}
                                onChange={(e) => setDossierForm({ ...dossierForm, monthlyIncome: Number(e.target.value) })}
                                className="w-full bg-black border border-zinc-850 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-white font-mono text-[11px]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-500 text-[9px] uppercase font-bold">Ingresos Extras (S/.):</label>
                              <input
                                type="number" step="any"
                                value={dossierForm.additionalIncome}
                                onChange={(e) => setDossierForm({ ...dossierForm, additionalIncome: Number(e.target.value) })}
                                className="w-full bg-black border border-zinc-850 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-white font-mono text-[11px]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-500 text-[9px] uppercase font-bold">Gastos Mensuales (S/.):</label>
                              <input
                                type="number" step="any"
                                value={dossierForm.monthlyExpenses}
                                onChange={(e) => setDossierForm({ ...dossierForm, monthlyExpenses: Number(e.target.value) })}
                                className="w-full bg-black border border-zinc-850 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-white font-mono text-[11px]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-500 text-[9px] uppercase font-bold">Deudas Vigentes (S/.):</label>
                              <input
                                type="number" step="any"
                                value={dossierForm.existingDebts}
                                onChange={(e) => setDossierForm({ ...dossierForm, existingDebts: Number(e.target.value) })}
                                className="w-full bg-black border border-zinc-850 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-white font-mono text-[11px]"
                              />
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div className="space-y-1">
                              <label className="text-zinc-550 text-[9px] uppercase font-bold">Pago Sueldo:</label>
                              <select
                                value={dossierForm.salaryPaymentMethod || 'transferencia'}
                                onChange={(e) => setDossierForm({ ...dossierForm, salaryPaymentMethod: e.target.value })}
                                className="w-full bg-black border border-zinc-850 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              >
                                <option value="transferencia">Transferencia</option>
                                <option value="efectivo">Efectivo</option>
                                <option value="cheque">Cheque</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-550 text-[9px] uppercase font-bold">Régimen Laboral:</label>
                              <select
                                value={dossierForm.employmentType}
                                onChange={(e) => setDossierForm({ ...dossierForm, employmentType: e.target.value })}
                                className="w-full bg-black border border-zinc-850 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              >
                                <option value="Dependiente">Dependiente</option>
                                <option value="Independiente">Independiente</option>
                                <option value="Otros">Otros / Jubilado</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-550 text-[9px] uppercase font-bold">Ocupación / Cargo:</label>
                              <input
                                type="text"
                                value={dossierForm.occupation}
                                onChange={(e) => setDossierForm({ ...dossierForm, occupation: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                                className="w-full bg-black border border-zinc-850 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-550 text-[9px] uppercase font-bold">Número de RUC:</label>
                              <input
                                type="text"
                                value={dossierForm.rucNumber}
                                onChange={(e) => setDossierForm({ ...dossierForm, rucNumber: e.target.value.replace(/\D/g, '').substring(0, 11) })}
                                className="w-full bg-black border border-zinc-850 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-white font-mono text-[11px]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-550 text-[9px] uppercase font-bold">Sector de Negocio:</label>
                              <input
                                type="text"
                                value={dossierForm.businessSector}
                                onChange={(e) => setDossierForm({ ...dossierForm, businessSector: e.target.value.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ .,\/-]/g, '') })}
                                className="w-full bg-black border border-zinc-850 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              />
                            </div>
                          </div>

                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl space-y-3">
                            <div className="space-y-1">
                              <label className="text-zinc-550 text-[8px] uppercase">Razón Social Empresa:</label>
                              <input
                                type="text"
                                value={dossierForm.companyName}
                                onChange={(e) => setDossierForm({ ...dossierForm, companyName: e.target.value.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ .,\/-]/g, '') })}
                                className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white text-[10.5px]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-550 text-[8px] uppercase">Dirección Laboral:</label>
                              <input
                                type="text"
                                value={dossierForm.workAddress}
                                onChange={(e) => setDossierForm({ ...dossierForm, workAddress: e.target.value.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ .,\/-]/g, '') })}
                                className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white text-[10.5px]"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="space-y-1">
                                <label className="text-zinc-550 text-[8px] uppercase">Antigüedad (años):</label>
                                <input
                                  type="number" step="any"
                                  value={dossierForm.businessYears}
                                  onChange={(e) => setDossierForm({ ...dossierForm, businessYears: Number(e.target.value) })}
                                  className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white text-[10.5px]"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-zinc-550 text-[8px] uppercase">Telf. Laboral:</label>
                                <input
                                  type="text"
                                  value={dossierForm.workPhone}
                                  onChange={(e) => setDossierForm({ ...dossierForm, workPhone: e.target.value.replace(/\D/g, '') })}
                                  className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white font-mono text-[10.5px]"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 5. Vivienda y Residencia */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5 col-span-1 md:col-span-2">
                        <span className="text-[9px] font-mono font-black text-teal-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          🏠 Residencia y Vivienda
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-3">
                            <div className="space-y-1">
                              <label className="text-zinc-500 text-[9px] uppercase font-bold">Dirección Declarada:</label>
                              <input
                                type="text"
                                value={dossierForm.address}
                                onChange={(e) => setDossierForm({ ...dossierForm, address: e.target.value.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ .,\/-]/g, '') })}
                                className="w-full bg-black border border-zinc-850 focus:border-teal-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-500 text-[9px] uppercase font-bold">Distrito:</label>
                              <input
                                type="text"
                                value={dossierForm.district}
                                onChange={(e) => setDossierForm({ ...dossierForm, district: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                                className="w-full bg-black border border-zinc-850 focus:border-teal-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-500 text-[9px] uppercase font-bold">Provincia:</label>
                              <input
                                type="text"
                                value={dossierForm.province}
                                onChange={(e) => setDossierForm({ ...dossierForm, province: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                                className="w-full bg-black border border-zinc-850 focus:border-teal-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              />
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div className="space-y-1">
                              <label className="text-zinc-500 text-[9px] uppercase font-bold">Tipo de Vivienda:</label>
                              <select
                                value={dossierForm.housingType}
                                onChange={(e) => setDossierForm({ ...dossierForm, housingType: e.target.value })}
                                className="w-full bg-black border border-zinc-850 focus:border-teal-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              >
                                <option value="Propia">Propia</option>
                                <option value="Alquilada">Alquilada</option>
                                <option value="Familiar">Familiar</option>
                                <option value="Otros">Otros</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="text-zinc-500 text-[9px] uppercase font-bold">Departamento:</label>
                              <input
                                type="text"
                                value={dossierForm.department}
                                onChange={(e) => setDossierForm({ ...dossierForm, department: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                                className="w-full bg-black border border-zinc-850 focus:border-teal-500/50 rounded-xl px-3 py-2 text-white text-[11px]"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="space-y-1">
                                <label className="text-zinc-500 text-[8.5px] uppercase font-bold">Alquiler (S/.):</label>
                                <input
                                  type="number" step="any"
                                  value={dossierForm.monthlyRent}
                                  onChange={(e) => setDossierForm({ ...dossierForm, monthlyRent: Number(e.target.value) })}
                                  className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1.5 text-white font-mono text-[11px]"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-zinc-500 text-[8.5px] uppercase font-bold">Tiempo Residencia:</label>
                                <input
                                  type="text"
                                  value={dossierForm.timeLiving}
                                  onChange={(e) => setDossierForm({ ...dossierForm, timeLiving: e.target.value })}
                                  placeholder="Ej: 5 años"
                                  className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1.5 text-white text-[11px]"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 6. Referencias */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5">
                        <span className="text-[9px] font-mono font-black text-amber-500 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          📞 Referencias de Contacto
                        </span>
                        <div className="space-y-3.5">
                          <div className="p-3 bg-black/45 border border-zinc-900 rounded-xl space-y-2">
                            <span className="text-[8px] text-amber-400 font-bold uppercase block">1. Referencia Personal:</span>
                            <input
                              type="text"
                              value={dossierForm.personalRefName}
                              onChange={(e) => setDossierForm({ ...dossierForm, personalRefName: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                              placeholder="Nombre Completo"
                              className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white text-[10.5px]"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={dossierForm.personalRefPhone}
                                onChange={(e) => setDossierForm({ ...dossierForm, personalRefPhone: e.target.value.replace(/\D/g, '') })}
                                placeholder="Teléfono"
                                className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white font-mono text-[10.5px]"
                              />
                              <input
                                type="text"
                                value={dossierForm.personalRefRel}
                                onChange={(e) => setDossierForm({ ...dossierForm, personalRefRel: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                                placeholder="Relación"
                                className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white text-[10.5px]"
                              />
                            </div>
                          </div>

                          <div className="p-3 bg-black/45 border border-zinc-900 rounded-xl space-y-2">
                            <span className="text-[8px] text-teal-400 font-bold uppercase block">2. Referencia Familiar:</span>
                            <input
                              type="text"
                              value={dossierForm.familyRefName}
                              onChange={(e) => setDossierForm({ ...dossierForm, familyRefName: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                              placeholder="Nombre Completo"
                              className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white text-[10.5px]"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={dossierForm.familyRefPhone}
                                onChange={(e) => setDossierForm({ ...dossierForm, familyRefPhone: e.target.value.replace(/\D/g, '') })}
                                placeholder="Teléfono"
                                className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white font-mono text-[10.5px]"
                              />
                              <input
                                type="text"
                                value={dossierForm.familyRefRel}
                                onChange={(e) => setDossierForm({ ...dossierForm, familyRefRel: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '') })}
                                placeholder="Relación"
                                className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white text-[10.5px]"
                              />
                            </div>
                          </div>
                          
                          <div className="p-3 bg-black/45 border border-zinc-900 rounded-xl space-y-2">
                            <span className="text-[8px] text-blue-400 font-bold uppercase block">3. Red Social Activa:</span>
                            <input
                              type="text"
                              value={dossierForm.socialMediaUrl || ''}
                              onChange={(e) => setDossierForm({ ...dossierForm, socialMediaUrl: e.target.value })}
                              placeholder="Enlace de Facebook o Instagram"
                              className="w-full bg-black border border-zinc-850 rounded-xl px-2 py-1 text-white text-[10.5px]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 border-t border-zinc-900 pt-3 font-mono">
                      <button
                        type="button"
                        onClick={() => setIsEditingDossier(false)}
                        className="px-4 py-2 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-400 font-bold rounded-xl text-[10px] uppercase cursor-pointer transition"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={isSavingDossier}
                        className="px-5 py-2 bg-teal-400 hover:bg-teal-300 text-zinc-950 font-black rounded-xl text-[10px] uppercase cursor-pointer transition"
                      >
                        {isSavingDossier ? "Guardando cambios..." : "Guardar Ficha de Deudor"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-zinc-950 p-3 rounded-2xl border border-zinc-900">
                      <div className="text-[10px] font-sans text-zinc-400 font-medium">
                        🔍 Puede visualizar toda la información declarada por el socio en su postulación.
                      </div>
                      <button
                        type="button"
                        onClick={handleStartEditDossier}
                        className="py-1.5 px-3 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-400 font-black rounded-xl text-[9px] uppercase tracking-wider font-mono cursor-pointer transition flex items-center gap-1.5"
                      >
                        ✏️ Editar Expediente
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-left">
                      {/* Academic profile */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5">
                        <span className="text-[9px] font-mono font-black text-amber-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          🎓 Información Académica
                        </span>
                        <div className="space-y-2.5 font-sans">
                          <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                            <span className="text-zinc-550">Grado/Nivel:</span>
                            <strong className="text-white font-bold">{user.academic?.degreeLevel || "No Registrado"}</strong>
                          </div>
                          <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                            <span className="text-zinc-550">Carrera:</span>
                            <strong className="text-zinc-300 font-bold max-w-[150px] truncate" title={user.academic?.careerName}>{user.academic?.careerName || "No Registrado"}</strong>
                          </div>
                          <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                            <span className="text-zinc-550">Institución:</span>
                            <strong className="text-zinc-300 font-bold max-w-[150px] truncate" title={user.academic?.institution}>{user.academic?.institution || "No Registrado"}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-zinc-550">Estado:</span>
                            <strong className="text-emerald-400 font-bold uppercase">{user.academic?.status || "No Registrado"}</strong>
                          </div>
                        </div>
                      </div>

                      {/* Family Details */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5">
                        <span className="text-[9px] font-mono font-black text-teal-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          👥 Situación Familiar y Conyugal
                        </span>
                        <div className="space-y-2.5 font-sans">
                          <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                            <span className="text-zinc-550">Estado Civil:</span>
                            <strong className="text-white font-bold">{user.family?.maritalStatus || "No Registrado"}</strong>
                          </div>
                          <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                            <span className="text-zinc-555">Carga Familiar:</span>
                            <strong className="text-white font-bold">{user.family?.dependentsCount || 0} dependientes</strong>
                          </div>
                          {user.family?.maritalStatus === "Casado(a)" && user.family?.spouseFullName ? (
                            <div className="pt-2 bg-black/40 p-3 rounded-xl space-y-1 text-[10px] border border-zinc-900">
                              <div className="text-teal-300 font-black truncate">Cónyuge: {user.family.spouseFullName}</div>
                              <div className="text-zinc-400">DNI: <span className="text-white font-mono">{user.family.spouseDni || "-"}</span></div>
                              <div className="text-zinc-400">Empleo: <span className="text-white">{user.family.spouseWorkplace || "-"}</span></div>
                              {user.family.spouseMonthlyIncome > 0 && (
                                <div className="text-[#4ade80] font-mono text-[9px] font-bold">Ingreso: S/. {user.family.spouseMonthlyIncome}</div>
                              )}
                            </div>
                          ) : (
                            <div className="text-zinc-650 italic text-[10px]">Sin cónyuge registrado</div>
                          )}
                        </div>
                      </div>

                      {/* References */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5">
                        <span className="text-[9px] font-mono font-black text-amber-500 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          📞 Contactos de Referencia / Aval
                        </span>
                        <div className="space-y-2.5 text-[10px]">
                          {user.personalReference ? (
                            <div className="p-2.5 bg-black/45 border border-zinc-900 rounded-xl space-y-0.5">
                              <span className="text-[7.5px] text-amber-400 font-black uppercase font-mono block">Referencia Personal (Amigo/Aval):</span>
                              <div className="text-white font-bold truncate">{user.personalReference.fullName}</div>
                              <div className="text-zinc-300 font-mono">Cel: {user.personalReference.phone}</div>
                              <div className="text-zinc-500 text-[8px] uppercase">Relación: {user.personalReference.relationship || "Aval"}</div>
                            </div>
                          ) : (
                            <div className="text-zinc-550 italic text-center py-2 font-sans">Sin Referencia Personal</div>
                          )}
                          {user.familyReference ? (
                            <div className="p-2.5 bg-black/45 border border-zinc-900 rounded-xl space-y-0.5">
                              <span className="text-[7.5px] text-teal-400 font-black uppercase font-mono block">Referencia Familiar (Pariente):</span>
                              <div className="text-white font-bold truncate">{user.familyReference.fullName}</div>
                              <div className="text-zinc-300 font-mono">Cel: {user.familyReference.phone}</div>
                              <div className="text-zinc-500 text-[8px] uppercase">Vínculo: {user.familyReference.relationship || "Familiar"}</div>
                            </div>
                          ) : (
                            <div className="text-zinc-550 italic text-center py-2 font-sans">Sin Referencia Familiar</div>
                          )}
                        </div>
                      </div>

                      {/* Economic details */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5 col-span-1 md:col-span-2 lg:col-span-3">
                        <span className="text-[9px] font-mono font-black text-[#4ade80] uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          💼 Perfil Económico, Solvencia y Capacidad de Pago
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4.5">
                          <div className="space-y-2.5 font-sans">
                            <div className="flex justify-between border-b border-zinc-900/50 pb-1.5">
                              <span className="text-zinc-500">Sueldo Principal:</span>
                              <strong className="text-emerald-400 font-mono">
                                S/. {Number(user.economic?.monthlyIncome || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </strong>
                            </div>
                            <div className="flex justify-between border-b border-zinc-900/50 pb-1.5">
                              <span className="text-zinc-500">Ingresos Extra:</span>
                              <strong className="text-teal-400 font-mono">
                                S/. {Number(user.economic?.additionalIncome || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </strong>
                            </div>
                            <div className="flex justify-between border-b border-zinc-900/50 pb-1.5">
                              <span className="text-zinc-500">Gastos Mensuales:</span>
                              <strong className="text-rose-400 font-mono">
                                S/. {Number(user.economic?.monthlyExpenses || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-zinc-500">Deudas Vigentes:</span>
                              <strong className="text-red-400 font-mono">
                                S/. {Number(user.economic?.existingDebts || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </strong>
                            </div>
                          </div>

                          <div className="space-y-2.5 font-sans border-t md:border-t-0 md:border-l md:border-r border-zinc-900/55 md:px-4.5">
                            <div className="flex justify-between">
                              <span className="text-zinc-500">Pago Sueldo:</span>
                              <span className="text-white uppercase font-bold">{user.economic?.salaryPaymentMethod || "No Registrado"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-zinc-500">Régimen Laboral:</span>
                              <span className="text-white uppercase font-bold">{user.economic?.employmentType || "No Registrado"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-zinc-500">Ocupación / Cargo:</span>
                              <span className="text-white uppercase font-bold truncate max-w-[130px]" title={user.economic?.occupation}>{user.economic?.occupation || "No Registrado"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-zinc-500">RUC Registrado:</span>
                              <span className="text-amber-400 font-mono font-bold">{user.economic?.rucNumber || "No Declarado"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-zinc-500">Sector de Negocio:</span>
                              <span className="text-zinc-300 font-bold truncate max-w-[130px]" title={user.economic?.businessSector}>{user.economic?.businessSector || "No Registrado"}</span>
                            </div>
                          </div>

                          <div className="bg-black/45 p-3.5 rounded-xl border border-zinc-900 space-y-2 text-[10.5px]">
                            <div><span className="text-zinc-550 uppercase text-[8px] font-mono block">Razón Social Empresa</span> <strong className="text-white">{user.economic?.companyName || "-"}</strong></div>
                            <div><span className="text-zinc-550 uppercase text-[8px] font-mono block">Dirección Laboral</span> <strong className="text-zinc-300 uppercase text-[9.5px] truncate block" title={user.economic?.workAddress}>{user.economic?.workAddress || "-"}</strong></div>
                            <div className="flex justify-between pt-1">
                              <div><span className="text-zinc-550 uppercase text-[8px] font-mono block">Telf. Laboral</span> <strong className="text-zinc-300 font-mono">{user.economic?.workPhone || "-"}</strong></div>
                              <div className="text-right"><span className="text-zinc-555 uppercase text-[8px] font-mono block">Antigüedad</span> <strong className="text-[#4ade80]">{user.economic?.businessYears || 0} años</strong></div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Housing details */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5 col-span-1 md:col-span-2">
                        <span className="text-[9px] font-mono font-black text-teal-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          🏠 Residencia y Vivienda Declarada
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4.5">
                          <div className="space-y-2 font-sans text-left">
                            <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                              <span className="text-zinc-500">Tipo de Vivienda:</span>
                              <span className="text-white font-bold uppercase">{user.housing?.housingType || "No Registrado"}</span>
                            </div>
                            <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                              <span className="text-zinc-500">Alquiler/Hipoteca:</span>
                              <span className="text-white font-mono font-bold">
                                S/. {Number(user.housing?.monthlyPayment || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-zinc-500">Tiempo Residencia:</span>
                              <span className="text-zinc-300 font-bold">{user.housing?.yearsLivingThere || 0} años</span>
                            </div>
                          </div>

                          <div className="space-y-1.5 bg-black/40 p-3 rounded-xl border border-zinc-900 text-[10px]">
                            <div>
                              <span className="text-zinc-500 text-[8px] uppercase font-mono block">Dirección Residencia</span>
                              <strong className="text-zinc-200 block uppercase text-[9px] break-words leading-relaxed">
                                {user.housing?.address || "No Registrada"}, {user.housing?.district || ""} - {user.housing?.province || ""}
                              </strong>
                            </div>
                            {user.housing?.housingLandmark && (
                              <div className="pt-1.5 border-t border-zinc-900 mt-1.5">
                                <span className="text-zinc-550 text-[8px] uppercase font-mono block">Referencia Ubicación</span>
                                <span className="text-amber-400 font-bold uppercase text-[9px]">{user.housing.housingLandmark}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Bank Accounts */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5">
                        <span className="text-[9px] font-mono font-black text-amber-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          🏦 Cuentas Bancarias Registradas
                        </span>
                        <div className="space-y-2.5 max-h-none md:max-h-40 overflow-y-visible md:overflow-y-auto pr-1">
                          {user.bankAccounts && user.bankAccounts.length > 0 ? (
                            user.bankAccounts.map((account: any, idx: number) => (
                              <div
                                key={account.id || idx}
                                className="bg-black p-3 rounded-xl border border-zinc-900 flex justify-between items-center text-[10px]"
                              >
                                <div>
                                  <span className="text-emerald-400 font-bold block text-[10.5px]">
                                    {account.bankName}
                                  </span>
                                  <span className="text-zinc-400 block font-mono text-[8.5px] select-all">
                                    CCI: {account.cci || account.accountNumber || "No declarado"}
                                  </span>
                                </div>
                                <div className="text-right font-mono">
                                  <strong className="text-white block font-bold">
                                    {account.currency}
                                  </strong>
                                  <span className="text-zinc-550 text-[8px] uppercase">
                                    {account.type || "Ahorros"}
                                  </span>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="text-zinc-500 italic text-center py-4 font-sans">
                              Sin cuentas bancarias registradas.
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Dossier Digital de Documentos */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5 col-span-1 md:col-span-2 lg:col-span-3">
                        <span className="text-[9px] font-mono font-black text-rose-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          📁 Expediente Digital de Documentos y Compliance SBS
                        </span>
                        <p className="text-[10px] text-zinc-500 -mt-1 font-sans">
                          Haga clic sobre cualquiera de las imágenes cargadas para abrirla en alta definición, rotarla o aplicar zoom de auditoría.
                        </p>
                        
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
                          {[
                            { key: "selfie", label: "Selfie de Rostro", url: user.documents?.selfie },
                            { key: "dniFront", label: "DNI Frontal", url: user.documents?.dniFront },
                            { key: "dniBack", label: "DNI Reverso", url: user.documents?.dniBack },
                            { key: "utilityBill", label: "Recibo de Servicios", url: user.documents?.utilityBill }
                          ].map((doc) => (
                            <div
                              key={doc.key}
                              className="bg-black/40 border border-zinc-900 rounded-xl p-2.5 flex flex-col items-center text-center gap-2 font-sans"
                            >
                              <span className="text-[9.5px] font-bold text-zinc-400 truncate w-full">
                                {doc.label}
                              </span>
                              
                              {doc.url ? (
                                <div className="relative group w-full aspect-video rounded-lg overflow-hidden border border-zinc-850 bg-zinc-950 flex items-center justify-center">
                                  <img
                                    src={doc.url}
                                    alt={doc.label}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                  />
                                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <button
                                      type="button"
                                      onClick={() => onViewImage?.(doc.url)}
                                      className="px-2.5 py-1 bg-rose-500 hover:bg-rose-400 text-white font-mono text-[8px] uppercase tracking-wider font-black rounded-lg transition-all scale-95 group-hover:scale-100 cursor-pointer shadow-lg shadow-rose-500/10"
                                    >
                                      🔎 Ver Detalle
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="w-full aspect-video rounded-lg border border-dashed border-zinc-800 flex items-center justify-center bg-zinc-950/20 text-[9px] text-zinc-600 font-mono italic">
                                  No Presentado
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Custom Tags Section */}
                      <div className="bg-zinc-950 p-4.5 rounded-2xl border border-zinc-900 space-y-3.5 col-span-1 md:col-span-2 lg:col-span-3">
                        <span className="text-[9px] font-mono font-black text-emerald-400 uppercase tracking-wider block border-b border-zinc-900 pb-2">
                          🏷️ Etiquetas Personalizadas y Gestión de Categorías
                        </span>
                        <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                          <div className="flex flex-wrap gap-1.5 flex-1">
                            {user.customTags && user.customTags.length > 0 ? (
                              user.customTags.map((tag: string, idx: number) => (
                                <span
                                  key={idx}
                                  className="px-2.5 py-1 text-[9px] font-bold uppercase rounded-lg border border-emerald-500/20 text-emerald-300 bg-emerald-500/5 flex items-center gap-1 font-sans tracking-wide"
                                >
                                  <span>#{tag}</span>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveCustomTag?.(user.id, tag)}
                                    className="text-emerald-500 hover:text-red-400 font-bold ml-1 transition-colors cursor-pointer text-[10px]"
                                  >
                                    ✕
                                  </button>
                                </span>
                              ))
                            ) : (
                              <span className="text-zinc-550 italic text-[10px] py-1">
                                Sin etiquetas personalizadas. Añada una abajo para categorizar este socio.
                              </span>
                            )}
                          </div>

                          {/* Tag input form */}
                          <div className="flex gap-2 w-full md:w-auto shrink-0">
                            <input
                              type="text"
                              placeholder="Ej: Excelente, VIP, Avalado"
                              id="newCustomTagInput"
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  const val = (e.target as HTMLInputElement).value.trim();
                                  if (val) {
                                    onAddCustomTag?.(user.id, val);
                                    (e.target as HTMLInputElement).value = "";
                                  }
                                }
                              }}
                              className="flex-1 md:w-56 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500/40 font-bold placeholder-zinc-600"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const input = document.getElementById("newCustomTagInput") as HTMLInputElement;
                                const val = input?.value.trim();
                                if (val) {
                                  onAddCustomTag?.(user.id, val);
                                  input.value = "";
                                }
                              }}
                              className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl transition-all cursor-pointer font-sans"
                            >
                              Añadir
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* TAB B: ACTIVE LOANS OPERATIONS AND PAYMENTS (Inspired by Image 3 & 4) */}
            {(activeTab === 'credits' || activeTab === 'paid_credits') && (
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="space-y-5 text-left w-full"
              >
                {/* Dynamic Metrics Panel (Specific to Active/Paid Tab) */}
                <div className="bg-[#0b0b0d] border border-zinc-900 rounded-2xl overflow-hidden p-4 space-y-3.5">
                  <div className="flex items-center justify-between border-b border-zinc-900 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Scale className="w-4 h-4 text-teal-400" />
                      <h4 className="text-[11px] font-black uppercase text-white tracking-wider">
                        {activeTab === 'credits' 
                          ? 'Consolidado de Créditos Activos (Vigentes)' 
                          : 'Historial Consolidado de Créditos Pagados (Cerrados)'}
                      </h4>
                    </div>
                    <span className="text-[8px] bg-zinc-900 border border-zinc-800 text-zinc-400 px-2 py-0.5 rounded-lg font-mono">
                      Auditoría SBS Directa
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {activeTab === 'credits' ? (
                      /* Active Credits Panel */
                      <div className="p-4 bg-zinc-950/60 border border-zinc-900/80 rounded-xl space-y-3">
                        <span className="text-[10px] font-extrabold text-teal-400 uppercase tracking-wide block">
                          📊 Resumen de Créditos Activos (Vigentes)
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 text-xs font-mono">
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-zinc-500 text-[9px] uppercase block">Créditos Activos</span>
                            <strong className="text-white text-xs font-bold block mt-1">
                              SOL: {userLoans.filter(l => l.currency === 'SOL' && l.status !== 'Pagado' && l.status?.toLowerCase() !== 'rechazado').length} | USD: {userLoans.filter(l => l.currency === 'USD' && l.status !== 'Pagado' && l.status?.toLowerCase() !== 'rechazado').length}
                            </strong>
                          </div>
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-rose-400 text-[9px] uppercase block font-bold">Capital Pendiente</span>
                            <strong className="text-rose-400 text-xs font-black block mt-1 leading-tight">
                              S/. {globalCreditStats.pendingCapitalSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br />
                              $ {globalCreditStats.pendingCapitalUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-teal-400 text-[9px] uppercase block font-bold font-sans">Cap. Amortizado</span>
                            <strong className="text-teal-400 text-xs font-black block mt-1 leading-tight">
                              S/. {globalCreditStats.activePaidCapitalSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br />
                              $ {globalCreditStats.activePaidCapitalUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-emerald-400 text-[9px] uppercase block font-bold font-sans">Interés Pagado</span>
                            <strong className="text-emerald-400 text-xs font-black block mt-1 leading-tight">
                              S/. {globalCreditStats.activePaidInterestSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br />
                              $ {globalCreditStats.activePaidInterestUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-amber-400 text-[9px] uppercase block font-bold font-sans">Interés x Cobrar</span>
                            <strong className="text-amber-400 text-xs font-black block mt-1 leading-tight">
                              S/. {globalCreditStats.pendingInterestSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br />
                              $ {globalCreditStats.pendingInterestUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-red-400 text-[9px] uppercase block font-bold font-sans">Monto en Mora</span>
                            <strong className="text-red-400 text-xs font-black block mt-1 leading-tight">
                              S/. {globalCreditStats.overdueCapitalSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br />
                              $ {globalCreditStats.overdueCapitalUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                        </div>
                        <div className="flex justify-between border-t border-zinc-900 pt-2 text-[9.5px] font-mono">
                          <span className="text-zinc-500">Score de Puntualidad Promedio:</span>
                          <span className="text-emerald-400 font-bold">Soles: {globalCreditStats.punctualityScoreSol}% | Dólares: {globalCreditStats.punctualityScoreUsd}%</span>
                        </div>
                      </div>
                    ) : (
                      /* Completed/Paid Credits Panel */
                      <div className="p-4 bg-zinc-950/60 border border-zinc-900/80 rounded-xl space-y-3">
                        <span className="text-[10px] font-extrabold text-emerald-400 uppercase tracking-wide block">
                          ✅ Histórico de Créditos Pagados (Cerrados)
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs font-mono">
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-zinc-500 text-[9px] uppercase block">Créditos Pagados</span>
                            <strong className="text-white text-xs font-bold block mt-1">
                              SOL: {globalCreditStats.completedLoansCountSol} | USD: {globalCreditStats.completedLoansCountUsd}
                            </strong>
                          </div>
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-zinc-400 text-[9px] uppercase block font-sans">Capital Prestado</span>
                            <strong className="text-zinc-300 text-xs font-bold block mt-1 leading-tight">
                              S/. {globalCreditStats.totalBorrowedSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br />
                              $ {globalCreditStats.totalBorrowedUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-emerald-400 text-[9px] uppercase block font-bold font-sans">Interés Percibido</span>
                            <strong className="text-emerald-400 text-xs font-bold block mt-1 leading-tight">
                              S/. {globalCreditStats.totalPaidInterestSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br />
                              $ {globalCreditStats.totalPaidInterestUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-teal-400 text-[9px] uppercase block font-bold font-sans">Monto Recuperado</span>
                            <strong className="text-teal-400 text-xs font-bold block mt-1 leading-tight">
                              S/. {globalCreditStats.totalReturnedSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br />
                              $ {globalCreditStats.totalReturnedUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl">
                            <span className="text-amber-400 text-[9px] uppercase block font-bold font-sans">Ticket Promedio</span>
                            <strong className="text-amber-400 text-xs font-bold block mt-1 leading-tight">
                              S/. {globalCreditStats.averageLoanAmountSol.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br />
                              $ {globalCreditStats.averageLoanAmountUsd.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Multicredit Over-indebtedness Protection Assessment (Only show under active loans) */}
                  {activeTab === 'credits' && (() => {
                    const activeLoansCount = userLoans.filter(l => l.status !== "Pagado" && l.status?.toLowerCase() !== "rechazado").length;
                    if (activeLoansCount === 0) return null;

                    // Compute total scheduled payments in current month
                    const solActivePayments = userLoans.filter(l => l.currency === 'SOL' && l.status !== 'Pagado' && l.status?.toLowerCase() !== 'rechazado')
                      .reduce((acc, curr) => acc + Number(curr.monthlyInstallment || (curr.amount / (curr.termMonths || 1))), 0);
                    const usdActivePayments = userLoans.filter(l => l.currency === 'USD' && l.status !== 'Pagado' && l.status?.toLowerCase() !== 'rechazado')
                      .reduce((acc, curr) => acc + Number(curr.monthlyInstallment || (curr.amount / (curr.termMonths || 1))), 0);

                    const isCriticalMultiloan = activeLoansCount >= 3;
                    const clientIncome = (Number(user.economic?.monthlyIncome || 0) + Number(user.economic?.additionalIncome || 0)) || 3500;
                    const baseExpensesAndDebts = Number(user.economic?.monthlyExpenses || 0) + Number(user.economic?.existingDebts || 0);
                    const totalDeductionSolEquivalent = solActivePayments + (usdActivePayments * 3.75) + baseExpensesAndDebts; // Convert USD to SOL for simple DTI
                    const dtiRatio = clientIncome > 0 ? Math.round((totalDeductionSolEquivalent / clientIncome) * 100) : 0;

                    return (
                      <div className={`p-3 border rounded-xl space-y-2 mt-2 transition-all ${
                        isCriticalMultiloan || dtiRatio > 40
                          ? "bg-rose-950/15 border-rose-500/30"
                          : "bg-[#111113]/80 border-zinc-900"
                      }`}>
                        <div className="flex items-center gap-1.5">
                          <AlertTriangle className={`w-4 h-4 ${isCriticalMultiloan || dtiRatio > 40 ? "text-rose-400 animate-pulse" : "text-amber-400"}`} />
                          <span className="text-[9.5px] uppercase font-black text-white font-sans tracking-wide">
                            Análisis de Riesgo de Multicrédito y Capacidad de Pago
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[9px] font-mono leading-relaxed text-zinc-400">
                          <div>
                            <span>Créditos Activos Simultáneos:</span>
                            <strong className={`block text-[11px] ${isCriticalMultiloan ? "text-rose-400 font-black" : "text-white"}`}>
                              {activeLoansCount} Operaciones Vigentes
                            </strong>
                          </div>
                          <div>
                            <span>Carga Mensual Estimada:</span>
                            <strong className="block text-white text-[11px]">
                              S/. {solActivePayments.toLocaleString()} / $ {usdActivePayments.toLocaleString()} al mes
                            </strong>
                          </div>
                          <div>
                            <span>Índice de Endeudamiento (DTI):</span>
                            <strong className={`block text-[11px] ${dtiRatio > 40 ? "text-rose-400" : dtiRatio > 25 ? "text-amber-400" : "text-emerald-400"}`}>
                              {dtiRatio}% del ingreso mensual (S/. {clientIncome.toLocaleString()})
                            </strong>
                          </div>
                        </div>

                        {/* Risk Warnings preventing issues */}
                        <div className="border-t border-zinc-900/60 pt-2 mt-1.5 text-[8.5px] text-zinc-500 space-y-1 font-sans">
                          {isCriticalMultiloan && (
                            <p className="text-rose-400/90 font-medium">
                              ⚠️ ALERTA DE RIESGO: El socio tiene {activeLoansCount} créditos vigentes simultáneos. Su exposición al riesgo está incrementada. Evite aprobar solicitudes de ampliación sin garantías líquidas adicionales.
                            </p>
                          )}
                          {dtiRatio > 40 && (
                            <p className="text-rose-400/90 font-medium">
                              ⚠️ ALERTA DE CAPACIDAD: El ratio de endeudamiento supera el límite del 40% de sus ingresos declarados. Existe alto riesgo de mora cruzada entre sus créditos de Soles y Dólares.
                            </p>
                          )}
                          {(!isCriticalMultiloan && dtiRatio <= 40) && (
                            <p className="text-emerald-400/80 font-medium">
                              ✓ RIESGO CONTROLADO: Capacidad de pago saludable con ratio DTI de {dtiRatio}% e historial de créditos consolidado.
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5.5 w-full">
                  {/* Portfolio grid of credits */}
                  {(() => {
                    const filteredLoans = userLoans.filter(l => {
                      if (activeTab === 'paid_credits') {
                        return l.status === "Pagado";
                      } else {
                        return l.status !== "Pagado";
                      }
                    });
                    
                    return filteredLoans.map((loan) => {
                      // Calculate schedule values for this individual loan card progress
                      const schedule = loan.schedule || [];
                      const paidNum = schedule.filter((i: any) => i.status === "Pagado").length;
                      const totalNum = schedule.length;
                      
                      const totalAmt = schedule.reduce((sum: number, i: any) => sum + Number(i.payment || 0), 0) || (loan.amount * (1 + (loan.interestRate || 20) / 100));
                      const paidAmt = schedule.filter((i: any) => i.status === "Pagado").reduce((sum: number, i: any) => sum + Number(i.payment || 0), 0);
                      const percent = totalAmt > 0 ? Math.round((paidAmt / totalAmt) * 100) : 0;

                      return (
                        <div
                          key={loan.id}
                          onClick={() => setSelectedLoanId(loan.id)}
                          className="w-full p-5 rounded-2xl border border-zinc-900 bg-zinc-950/80 hover:bg-zinc-900/40 hover:border-zinc-800 transition-all text-left block cursor-pointer relative overflow-hidden group hover:scale-[1.01] duration-200 shadow-md hover:shadow-emerald-950/5"
                        >
                              {/* Code and Status (Inspired by Image 3) */}
                              <div className="flex justify-between items-center mb-3">
                                <div className="flex items-center gap-2">
                                  {/* Active Green-Teal Icon (Inspired by Image 3) */}
                                  <div className="p-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg">
                                    <TrendingUp className="w-3.5 h-3.5" />
                                  </div>
                                  <span className="bg-zinc-900 text-zinc-400 border border-zinc-800 text-[8.5px] font-black tracking-wider px-2 py-0.5 rounded-lg font-mono">
                                    {loan.id?.substring(0, 8).toUpperCase() || "260619-SDJ"}
                                  </span>
                                </div>

                                <span className={`px-2 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider font-mono border ${
                                  loan.status === "Pagado"
                                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                                    : loan.status === "Atrasado"
                                      ? "bg-rose-500/10 border-rose-500/25 text-rose-400 animate-pulse"
                                      : "bg-amber-500/10 border-amber-500/25 text-amber-400"
                                }`}>
                                  {loan.status || "Solicitado"}
                                </span>
                              </div>

                              {/* Huge main amount text (Inspired by Image 3) */}
                              <div className="mb-2">
                                <span className="text-2xl font-black text-white font-sans">
                                  {loan.currency === 'USD' ? '$' : 'S/.'} {(loan.amount || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>

                              {/* Progress indicators (Inspired by Image 3) */}
                              <div className="space-y-1 mt-3">
                                <div className="flex justify-between text-[9px] font-mono text-zinc-400">
                                  <span>Pagado: {loan.currency === 'USD' ? '$' : 'S/.'} {paidAmt.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                  <span>Total: {loan.currency === 'USD' ? '$' : 'S/.'} {totalAmt.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                                
                                {/* Realistic Horizontal Progress Line */}
                                <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden border border-zinc-800/50">
                                  <div
                                    className="bg-[#4ade80] h-full rounded-full transition-all duration-500"
                                    style={{ width: `${percent}%` }}
                                  />
                                </div>
                                <div className="text-right text-[8px] font-bold text-emerald-400 font-mono">
                                  {percent}% Completado
                                </div>
                              </div>

                              {/* Grid for Loan details (Inspired by Image 3) */}
                              <div className="grid grid-cols-3 gap-2 text-[9.5px] font-mono mt-3.5 border-t border-zinc-900 pt-3">
                                <div>
                                  <span className="text-zinc-550 text-[7.5px] uppercase block">Valor cuota</span>
                                  <strong className="text-white font-bold">
                                    {loan.currency === 'USD' ? '$' : 'S/.'} {Number(schedule[0]?.payment || (totalAmt / (totalNum || 1))).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </strong>
                                </div>
                                <div>
                                  <span className="text-zinc-550 text-[7.5px] uppercase block">Cuotas</span>
                                  <strong className="text-teal-400 font-black">
                                    {paidNum} / {totalNum || loan.durationWeeks || loan.duration || 4}
                                  </strong>
                                </div>
                                <div>
                                  <span className="text-zinc-550 text-[7.5px] uppercase block">Interés pactado</span>
                                  <strong className="text-[#4ade80] font-bold">
                                    {loan.interestRate || user.approvedInterestRate || 15}% TEM
                                  </strong>
                                </div>
                              </div>

                              {/* Extra info lines (Inspired by Image 3) */}
                              <div className="mt-3 bg-black/40 p-2 rounded-xl border border-zinc-900 text-[9px] space-y-1 text-zinc-400">
                                <div className="flex justify-between">
                                  <span className="font-sans">Frecuencia de pagos:</span>
                                  <span className="text-white font-bold uppercase">{loan.paymentFrequency || loan.frequency || "Semanal"}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="font-sans">Fecha Préstamo:</span>
                                  <span className="text-white font-mono">{loan.createdAt ? new Date(loan.createdAt).toLocaleDateString("es-PE") : "No registrado"}</span>
                                </div>
                                {loan.notes && (
                                  <p className="border-t border-zinc-900 pt-1 mt-1 font-sans italic text-zinc-500 text-[8.5px] break-words">
                                    📝 Nota: {loan.notes}
                                  </p>
                                )}
                              </div>

                              {/* Bottom hover action indicator */}
                              <div className="absolute right-3.5 bottom-3.5 opacity-0 group-hover:opacity-100 transition-all text-emerald-400 text-[10px] font-black uppercase tracking-wider font-mono flex items-center gap-1">
                                Ver Detalles <ChevronRight className="w-3.5 h-3.5" />
                              </div>
                            </div>
                          );
                        });
                      })()}
                </div>

                {/* If no loans found */}
                {userLoans.filter(l => {
                  if (activeTab === 'paid_credits') {
                    return l.status === "Pagado";
                  } else {
                    return l.status !== "Pagado";
                  }
                }).length === 0 && (
                  <div className="py-16 text-center text-zinc-550 font-mono italic border border-dashed border-zinc-850 rounded-2xl bg-black/20 px-4 w-full">
                    {activeTab === 'paid_credits'
                      ? "No se registran créditos pagados o completados para este socio."
                      : "No hay créditos vigentes o activos para este socio."}
                  </div>
                )}

                {/* PRESTAKASH-LEVEL PREMIUM EXPEDIENTE POPUP OVERLAY MODAL (Dedicated Credit File page / popup window) */}
                {activeLoan && (
                  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: 15 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 15 }}
                      transition={{ duration: 0.2 }}
                      className="relative w-full max-w-4xl bg-[#09090b] border border-zinc-900 rounded-3xl shadow-2xl p-6 md:p-8 space-y-6 my-8 text-left"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Modal Header */}
                      <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl">
                            <TrendingUp className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="text-[8.5px] font-mono font-black text-teal-400 uppercase tracking-widest block">
                              PRESTAKASH CORE - EXPEDIENTE DE CRÉDITO
                            </span>
                            <h3 className="text-base font-black text-white uppercase tracking-wider mt-0.5">
                              Expediente del Crédito #{activeLoan.id.substring(0, 8).toUpperCase()}
                            </h3>
                            <p className="text-[10px] text-zinc-500 font-mono mt-0.5">ID Único: {activeLoan.id}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedLoanId(null)}
                          className="p-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-850 hover:border-zinc-700 rounded-xl transition cursor-pointer"
                          title="Cerrar Expediente"
                        >
                          <X className="w-5.5 h-5.5" />
                        </button>
                      </div>

                      {/* Modal Content - Scrollable details */}
                      <div className="space-y-5 max-h-[72vh] overflow-y-auto pr-1">
                      {isPendingCredit ? (
                        <div className="p-5 bg-zinc-950 border border-zinc-900 rounded-2xl space-y-4 text-left font-sans shadow-xl">
                          <div className="border-b border-zinc-900 pb-3 flex justify-between items-center">
                            <div>
                              <span className="text-[8px] font-mono font-black text-amber-400 uppercase tracking-widest block">
                                MESA DE APROBACIÓN DE CRÉDITO
                              </span>
                              <h3 className="text-sm font-bold text-white mt-1">
                                Solicitud de Crédito en Revisión
                              </h3>
                            </div>
                            <span className="text-[8px] bg-amber-500/10 border border-amber-500/20 text-amber-400 px-2 py-0.5 rounded font-black font-mono">
                              REV-PENDIENTE
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-black/40 p-3 rounded-xl border border-zinc-900 text-xs">
                            <div>
                              <span className="text-zinc-500 block text-[9px] uppercase">Socio/Cliente</span>
                              <strong className="text-white text-[11px] block truncate">{user.fullName}</strong>
                            </div>
                            <div>
                              <span className="text-zinc-500 block text-[9px] uppercase">Monto Solicitado</span>
                              <strong className="text-lime-400 text-[11px] block">{activeLoan.currency === 'USD' ? '$' : 'S/.'} {activeLoan.amount.toLocaleString()}</strong>
                            </div>
                            <div>
                              <span className="text-zinc-500 block text-[9px] uppercase">Plazo Solicitado</span>
                              <strong className="text-zinc-300 text-[11px] block">{activeLoan.termMonths} meses</strong>
                            </div>
                            <div>
                              <span className="text-zinc-500 block text-[9px] uppercase">Frecuencia / Sistema</span>
                              <strong className="text-zinc-300 text-[11px] block uppercase truncate">{activeLoan.paymentFrequency || 'mensual'} / {activeLoan.amortizationSystem || 'francés'}</strong>
                            </div>
                          </div>

                          {/* COUNTEROFFER BOARD */}
                          <div className="space-y-3.5 bg-zinc-900/30 p-4 rounded-xl border border-white/5">
                            <span className="text-[9px] font-black text-teal-400 uppercase tracking-wider block">
                              Formular Contra-propuesta de Riesgo
                            </span>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs text-zinc-300">
                              <div className="space-y-1.5">
                                <label className="text-[10px] uppercase font-bold text-zinc-400 block">Monto Contra-oferta ({activeLoan.currency})</label>
                                <input
                                  type="number" step="any"
                                  value={counterAmt}
                                  onChange={(e) => setCounterAmt(e.target.value)}
                                  className="w-full bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs"
                                  placeholder="Monto"
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="text-[10px] uppercase font-bold text-zinc-400 block">Plazo Propuesto (Meses)</label>
                                <input
                                  type="number" step="any"
                                  value={counterTrm}
                                  onChange={(e) => setCounterTrm(e.target.value)}
                                  className="w-full bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs"
                                  placeholder="Plazo"
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="text-[10px] uppercase font-bold text-zinc-400 block">Tasa Pactada (% TEM)</label>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={counterRt}
                                  onChange={(e) => setCounterRt(e.target.value)}
                                  className="w-full bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs"
                                  placeholder="Tasa TEM"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs text-zinc-300 pt-1.5">
                              <div className="space-y-1.5">
                                <label className="text-[10px] uppercase font-bold text-zinc-400 block">Frecuencia de Pagos</label>
                                <select
                                  value={counterFreq}
                                  onChange={(e) => setCounterFreq(e.target.value)}
                                  className="w-full bg-black border border-zinc-800 rounded-lg px-2 py-1.5 text-white cursor-pointer"
                                >
                                  <option value="semanal">Semanal (Giro Corto)</option>
                                  <option value="quincenal">Quincenal (Giro Medio)</option>
                                  <option value="mensual">Mensual (Giro Estándar)</option>
                                </select>
                              </div>

                              <div className="space-y-1.5">
                                <label className="text-[10px] uppercase font-bold text-zinc-400 block">Sistema de Amortización</label>
                                <select
                                  value={counterSys}
                                  onChange={(e) => setCounterSys(e.target.value)}
                                  className="w-full bg-black border border-zinc-800 rounded-lg px-2 py-1.5 text-white cursor-pointer"
                                >
                                  <option value="francés">Francés (Cuotas Constantes)</option>
                                  <option value="alemán">Alemán (Amortización Constante)</option>
                                  <option value="simple">Simple / Pago al Vencimiento</option>
                                  <option value="americano">Americano (Interés Solo)</option>
                                </select>
                              </div>
                            </div>
                          </div>

                          {/* Mesa Actions */}
                          <div className="flex flex-wrap gap-2.5 pt-2 justify-end border-t border-zinc-900">
                            <button
                              type="button"
                              onClick={async () => {
                                if (!onUpdateLoanStatus) return;
                                if (confirm(`¿Está seguro de RECHAZAR y denegar permanentemente este crédito?`)) {
                                  await onUpdateLoanStatus(activeLoan.id, "denegado");
                                  alert("Crédito denegado.");
                                }
                              }}
                              className="py-2 px-3 border border-red-500/20 bg-red-950/20 hover:bg-red-900/30 text-red-400 text-xs rounded-xl font-bold uppercase transition-all cursor-pointer"
                            >
                              Denegar Crédito
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                if (!onSendCounterOffer) return;
                                const amt = Number(counterAmt);
                                const trm = Number(counterTrm);
                                const rate = Number(counterRt);
                                if (isNaN(amt) || amt <= 0 || isNaN(trm) || trm <= 0 || isNaN(rate) || rate <= 0) {
                                  alert("Valores inválidos para enviar contra-oferta.");
                                  return;
                                }
                                if (confirm(`¿Enviar esta propuesta alternativa al socio por ${activeLoan.currency} ${amt.toLocaleString()}?`)) {
                                  await onSendCounterOffer(activeLoan.id, amt, trm, rate, counterFreq, counterSys);
                                  alert("Contra-oferta enviada con éxito.");
                                }
                              }}
                              className="py-2 px-3 border border-teal-500/20 bg-teal-950/20 hover:bg-teal-900/30 text-teal-400 text-xs rounded-xl font-bold uppercase transition-all cursor-pointer"
                            >
                              Enviar Contra-oferta
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                if (!onUpdateLoanStatus) return;
                                if (confirm(`¿Está seguro de APROBAR este crédito exactamente con las condiciones solicitadas por el cliente (${activeLoan.currency} ${activeLoan.amount.toLocaleString()})?`)) {
                                  await onUpdateLoanStatus(activeLoan.id, "Pendiente de Desembolso");
                                  alert("Crédito aprobado. Queda pendiente de desembolso.");
                                }
                              }}
                              className="py-2 px-4 border border-[#a3e635]/20 bg-[#a3e635]/10 hover:bg-[#a3e635]/20 text-[#a3e635] text-xs rounded-xl font-black uppercase transition-all cursor-pointer"
                            >
                              Aprobar Directamente
                            </button>
                          </div>
                        </div>
                      ) : isUnderOffer ? (
                        <div className="p-6 bg-zinc-950 border border-zinc-900 rounded-2xl text-center space-y-4 text-left font-sans shadow-xl">
                          <div className="mx-auto w-12 h-12 rounded-full bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 text-xl">
                            💬
                          </div>
                          <div className="space-y-1 text-center">
                            <h4 className="font-bold text-zinc-300">Contra-oferta Enviada</h4>
                            <p className="text-[10px] text-zinc-500 max-w-sm mx-auto">
                              Se han propuesto condiciones de préstamo alternativas para el crédito #{activeLoan.id}. Actualmente se encuentra pendiente de aceptación del socio.
                            </p>
                          </div>

                          <div className="max-w-xs mx-auto p-3.5 bg-black/40 border border-zinc-900 rounded-xl space-y-1.5 text-xs text-left text-zinc-400 font-mono">
                            <div className="flex justify-between border-b border-zinc-900/50 pb-1">
                              <span>Monto propuesto:</span>
                              <strong className="text-white">{activeLoan.currency === 'USD' ? '$' : 'S/.'} {(activeLoan.counterProposedAmount || activeLoan.amount).toLocaleString()}</strong>
                            </div>
                            <div className="flex justify-between border-b border-zinc-900/50 pb-1">
                              <span>Plazo propuesto:</span>
                              <strong className="text-white">{activeLoan.counterProposedTermMonths || activeLoan.termMonths} meses</strong>
                            </div>
                            <div className="flex justify-between border-b border-zinc-900/50 pb-1">
                              <span>Tasa TEM:</span>
                              <strong className="text-[#a3e635] font-bold">{activeLoan.counterProposedInterestRate || activeLoan.interestRate || 15}%</strong>
                            </div>
                            <div className="flex justify-between font-sans">
                              <span>Frecuencia / Sistema:</span>
                              <span className="text-zinc-300 uppercase text-[10px]">{activeLoan.counterProposedFrequency || 'mensual'} / {activeLoan.counterProposedSystem || 'francés'}</span>
                            </div>
                          </div>
                        </div>
                      ) : isPendingDisbursement ? (
                        <div className="p-5 bg-zinc-950 border border-zinc-900 rounded-2xl space-y-4 text-left font-sans shadow-xl">
                          <div className="border-b border-zinc-900 pb-3 flex justify-between items-center">
                            <div>
                              <span className="text-[8px] font-mono font-black text-lime-400 uppercase tracking-widest block">
                                GESTIÓN DE TESORERÍA & CAJA
                              </span>
                              <h3 className="text-sm font-bold text-white mt-1">
                                Desembolso de Fondos Corporativos
                              </h3>
                            </div>
                            <span className="text-[8px] bg-lime-500/10 border border-lime-500/20 text-lime-400 px-2 py-0.5 rounded font-black font-mono animate-pulse">
                              APROBADO - DESEMBOLSAR
                            </span>
                          </div>

                          {/* Bank details info */}
                          <div className="p-3 bg-black/40 border border-zinc-900 rounded-xl space-y-1.5 text-xs">
                            <span className="text-zinc-500 block text-[9px] uppercase font-bold">Datos Bancarios del Socio para Transferencia:</span>
                            <div className="grid grid-cols-2 gap-2 text-zinc-300 font-mono text-[11px]">
                              <div>Banco: <strong className="text-white">{user.bankName || "Banco BCP"}</strong></div>
                              <div>Moneda: <strong className="text-white">{activeLoan.currency}</strong></div>
                              <div className="col-span-2 truncate">N° de Cuenta: <strong className="text-teal-400">{user.bankAccountNumber || "N/A - Cuenta corriente"}</strong></div>
                              <div className="col-span-2 truncate">Cuenta Interbancaria (CCI): <strong className="text-teal-400">{user.cciNumber || "N/A - CCI registrado"}</strong></div>
                            </div>
                          </div>

                          {/* Disburse Inputs */}
                          <div className="space-y-3 bg-zinc-900/30 p-3.5 rounded-xl border border-white/5 text-xs">
                            <span className="text-[9px] font-black text-lime-400 uppercase tracking-wider block">
                              Selección de Caja Corporativa y Registro
                            </span>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label className="text-[10px] text-zinc-400 font-bold block">Girar Fondos de la Caja:</label>
                                <select
                                  value={disburseCaja}
                                  onChange={(e) => setDisburseCaja(e.target.value)}
                                  className="w-full bg-black border border-zinc-800 rounded-lg px-2 py-1.5 text-white text-xs cursor-pointer"
                                >
                                  <option value="">Seleccionar Caja...</option>
                                  {cajas.filter(c => c.currency === activeLoan.currency && c.status === 'Activa').map(c => (
                                    <option key={c.id} value={c.id}>
                                      {c.name} (Saldo: {c.currency === 'SOL' ? 'S/.' : '$'} {c.balance.toLocaleString()})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="space-y-1">
                                <label className="text-[10px] text-zinc-400 font-bold block">Nº Operación Bancaria Real:</label>
                                <input
                                  type="text"
                                  value={disburseOp}
                                  onChange={(e) => setDisburseOp(e.target.value)}
                                  className="w-full bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs"
                                  placeholder="N° de transacción"
                                />
                              </div>
                            </div>

                            {/* Voucher Image auto uploader placeholder */}
                            <div className="space-y-1 pt-1">
                              <label className="text-[10px] text-zinc-400 font-bold block">Sustento Digital (Voucher comprobante):</label>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const mockVoucher = `https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?q=80&w=600&auto=format&fit=crop`;
                                    setDisburseVoucher(mockVoucher);
                                    alert("¡Voucher bancario digital auto-generado y adjuntado con éxito para trazabilidad legal!");
                                  }}
                                  className="flex-1 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-300 font-bold uppercase text-[9px] hover:bg-zinc-850 cursor-pointer"
                                >
                                  📂 Generar Voucher Digital
                                </button>
                                {disburseVoucher && (
                                  <span className="text-[9px] text-lime-400 self-center font-mono font-bold">✓ Adjunto</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Trigger Disbursement Confirm */}
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={async () => {
                                if (!disburseCaja) {
                                  alert("Seleccione de qué caja saldrán los fondos del desembolso.");
                                  return;
                                }
                                if (!disburseOp.trim()) {
                                  alert("Ingrese el número de operación bancario correcto.");
                                  return;
                                }

                                const selectedCaja = cajas.find(c => c.id === disburseCaja);
                                if (!selectedCaja) return;
                                if (selectedCaja.balance < activeLoan.amount) {
                                  alert(`La caja seleccionada no tiene suficiente saldo (${activeLoan.currency === 'SOL' ? 'S/.' : '$'} ${selectedCaja.balance.toLocaleString()}) para cubrir este préstamo de ${activeLoan.currency} ${activeLoan.amount.toLocaleString()}.`);
                                  return;
                                }

                                if (!onDisburseLoanWithCaja) return;
                                if (confirm(`¿Confirmó la transferencia bancaria REAL de ${activeLoan.currency === 'SOL' ? 'S/.' : '$'} ${activeLoan.amount.toLocaleString()} al socio? La caja de tesorería se disminuirá.`)) {
                                  await onDisburseLoanWithCaja(activeLoan.id, disburseCaja, disburseOp, disburseVoucher || "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23");
                                  alert("¡Desembolso realizado con éxito! El crédito ahora está Activo ('Al día').");
                                }
                              }}
                              className="w-full py-2.5 bg-lime-600 hover:bg-lime-500 text-black font-black uppercase tracking-wider rounded-2xl text-[10px] transition cursor-pointer flex items-center justify-center gap-1.5"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Registrar Desembolso y Activar Crédito
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl space-y-4">
                        
                        {/* Subheader and Details of active loan */}
                        <div className="border-b border-zinc-900 pb-3">
                          <span className="text-[8px] font-mono font-black text-emerald-400 uppercase tracking-widest block">
                            CRONOGRAMA DE PAGOS COMPLIANT
                          </span>
                          <div className="flex justify-between items-baseline mt-1.5">
                            <h3 className="text-base font-black text-white font-sans">
                              {activeLoan.currency === 'USD' ? '$' : 'S/.'} {(activeLoan.amount || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </h3>
                            <div className="text-[10px] font-mono text-zinc-400">
                              <span>Tasa Pactada: <strong>{activeLoan.interestRate || 20}% TEM</strong></span>
                            </div>
                          </div>
                        </div>

                        {/* Plan de Pago Sub-Tabs (Inspired by Image 4) */}
                        <div className="flex flex-row flex-nowrap border-b border-zinc-900 text-[10px] pb-1.5 gap-1 overflow-x-auto scrollbar-x-visible whitespace-nowrap">
                          <button
                            onClick={() => setScheduleSubTab('plan')}
                            className={`px-3 py-1.5 rounded-lg font-black uppercase transition-all cursor-pointer ${
                              scheduleSubTab === 'plan'
                                ? "bg-zinc-900 text-teal-400 border border-zinc-800"
                                : "text-zinc-500 hover:text-zinc-300 bg-transparent"
                            }`}
                          >
                            📋 Plan de pago
                          </button>
                          
                          <button
                            onClick={() => setScheduleSubTab('historial')}
                            className={`px-3 py-1.5 rounded-lg font-black uppercase transition-all cursor-pointer ${
                              scheduleSubTab === 'historial'
                                ? "bg-zinc-900 text-emerald-400 border border-zinc-800"
                                : "text-zinc-500 hover:text-zinc-300 bg-transparent"
                            }`}
                          >
                            📜 Historial
                          </button>

                          <button
                            onClick={() => setScheduleSubTab('gestiones')}
                            className={`px-3 py-1.5 rounded-lg font-black uppercase transition-all cursor-pointer ${
                              scheduleSubTab === 'gestiones'
                                ? "bg-zinc-900 text-rose-400 border border-zinc-800"
                                : "text-zinc-500 hover:text-zinc-300 bg-transparent"
                            }`}
                          >
                            📞 Gestiones ({user.collectorNotes?.length || 0})
                          </button>
                        </div>

                        {/* PLAN DE PAGO TAB VIEW */}
                        {scheduleSubTab === 'plan' && (
                          <div className="space-y-3">
                            {/* Quick Filter pills (Inspired by Image 4) */}
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => setInstallmentFilter('all')}
                                className={`px-2.5 py-1 text-[8.5px] rounded-lg font-black uppercase font-mono tracking-wider transition ${
                                  installmentFilter === 'all'
                                    ? "bg-zinc-800 text-white border border-zinc-700"
                                    : "bg-black/40 border border-zinc-900 text-zinc-500 hover:text-zinc-400"
                                } border`}
                              >
                                Todo
                              </button>
                              
                              <button
                                onClick={() => setInstallmentFilter('pending')}
                                className={`px-2.5 py-1 text-[8.5px] rounded-lg font-black uppercase font-mono tracking-wider transition flex items-center gap-1 ${
                                  installmentFilter === 'pending'
                                    ? "bg-amber-500/10 border-amber-500/25 text-amber-400 font-bold"
                                    : "bg-black/40 border border-zinc-900 text-zinc-500 hover:text-zinc-400"
                                } border`}
                              >
                                ✓ Pendientes
                              </button>

                              <button
                                onClick={() => setInstallmentFilter('paid')}
                                className={`px-2.5 py-1 text-[8.5px] rounded-lg font-black uppercase font-mono tracking-wider transition flex items-center gap-1 ${
                                  installmentFilter === 'paid'
                                    ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400 font-bold"
                                    : "bg-black/40 border border-zinc-900 text-zinc-500 hover:text-zinc-400"
                                } border`}
                              >
                                ✓ Pagadas
                              </button>

                              <button
                                onClick={() => setInstallmentFilter('late')}
                                className={`px-2.5 py-1 text-[8.5px] rounded-lg font-black uppercase font-mono tracking-wider transition flex items-center gap-1 ${
                                  installmentFilter === 'late'
                                    ? "bg-rose-500/10 border-rose-500/25 text-rose-400 font-bold animate-pulse"
                                    : "bg-black/40 border border-zinc-900 text-zinc-500 hover:text-zinc-400"
                                } border`}
                              >
                                ✓ Vencidas
                              </button>
                            </div>

                            {/* Installment rows (Inspired by Image 4 list style) */}
                            <div className="space-y-2 max-h-none md:max-h-64 overflow-y-visible md:overflow-y-auto pr-1">
                              {filteredInstallments.map((inst: any) => {
                                const isPending = inst.status !== "Pagado";
                                
                                return (
                                  <div
                                    key={inst.num}
                                    className="p-3 bg-black/40 border border-zinc-900 rounded-xl flex justify-between items-center relative overflow-hidden group hover:border-zinc-800 transition"
                                  >
                                    {/* Number Bubble & Details (Inspired by Image 4) */}
                                    <div className="flex items-center gap-3">
                                      <div className="w-6.5 h-6.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 font-mono font-black text-[10px] flex items-center justify-center shrink-0">
                                        {inst.num}
                                      </div>

                                      <div className="text-left font-mono space-y-0.5">
                                        <div className="text-[10px] text-zinc-400">
                                          S. capital: <strong className="text-white">{activeLoan.currency === 'USD' ? '$' : 'S/.'} {Number(inst.payment * 0.8).toFixed(2)}</strong>
                                        </div>
                                        <div className="text-[10px] text-zinc-400">
                                          S. interés: <strong className="text-white">{activeLoan.currency === 'USD' ? '$' : 'S/.'} {Number(inst.payment * 0.2).toFixed(2)}</strong>
                                        </div>
                                        <div className="text-[10.5px] text-zinc-200">
                                          S. total: <strong className="text-teal-400 font-bold">{activeLoan.currency === 'USD' ? '$' : 'S/.'} {Number(inst.payment || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                                        </div>
                                        <div className="text-[8.5px] text-zinc-550 font-sans">
                                          Vence: <span className="text-amber-400/85 font-mono">{inst.dueDate || "Sin asignar"}</span>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Right: Paid balance & Status Indicator */}
                                    <div className="text-right shrink-0 flex flex-col items-end gap-1.5">
                                      <div>
                                        <span className="text-[8px] text-zinc-500 block uppercase font-sans">Abonado</span>
                                        <strong className="text-emerald-400 font-mono text-[11px] font-bold">
                                          {activeLoan.currency === 'USD' ? '$' : 'S/.'} {inst.status === "Pagado" ? Number(inst.payment || 0).toFixed(2) : "0.00"}
                                        </strong>
                                      </div>

                                      {/* Colored Pill status tag */}
                                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                                        inst.status === "Pagado"
                                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/25"
                                          : inst.status === "En revisión"
                                            ? "bg-purple-500/10 text-purple-400 border border-purple-500/25 animate-pulse"
                                            : inst.status === "Atrasado"
                                              ? "bg-rose-500/10 text-rose-400 border border-rose-500/25 font-bold animate-pulse"
                                              : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                                      } border font-mono`}>
                                        {inst.status || "Pendiente"}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}

                              {filteredInstallments.length === 0 && (
                                <div className="py-12 text-center text-zinc-550 italic font-sans">
                                  No hay cuotas con el estado seleccionado.
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* HISTORIAL SUB-TAB VIEW */}
                        {scheduleSubTab === 'historial' && (
                          <div className="space-y-3 text-left">
                            <span className="text-[9.5px] font-mono text-zinc-400 uppercase font-bold block">
                              📝 Historial de Transacciones de Cobro Registradas
                            </span>
                            
                            <div className="p-4 bg-black/45 border border-zinc-900 rounded-xl space-y-2 text-zinc-400 font-mono text-[10.5px]">
                              {activeLoan.schedule?.filter((s: any) => s.status === "Pagado").map((paidInst: any) => (
                                <div key={paidInst.num} className="flex justify-between border-b border-zinc-900/60 pb-1.5">
                                  <div>
                                    <span className="text-emerald-400 font-bold">Cuota #{paidInst.num} Pagada</span>
                                    <span className="text-zinc-500 text-[8px] block font-sans">Venció: {paidInst.dueDate}</span>
                                  </div>
                                  <div className="text-right">
                                    <strong className="text-white">{activeLoan.currency === 'USD' ? '$' : 'S/.'} {Number(paidInst.payment || 0).toLocaleString()}</strong>
                                    <span className="text-zinc-550 text-[8px] block font-sans">Fecha de Pago: {paidInst.paymentDate || "N/R"}</span>
                                  </div>
                                </div>
                              ))}

                              {activeLoan.schedule?.filter((s: any) => s.status === "Pagado").length === 0 && (
                                <div className="text-center py-6 text-zinc-550 font-sans italic">
                                  No hay transacciones registradas para este crédito.
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* CALL ACTIONS & COLLECTION TIMELINE NOTES */}
                        {scheduleSubTab === 'gestiones' && (
                          <div className="space-y-4">
                            {/* New Note Form */}
                            <form onSubmit={handleNoteSubmit} className="flex gap-2">
                              <input
                                type="text"
                                value={newNote}
                                onChange={(e) => setNewNote(e.target.value)}
                                placeholder="Escriba un registro de llamada, promesa de pago o visita de cobranza..."
                                className="flex-1 bg-black border border-zinc-800 focus:border-rose-500/50 rounded-xl px-3 py-2.5 text-xs focus:outline-none text-white font-medium"
                                disabled={isSubmittingNote}
                              />
                              <button
                                type="submit"
                                disabled={isSubmittingNote || !newNote.trim()}
                                className="px-4 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-400 font-bold uppercase tracking-wider rounded-xl text-[9px] cursor-pointer transition shrink-0 flex items-center gap-1"
                              >
                                Registrar
                              </button>
                            </form>

                            {/* Timeline display of call gestiones */}
                            <div className="space-y-2.5 max-h-none md:max-h-56 overflow-y-visible md:overflow-y-auto pr-1">
                              {user.collectorNotes && user.collectorNotes.length > 0 ? (
                                user.collectorNotes.map((note: any, index: number) => (
                                  <div
                                    key={note.id || index}
                                    className="p-3 bg-black/40 border border-zinc-900 rounded-xl space-y-1.5 text-left font-sans"
                                  >
                                    <div className="flex justify-between items-center text-[9px] font-mono text-zinc-500">
                                      <span className="font-black text-rose-400 uppercase tracking-widest">📌 Gestión de Cobranza</span>
                                      <span>{note.date}</span>
                                    </div>
                                    <p className="text-zinc-200 text-xs font-semibold leading-relaxed">
                                      {note.text}
                                    </p>
                                    <div className="text-[8.5px] font-mono text-zinc-550 text-right">
                                      Registrado por: <strong className="text-zinc-300">{note.author}</strong>
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <div className="py-8 text-center text-zinc-550 font-sans italic border border-dashed border-zinc-900 rounded-xl bg-black/25">
                                  No hay registros de llamadas o visitas de cobranza en la bitácora de este socio.
                                </div>
                              )}
                            </div>
                          </div>
                        )}



                      </div>
                    )}
                      </div>
                    </motion.div>
                  </div>
                )}
            </motion.div>
            )}

            {/* TAB C: INJECTION INVESTMENTS */}
            {activeTab === 'investments' && (
              <motion.div
                key="investments"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="space-y-4 text-left"
              >
                <span className="text-[9px] font-mono font-black text-[#4ade80] uppercase tracking-wider block border-b border-zinc-900 pb-2">
                  📈 Portafolio de Inversiones de Inyección de Capital
                </span>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5">
                  {userInvestments.map((inv) => (
                    <div
                      key={inv.id}
                      className="p-4.5 bg-zinc-950 border border-zinc-900 rounded-2xl space-y-3 font-sans relative overflow-hidden group"
                    >
                      <div className="flex justify-between items-center">
                        <strong className="text-zinc-200 font-mono">{inv.id?.substring(0, 10).toUpperCase()}</strong>
                        <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase font-mono border ${
                          inv.status === 'Activo' || inv.status === 'Active'
                            ? "bg-lime-500/10 border-lime-500/20 text-lime-400"
                            : "bg-amber-500/10 border-amber-500/20 text-amber-400 animate-pulse"
                        }`}>
                          {inv.status === 'Activo' || inv.status === 'Active' ? "ACTIVO" : "PENDIENTE CONCILIACIÓN"}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs font-mono">
                        <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                          <span className="text-zinc-500 font-sans">Monto Invertido:</span>
                          <strong className="text-white">
                            {inv.currency === 'USD' ? '$' : 'S/.'} {(inv.amount || 0).toLocaleString()}
                          </strong>
                        </div>
                        <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                          <span className="text-zinc-500 font-sans">Tasa de Rendimiento:</span>
                          <strong className="text-lime-400 font-bold">
                            {(inv.rate || 0).toFixed(2)} % TEM
                          </strong>
                        </div>
                        <div className="flex justify-between border-b border-zinc-900/40 pb-1.5">
                          <span className="text-zinc-500 font-sans">Plazo Declarado:</span>
                          <span className="text-zinc-300 font-sans font-bold">
                            {inv.durationMonths || 12} meses
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500 font-sans">F. de Transacción:</span>
                          <span className="text-zinc-300">
                            {inv.startDate || inv.dateSubmitted || "Verificando"}
                          </span>
                        </div>
                      </div>

                      {/* Interactive inline management panel for Pending Investment */}
                      {(inv.status === 'pending_approval' || inv.status === 'pending') && (
                        <div className="mt-3.5 border-t border-zinc-900 pt-3.5 space-y-3 font-sans">
                          <span className="text-[8px] font-mono font-black text-[#a3e635] uppercase tracking-wider block">
                            MESA DE CONCILIACIÓN
                          </span>

                          {/* Voucher Preview if URL is available */}
                          {inv.voucherUrl && (
                            <div className="bg-black p-1.5 rounded-lg border border-zinc-900 flex items-center gap-2">
                              <img
                                src={inv.voucherUrl}
                                className="w-8 h-8 rounded object-cover cursor-pointer hover:border-amber-500 border border-zinc-800"
                                alt="recibo_inversion"
                                onClick={() => onViewImage?.(inv.voucherUrl)}
                              />
                              <div className="text-[8px] text-zinc-500">
                                <span className="text-zinc-300 block font-bold uppercase">Comprobante de Depósito</span>
                                Click para expandir auditoría
                              </div>
                            </div>
                          )}

                          {/* Inputs: Amount and OpNum */}
                          <div className="grid grid-cols-2 gap-2 text-[9px]">
                            <div className="space-y-0.5">
                              <label className="text-zinc-500 font-bold uppercase block">Monto Conciliado ({inv.currency})</label>
                              <input 
                                type="text"
                                value={inlineInvestAmounts[inv.id] !== undefined ? inlineInvestAmounts[inv.id] : inv.amount.toString()}
                                onChange={(e) => setInlineInvestAmounts({ ...inlineInvestAmounts, [inv.id]: e.target.value.replace(/[^0-9.]/g, '') })}
                                className="w-full bg-black border border-zinc-800 rounded px-1.5 py-0.5 text-xs text-white font-mono"
                              />
                            </div>
                            <div className="space-y-0.5">
                              <label className="text-zinc-500 font-bold uppercase block">Nº Operación Bancaria</label>
                              <input 
                                type="text"
                                value={inlineInvestOps[inv.id] !== undefined ? inlineInvestOps[inv.id] : (inv.opNum || '')}
                                onChange={(e) => setInlineInvestOps({ ...inlineInvestOps, [inv.id]: e.target.value })}
                                className="w-full bg-black border border-zinc-800 rounded px-1.5 py-0.5 text-xs text-white font-mono"
                                placeholder="N° Op."
                              />
                            </div>
                          </div>

                          {/* Inputs: Bank Receiver and Allocation Caja */}
                          <div className="grid grid-cols-2 gap-2 text-[9px]">
                            <div className="space-y-0.5">
                              <label className="text-zinc-500 font-bold uppercase block">Banco Destino</label>
                              <select
                                value={inlineInvestBanks[inv.id] !== undefined ? inlineInvestBanks[inv.id] : (inv.bank || 'BCP')}
                                onChange={(e) => setInlineInvestBanks({ ...inlineInvestBanks, [inv.id]: e.target.value })}
                                className="w-full bg-black border border-zinc-800 rounded px-1 py-0.5 text-xs text-white"
                              >
                                <option value="BCP">BCP - Banco de Crédito</option>
                                <option value="Interbank">Interbank</option>
                                <option value="BBVA">BBVA Continental</option>
                                <option value="Scotiabank">Scotiabank</option>
                                <option value="Banco de la Nación">Banco de la Nación</option>
                                <option value="Yape">Yape / Plin</option>
                              </select>
                            </div>
                            <div className="space-y-0.5">
                              <label className="text-zinc-500 font-bold uppercase block">Caja de Destino</label>
                              <select
                                value={inlineAllocationCajaId[inv.id] || ''}
                                onChange={(e) => setInlineAllocationCajaId({ ...inlineAllocationCajaId, [inv.id]: e.target.value })}
                                className="w-full bg-black border border-zinc-800 rounded px-1 py-0.5 text-xs text-white"
                              >
                                <option value="">Seleccionar Caja...</option>
                                {cajas.filter(c => c.currency === inv.currency && c.status !== 'Eliminada').map(c => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {/* Rejection input */}
                          <div className="space-y-0.5 text-[9px]">
                            <label className="text-zinc-500 font-bold uppercase block">Sustento si desea Rechazar:</label>
                            <input 
                              type="text"
                              value={inlineInvestRejections[inv.id] || ''}
                              onChange={(e) => setInlineInvestRejections({ ...inlineInvestRejections, [inv.id]: e.target.value })}
                              placeholder="Ej: Depósito no figura en extractos."
                              className="w-full bg-black border border-zinc-800 rounded px-1.5 py-0.5 text-[10px] text-zinc-300 placeholder-zinc-700"
                            />
                          </div>

                          {/* Quick Buttons */}
                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              onClick={async () => {
                                const reason = inlineInvestRejections[inv.id] || "";
                                if (!onRejectInvestment) return;
                                if (confirm("¿Está seguro de RECHAZAR esta inversión?")) {
                                  await onRejectInvestment(inv.id, reason);
                                }
                              }}
                              className="flex-1 py-1 px-2 border border-red-500/20 bg-red-950/20 hover:bg-red-900/30 text-red-400 text-[10px] rounded font-black uppercase transition-all cursor-pointer"
                            >
                              Rechazar
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const realAmountStr = inlineInvestAmounts[inv.id] !== undefined ? inlineInvestAmounts[inv.id] : inv.amount.toString();
                                const realAmount = Number(realAmountStr);
                                const opNum = inlineInvestOps[inv.id] !== undefined ? inlineInvestOps[inv.id] : (inv.opNum || '');
                                const bankName = inlineInvestBanks[inv.id] !== undefined ? inlineInvestBanks[inv.id] : (inv.bank || 'BCP');
                                const cajaId = inlineAllocationCajaId[inv.id] || '';

                                if (!cajaId) {
                                  alert("Por favor seleccione la caja destino.");
                                  return;
                                }
                                if (isNaN(realAmount) || realAmount <= 0) {
                                  alert("Ingrese un monto real transferido superior a cero.");
                                  return;
                                }
                                if (!opNum.trim()) {
                                  alert("Proporcione el número de operación bancario correcto conciliado.");
                                  return;
                                }

                                if (!onApproveInvestment) return;
                                if (confirm(`¿Confirmó el abono de ${inv.currency} ${realAmount.toLocaleString()}?`)) {
                                  await onApproveInvestment(inv.id, realAmount, opNum, bankName, cajaId);
                                }
                              }}
                              className="flex-1 py-1 px-2 border border-lime-500/20 bg-lime-950/20 hover:bg-lime-900/30 text-[#a3e635] text-[10px] rounded font-black uppercase transition-all cursor-pointer"
                            >
                              Conciliar y Activar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {userInvestments.length === 0 && (
                    <div className="col-span-full py-16 text-center border border-dashed border-zinc-850 rounded-2xl text-zinc-500 italic bg-black/40">
                      No hay registros de inversiones o inyecciones de capital realizados por este socio.
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* TAB D: GOVERNANCE & LIMITS EDIT */}
            {activeTab === 'limits' && (
              <motion.div
                key="limits"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="max-w-md mx-auto text-left"
              >
                <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-900 space-y-4">
                  <div>
                    <span className="text-[9px] font-mono font-black text-teal-400 uppercase tracking-wider block border-b border-zinc-900 pb-1.5 mb-2">
                      ⚙️ Panel de Gobernanza: Modificar Líneas de Crédito y Tasas
                    </span>
                    <p className="text-[10px] text-zinc-550 font-sans">
                      Ajuste los montos máximos que el socio puede solicitar y su tasa TEM personalizada. El cambio se aplica en tiempo real.
                    </p>
                  </div>

                  <form onSubmit={handleLimitsSubmit} className="space-y-4 font-sans text-left">
                    <div className="space-y-1.5">
                      <label className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">
                        Línea de Crédito Soles (PEN):
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-zinc-550">S/.</span>
                        <input
                          type="number" step="any"
                          value={limitSol}
                          onChange={(e) => setLimitSol(Number(e.target.value))}
                          className="w-full bg-black border border-zinc-800 focus:border-teal-500/50 rounded-xl pl-9 pr-3 py-2.5 text-xs focus:outline-none text-white font-mono font-bold"
                          min="0"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">
                        Línea de Crédito Dólares (USD):
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-zinc-550">$</span>
                        <input
                          type="number" step="any"
                          value={limitUsd}
                          onChange={(e) => setLimitUsd(Number(e.target.value))}
                          className="w-full bg-black border border-zinc-800 focus:border-teal-500/50 rounded-xl pl-9 pr-3 py-2.5 text-xs focus:outline-none text-white font-mono font-bold"
                          min="0"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">
                        Tasa de Interés Pactada (TEM %):
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          value={rate}
                          onChange={(e) => setRate(Number(e.target.value))}
                          className="w-full bg-black border border-zinc-800 focus:border-teal-500/50 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none text-white font-mono font-bold"
                          min="0.1"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-zinc-550 font-bold">% TEM</span>
                      </div>
                    </div>

                    {limitsSuccess && (
                      <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-[10.5px] font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ¡Líneas de crédito y tasas guardadas con éxito!
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isUpdatingLimits}
                      className="w-full py-2.5 bg-teal-400 hover:bg-teal-300 text-zinc-950 font-black uppercase tracking-wider rounded-xl text-[10px] transition cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-teal-500/10"
                    >
                      {isUpdatingLimits ? "Guardando cambios..." : "Guardar Ajustes de Crédito"}
                    </button>
                  </form>
                </div>
              </motion.div>
            )}

            {activeTab === 'locations' && (
              <motion.div
                key="locations"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="w-full text-left font-sans space-y-4 animate-fadeIn"
              >
                <div className="bg-zinc-950 p-4 border border-zinc-900 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono font-black text-rose-400 uppercase tracking-wider block">
                      📍 Control Geográfico de Accesos GPS (Historial General de Logeos)
                    </span>
                    <p className="text-[10px] text-zinc-400 max-w-2xl leading-relaxed">
                      Este registro muestra de dónde se conectó el socio, detectado a través del GPS de su navegador y geocodificación inversa síncrona. Use el campo de etiquetas para registrar ubicaciones habituales (ej. Casa, Trabajo, Oficina) y construir un padrón de ubicaciones autorizadas para auditorías de seguridad y gobernanza SBS.
                    </p>
                  </div>
                  <div className="bg-rose-500/10 border border-rose-500/20 px-3.5 py-1.5 rounded-xl flex items-center gap-2 shrink-0 self-start md:self-auto">
                    <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                    <span className="text-[9.5px] font-mono font-bold text-rose-400 uppercase tracking-tight">
                      {user.loginLocationHistory?.length || 0} Registrados
                    </span>
                  </div>
                </div>

                {/* List of locations */}
                <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto scrollbar-x-visible pb-1">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-zinc-900 text-[9px] font-bold text-zinc-500 uppercase tracking-wider bg-zinc-950/50">
                          <th className="p-3.5 text-zinc-400">Fecha y Hora</th>
                          <th className="p-3.5 text-zinc-400">Dirección / Georeferencia</th>
                          <th className="p-3.5 text-zinc-400">Coordenadas</th>
                          <th className="p-3.5 text-zinc-400">Dispositivo / Navegador</th>
                          <th className="p-3.5 text-zinc-400">Etiqueta Personalizada</th>
                          <th className="p-3.5 text-center text-zinc-400">Enlace</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-900">
                        {(!user.loginLocationHistory || user.loginLocationHistory.length === 0) ? (
                          <tr>
                            <td colSpan={6} className="p-8 text-center text-zinc-550 text-xs font-mono">
                              No hay historial de ubicaciones registrado para este usuario. Las ubicaciones se registrarán de forma automática cuando el usuario acceda a su cuenta o realice operaciones con el GPS habilitado.
                            </td>
                          </tr>
                        ) : (
                          user.loginLocationHistory.map((item: any) => (
                            <tr key={item.id} className="hover:bg-zinc-900/40 transition-colors text-[10.5px]">
                              <td className="p-3.5 font-mono text-zinc-300 shrink-0 whitespace-nowrap">
                                {new Date(item.timestamp).toLocaleString("es-PE", {
                                  year: 'numeric',
                                  month: '2-digit',
                                  day: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit'
                                })}
                              </td>
                              <td className="p-3.5 text-zinc-200 font-sans font-medium max-w-[240px]">
                                {item.address || "Dirección no geocodificada"}
                              </td>
                              <td className="p-3.5 font-mono text-zinc-400 text-[10px] whitespace-nowrap">
                                {item.latitude?.toFixed(6)}, {item.longitude?.toFixed(6)}
                              </td>
                              <td className="p-3.5 text-zinc-450 font-mono text-[9px] max-w-[180px] truncate" title={item.userAgent}>
                                {item.userAgent ? (item.userAgent.includes("Mobi") ? "Celular / Tablet" : "Escritorio / Laptop") : "Desconocido"}
                                <span className="block text-[8px] text-zinc-600 truncate">{item.userAgent}</span>
                              </td>
                              <td className="p-3.5">
                                {editingLocId === item.id ? (
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="text"
                                      value={locTagInput}
                                      onChange={(e) => setLocTagInput(e.target.value)}
                                      placeholder="Ej. Casa, Oficina"
                                      className="bg-black border border-zinc-800 rounded-lg px-2.5 py-1 text-[10.5px] text-white focus:outline-none focus:border-rose-500/50 font-sans w-32"
                                      autoFocus
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleUpdateLocationTag(item.id, user.loginLocationHistory || []);
                                        if (e.key === 'Escape') setEditingLocId(null);
                                      }}
                                    />
                                    <button
                                      onClick={() => handleUpdateLocationTag(item.id, user.loginLocationHistory || [])}
                                      disabled={isSavingLocTag}
                                      className="p-1.5 bg-rose-500 text-black hover:bg-rose-400 rounded-lg transition-colors cursor-pointer flex items-center justify-center"
                                      title="Guardar"
                                    >
                                      {isSavingLocTag ? (
                                        <div className="w-3.5 h-3.5 border border-t-transparent border-black rounded-full animate-spin" />
                                      ) : (
                                        <Check className="w-3.5 h-3.5 text-black" />
                                      )}
                                    </button>
                                    <button
                                      onClick={() => setEditingLocId(null)}
                                      className="p-1.5 bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                                      title="Cancelar"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <div 
                                    onClick={() => {
                                      setEditingLocId(item.id);
                                      setLocTagInput(item.tag || "");
                                    }}
                                    className="group flex items-center gap-1.5 cursor-pointer max-w-[150px]"
                                  >
                                    {item.tag ? (
                                      <span className="bg-rose-500/10 border border-rose-500/25 text-rose-400 font-bold px-2 py-0.5 rounded-lg text-[9.5px] uppercase tracking-wide">
                                        {item.tag}
                                      </span>
                                    ) : (
                                      <span className="text-zinc-600 italic hover:text-zinc-400 text-[10px]">
                                        Sin etiqueta...
                                      </span>
                                    )}
                                    <span className="opacity-0 group-hover:opacity-100 text-[8px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-1 py-0.5 rounded transition-all shrink-0">
                                      Editar
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="p-3.5 text-center shrink-0">
                                <a
                                  href={`https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 py-1 px-2.5 bg-zinc-900 hover:bg-zinc-800 text-rose-400 hover:text-rose-300 border border-zinc-800 hover:border-zinc-700 rounded-lg transition-all text-[9.5px] font-bold"
                                  title="Ver en Google Maps"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  Google Maps
                                </a>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'contracts' && (
              <motion.div
                key="contracts"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="w-full text-left font-sans space-y-4 animate-fadeIn text-zinc-300"
              >
                <div className="bg-zinc-950 p-4 border border-zinc-900 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono font-black text-indigo-400 uppercase tracking-wider block">
                      📂 Legajo Legal y Contratos Digitales del Socio (Mutuario / Inversionista)
                    </span>
                    <p className="text-[10px] text-zinc-400 max-w-2xl leading-relaxed">
                      Este panel centraliza todos los acuerdos legales suscritos digitalmente por el socio a través de Prestakash Wk, respaldados con sellos de protocolización y firmas biométricas. Puede auditar, visualizar y descargar/imprimir cada copia digital certificada.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* CREDITS CONTRACTS */}
                  <div className="bg-zinc-950 border border-zinc-900 rounded-2xl p-4.5 space-y-3.5">
                    <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5 border-b border-zinc-900 pb-2">
                      <Coins className="w-4 h-4 text-amber-400" />
                      Contratos de Préstamos ({userLoans.length})
                    </h3>

                    {userLoans.length === 0 ? (
                      <div className="text-center py-8 text-zinc-650 text-xs font-medium">
                        No hay contratos de crédito disponibles para este socio.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                        {userLoans.map((loan) => (
                          <div 
                            key={loan.id}
                            className="p-3 bg-zinc-900/60 border border-zinc-800/80 rounded-xl hover:border-zinc-700 transition flex items-center justify-between gap-3"
                          >
                            <div className="text-left space-y-1">
                              <span className="text-[10.5px] font-bold text-white block">
                                Préstamo #{loan.id}
                              </span>
                              <div className="flex flex-wrap gap-2 text-[9px] text-zinc-400 font-mono">
                                <span>Monto: {loan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(loan.amount).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                <span>•</span>
                                <span>Plazo: {loan.termMonths} meses</span>
                                <span>•</span>
                                <span className={`font-bold ${loan.status === 'Pagado' ? 'text-emerald-400' : 'text-amber-400'}`}>
                                  {loan.status?.toUpperCase()}
                                </span>
                              </div>
                            </div>
                            <button
                              onClick={() => setViewingContractLoan(loan)}
                              className="px-3 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 text-indigo-400 font-extrabold uppercase text-[9px] rounded-lg tracking-wider transition cursor-pointer flex items-center gap-1 font-mono shrink-0"
                            >
                              📄 Ver Contrato
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* INVESTMENTS CONTRACTS */}
                  <div className="bg-zinc-950 border border-zinc-900 rounded-2xl p-4.5 space-y-3.5">
                    <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5 border-b border-zinc-900 pb-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      Contratos de Inversiones ({userInvestments.length})
                    </h3>

                    {userInvestments.length === 0 ? (
                      <div className="text-center py-8 text-zinc-650 text-xs font-medium">
                        No hay contratos de inversión disponibles para este socio.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                        {userInvestments.map((inv) => (
                          <div 
                            key={inv.id}
                            className="p-3 bg-zinc-900/60 border border-zinc-800/80 rounded-xl hover:border-zinc-700 transition flex items-center justify-between gap-3"
                          >
                            <div className="text-left space-y-1">
                              <span className="text-[10.5px] font-bold text-white block">
                                Inversión #{inv.id}
                              </span>
                              <div className="flex flex-wrap gap-2 text-[9px] text-zinc-400 font-mono">
                                <span>Monto: {inv.currency === 'SOL' ? 'S/. ' : '$ '}{Number(inv.amount).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                <span>•</span>
                                <span>Tasa: {(inv.rate || 2.0).toFixed(2)}%</span>
                                <span>•</span>
                                <span className={`font-bold ${inv.status === 'active' || inv.status === 'approved' ? 'text-emerald-400' : 'text-amber-400'}`}>
                                  {inv.status?.toUpperCase() || 'PROCESANDO'}
                                </span>
                              </div>
                            </div>
                            <button
                              onClick={() => setViewingContractInvestment(inv)}
                              className="px-3 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 text-indigo-400 font-extrabold uppercase text-[9px] rounded-lg tracking-wider transition cursor-pointer flex items-center gap-1 font-mono shrink-0"
                            >
                              📄 Ver Contrato
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </motion.div>

      {/* MODAL: READ-ONLY LOAN CONTRACT VIEWER */}
      <AnimatePresence>
        {viewingContractLoan && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[110] p-4 font-sans overflow-y-auto">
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
                  <div className="text-left">
                    <h3 className="text-xs font-black text-white uppercase tracking-wider font-sans">Contrato de Mutuo Dinerario con Fianza Solidaria</h3>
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
              <div className="overflow-y-auto pr-1 py-4 space-y-4 text-left text-[9.5px] text-zinc-300 leading-relaxed font-sans scrollbar-thin select-text">
                <div id="printable-contract-loan" className="p-4 bg-zinc-950 border border-white/5 rounded-xl space-y-4 relative overflow-hidden font-serif">
                  {/* Watermark */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-[0.015] pointer-events-none select-none">
                    <span className="text-4xl font-black font-sans uppercase rotate-12 text-center">WK MUTUO REGISTRADO</span>
                  </div>

                  <h4 className="text-center text-xs font-black text-white uppercase tracking-wider pb-2 border-b border-white/5 font-sans">
                    CONTRATO DE MUTUO DINERARIO CON FIANZA SOLIDARIA
                  </h4>

                  <p>
                    Conste por el presente documento, el <strong>CONTRATO DE MUTUO DINERARIO CON FIANZA SOLIDARIA</strong>, que celebran libremente:
                  </p>

                  <p>
                    <strong>1. INVERSIONES GENERALES WK S.A.C.</strong>, con R.U.C. N° 20610931535, con domicilio legal en la provincia de Lima, debidamente representada por su apoderado legal, a quien en adelante se le denominará el <strong>"MUTUANTE"</strong>.
                  </p>

                  <p>
                    Y de la otra parte, el cliente registrado en el sistema de la Casa de Préstamos:
                    <br />
                    <strong>EL MUTUARIO:</strong> <span className="text-white font-sans font-bold uppercase">{viewingContractLoan.clientName || user.fullName || 'Socio Cliente WK'}</span>, identificado con DNI/Documento de Identidad N° <span className="text-white font-mono font-bold">{user.dni || viewingContractLoan.contractSigned?.dni || 'Verificado'}</span>, con domicilio registrado en su perfil crediticio.
                  </p>

                  <p className="italic text-zinc-400">
                    Las partes celebran este contrato mutuo libremente, bajo los términos y condiciones siguientes:
                  </p>

                  <div className="space-y-2 border-l-2 border-zinc-700 pl-3 font-sans text-[9px] text-zinc-300">
                    <p>
                      <strong>PRIMERA: OBJETO DEL CONTRATO</strong>
                      <br />
                      El MUTUANTE otorga en calidad de mutuo (préstamo) a favor del MUTUARIO la suma de <strong>{viewingContractLoan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(viewingContractLoan.counterProposedAmount || viewingContractLoan.amount).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {viewingContractLoan.currency === 'SOL' ? 'Soles' : 'Dólares Americanos'}</strong>, la cual se desembolsará vía transferencia de fondos bancarios directos a la cuenta destino <strong>{viewingContractLoan.bankName || 'Bancaria Registrada'}</strong>.
                    </p>

                    <p>
                      <strong>SEGUNDA: PLAZO Y AMORTIZACIÓN</strong>
                      <br />
                      El MUTUARIO se obliga a devolver el íntegro del capital prestado más los intereses compensatorios devengados en un plazo de <strong>{viewingContractLoan.counterProposedTermMonths || viewingContractLoan.termMonths || viewingContractLoan.totalPeriods} meses</strong>, estructurado en <strong>{viewingContractLoan.totalPeriods || viewingContractLoan.termMonths || 12} cuotas</strong> amortizables con frecuencia de pago <strong>{viewingContractLoan.paymentFrequency || 'mensual'}</strong>. El monto de cada cuota asciende a <strong>{viewingContractLoan.currency === 'SOL' ? 'S/. ' : '$ '}{Number(viewingContractLoan.monthlyInstallment || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>.
                    </p>

                    <p>
                      <strong>TERCERA: TASA DE INTERÉS Y MORA</strong>
                      <br />
                      La tasa de interés compensatoria pactada para esta operación es una Tasa Efectiva Mensual (TEM) de <strong>{viewingContractLoan.currency === 'SOL' ? '2.08%' : '1.10%'}</strong> fija. En caso de atraso en el pago de las cuotas, se devengará una tasa penal e intereses moratorios diarios máximos autorizados por el Banco Central de Reserva del Perú (BCRP).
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
                        <span className="text-[6.5px] text-zinc-500 block uppercase font-bold">Por el Mutuario Socio:</span>
                        
                        {viewingContractLoan.contractSigned?.signatureDataUrl ? (
                          <div className="my-1.5 p-1 bg-white rounded border border-white/10 max-w-[120px] max-h-[50px] overflow-hidden flex items-center justify-center">
                            <img 
                              src={viewingContractLoan.contractSigned.signatureDataUrl} 
                              alt="Firma Digital" 
                              className="object-contain h-10 brightness-95 contrast-125"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        ) : (
                          <div className="my-2 border border-amber-500/20 p-1.5 rounded bg-amber-500/5 text-[7px] font-black text-amber-300 font-mono">
                            ✍️ FIRMA DIGITAL VINCULADA
                          </div>
                        )}
                        
                        <div className="text-zinc-400 font-bold uppercase text-[7px] flex flex-col leading-tight">
                          <span>{viewingContractLoan.clientName || user.fullName || 'SOCIO COMPLIANT'}</span>
                          <span className="text-zinc-500 font-mono text-[6.5px] font-normal">DNI: {user.dni || viewingContractLoan.contractSigned?.dni || 'REGISTRADO'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Technical Metadata logs */}
                    <div className="p-2.5 bg-black rounded-lg border border-white/5 space-y-1 text-zinc-400 font-mono leading-normal text-[7.5px]">
                      <div className="flex justify-between">
                        <span>ESTADO CONTRACTUAL:</span>
                        <strong className="text-emerald-400">CERTIFICADO Y MUTUADO CON ÉXITO</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>IP DE AUDITORÍA:</span>
                        <strong className="text-teal-400">{viewingContractLoan.contractSigned?.ip || '190.235.112.48'}</strong>
                      </div>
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

              {/* Footer Buttons */}
              <div className="pt-3 border-t border-white/5 text-[8.5px] uppercase font-black tracking-wider flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const printContents = document.getElementById("printable-contract-loan")?.innerHTML;
                    const originalContents = document.body.innerHTML;
                    if (printContents) {
                      const printWindow = window.open("", "_blank");
                      if (printWindow) {
                        printWindow.document.write(`
                          <html>
                            <head>
                              <title>Contrato Mutuo - Prestakash WK</title>
                              <style>
                                body { background-color: white; color: black; font-family: sans-serif; padding: 40px; font-size: 11px; line-height: 1.6; }
                                h4 { text-align: center; font-size: 13px; margin-bottom: 20px; }
                                strong { color: black; }
                                .p-4 { border: 1px solid #ccc; padding: 20px; border-radius: 8px; }
                                .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 25px; }
                                .p-2\\.5 { border: 1px solid #eee; padding: 15px; border-radius: 4px; text-align: center; }
                                .bg-black { background-color: #f9f9f9; border: 1px solid #ddd; padding: 15px; border-radius: 4px; font-family: monospace; }
                              </style>
                            </head>
                            <body>
                              \${printContents}
                              <script>
                                setTimeout(() => { window.print(); window.close(); }, 500);
                              </script>
                            </body>
                          </html>
                        `);
                        printWindow.document.close();
                      } else {
                        window.print();
                      }
                    } else {
                      window.print();
                    }
                  }}
                  className="flex-1 py-2 bg-indigo-500 hover:bg-indigo-400 text-black rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold"
                >
                  🖨️ Imprimir / Guardar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setViewingContractLoan(null)}
                  className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-750 text-white rounded-xl transition-all cursor-pointer text-center font-bold"
                >
                  Cerrar Visor
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: READ-ONLY INVESTMENT CONTRACT VIEWER */}
      <AnimatePresence>
        {viewingContractInvestment && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[110] p-4 font-sans overflow-y-auto">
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
                  <div className="text-left">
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
              <div className="overflow-y-auto pr-1 py-4 space-y-4 text-left text-[9.5px] text-zinc-300 leading-relaxed font-sans scrollbar-thin select-text">
                <div id="printable-contract-investment" className="p-4 bg-zinc-950 border border-white/5 rounded-xl space-y-4 relative overflow-hidden font-serif">
                  {/* Watermark */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-[0.015] pointer-events-none select-none">
                    <span className="text-4xl font-black font-sans uppercase rotate-12 text-center">WK INVERSIÓN REGISTRADA</span>
                  </div>

                  <h4 className="text-center text-xs font-black text-white uppercase tracking-wider pb-2 border-b border-white/5 font-sans">
                    CONTRATO DE MUTUO DINERARIO PARA INVERSIÓN Y PARTICIPACIÓN DE CAPITAL
                  </h4>

                  <p>
                    Conste por el presente documento, el <strong>CONTRATO DE MUTUO DINERARIO PARA INVERSIÓN Y PARTICIPACIÓN DE CAPITAL</strong>, que celebran libremente:
                  </p>

                  <p>
                    <strong>1. INVERSIONES GENERALES WK S.A.C.</strong>, identificada con <strong>R.U.C. N° 20615086887</strong>, debidamente representada por su Gerente General, don <strong>BRAYAN KEINER FLORES LEUYACC</strong>, a quien en adelante se le denominará <strong>EL MUTUARIO (LA EMPRESA)</strong>.
                  </p>

                  <p>
                    Y de la otra parte, el inversionista registrado en la plataforma de la Casa de Préstamos:
                    <br />
                    <strong>EL MUTUANTE (EL INVERSIONISTA):</strong> <span className="text-white font-sans font-bold uppercase">{user.fullName || 'Socio Inversionista WK'}</span>, identificado con DNI/Documento de Identidad N° <span className="text-white font-mono font-bold">{user.dni || 'Verificado'}</span>, con domicilio registrado en su perfil de cuenta.
                  </p>

                  <div className="space-y-2 border-l-2 border-zinc-700 pl-3 font-sans text-[9px] text-zinc-300">
                    <p>
                      <strong>PRIMERO: OBJETO DEL CONTRATO</strong>
                      <br />
                      EL MUTUANTE entrega de manera voluntaria en calidad de préstamo (mutuo de dinero) para inversión, la suma de: <strong>{viewingContractInvestment.currency === 'SOL' ? 'S/. ' : '$ '}{Number(viewingContractInvestment.amount || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>, para ser integrada al fondo común de operaciones de micro-financiamiento y préstamos de consumo de Prestakash Wk.
                    </p>

                    <p>
                      <strong>SEGUNDO: RENDIMIENTO Y RETORNOS</strong>
                      <br />
                      Las partes acuerdan que el capital mutuado devengará un rendimiento mensual fijo calculado bajo una Tasa Efectiva Mensual (TEM) de <strong>{(viewingContractInvestment.rate || 2.0).toFixed(4)}%</strong>. Al finalizar el plazo, el Mutuario reintegrará el capital original más los intereses generados acumulados, ascendentes a un total neto estimado de <strong>{viewingContractInvestment.currency === 'SOL' ? 'S/. ' : '$ '}{Number(viewingContractInvestment.expectedPayout || (viewingContractInvestment.amount || 0) * (1 + (viewingContractInvestment.rate || 2.0)/100 * (viewingContractInvestment.termMonths || 12))).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>.
                    </p>

                    <p>
                      <strong>TERCERO: PLAZO DE LOCK-UP y GARANTÍA</strong>
                      <br />
                      El presente contrato tiene un plazo de permanencia de <strong>{viewingContractInvestment.termMonths || 12} meses</strong>. EL MUTUARIO respalda el presente contrato con su propia cartera diversificada de créditos de consumo con garantía prendaria y fianza solidaria.
                    </p>
                  </div>

                  {/* Representante de la empresa stamp */}
                  <div className="pt-4 border-t border-white/5 space-y-4 font-sans text-[8px]">
                    <h5 className="text-[8.5px] font-black text-amber-400 uppercase tracking-wider text-center font-bold">
                      SELLO DE PROTOCOLIZACIÓN Y CONSTANCIA DE AUDITORÍA de firma
                    </h5>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-2.5 bg-zinc-900/50 border border-white/5 rounded-xl flex flex-col justify-between items-center text-center relative overflow-hidden">
                        <span className="text-[6.5px] text-zinc-500 block uppercase font-bold font-sans">Por Inversiones WK S.A.C.:</span>
                        <div className="my-2 border border-teal-500/20 p-1.5 rounded bg-teal-500/5 text-[7px] font-black text-teal-300 font-mono">
                          🔐 FIRMA REPRESENTANTE SBS
                          <span className="block text-[5px] text-zinc-400 font-normal font-sans font-bold">BRAYAN KEINER FLORES LEUYACC</span>
                        </div>
                        <span className="text-zinc-400 font-bold uppercase text-[7px]">R.U.C. 20615086887</span>
                      </div>

                      <div className="p-2.5 bg-zinc-900/50 border border-white/5 rounded-xl flex flex-col justify-between items-center text-center relative overflow-hidden">
                        <span className="text-[6.5px] text-zinc-500 block uppercase font-bold font-sans">Por el Inversionista:</span>
                        <div className="my-2 border border-amber-500/20 p-1.5 rounded bg-amber-500/5 text-[7px] font-black text-amber-300 font-mono">
                          ✍️ FIRMA BIOMÉTRICA REGISTRADA
                        </div>
                        <div className="text-zinc-400 font-bold uppercase text-[7px] flex flex-col leading-tight font-sans">
                          <span>{user.fullName}</span>
                          <span className="text-zinc-500 font-mono text-[6.5px] font-normal">DNI: {user.dni}</span>
                        </div>
                      </div>
                    </div>

                    {/* Technical Metadata logs */}
                    <div className="p-2.5 bg-black rounded-lg border border-white/5 space-y-1 text-zinc-400 font-mono leading-normal text-[7.5px]">
                      <div className="flex justify-between">
                        <span>ESTADO CONTRACTUAL DE INVERSIÓN:</span>
                        <strong className="text-emerald-400">FONDO REGISTRADO Y EMITIDO CON ÉXITO</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>MARCA DE TIEMPO REGISTRADA (UTC):</span>
                        <span className="text-white">{viewingContractInvestment.dateCreated ? new Date(viewingContractInvestment.dateCreated).toISOString() : new Date().toISOString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="pt-3 border-t border-white/5 text-[8.5px] uppercase font-black tracking-wider flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const printContents = document.getElementById("printable-contract-investment")?.innerHTML;
                    if (printContents) {
                      const printWindow = window.open("", "_blank");
                      if (printWindow) {
                        printWindow.document.write(`
                          <html>
                            <head>
                              <title>Contrato Inversión - Prestakash WK</title>
                              <style>
                                body { background-color: white; color: black; font-family: sans-serif; padding: 40px; font-size: 11px; line-height: 1.6; }
                                h4 { text-align: center; font-size: 13px; margin-bottom: 20px; }
                                strong { color: black; }
                                .p-4 { border: 1px solid #ccc; padding: 20px; border-radius: 8px; }
                                .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 25px; }
                                .p-2\\.5 { border: 1px solid #eee; padding: 15px; border-radius: 4px; text-align: center; }
                                .bg-black { background-color: #f9f9f9; border: 1px solid #ddd; padding: 15px; border-radius: 4px; font-family: monospace; }
                              </style>
                            </head>
                            <body>
                              \${printContents}
                              <script>
                                setTimeout(() => { window.print(); window.close(); }, 500);
                              </script>
                            </body>
                          </html>
                        `);
                        printWindow.document.close();
                      } else {
                        window.print();
                      }
                    } else {
                      window.print();
                    }
                  }}
                  className="flex-1 py-2 bg-indigo-500 hover:bg-indigo-400 text-black rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1 font-bold"
                >
                  🖨️ Imprimir / Guardar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setViewingContractInvestment(null)}
                  className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-750 text-white rounded-xl transition-all cursor-pointer text-center font-bold"
                >
                  Cerrar Visor
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
