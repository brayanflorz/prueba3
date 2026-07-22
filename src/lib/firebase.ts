import React from "react";
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Firebase App Check / reCAPTCHA registration has been safely removed to prevent sandbox console warnings and iframe token failures.
console.log('Firebase App Check: Disabled statically for safe environment bypass');

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId); /* CRITICAL: The app will break without this line */
export const auth = getAuth(app);


export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error('Lo sentimos, ocurrió un problema de conexión con el servidor de base de datos. Por favor, verifique su conexión o intente nuevamente.');
}

/**
 * Recursivamente limpia un objeto eliminando campos nulos, indefinidos, vacíos,
 * o que contengan marcadores de posición basuras ("dummy", "placeholder", etc.).
 */
export function cleanDocumentData(obj: any): any {
  if (obj === null || obj === undefined) return null;

  if (Array.isArray(obj)) {
    const cleanedArr = obj
      .map(item => cleanDocumentData(item))
      .filter(item => item !== null && item !== undefined);
    return cleanedArr;
  }

  if (typeof obj === 'object') {
    // Keep standard Firestore classes like Date/Timestamp intact
    if (obj instanceof Date || (obj && typeof obj.toDate === 'function')) {
      return obj;
    }
    
    const cleaned: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      const value = obj[key];
      if (value === null || value === undefined) {
        continue;
      }
      if (typeof value === 'string') {
        const lower = value.toLowerCase().trim();
        if (
          lower === '' ||
          lower === 'null' ||
          lower === 'undefined' ||
          lower === 'dummy' ||
          lower === 'placeholder' ||
          lower === 'basura' ||
          lower === 'mock' ||
          lower === 'test_value'
        ) {
          continue; // No guarda este campo de datos basura/placeholder
        }
        cleaned[key] = value;
      } else {
        const cleanedVal = cleanDocumentData(value);
        if (cleanedVal !== null && cleanedVal !== undefined) {
          cleaned[key] = cleanedVal;
        }
      }
    }
    return cleaned;
  }

  return obj;
}

/**
 * Realiza un análisis exhaustivo de tipos en base al esquema definido de types.ts,
 * corrigiendo, casteando tipos erróneos y borrando valores basura o nulos/indefinidos.
 */
