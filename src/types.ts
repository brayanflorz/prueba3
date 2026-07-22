import React from "react";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type RegistrationType = 'natural' | 'negocio' | 'juridica';

export interface AcademicInfo {
  degreeLevel: string; // Primaria, Secundaria, Técnico, Universitario, Posgrado
  careerName: string;
  institution: string;
  status: 'completo' | 'incompleto' | 'en_curso';
}

export interface FamilyInfo {
  maritalStatus: string; // Soltero(a), Casado(a), Divorciado(a), Viudo(a), Conviviente
  dependentsCount: number; // Carga familiar (hijos, padres, etc.)
  hasSpouseIncome: boolean;
  spouseMonthlyIncome?: number;
  maritalRegime?: string; // bienes_separados, mancomunados, etc.
  spouseDni?: string; // DNI del cónyuge / esposa (requerido para bienes mancomunados)
  spouseFullName?: string; // Nombres y Apellidos del cónyuge
  spousePhone?: string; // Teléfono del cónyuge
  spouseWorkplace?: string; // Centro de trabajo del cónyuge
}

export interface EconomicInfo {
  monthlyIncome: number; // Ingreso/Venta mensual
  additionalIncome?: number;
  monthlyExpenses: number; // Alquiler, comida, servicios, etc.
  existingDebts: number; // Pago de deudas mensuales actuales
  rucNumber?: string; // Para negocio o jurídica (10 o 20)
  businessSector?: string; // Comercio, Servicios, Manufactura, etc.
  businessYears?: number; // Años de antigüedad del negocio
  employmentType?: 'dependiente' | 'independiente'; // Dependiente o Independiente
  independentSubtype?: 'emprendedor' | 'comerciante' | 'empresario'; // Para independientes
  dependentDurationMonths?: number; // Años/meses de permanencia
  dependentEmploymentFormality?: 'planilla' | 'sin_planilla'; // En Planilla (Formal) o Sin Planilla (Informal)
  employerName?: string; // Nombre del empleador o negocio
  workAddress?: string; // Dirección de trabajo
  workPhone?: string; // Teléfono de trabajo
  occupation?: string; // Cargo u ocupación
  salaryPaymentMethod?: 'efectivo' | 'transferencia' | 'cheque'; // Cobranza investigation field
}

export interface HousingInfo {
  housingType: 'propia' | 'alquilada' | 'familiar' | 'hipotecada';
  monthlyPayment: number; // Costo por vivienda (0 si es propia/familiar)
  yearsLivingThere: number;
  city: string;
  department: string;
  province: string;
  district: string;
  address: string;
  housingLandmark?: string; // Referencia de la vivienda
  housingLandline?: string; // Teléfono fijo o alternativo
}

export interface UploadedDocuments {
  selfie: string | null; // Base64 or Sample Name
  dniFront: string | null; // Base64 or Sample Name
  dniBack: string | null; // Base64 or Sample Name
  utilityBill: string | null; // Base64 or Sample Name (Water/Electricity bill)
  sampleId?: string; // In case they clicked a sample profile
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  cci: string;
  currency: 'SOL' | 'USD';
  type: 'ahorros' | 'corriente';
  holder?: string;
}

export interface ReferenceContact {
  fullName: string;
  phone: string;
  relationship: string;
}

export interface LoanApplication {
  registrationType: RegistrationType;
  academic: AcademicInfo;
  family: FamilyInfo;
  economic: EconomicInfo;
  housing: HousingInfo;
  documents: UploadedDocuments;
  birthDate?: string;
  age?: number;
  paymentFrequency?: 'semanal' | 'quincenal' | 'mensual';
  personalReference?: ReferenceContact;
  familyReference?: ReferenceContact;
  socialMediaUrl?: string; // e.g. Facebook/Instagram link
}

export interface ExtractedData {
  fullName: string;
  dniNumber: string;
  birthDate: string;
  rucNumber?: string;
  businessName?: string;
}

export interface SelfieValidation {
  matchPercentage: number;
  analysis: string;
}

export interface FinancialAssessment {
  score: number; // Credit score (300 - 850)
  maxLoanAmount: number;
  suggestedInterestRate: number; // Tasa Efectiva Anual (TEA)
  riskLevel: 'Muy Bajo' | 'Bajo' | 'Moderado' | 'Alto' | 'Muy Alto';
  analysis: string;
}

export interface CreditOffer {
  termMonths: number;
  interestRate: number;
  monthlyInstallment: number;
}

export interface EvaluationResult {
  success: boolean;
  identityVerified: boolean;
  extractedData: ExtractedData;
  selfieValidation: SelfieValidation;
  financialAssessment: FinancialAssessment;
  reasons: string[];
  creditOffers: CreditOffer[];
  rawAnalysis?: string;
}

export interface SampleProfile {
  id: string;
  name: string;
  type: RegistrationType;
  label: string;
  description: string;
  gender: 'male' | 'female';
}

export type NotificationType = 'recibida' | 'revision' | 'aprobada' | 'rechazada' | 'pago' | 'info';

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: NotificationType;
  timestamp: string;
  read: boolean;
}

export interface ClientLoan {
  id: string;
  amount: number;
  termMonths: number;
  monthlyInstallment: number;
  dateCreated: string;
  nextPaymentDate: string;
  status: 'Al día' | 'Pagado' | 'En revisión' | string;
  bankName: string;
  accountNumber?: string;
  cci?: string;
  currency: 'SOL' | 'USD';
  amortizationSystem: 'francés' | 'americano';
  paymentFrequency?: 'semanal' | 'quincenal' | 'mensual';
  totalPeriods?: number;
  installmentsPaid?: number;
  remainingPrincipal?: number;
  approvedInterestRate?: number;
  interestRate?: number;
  schedule?: any[];
  paymentsHistory?: any[];
  counterProposedAmount?: number;
  counterProposedTermMonths?: number;
  counterProposedFrequency?: 'semanal' | 'quincenal' | 'mensual';
  loanPurpose?: string;
  userId?: string;
  clientName?: string;
  clientEmail?: string;
  rejectReason?: string;
  dateRejected?: string;
  location?: string;
  coordinates?: { latitude: number; longitude: number } | null;
  disbursementRequestLocation?: { latitude: number; longitude: number } | null;
  contractSigned?: any;
  pendingVouchers?: any[];
}

export interface AppUser {
  email: string;
  fullName: string;
  names?: string;
  lastNames?: string;
  dni?: string;
  phone?: string;
  isLoggedIn: boolean;
  uid?: string;
  isAdmin?: boolean;
}