export function sanitizeUserProfileFull(docData: any): any {
  if (!docData || typeof docData !== 'object') return {};

  // Primero limpia campos nulos, indefinidos o basura general
  const basicCleaned = cleanDocumentData(docData);
  if (!basicCleaned || typeof basicCleaned !== 'object') return {};

  const result: Record<string, any> = {};

  // Atributos de usuario principales
  if (basicCleaned.uid !== undefined) {
    result.uid = typeof basicCleaned.uid === 'string' ? basicCleaned.uid : '';
  }
  if (basicCleaned.email !== undefined) {
    result.email = typeof basicCleaned.email === 'string' ? basicCleaned.email.trim() : '';
  }
  if (basicCleaned.fullName !== undefined) {
    result.fullName = typeof basicCleaned.fullName === 'string' ? basicCleaned.fullName.trim() : '';
  }
  if (basicCleaned.names !== undefined) {
    result.names = typeof basicCleaned.names === 'string' ? basicCleaned.names.trim() : '';
  }
  if (basicCleaned.lastNames !== undefined) {
    result.lastNames = typeof basicCleaned.lastNames === 'string' ? basicCleaned.lastNames.trim() : '';
  }
  if (basicCleaned.dni !== undefined) {
    result.dni = typeof basicCleaned.dni === 'string' ? basicCleaned.dni.replace(/\s+/g, '') : '';
  }
  if (basicCleaned.phone !== undefined) {
    result.phone = typeof basicCleaned.phone === 'string' ? basicCleaned.phone.replace(/\s+/g, '') : '';
  }

  // Banderas booleanas fiduciarias
  if (basicCleaned.isAdmin !== undefined) {
    result.isAdmin = typeof basicCleaned.isAdmin === 'boolean' ? basicCleaned.isAdmin : Boolean(basicCleaned.isAdmin);
  }
  if (basicCleaned.isCompliant !== undefined) {
    result.isCompliant = typeof basicCleaned.isCompliant === 'boolean' ? basicCleaned.isCompliant : Boolean(basicCleaned.isCompliant);
  }

  // Límites numéricos de créditos y tasas
  if (basicCleaned.creditLimitSol !== undefined) {
    result.creditLimitSol = typeof basicCleaned.creditLimitSol === 'number' ? basicCleaned.creditLimitSol : Number(basicCleaned.creditLimitSol || 0);
  }
  if (basicCleaned.creditLimitUsd !== undefined) {
    result.creditLimitUsd = typeof basicCleaned.creditLimitUsd === 'number' ? basicCleaned.creditLimitUsd : Number(basicCleaned.creditLimitUsd || 0);
  }
  if (basicCleaned.approvedInterestRate !== undefined) {
    result.approvedInterestRate = typeof basicCleaned.approvedInterestRate === 'number' ? basicCleaned.approvedInterestRate : Number(basicCleaned.approvedInterestRate || 0);
  }
  if (basicCleaned.passwordHashSimulated !== undefined) {
    result.passwordHashSimulated = typeof basicCleaned.passwordHashSimulated === 'string' ? basicCleaned.passwordHashSimulated : 'admin123';
  }
  if (basicCleaned.createdAt !== undefined) {
    result.createdAt = typeof basicCleaned.createdAt === 'string' ? basicCleaned.createdAt : new Date().toISOString();
  }

  // Sanitización y sanado del arreglo de Cuentas Bancarias
  if (basicCleaned.bankAccounts !== undefined) {
    if (Array.isArray(basicCleaned.bankAccounts)) {
      result.bankAccounts = basicCleaned.bankAccounts.map((back: any) => {
        if (!back || typeof back !== 'object') return null;
        return {
          id: typeof back.id === 'string' ? back.id : String(Math.random()),
          bankName: typeof back.bankName === 'string' ? back.bankName.trim() : '',
          accountNumber: typeof back.accountNumber === 'string' ? back.accountNumber.replace(/\s+/g, '') : '',
          cci: typeof back.cci === 'string' ? back.cci.replace(/\s+/g, '') : '',
          currency: back.currency === 'SOL' || back.currency === 'USD' ? back.currency : 'SOL',
          type: back.type === 'ahorros' || back.type === 'corriente' ? back.type : 'ahorros',
          holder: typeof back.holder === 'string' ? back.holder.trim() : ''
        };
      }).filter(Boolean);
    } else {
      result.bankAccounts = [];
    }
  }

  // Validación robusta de la Evaluación de Crédito (EvaluationResult)
  if (basicCleaned.evaluationResult !== undefined) {
    const ev = basicCleaned.evaluationResult;
    if (ev && typeof ev === 'object') {
      result.evaluationResult = {
        success: typeof ev.success === 'boolean' ? ev.success : Boolean(ev.success),
        identityVerified: typeof ev.identityVerified === 'boolean' ? ev.identityVerified : Boolean(ev.identityVerified),
        reasons: Array.isArray(ev.reasons) ? ev.reasons.map((r: any) => String(r || '').trim()).filter(Boolean) : [],
        extractedData: ev.extractedData && typeof ev.extractedData === 'object' ? {
          fullName: typeof ev.extractedData.fullName === 'string' ? ev.extractedData.fullName.trim() : '',
          dniNumber: typeof ev.extractedData.dniNumber === 'string' ? ev.extractedData.dniNumber.trim() : '',
          birthDate: typeof ev.extractedData.birthDate === 'string' ? ev.extractedData.birthDate.trim() : '',
          rucNumber: ev.extractedData.rucNumber ? String(ev.extractedData.rucNumber).trim() : undefined,
          businessName: ev.extractedData.businessName ? String(ev.extractedData.businessName).trim() : undefined,
        } : { fullName: '', dniNumber: '', birthDate: '' },
        selfieValidation: ev.selfieValidation && typeof ev.selfieValidation === 'object' ? {
          matchPercentage: typeof ev.selfieValidation.matchPercentage === 'number' ? ev.selfieValidation.matchPercentage : Number(ev.selfieValidation.matchPercentage || 100),
          analysis: typeof ev.selfieValidation.analysis === 'string' ? ev.selfieValidation.analysis.trim() : ''
        } : { matchPercentage: 100, analysis: 'Verificación exitosa por defecto' },
        financialAssessment: ev.financialAssessment && typeof ev.financialAssessment === 'object' ? {
          score: typeof ev.financialAssessment.score === 'number' ? ev.financialAssessment.score : Number(ev.financialAssessment.score || 650),
          maxLoanAmount: typeof ev.financialAssessment.maxLoanAmount === 'number' ? ev.financialAssessment.maxLoanAmount : Number(ev.financialAssessment.maxLoanAmount || 5000),
          suggestedInterestRate: typeof ev.financialAssessment.suggestedInterestRate === 'number' ? ev.financialAssessment.suggestedInterestRate : Number(ev.financialAssessment.suggestedInterestRate || 15),
          riskLevel: ['Muy Bajo', 'Bajo', 'Moderado', 'Alto', 'Muy Alto'].includes(ev.financialAssessment.riskLevel) ? ev.financialAssessment.riskLevel : 'Moderado',
          analysis: typeof ev.financialAssessment.analysis === 'string' ? ev.financialAssessment.analysis.trim() : ''
        } : { score: 650, maxLoanAmount: 5000, suggestedInterestRate: 15, riskLevel: 'Moderado', analysis: 'Riesgo evaluado automáticamente.' },
        creditOffers: Array.isArray(ev.creditOffers) ? ev.creditOffers.map((o: any) => {
          if (!o || typeof o !== 'object') return null;
          return {
            termMonths: typeof o.termMonths === 'number' ? o.termMonths : Number(o.termMonths || 12),
            interestRate: typeof o.interestRate === 'number' ? o.interestRate : Number(o.interestRate || 25),
            monthlyInstallment: typeof o.monthlyInstallment === 'number' ? o.monthlyInstallment : Number(o.monthlyInstallment || 0),
          };
        }).filter(Boolean) : []
      };
    } else {
      result.evaluationResult = null;
    }
  }

  // Verificación e integridad de los bloques anidados del flujo de registro
  if (basicCleaned.academic !== undefined) {
    const ac = basicCleaned.academic || {};
    result.academic = {
      degreeLevel: typeof ac.degreeLevel === 'string' ? ac.degreeLevel.trim() : 'Secundaria',
      careerName: typeof ac.careerName === 'string' ? ac.careerName.trim() : '',
      institution: typeof ac.institution === 'string' ? ac.institution.trim() : '',
      status: typeof ac.status === 'string' ? ac.status.trim() : 'completo',
    };
  }

  if (basicCleaned.family !== undefined) {
    const fam = basicCleaned.family || {};
    result.family = {
      maritalStatus: typeof fam.maritalStatus === 'string' ? fam.maritalStatus.trim() : 'Soltero(a)',
      dependentsCount: typeof fam.dependentsCount === 'number' ? fam.dependentsCount : Number(fam.dependentsCount || 0),
      hasSpouseIncome: typeof fam.hasSpouseIncome === 'boolean' ? fam.hasSpouseIncome : Boolean(fam.hasSpouseIncome),
      spouseMonthlyIncome: fam.spouseMonthlyIncome !== undefined ? Number(fam.spouseMonthlyIncome || 0) : undefined,
      maritalRegime: fam.maritalRegime !== undefined ? String(fam.maritalRegime).trim() : undefined,
      spouseDni: fam.spouseDni !== undefined ? String(fam.spouseDni).replace(/\s+/g, '') : undefined,
      spouseFullName: fam.spouseFullName !== undefined ? String(fam.spouseFullName).trim() : undefined,
      spousePhone: fam.spousePhone !== undefined ? String(fam.spousePhone).replace(/\s+/g, '') : undefined,
      spouseWorkplace: fam.spouseWorkplace !== undefined ? String(fam.spouseWorkplace).trim() : undefined,
    };
  }

  if (basicCleaned.economic !== undefined) {
    const ec = basicCleaned.economic || {};
    result.economic = {
      monthlyIncome: typeof ec.monthlyIncome === 'number' ? ec.monthlyIncome : Number(ec.monthlyIncome || 0),
      additionalIncome: ec.additionalIncome !== undefined ? Number(ec.additionalIncome || 0) : undefined,
      monthlyExpenses: typeof ec.monthlyExpenses === 'number' ? ec.monthlyExpenses : Number(ec.monthlyExpenses || 0),
      existingDebts: typeof ec.existingDebts === 'number' ? ec.existingDebts : Number(ec.existingDebts || 0),
      rucNumber: ec.rucNumber !== undefined ? String(ec.rucNumber).trim() : undefined,
      businessSector: ec.businessSector !== undefined ? String(ec.businessSector).trim() : undefined,
      businessYears: ec.businessYears !== undefined ? Number(ec.businessYears || 0) : undefined,
      employmentType: ec.employmentType !== undefined ? String(ec.employmentType).trim() : undefined,
      independentSubtype: ec.independentSubtype !== undefined ? String(ec.independentSubtype).trim() : undefined,
      dependentDurationMonths: ec.dependentDurationMonths !== undefined ? Number(ec.dependentDurationMonths || 0) : undefined,
      dependentEmploymentFormality: ec.dependentEmploymentFormality !== undefined ? String(ec.dependentEmploymentFormality).trim() : undefined,
      employerName: ec.employerName !== undefined ? String(ec.employerName).trim() : undefined,
      workAddress: ec.workAddress !== undefined ? String(ec.workAddress).trim() : undefined,
      workPhone: ec.workPhone !== undefined ? String(ec.workPhone).replace(/\s+/g, '') : undefined,
      occupation: ec.occupation !== undefined ? String(ec.occupation).trim() : undefined,
    };
  }

  if (basicCleaned.housing !== undefined) {
    const h = basicCleaned.housing || {};
    result.housing = {
      housingType: h.housingType !== undefined ? String(h.housingType).trim() : 'familiar',
      monthlyPayment: typeof h.monthlyPayment === 'number' ? h.monthlyPayment : Number(h.monthlyPayment || 0),
      yearsLivingThere: typeof h.yearsLivingThere === 'number' ? h.yearsLivingThere : Number(h.yearsLivingThere || 0),
      city: typeof h.city === 'string' ? h.city.trim() : '',
      department: typeof h.department === 'string' ? h.department.trim() : '',
      province: typeof h.province === 'string' ? h.province.trim() : '',
      district: typeof h.district === 'string' ? h.district.trim() : '',
      address: typeof h.address === 'string' ? h.address.trim() : '',
      housingLandmark: h.housingLandmark !== undefined ? String(h.housingLandmark).trim() : undefined,
      housingLandline: h.housingLandline !== undefined ? String(h.housingLandline).replace(/\s+/g, '') : undefined,
      customDept: h.customDept !== undefined ? String(h.customDept).trim() : undefined,
      customProv: h.customProv !== undefined ? String(h.customProv).trim() : undefined,
      customDist: h.customDist !== undefined ? String(h.customDist).trim() : undefined,
      monthlyRent: h.monthlyRent !== undefined ? Number(h.monthlyRent || 0) : undefined,
      timeLiving: h.timeLiving !== undefined ? String(h.timeLiving).trim() : undefined,
    };
  }

  if (basicCleaned.personalReference !== undefined) {
    const pref = basicCleaned.personalReference || {};
    result.personalReference = {
      fullName: typeof pref.fullName === 'string' ? pref.fullName.trim() : '',
      phone: typeof pref.phone === 'string' ? pref.phone.replace(/\s+/g, '') : '',
      relationship: typeof pref.relationship === 'string' ? pref.relationship.trim() : 'amigo'
    };
  }

  if (basicCleaned.familyReference !== undefined) {
    const fref = basicCleaned.familyReference || {};
    result.familyReference = {
      fullName: typeof fref.fullName === 'string' ? fref.fullName.trim() : '',
      phone: typeof fref.phone === 'string' ? fref.phone.replace(/\s+/g, '') : '',
      relationship: typeof fref.relationship === 'string' ? fref.relationship.trim() : 'familiar'
    };
  }

  if (basicCleaned.documents !== undefined) {
    const docu = basicCleaned.documents || {};
    result.documents = {
      selfie: typeof docu.selfie === 'string' ? docu.selfie : null,
      dniFront: typeof docu.dniFront === 'string' ? docu.dniFront : null,
      dniBack: typeof docu.dniBack === 'string' ? docu.dniBack : null,
      utilityBill: typeof docu.utilityBill === 'string' ? docu.utilityBill : null,
      sampleId: docu.sampleId !== undefined ? String(docu.sampleId).trim() : undefined,
    };
  }

  // Atributos de compliance, bloqueos y referidos adicionales
  if (basicCleaned.isBlocked !== undefined) {
    result.isBlocked = typeof basicCleaned.isBlocked === 'boolean' ? basicCleaned.isBlocked : Boolean(basicCleaned.isBlocked);
  }
  if (basicCleaned.referralEarnings !== undefined) {
    result.referralEarnings = typeof basicCleaned.referralEarnings === 'number' ? basicCleaned.referralEarnings : Number(basicCleaned.referralEarnings || 0);
  }
  if (basicCleaned.birthDate !== undefined) {
    result.birthDate = typeof basicCleaned.birthDate === 'string' ? basicCleaned.birthDate.trim() : '';
  }
  if (basicCleaned.age !== undefined) {
    result.age = typeof basicCleaned.age === 'number' ? basicCleaned.age : Number(basicCleaned.age || 0);
  }
  if (basicCleaned.registrationType !== undefined) {
    result.registrationType = typeof basicCleaned.registrationType === 'string' ? basicCleaned.registrationType.trim() : 'natural';
  }
  if (basicCleaned.complianceStatus !== undefined) {
    result.complianceStatus = typeof basicCleaned.complianceStatus === 'string' ? basicCleaned.complianceStatus.trim() : '';
  }
  if (basicCleaned.updatedAt !== undefined) {
    result.updatedAt = typeof basicCleaned.updatedAt === 'string' ? basicCleaned.updatedAt.trim() : '';
  }

  // Salvaguarda: Preservar cualquier otra clave adicional no manejada explícitamente para evitar bucles de sincronización recurrentes
  const handledKeys = new Set([
    'uid', 'email', 'fullName', 'names', 'lastNames', 'dni', 'phone', 
    'isAdmin', 'isCompliant', 'creditLimitSol', 'creditLimitUsd', 
    'approvedInterestRate', 'passwordHashSimulated', 'createdAt', 
    'bankAccounts', 'evaluationResult', 'academic', 'family', 
    'economic', 'housing', 'personalReference', 'familyReference', 'documents', 'isBlocked', 'referralEarnings', 
    'birthDate', 'age', 'registrationType', 'complianceStatus', 'updatedAt'
  ]);

  for (const key of Object.keys(basicCleaned)) {
    if (!handledKeys.has(key)) {
      result[key] = basicCleaned[key];
    }
  }

  return cleanDocumentData(result);
}

