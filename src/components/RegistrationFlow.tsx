/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  FileText, 
  Briefcase, 
  Home, 
  Sparkles, 
  Upload, 
  Users, 
  Award, 
  Landmark, 
  RefreshCw,
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  ArrowLeft,
  Camera,
  Layers,
  HelpCircle,
  Building,
  Shield,
  X
} from 'lucide-react';
import { LoanApplication, RegistrationType } from '../types';
import { peruRegionsData } from '../data/peruRegions';
import { db, auth } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

interface RegistrationFlowProps {
  onStartEvaluation: (applicationData: LoanApplication) => void;
  isLoading: boolean;
  bankAccounts?: any[];
  setBankAccounts?: React.Dispatch<React.SetStateAction<any[]>>;
  userDni?: string;
  userFullName?: string;
}

export default function RegistrationFlow({ 
  onStartEvaluation, 
  isLoading, 
  bankAccounts = [], 
  setBankAccounts,
  userDni,
  userFullName
}: RegistrationFlowProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [customDept, setCustomDept] = useState('');
  const [customProv, setCustomProv] = useState('');
  const [customDist, setCustomDist] = useState('');

  const checkIfAlreadyComplete = async (): Promise<boolean> => {
    const user = auth.currentUser;
    if (!user) return false;
    try {
      const userRef = doc(db, 'users', user.uid);
      const docSnap = await getDoc(userRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.evaluationResult || data.isCompliant || (data.documents && (data.documents.selfie || data.documents.dniFront))) {
          return true;
        }
      }
    } catch (e) {
      console.error("Error checking existing user doc in RegistrationFlow:", e);
    }
    return false;
  };

  const [isDniOcrExtracted, setIsDniOcrExtracted] = useState<boolean>(true);
  
  // Real-time Web Camera active capturing states
  const [activeCameraField, setActiveCameraField] = useState<'selfie' | 'dniFront' | 'dniBack' | 'utilityBill' | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const startCamera = async (field: 'selfie' | 'dniFront' | 'dniBack' | 'utilityBill') => {
    setActiveCameraField(field);
    try {
      const constraints = {
        video: {
          facingMode: field === 'selfie' ? 'user' : 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setCameraStream(stream);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);
    } catch (err) {
      console.warn("Error accessing camera with ideal constraints, trying basic constraints:", err);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        setCameraStream(stream);
        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        }, 100);
      } catch (innerErr) {
        alert("No se pudo iniciar la cámara en tiempo real. Por favor verifique los permisos de cámara de su navegador.");
        setActiveCameraField(null);
      }
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setActiveCameraField(null);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !activeCameraField) return;
    const video = videoRef.current;
    
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Mirrored look only if selfie
        if (activeCameraField === 'selfie') {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const imageBase64 = canvas.toDataURL('image/jpeg', 0.85);
        
        setApplication((prev) => ({
          ...prev,
          documents: {
            ...prev.documents,
            [activeCameraField]: imageBase64,
          },
        }));
        
        // Save immediately to Cloud Firestore binaries
        const fbUser = auth.currentUser;
        if (fbUser) {
          const binariesRef = doc(db, 'user_binaries', fbUser.uid);
          setDoc(binariesRef, {
            [activeCameraField]: imageBase64
          }, { merge: true }).catch((err) => console.error("Error writing camera capture to Firestore:", err));
        }
      }
    } catch (err) {
      console.error("Error drawing video frame to canvas:", err);
    } finally {
      stopCamera();
    }
  };

  // Synchronized text states to handle flawless South-American typing (dots/decimals) and avoid zero-jumping/deletion bugs
  const [financeInputs, setFinanceInputs] = useState({
    monthlyIncome: '0',
    monthlyExpenses: '0',
    existingDebts: '0',
    additionalIncome: '0',
    spouseMonthlyIncome: '0',
    monthlyPayment: '0',
    businessYears: '0',
    yearsLivingThere: '0',
    dependentsCount: '0'
  });

  // Bank Account registration states for RegistrationFlow Step 4
  const [flowBankName, setFlowBankName] = useState('BCP (Banco de Crédito)');
  const [flowAccountType, setFlowAccountType] = useState('ahorros');
  const [flowCurrency, setFlowCurrency] = useState<'SOL' | 'USD'>('SOL');
  const [flowAccountNumber, setFlowAccountNumber] = useState('');
  const [flowCci, setFlowCci] = useState('');
  const [flowBankError, setFlowBankError] = useState<string | null>(null);

  const handleAddFlowBankAccount = () => {
    setFlowBankError(null);
    if (!flowAccountNumber.trim() || flowAccountNumber.trim().length < 10) {
      setFlowBankError('El número de cuenta debe tener al menos 10 dígitos.');
      return;
    }
    if (!flowCci.trim() || flowCci.trim().length < 20) {
      setFlowBankError('El CCI (Código Interbancario) debe tener 20 dígitos.');
      return;
    }

    const newAcc = {
      id: `acc-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
      bankName: flowBankName,
      accountNumber: flowAccountNumber.trim(),
      cci: flowCci.trim(),
      currency: flowCurrency,
      type: flowAccountType
    };

    if (setBankAccounts) {
      setBankAccounts(prev => {
        const updated = [...prev, newAcc];
        localStorage.setItem('wk_bank_accounts', JSON.stringify(updated));
        return updated;
      });
      // Clear inputs
      setFlowAccountNumber('');
      setFlowCci('');
    }
  };

  const [application, setApplication] = useState<LoanApplication>(() => {
    const saved = localStorage.getItem('wk_profile_draft');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Sync account details if they exist in props and are missing/empty in draft
        if (userDni && (!parsed.userDni || parsed.userDni.trim() === '')) {
          parsed.userDni = userDni;
        }
        if (userFullName && (!parsed.userFullName || parsed.userFullName.trim() === '')) {
          parsed.userFullName = userFullName;
        }
        // Fallbacks for newly introduced fields if they are missing
        if (!parsed.family) parsed.family = {};
        if (!parsed.family.maritalStatus) parsed.family.maritalStatus = 'Soltero(a)';
        if (!parsed.economic) parsed.economic = {};
        if (!parsed.economic.employmentType) parsed.economic.employmentType = 'dependiente';
        if (!parsed.economic.independentSubtype) parsed.economic.independentSubtype = 'emprendedor';
        if (!parsed.economic.dependentDurationMonths) parsed.economic.dependentDurationMonths = 12;
        if (!parsed.economic.dependentEmploymentFormality) parsed.economic.dependentEmploymentFormality = 'planilla';
        if (!parsed.family.spouseDni) parsed.family.spouseDni = '';
        if (!parsed.family.spouseFullName) parsed.family.spouseFullName = '';
        if (!parsed.family.spousePhone) parsed.family.spousePhone = '';
        if (!parsed.family.spouseWorkplace) parsed.family.spouseWorkplace = '';
        if (!parsed.economic.employerName) parsed.economic.employerName = '';
        if (!parsed.economic.workAddress) parsed.economic.workAddress = '';
        if (!parsed.economic.workPhone) parsed.economic.workPhone = '';
        if (!parsed.economic.occupation) parsed.economic.occupation = '';
        if (!parsed.economic.additionalIncome) parsed.economic.additionalIncome = 0;
        if (!parsed.economic.existingDebts) parsed.economic.existingDebts = 0;
        if (!parsed.economic.salaryPaymentMethod) parsed.economic.salaryPaymentMethod = 'transferencia';
        if (!parsed.socialMediaUrl) parsed.socialMediaUrl = '';
        if (!parsed.housing.housingLandmark) parsed.housing.housingLandmark = '';
        if (!parsed.housing.housingLandline) parsed.housing.housingLandline = '';
        if (!parsed.personalReference) parsed.personalReference = { fullName: '', phone: '', relationship: 'amigo' };
        if (!parsed.familyReference) parsed.familyReference = { fullName: '', phone: '', relationship: 'familiar' };
        return parsed;
      } catch (e) {
        // Fallback below
      }
    }
    return {
      registrationType: 'natural',
      birthDate: '',
      age: 0,
      academic: {
        degreeLevel: '',
        careerName: '',
        institution: '',
        status: '',
      },
      family: {
        maritalStatus: 'Soltero(a)',
        dependentsCount: 0,
        hasSpouseIncome: false,
        spouseMonthlyIncome: 0,
        maritalRegime: '',
        spouseDni: '',
        spouseFullName: '',
        spousePhone: '',
        spouseWorkplace: '',
      },
      economic: {
        monthlyIncome: 0,
        additionalIncome: 0,
        monthlyExpenses: 0,
        existingDebts: 0,
        salaryPaymentMethod: 'transferencia',
        rucNumber: '',
        businessSector: '',
        businessYears: 0,
        employmentType: 'dependiente',
        independentSubtype: 'emprendedor',
        dependentDurationMonths: 0,
        dependentEmploymentFormality: 'planilla',
        employerName: '',
        workAddress: '',
        workPhone: '',
        occupation: '',
      },
      housing: {
        housingType: 'propia',
        monthlyPayment: 0,
        yearsLivingThere: 0,
        city: '',
        department: '',
        province: '',
        district: '',
        address: '',
        housingLandmark: '',
        housingLandline: '',
      },
      documents: {
        selfie: null,
        dniFront: null,
        dniBack: null,
        utilityBill: null,
      },
      paymentFrequency: 'mensual',
      personalReference: {
        fullName: '',
        phone: '',
        relationship: 'amigo'
      },
      familyReference: {
        fullName: '',
        phone: '',
        relationship: 'familiar'
      },
      socialMediaUrl: ''
    };
  });

  useEffect(() => {
    try {
      const safeApplication = {
        ...application,
        documents: {
          selfie: application.documents.selfie ? (application.documents.selfie.startsWith('data:') && application.documents.selfie.length > 5000 ? "uploaded_selfie_placeholder" : application.documents.selfie) : null,
          dniFront: application.documents.dniFront ? (application.documents.dniFront.startsWith('data:') && application.documents.dniFront.length > 5000 ? "uploaded_dnifront_placeholder" : application.documents.dniFront) : null,
          dniBack: application.documents.dniBack ? (application.documents.dniBack.startsWith('data:') && application.documents.dniBack.length > 5000 ? "uploaded_dniback_placeholder" : application.documents.dniBack) : null,
          utilityBill: application.documents.utilityBill ? (application.documents.utilityBill.startsWith('data:') && application.documents.utilityBill.length > 5000 ? "uploaded_utilitybill_placeholder" : application.documents.utilityBill) : null,
        }
      };
      localStorage.setItem('wk_profile_draft', JSON.stringify(safeApplication));
    } catch (e) {
      console.warn("Could not save full draft to localStorage due to quota limits, saved text data only.", e);
    }
  }, [application]);

  // Synchronize authenticated user's DNI and name from props
  useEffect(() => {
    if (userDni || userFullName) {
      setApplication(prev => {
        const needsUpdate = (userDni && prev.userDni !== userDni) || (userFullName && prev.userFullName !== userFullName);
        if (needsUpdate) {
          return {
            ...prev,
            userDni: userDni || prev.userDni,
            userFullName: userFullName || prev.userFullName
          };
        }
        return prev;
      });
    }
  }, [userDni, userFullName]);

  // Cloud-sync: Dynamically retrieve real profile metadata and binary files on page mount
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;

      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          const uData = userSnap.data();
          const realDni = uData.dni || '';
          const realNames = uData.names || '';
          const realLastNames = uData.lastNames || '';
          const realFullName = uData.fullName || uData.name || '';

          setApplication(prev => ({
            ...prev,
            userNames: realNames,
            userLastNames: realLastNames,
            userFullName: realFullName,
            userDni: realDni,
          }));
        }

        const binariesRef = doc(db, 'user_binaries', fbUser.uid);
        const binariesSnap = await getDoc(binariesRef);
        if (binariesSnap.exists()) {
          const binariesData = binariesSnap.data();
          setApplication(prev => {
            const updatedDocs = {
              selfie: binariesData.selfie || prev.documents.selfie,
              dniFront: binariesData.dniFront || prev.documents.dniFront,
              dniBack: binariesData.dniBack || prev.documents.dniBack,
              utilityBill: binariesData.utilityBill || prev.documents.utilityBill,
            };

            if (binariesData.dniFront) {
              setIsDniOcrExtracted(true);
              localStorage.setItem('wk_is_dni_ocr_extracted', 'true');
            }

            return {
              ...prev,
              documents: updatedDocs
            };
          });
        }
      } catch (err) {
        console.error("Error restoring user details & binaries from clouds:", err);
      }
    });

    return () => unsubscribe();
  }, []);

  const fileInputRefSelfie = useRef<HTMLInputElement>(null);
  const fileInputRefDniFront = useRef<HTMLInputElement>(null);
  const fileInputRefDniBack = useRef<HTMLInputElement>(null);
  const fileInputRefUtilityBill = useRef<HTMLInputElement>(null);

  // Sync numerical inputs with application model updates
  useEffect(() => {
    setFinanceInputs({
      monthlyIncome: String(application.economic.monthlyIncome ?? 0),
      monthlyExpenses: String(application.economic.monthlyExpenses ?? 0),
      spouseMonthlyIncome: String(application.family.spouseMonthlyIncome ?? 0),
      monthlyPayment: String(application.housing.monthlyPayment ?? 0),
      businessYears: String(application.economic.businessYears ?? 0),
      yearsLivingThere: String(application.housing.yearsLivingThere ?? 0),
      dependentsCount: String(application.family.dependentsCount ?? 0)
    });
  }, [
    application.economic.monthlyIncome,
    application.economic.monthlyExpenses,
    application.family.spouseMonthlyIncome,
    application.housing.monthlyPayment,
    application.economic.businessYears,
    application.housing.yearsLivingThere,
    application.family.dependentsCount
  ]);

  const handleFinanceFieldType = (
    key: keyof typeof financeInputs,
    rawVal: string,
    updateAppFn: (numValue: number) => void,
    isInteger = false
  ) => {
    // Allows digits, and at most single dot (unless integer is forced)
    let cleaned = isInteger ? rawVal.replace(/[^0-9]/g, '') : rawVal.replace(/[^0-9.]/g, '');
    if (!isInteger) {
      const firstDotIdx = cleaned.indexOf('.');
      if (firstDotIdx !== -1) {
        cleaned = cleaned.substring(0, firstDotIdx + 1) + cleaned.substring(firstDotIdx + 1).replace(/\./g, '');
      }
    }
    // Erase multiple leading zeros
    if (cleaned.length > 1 && cleaned.startsWith('0') && cleaned[1] !== '.') {
      cleaned = cleaned.replace(/^0+/, '');
      if (cleaned === '') cleaned = '0';
    }

    const parsed = isInteger ? parseInt(cleaned, 10) : parseFloat(cleaned);
    const validNum = isNaN(parsed) ? 0 : parsed;

    // Set local input string state
    setFinanceInputs(prev => ({
      ...prev,
      [key]: cleaned
    }));

    // Raise number value to parent form structure
    updateAppFn(validNum);
  };

  const calculateAge = (dateString: string): number => {
    if (!dateString) return 0;
    const today = new Date();
    const birthDate = new Date(dateString);
    if (isNaN(birthDate.getTime())) return 0;
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  // Convert uploaded image to base64 with local high-fidelity canvas compression
  const compressAndGetBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 600; // Optimal limit for quick mobile uploads and legible text on DNIs
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxDim) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            }
          } else {
            if (height > maxDim) {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(event.target?.result as string);
            return;
          }

          // Use white background in case of transparent png
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          // Compress to JPEG with quality 0.42. This results in incredibly light files (~15KB-25KB)
          // while keeping text on DNIs extremely clean, sharp and legible for auditors.
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.42);
          resolve(compressedDataUrl);
        };
        img.onerror = () => {
          resolve(event.target?.result as string);
        };
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const [isPhotoCompressing, setIsPhotoCompressing] = useState<Record<string, boolean>>({});

  // Convert uploaded image to base64
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, field: 'selfie' | 'dniFront' | 'dniBack' | 'utilityBill') => {
    const file = e.target.files?.[0];
    if (file) {
      setIsPhotoCompressing((prev) => ({ ...prev, [field]: true }));
      try {
        const isComplete = await checkIfAlreadyComplete();
        if (isComplete) {
          setErrorMessage("Su expediente ya está registrado con datos completos. No se permite re-escribir archivos para evitar redundancia de registros.");
          setIsPhotoCompressing((prev) => ({ ...prev, [field]: false }));
          return;
        }
        const compressedBase64 = await compressAndGetBase64(file);

        // Instantly write to size-isolated document in firestore to lock changes
        const fbUser = auth.currentUser;
        if (fbUser) {
          const binariesRef = doc(db, 'user_binaries', fbUser.uid);
          await setDoc(binariesRef, {
            [field]: compressedBase64
          }, { merge: true }).catch((err) => console.error("Error writing binary image to cloud collection:", err));
        }

        setApplication((prev) => ({
          ...prev,
          documents: {
            ...prev.documents,
            [field]: compressedBase64,
          },
        }));
        // Capture complete without simulated OCR trigger
      } finally {
        setIsPhotoCompressing((prev) => ({ ...prev, [field]: false }));
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, field: 'selfie' | 'dniFront' | 'dniBack' | 'utilityBill') => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      setIsPhotoCompressing((prev) => ({ ...prev, [field]: true }));
      try {
        const isComplete = await checkIfAlreadyComplete();
        if (isComplete) {
          setErrorMessage("Su expediente ya está registrado con datos completos. No se permite re-escribir archivos para evitar redundancia de registros.");
          setIsPhotoCompressing((prev) => ({ ...prev, [field]: false }));
          return;
        }
        const compressedBase64 = await compressAndGetBase64(file);

        // Instantly write to size-isolated document in firestore to lock changes
        const fbUser = auth.currentUser;
        if (fbUser) {
          const binariesRef = doc(db, 'user_binaries', fbUser.uid);
          await setDoc(binariesRef, {
            [field]: compressedBase64
          }, { merge: true }).catch((err) => console.error("Error writing dropped binary to cloud collection:", err));
        }

        setApplication((prev) => ({
          ...prev,
          documents: {
            ...prev.documents,
            [field]: compressedBase64,
          },
        }));
        // Drop complete without simulated OCR trigger
      } finally {
        setIsPhotoCompressing((prev) => ({ ...prev, [field]: false }));
      }
    }
  };

  const validateStep = (step: number): { valid: boolean; message?: string } => {
    if (step === 1) {
      if (!application.documents.selfie) {
        return { valid: false, message: 'Por favor, cargue una foto Selfie en alta resolución para la validación biométrica.' };
      }
      if (!application.documents.dniFront || !application.documents.dniBack) {
        return { valid: false, message: 'Ambas caras del DNI son obligatorias para la verificación legal.' };
      }
      if (!application.documents.utilityBill) {
        return { valid: false, message: 'Debe cargar su recibo de servicios (agua o luz) para validación domiciliaria.' };
      }
      if (!application.userDni || application.userDni.trim().length < 8) {
        return { valid: false, message: 'Debe ingresar de manera manual un número DNI / CE / Pasaporte válido de 8 dígitos.' };
      }
      if (!application.userFullName || application.userFullName.trim().length < 5) {
        return { valid: false, message: 'Debe ingresar de manera manual sus nombres y apellidos completos.' };
      }
      if (!application.birthDate) {
        return { valid: false, message: 'Debe ingresar su Fecha de Nacimiento para la validación de edad legal.' };
      }
      const age = calculateAge(application.birthDate);
      if (age < 18) {
        return { valid: false, message: `La edad calculada es de ${age} años. Debe ser mayor de edad (mínimo 18 años) para solicitar un crédito financiero.` };
      }
      if ((application.registrationType === 'negocio' || application.registrationType === 'juridica') && !application.economic.rucNumber) {
        // Pre-validate RUC format if entered, or require it
        const ruc = application.economic.rucNumber;
        if (!ruc) {
          return { valid: false, message: 'Debe ingresar de manera preliminar su RUC.' };
        }
      }
    }
    if (step === 2) {
      if ((application.academic.degreeLevel === 'Primaria' || application.academic.degreeLevel === 'Secundaria') && application.academic.status === 'en_curso') {
        return { valid: false, message: 'Para un postulante mayor de edad, el nivel de Primaria o Secundaria no puede estar en curso.' };
      }
      if (!application.academic.careerName) {
        const isBasic = application.academic.degreeLevel === 'Primaria' || application.academic.degreeLevel === 'Secundaria';
        return { valid: false, message: isBasic ? 'Por favor ingrese su Ocupación Principal.' : 'Ingrese su carrera profesional o especialidad.' };
      }
      if (!application.academic.institution) {
        const isBasic = application.academic.degreeLevel === 'Primaria' || application.academic.degreeLevel === 'Secundaria';
        return { valid: false, message: isBasic ? 'Ingrese su empresa / centro laboral.' : 'Ingrese la institución técnica / universitaria.' };
      }
      
      // Validación de Cónyuge/DNI y datos completos para Casados o Convivientes
      if (application.family.maritalStatus === 'Casado(a)' || application.family.maritalStatus === 'Conviviente') {
        const sDni = application.family.spouseDni || '';
        const sName = application.family.spouseFullName || '';
        const sPhone = application.family.spousePhone || '';
        const sWork = application.family.spouseWorkplace || '';
        if (sDni.trim().length !== 8) {
          return { valid: false, message: 'Para mitigar riesgos, el DNI de su cónyuge o conviviente es obligatorio y debe tener exactamente 8 dígitos.' };
        }
        if (sName.trim().length < 5) {
          return { valid: false, message: 'Debe ingresar el nombre y apellido completos de su cónyuge / conviviente (mínimo 5 caracteres).' };
        }
        if (sPhone.trim().length !== 9) {
          return { valid: false, message: 'Debe ingresar el celular de contacto de su cónyuge / conviviente (exactamente 9 dígitos).' };
        }
        if (sWork.trim().length < 3) {
          return { valid: false, message: 'Debe ingresar el centro de trabajo o actividad laboral de su cónyuge / conviviente.' };
        }
      }
    }
    if (step === 3) {
      if (application.economic.monthlyIncome <= 0) {
        return { valid: false, message: 'El ingreso mensual neto o ventas deben ser mayores a cero.' };
      }

      // Validación del Perfil Laboral
      const empType = application.economic.employmentType || 'dependiente';
      if (empType === 'dependiente') {
        const duration = application.economic.dependentDurationMonths || 0;
        if (duration <= 0) {
          return { valid: false, message: 'Para trabajadores dependientes, debe ingresar el tiempo en meses de permanencia en el trabajo actual.' };
        }
        if (!application.economic.dependentEmploymentFormality) {
          return { valid: false, message: 'Debe especificar si su empleo dependiente cuenta con Planilla (Formal) o Sin Planilla (Informal).' };
        }
      } else if (empType === 'independiente') {
        if (!application.economic.independentSubtype) {
          return { valid: false, message: 'Para trabajadores independientes, debe clasificar si es Emprendedor, Comerciante o Empresario.' };
        }
      }

      // Validación obligatoria de Datos de Centro de Trabajo para auditoría de cobro
      const employer = application.economic.employerName || '';
      const occupation = application.economic.occupation || '';
      const workAddress = application.economic.workAddress || '';
      const workPhone = application.economic.workPhone || '';
      if (employer.trim().length < 4) {
        return { valid: false, message: 'Por favor, ingrese el nombre de la empresa, negocio o empleador actual (mínimo 4 caracteres) para validación de ingresos.' };
      }
      if (occupation.trim().length < 4) {
        return { valid: false, message: 'Por favor, ingrese su ocupación, cargo o actividad principal en su trabajo (mínimo 4 caracteres).' };
      }
      if (workAddress.trim().length < 8) {
        return { valid: false, message: 'Por favor, ingrese la dirección exacta de su centro de trabajo o negocio (mínimo 8 caracteres).' };
      }
      if (workPhone.trim().replace(/\D/g, '').length < 7) {
        return { valid: false, message: 'Por favor, ingrese un teléfono de contacto válido para su centro laboral o negocio (mínimo 7 dígitos).' };
      }

      if (application.housing.housingType === 'alquilada' && application.housing.monthlyPayment <= 0) {
        return { valid: false, message: 'Para alquileres, debe ingresar el costo de pago mensual.' };
      }
      if (application.housing.housingType === 'hipotecada' && application.housing.monthlyPayment <= 0) {
        return { valid: false, message: 'Para hipotecas, debe ingresar la cuota mensual de pago.' };
      }
      if (!application.housing.department) {
        return { valid: false, message: 'Por favor, seleccione su Departamento de residencia.' };
      }
      if (!application.housing.province) {
        return { valid: false, message: 'Por favor, seleccione su Provincia de residencia.' };
      }
      if (!application.housing.district) {
        return { valid: false, message: 'Por favor, seleccione su Distrito de residencia.' };
      }
      if (!application.housing.address || application.housing.address.trim().length < 8) {
        return { valid: false, message: 'Por favor, ingrese su dirección completa (mínimo de 8 caracteres para verificación domiciliaria).' };
      }

      // Referencia y teléfono fijo de vivienda
      const landmark = application.housing.housingLandmark || '';
      const landline = application.housing.housingLandline || '';
      if (landmark.trim().length < 5) {
        return { valid: false, message: 'Por favor, ingrese un punto de referencia claro de su ubicación de vivienda (mínimo 5 caracteres).' };
      }
      if (landline.trim().replace(/\D/g, '').length < 7) {
        return { valid: false, message: 'Por favor, ingrese un teléfono fijo o alternativo para su vivienda (mínimo 7 dígitos).' };
      }

      // Validación de Referencias Personales y Familiares Obligatorias
      const refPersonalName = application.personalReference?.fullName || '';
      const refPersonalPhone = application.personalReference?.phone || '';
      if (refPersonalName.trim().length < 5) {
        return { valid: false, message: 'La Referencia Personal debe incluir nombres y apellidos completos (mínimo 5 caracteres).' };
      }
      if (refPersonalPhone.trim().replace(/\D/g, '').length !== 9) {
        return { valid: false, message: 'El celular de la Referencia Personal debe tener exactamente 9 dígitos.' };
      }

      const refFamilyName = application.familyReference?.fullName || '';
      const refFamilyPhone = application.familyReference?.phone || '';
      if (refFamilyName.trim().length < 5) {
        return { valid: false, message: 'La Referencia Familiar Directa debe incluir nombres y apellidos completos (mínimo 5 caracteres).' };
      }
      if (refFamilyPhone.trim().replace(/\D/g, '').length !== 9) {
        return { valid: false, message: 'El celular de la Referencia Familiar Directa debe tener exactamente 9 dígitos.' };
      }

      if (application.registrationType === 'negocio' || application.registrationType === 'juridica') {
        const ruc = application.economic.rucNumber || '';
        if (ruc.length !== 11) {
          return { valid: false, message: 'El RUC debe tener exactamente 11 dígitos reales.' };
        }
      }
    }
    return { valid: true };
  };

  const nextStep = () => {
    const check = validateStep(currentStep);
    if (!check.valid) {
      setErrorMessage(check.message);
      return;
    }
    setErrorMessage(null);
    setCurrentStep((prev) => Math.min(prev + 1, 4));
  };

  const prevStep = () => {
    setErrorMessage(null);
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const stepsList = [
    { num: 1, label: 'Identidad', desc: 'Biometría y DNI' },
    { num: 2, label: 'Educación', desc: 'Socioeconómico' },
    { num: 3, label: 'Solvencia', desc: 'Ingresos y Vivienda' },
    { num: 4, label: 'Finalizar', desc: 'Resumen IA' },
  ];

  const currentStepData = stepsList[currentStep - 1];

  return (
    <div id="registration_flow" className="w-full h-full flex flex-col justify-between">
      
      {/* Sleek, Native Mobile Progress Header */}
      <div id="steps_progress" className="mb-4 bg-zinc-950/40 p-3 rounded-2xl border border-white/5">
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-[10px] font-sans text-zinc-500 font-bold tracking-tight">
            PROGRESO DE EXPEDIENTE
          </span>
          <span className="text-[10px] font-mono text-teal-400 font-black">
            PASO {currentStep} DE 4
          </span>
        </div>
        
        {/* Simple Progress Bar */}
        <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-all duration-300"
            style={{ width: `${(currentStep / 4) * 100}%` }}
          ></div>
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-teal-400"></div>
          <span className="text-xs font-bold text-white uppercase tracking-tight font-display">
            {currentStepData.label}
          </span>
          <span className="text-[10px] text-zinc-500">• {currentStepData.desc}</span>
        </div>
      </div>

      {/* Main Container without heavy outer cards or double-padding */}
      <div id="form_container" className="flex-1 flex flex-col justify-start">
        {errorMessage && (
          <div className="p-3 bg-rose-950/20 border border-rose-500/20 text-rose-250 text-[11px] rounded-xl flex items-start gap-2.5 mb-4 animate-fade-in text-left">
            <AlertCircle className="w-4 h-4 text-rose-450 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold block text-rose-300">Dato requerido faltante</span>
              <p className="leading-relaxed text-zinc-300">{errorMessage}</p>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="w-full"
          >
            {/* Step 1: Persona Type & Attachments */}
            {currentStep === 1 && (
              <div id="step_1_content" className="space-y-4">
                
                {/* Profile choice row */}
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">
                    Tipo de Solicitante
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'natural', label: 'Persona Natural', short: 'Natural' },
                      { id: 'negocio', label: 'Persona c/ Negocio', short: 'Reg. Unico' },
                      { id: 'juridica', label: 'Persona Jurídica', short: 'Empresa' },
                    ].map((elem) => (
                      <button
                        key={elem.id}
                        id={`type_select_${elem.id}`}
                        type="button"
                        onClick={() => setApplication(prev => ({ ...prev, registrationType: elem.id as RegistrationType }))}
                        className={`py-2 px-1 border text-center rounded-xl transition-all duration-200 cursor-pointer flex flex-col justify-center items-center h-14 ${
                          application.registrationType === elem.id
                            ? 'border-teal-500 bg-teal-500/10 text-teal-400 font-bold'
                            : 'border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/30 text-zinc-400'
                        }`}
                      >
                        <span className="text-[10.5px] tracking-tight leading-tight block">
                          {elem.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Conditional RUC input for Paso 1 preview if business */}
                {(application.registrationType === 'negocio' || application.registrationType === 'juridica') && (
                  <div className="p-3 bg-zinc-950/60 border border-teal-500/10 rounded-xl space-y-2">
                    <div className="flex gap-2 items-start">
                      <AlertCircle className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-[10.5px] font-bold text-white uppercase tracking-tight">Registro de RUC Requerido</h4>
                        <p className="text-[10px] text-zinc-400 leading-normal">
                          Se evaluará el historial tributario de esta ficha RUC.
                        </p>
                      </div>
                    </div>
                    <div>
                      <input
                        type="text"
                        maxLength={11}
                        placeholder={application.registrationType === 'negocio' ? 'RUC 10............' : 'RUC 20............'}
                        value={application.economic.rucNumber || ''}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '');
                          setApplication((prev) => ({
                            ...prev,
                            economic: { ...prev.economic, rucNumber: val },
                          }));
                        }}
                        className="w-full bg-zinc-900 border border-white/10 px-3 py-2 rounded-xl font-mono text-xs tracking-widest focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 text-white"
                      />
                    </div>
                  </div>
                )}

                {/* Manual Identifiers Input Section */}
                <div className="bg-zinc-950/60 p-4 border border-teal-500/15 rounded-2xl space-y-3">
                  {(application.userDni && application.userFullName) ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between pb-2 border-b border-white/5">
                        <span className="text-[10px] font-black text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
                          Identidad Sincronizada de Cuenta
                        </span>
                        <span className="text-[9px] bg-teal-500/10 text-teal-400 px-1.5 py-0.5 rounded border border-teal-500/20 font-bold uppercase tracking-wider font-sans">
                          Verificado ✓
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                        <div className="p-2.5 bg-zinc-900/50 rounded-xl border border-white/5">
                          <span className="text-[8.5px] font-bold text-zinc-500 uppercase block mb-1">Documento de Identidad (DNI)</span>
                          <span className="text-xs font-mono font-bold text-white tracking-widest">{application.userDni}</span>
                        </div>
                        <div className="p-2.5 bg-zinc-900/50 rounded-xl border border-white/5">
                          <span className="text-[8.5px] font-bold text-zinc-500 uppercase block mb-1">Titular de la Línea</span>
                          <span className="text-xs font-sans font-bold text-white uppercase">{application.userFullName}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between items-center pb-2 border-b border-white/5">
                        <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest block">
                          Ingreso de Identidad Manual
                        </span>
                        <span className="text-[9px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20 font-bold uppercase tracking-wider">
                          Pendiente ⚠️
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col space-y-1 text-left row-auto">
                          <label className="text-[9px] font-bold text-zinc-400 uppercase">Número DNI / CE / Pasaporte</label>
                          <input 
                            type="text"
                            maxLength={12}
                            placeholder="Ej. 73819842"
                            value={application.userDni || ''}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
                              setApplication(prev => ({
                                ...prev,
                                userDni: val
                              }));
                            }}
                            className="h-10 border border-white/10 px-3 rounded-xl text-xs font-mono tracking-widest focus:outline-none focus:ring-1 focus:ring-teal-500 bg-zinc-900 text-white"
                          />
                        </div>
                        <div className="flex flex-col space-y-1 text-left row-auto">
                          <label className="text-[9px] font-bold text-zinc-400 uppercase">Nombres y Apellidos Completos</label>
                          <input 
                            type="text"
                            placeholder="Ej. Felipe Cárdenas Ramos"
                            value={application.userFullName || ''}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '');
                              setApplication(prev => ({
                                ...prev,
                                userFullName: val
                              }));
                            }}
                            className="h-10 border border-white/10 px-3 rounded-xl text-xs uppercase focus:outline-none focus:ring-1 focus:ring-teal-500 bg-zinc-900 text-white"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Document uploads redesigned as a sleek compact list */}
                <div className="space-y-2 pb-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">
                      ARCHIVOS DE IDENTIDAD Y CUMPLIMIENTO
                    </label>
                    <span className="text-[9px] text-teal-400 font-bold font-mono uppercase tracking-[0.05em] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span> Cámara en vivo o archivos
                    </span>
                  </div>

                  <div className="space-y-3">
                    {/* 1. Selfie Row */}
                    <div className="p-3 bg-zinc-950/60 border border-zinc-850 rounded-xl space-y-2.5 text-left">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 text-left max-w-[70%]">
                          <div className="p-1.5 bg-teal-500/10 border border-teal-500/25 text-teal-400 rounded-lg">
                            <Camera className="w-3.5 h-3.5" />
                          </div>
                          <div className="truncate">
                            <span className="text-[11px] font-bold text-white block">1. Foto Selfie en Vivo</span>
                            <span className="text-[9.5px] text-zinc-500 block truncate">Validación biométrica facial</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-1.5">
                          {application.documents.selfie ? (
                            <>
                              <img
                                src={application.documents.selfie}
                                alt="Selfie Preview"
                                className="w-7 h-7 rounded-full object-cover border border-teal-400 shadow-sm"
                              />
                              <span className="text-[9.5px] font-bold text-teal-400">Listo</span>
                            </>
                          ) : (
                            <span className="text-[9px] text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 uppercase tracking-wider font-bold">
                              Pendiente
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-0.5">
                        <button
                          type="button"
                          onClick={() => startCamera('selfie')}
                          className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-teal-500/10 hover:bg-teal-500/20 text-teal-450 hover:text-teal-350 rounded-xl text-[10px] font-sans font-black uppercase tracking-wider border border-teal-500/30 shadow-lg shadow-teal-500/5 transition-all cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Capturar Selfie en Vivo (Solo Cámara)</span>
                        </button>
                      </div>

                      <input
                        type="file"
                        ref={fileInputRefSelfie}
                        onChange={(e) => handleFileChange(e, 'selfie')}
                        accept="image/*"
                        className="hidden"
                      />
                    </div>

                    {/* 2. DNI Front Row */}
                    <div className="p-3 bg-zinc-950/60 border border-zinc-850 rounded-xl space-y-2.5 text-left">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 text-left max-w-[70%]">
                          <div className="p-1.5 bg-teal-500/10 border border-teal-500/25 text-teal-400 rounded-lg">
                            <FileText className="w-3.5 h-3.5" />
                          </div>
                          <div className="truncate">
                            <span className="text-[11px] font-bold text-white block">2. DNI Cara Frontal</span>
                            <span className="text-[9.5px] text-zinc-500 block truncate font-sans">Identificación oficial (Frente)</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-1.5">
                          {application.documents.dniFront ? (
                            <>
                              <img
                                src={application.documents.dniFront}
                                alt="DNI Front Preview"
                                className="w-8 h-5 object-contain rounded-md border border-teal-400"
                              />
                              <span className="text-[9.5px] font-bold text-teal-400 font-sans">Listo</span>
                            </>
                          ) : (
                            <span className="text-[9px] text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 uppercase tracking-wider font-bold">
                              Pendiente
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-0.5">
                        <button
                          type="button"
                          onClick={() => startCamera('dniFront')}
                          className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-teal-500/10 hover:bg-teal-500/20 text-teal-450 hover:text-teal-350 rounded-xl text-[10px] font-sans font-black uppercase tracking-wider border border-teal-500/30 shadow-lg shadow-teal-500/5 transition-all cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Foto Frente de DNI (Solo Cámara)</span>
                        </button>
                      </div>

                      <input
                        type="file"
                        ref={fileInputRefDniFront}
                        onChange={(e) => handleFileChange(e, 'dniFront')}
                        accept="image/*"
                        className="hidden"
                      />
                    </div>

                    {/* 3. DNI Back Row */}
                    <div className="p-3 bg-zinc-950/60 border border-zinc-850 rounded-xl space-y-2.5 text-left">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 text-left max-w-[70%]">
                          <div className="p-1.5 bg-teal-500/10 border border-teal-500/25 text-teal-400 rounded-lg">
                            <FileText className="w-3.5 h-3.5" />
                          </div>
                          <div className="truncate">
                            <span className="text-[11px] font-bold text-white block">3. DNI Cara Posterior</span>
                            <span className="text-[9.5px] text-zinc-500 block truncate">Identificación oficial (Dorso)</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-1.5">
                          {application.documents.dniBack ? (
                            <>
                              <img
                                src={application.documents.dniBack}
                                alt="DNI Back Preview"
                                className="w-8 h-5 object-contain rounded-md border border-teal-400"
                              />
                              <span className="text-[9.5px] font-bold text-teal-400">Listo</span>
                            </>
                          ) : (
                            <span className="text-[9px] text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 uppercase tracking-wider font-bold">
                              Pendiente
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-0.5">
                        <button
                          type="button"
                          onClick={() => startCamera('dniBack')}
                          className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-teal-500/10 hover:bg-teal-500/20 text-teal-450 hover:text-teal-350 rounded-xl text-[10px] font-sans font-black uppercase tracking-wider border border-teal-500/30 shadow-lg shadow-teal-500/5 transition-all cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Foto Dorso de DNI (Solo Cámara)</span>
                        </button>
                      </div>

                      <input
                        type="file"
                        ref={fileInputRefDniBack}
                        onChange={(e) => handleFileChange(e, 'dniBack')}
                        accept="image/*"
                        className="hidden"
                      />
                    </div>

                    {/* 4. Utility Bill Row */}
                    <div className="p-3 bg-zinc-950/60 border border-zinc-850 rounded-xl space-y-2.5 text-left">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 text-left max-w-[70%]">
                          <div className="p-1.5 bg-teal-500/10 border border-teal-500/25 text-teal-400 rounded-lg">
                            <FileText className="w-3.5 h-3.5" />
                          </div>
                          <div className="truncate">
                            <span className="text-[11px] font-bold text-white block">4. Recibo de Agua o Luz</span>
                            <span className="text-[9.5px] text-zinc-500 block truncate">Comprobante de domicilio</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-1.5">
                          {application.documents.utilityBill ? (
                            <>
                              <img
                                src={application.documents.utilityBill}
                                alt="Utility Bill Preview"
                                className="w-8 h-5 object-contain rounded-md border border-teal-400"
                              />
                              <span className="text-[9.5px] font-bold text-teal-400">Listo</span>
                            </>
                          ) : (
                            <span className="text-[9px] text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 uppercase tracking-wider font-bold">
                              Pendiente
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => startCamera('utilityBill')}
                          className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-zinc-900 hover:bg-zinc-850 text-zinc-300 hover:text-white rounded-lg text-[10px] font-bold border border-white/5 transition-all cursor-pointer"
                        >
                          <Camera className="w-3 h-3 text-teal-400" />
                          <span>USAR CÁMARA</span>
                        </button>
                        <button
                          type="button"
                          disabled={isPhotoCompressing['utilityBill']}
                          onClick={() => {
                            if (fileInputRefUtilityBill.current) {
                              fileInputRefUtilityBill.current.click();
                            }
                          }}
                          className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-zinc-900 hover:bg-zinc-850 text-zinc-300 hover:text-white rounded-lg text-[10px] font-bold border border-white/5 transition-all cursor-pointer disabled:opacity-40"
                        >
                          {isPhotoCompressing['utilityBill'] ? (
                            <RefreshCw className="w-3 h-3 text-teal-400 animate-spin" />
                          ) : (
                            <Upload className="w-3 h-3 text-teal-400" />
                          )}
                          <span>SUBIR FOTO</span>
                        </button>
                      </div>

                      <input
                        type="file"
                        ref={fileInputRefUtilityBill}
                        onChange={(e) => handleFileChange(e, 'utilityBill')}
                        accept="image/*"
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>


                {/* Información Personal y Edad */}
                <div className="p-3.5 bg-zinc-950/60 border border-zinc-850 rounded-2xl space-y-3">
                  <span className="text-[10px] font-bold text-teal-400 uppercase tracking-widest block">
                    Validación de Edad Legal SBS
                  </span>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1 flex flex-col">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">
                        Fecha de Nacimiento
                      </label>
                      <input
                        type="date"
                        value={application.birthDate || ''}
                        max={new Date().toISOString().split('T')[0]}
                        onChange={(e) => {
                          const dateVal = e.target.value;
                          const ageVal = calculateAge(dateVal);
                          setApplication(prev => ({
                            ...prev,
                            birthDate: dateVal,
                            age: ageVal
                          }));
                        }}
                        className="h-10 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                    </div>
                    
                    <div className="w-full sm:w-28 flex flex-col justify-end">
                      <div className="h-10 bg-zinc-900/40 border border-zinc-800/80 rounded-xl px-3 flex flex-col justify-center items-center text-center">
                        <span className="text-[8px] font-bold text-zinc-500 uppercase leading-none block">Edad Actual</span>
                        <span className={`text-sm font-sans font-black mt-0.5 ${(application.age || 0) >= 18 ? 'text-teal-400' : 'text-rose-450'}`}>
                          {application.age || 0} años
                        </span>
                      </div>
                    </div>
                  </div>

                  {application.birthDate && (
                    <div className="pt-0.5">
                      {calculateAge(application.birthDate) >= 18 ? (
                        <div className="flex items-center gap-1.5 text-[10px] text-teal-400 font-sans">
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
                          <span>Mayor de edad apto para operaciones de crédito</span>
                        </div>
                      ) : (
                        <div className="flex items-start gap-1.5 text-[10px] text-rose-450 font-sans leading-normal">
                          <AlertCircle className="w-3.5 h-3.5 text-rose-500 mt-0.5 shrink-0" />
                          <span>Requerido: Mayor de edad (18+ años) según regulación SBS.</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* Step 2: Formación Académica & Carga Familiar */}
            {currentStep === 2 && (
              <div id="step_2_content" className="space-y-3">
                
                {/* Nivel de Estudio */}
                <div className="flex flex-col">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">
                    Nivel Educativo Comprobado
                  </label>
                  <select
                    value={application.academic.degreeLevel}
                    onChange={(e) => {
                      const newVal = e.target.value;
                      setApplication(prev => {
                        let currentStatus = prev.academic.status;
                        if ((newVal === 'Primaria' || newVal === 'Secundaria') && currentStatus === 'en_curso') {
                          currentStatus = 'completo';
                        }
                        return {
                          ...prev,
                          academic: {
                            ...prev.academic,
                            degreeLevel: newVal,
                            status: currentStatus
                          }
                        };
                      });
                    }}
                    className="w-full h-11 bg-zinc-900 border border-zinc-800 px-3.5 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                  >
                    <option value="Primaria">Primaria Completa/Incompleta</option>
                    <option value="Secundaria">Secundaria Completa</option>
                    <option value="Técnico">Técnico Superior</option>
                    <option value="Universitario">Universitario Bachiller/Titulado</option>
                    <option value="Posgrado">Posgrado / Maestría / Doctorado</option>
                  </select>
                </div>

                {/* Estado del Nivel Educativo */}
                <div className="flex flex-col">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">
                    Estado de Estudio
                  </label>
                  <div className="flex gap-2">
                    {[
                      { id: 'completo', lbl: 'Completo' },
                      { id: 'incompleto', lbl: 'Incompleto' },
                      ...(application.academic.degreeLevel !== 'Primaria' && application.academic.degreeLevel !== 'Secundaria'
                        ? [{ id: 'en_curso', lbl: 'En Curso' }]
                        : []),
                    ].map((est) => (
                      <button
                        key={est.id}
                        type="button"
                        onClick={() => setApplication(prev => ({
                          ...prev,
                          academic: { ...prev.academic, status: est.id as any }
                        }))}
                        className={`flex-1 py-1.5 px-2 text-xs font-bold border rounded-xl transition-all ${
                          application.academic.status === est.id
                            ? 'border-teal-500 bg-teal-500/10 text-teal-400'
                            : 'border-zinc-800 hover:border-zinc-700 text-zinc-450 hover:bg-zinc-900/30'
                        }`}
                      >
                        {est.lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Carrera u Ocupación */}
                <div className="flex flex-col">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">
                    {application.academic.degreeLevel === 'Primaria' || application.academic.degreeLevel === 'Secundaria'
                      ? 'Ocupación Principal / Oficio'
                      : 'Carrera o Especialidad Profesional'}
                  </label>
                  <input
                    type="text"
                    placeholder={application.academic.degreeLevel === 'Primaria' || application.academic.degreeLevel === 'Secundaria'
                      ? 'Ej. Vendedor, Comerciante, Albañil, Conductor, etc.'
                      : 'Ej. Contabilidad, Administración, Ingeniería, etc.'}
                    value={application.academic.careerName}
                    onChange={(e) => setApplication(prev => ({
                      ...prev,
                      academic: { ...prev.academic, careerName: e.target.value.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ .,\/-]/g, '') }
                    }))}
                    className="w-full h-11 bg-zinc-900 border border-zinc-800 px-3.5 rounded-xl text-xs text-white placeholder-zinc-650 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                  />
                </div>

                {/* Institución */}
                <div className="flex flex-col">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">
                    {application.academic.degreeLevel === 'Primaria' || application.academic.degreeLevel === 'Secundaria'
                      ? 'Empresa / Centro Laboral / Independiente'
                      : 'Universidad / Instituto / Escuela Académica'}
                  </label>
                  <input
                    type="text"
                    placeholder={application.academic.degreeLevel === 'Primaria' || application.academic.degreeLevel === 'Secundaria'
                      ? 'Ej. Autoedición, Distribuidora S.A., Independiente, etc.'
                      : 'Ej. SENATI, Tecsup, U. San Marcos, etc.'}
                    value={application.academic.institution}
                    onChange={(e) => setApplication(prev => ({
                      ...prev,
                      academic: { ...prev.academic, institution: e.target.value.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ .,\/-]/g, '') }
                    }))}
                    className="w-full h-11 bg-zinc-900 border border-zinc-800 px-3.5 rounded-xl text-xs text-white placeholder-zinc-650 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                  />
                </div>

                {/* Informacion Familiar */}
                <div className="border-t border-zinc-850 pt-3 mt-3">
                  <label className="text-[10px] font-bold text-teal-400 uppercase tracking-widest block mb-2">
                    Carga Familiar y Estado Civil
                  </label>
                  
                  <div className="grid grid-cols-2 gap-2">
                    {/* Estado civil */}
                    <div className="flex flex-col">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Estado Civil</label>
                      <select
                        value={application.family.maritalStatus}
                        onChange={(e) => {
                          const status = e.target.value;
                          const isSpouseAllowed = status === 'Casado(a)' || status === 'Conviviente';
                          setApplication(prev => ({
                            ...prev,
                            family: {
                              ...prev.family,
                              maritalStatus: status,
                              maritalRegime: status === 'Casado(a)' ? 'mancomunados' : '',
                              hasSpouseIncome: isSpouseAllowed ? prev.family.hasSpouseIncome : false,
                              spouseMonthlyIncome: isSpouseAllowed ? prev.family.spouseMonthlyIncome : 0,
                              spouseDni: isSpouseAllowed ? prev.family.spouseDni : '',
                              spouseFullName: isSpouseAllowed ? prev.family.spouseFullName : '',
                              spousePhone: isSpouseAllowed ? prev.family.spousePhone : '',
                              spouseWorkplace: isSpouseAllowed ? prev.family.spouseWorkplace : ''
                            }
                          }));
                        }}
                        className="w-full h-10 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                      >
                        <option value="Soltero(a)">Soltero(a)</option>
                        <option value="Casado(a)">Casado(a)</option>
                        <option value="Conviviente">Conviviente</option>
                        <option value="Divorciado(a)">Divorciado(a)</option>
                        <option value="Viudo(a)">Viudo(a)</option>
                      </select>
                    </div>

                    {/* Personas dependientes */}
                    <div className="flex flex-col">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Hijos / Dependientes</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={financeInputs.dependentsCount}
                        onChange={(e) => handleFinanceFieldType('dependentsCount', e.target.value, (val) => {
                          setApplication(prev => ({
                            ...prev,
                            family: { ...prev.family, dependentsCount: val }
                          }));
                        }, true)}
                        className="w-full h-10 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                    </div>
                  </div>

                  {/* Régimen patrimonial del matrimonio si está Casado */}
                  {application.family.maritalStatus === 'Casado(a)' && (
                    <div className="mt-3 p-3 bg-zinc-950/60 border border-zinc-900/60 rounded-xl space-y-2">
                      <label className="text-[9.5px] font-bold text-zinc-500 uppercase tracking-widest block">
                        Régimen Patrimonial Matrimonial
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'mancomunados', label: 'Bienes Mancomunados', desc: 'Soc. Gananciales' },
                          { id: 'bienes_separados', label: 'Bienes Separados', desc: 'Sep. Patrimonios' },
                        ].map((reg) => (
                          <button
                            key={reg.id}
                            type="button"
                            onClick={() => setApplication(prev => ({
                              ...prev,
                              family: { ...prev.family, maritalRegime: reg.id }
                            }))}
                            className={`py-2 px-1.5 border text-center rounded-xl transition-all duration-150 cursor-pointer flex flex-col justify-center items-center h-12 ${
                              application.family.maritalRegime === reg.id
                                ? 'border-teal-500 bg-teal-500/10 text-teal-400 font-bold'
                                : 'border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/30 text-zinc-405'
                            }`}
                          >
                            <span className="text-[10px] leading-tight font-medium block">{reg.label}</span>
                            <span className="text-[7.5px] text-zinc-500 uppercase tracking-tight block mt-0.5">{reg.desc}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* DNI y datos del cónyuge requerido para Casado/Conviviente */}
                  {(application.family.maritalStatus === 'Casado(a)' || application.family.maritalStatus === 'Conviviente') && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-3 p-3 bg-teal-950/20 border border-teal-900/40 rounded-xl space-y-2.5 text-left"
                    >
                      <label className="text-[9.5px] font-bold text-teal-400 uppercase tracking-widest block border-b border-teal-900/30 pb-1">
                        Datos del Cónyuge / Conviviente (Garantía Solidaria)
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="flex flex-col gap-1">
                          <label className="text-[8.5px] font-bold text-zinc-400 uppercase">DNI del Cónyuge</label>
                          <input
                            type="text"
                            maxLength={8}
                            placeholder="Ej. 12345678"
                            value={application.family.spouseDni || ''}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').substring(0, 8);
                              setApplication(prev => ({
                                ...prev,
                                family: { ...prev.family, spouseDni: val }
                              }));
                            }}
                            className="w-full h-9 bg-zinc-900 border border-teal-900/50 focus:border-teal-500 px-3 rounded-xl text-xs text-white placeholder-zinc-700 focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Nombres y Apellidos Completos</label>
                          <input
                            type="text"
                            placeholder="Ej. Ana María López"
                            value={application.family.spouseFullName || ''}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, '');
                              setApplication(prev => ({
                                ...prev,
                                family: { ...prev.family, spouseFullName: val }
                              }));
                            }}
                            className="w-full h-9 bg-zinc-900 border border-teal-900/50 focus:border-teal-500 px-3 rounded-xl text-xs text-white placeholder-zinc-700 focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Celular del Cónyuge</label>
                          <input
                            type="text"
                            maxLength={9}
                            placeholder="Ej. 912345678"
                            value={application.family.spousePhone || ''}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').substring(0, 9);
                              setApplication(prev => ({
                                ...prev,
                                family: { ...prev.family, spousePhone: val }
                              }));
                            }}
                            className="w-full h-9 bg-zinc-900 border border-teal-900/50 focus:border-teal-500 px-3 rounded-xl text-xs text-white placeholder-zinc-700 focus:outline-none font-mono"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Centro de Trabajo del Cónyuge</label>
                          <input
                            type="text"
                            placeholder="Ej. Hospital Almenara / Independiente"
                            value={application.family.spouseWorkplace || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setApplication(prev => ({
                                ...prev,
                                family: { ...prev.family, spouseWorkplace: val }
                              }));
                            }}
                            className="w-full h-9 bg-zinc-900 border border-teal-900/50 focus:border-teal-500 px-3 rounded-xl text-xs text-white placeholder-zinc-700 focus:outline-none"
                          />
                        </div>
                      </div>
                      <span className="text-[8px] text-zinc-400 block leading-tight">
                        💡 Co-firma y Garantía: Registrar los datos del cónyuge o conviviente es obligatorio para mitigar riesgo de no pago. Actúan como aval solidario del crédito.
                      </span>

                      {/* Spouse Income Checkbox inside condition */}
                      <div className="mt-3 pt-2.5 border-t border-teal-900/30 flex flex-col">
                        <label className="flex items-center gap-2 cursor-pointer text-xs text-zinc-300">
                          <input
                            type="checkbox"
                            checked={application.family.hasSpouseIncome}
                            onChange={(e) => setApplication(prev => ({
                              ...prev,
                              family: { ...prev.family, hasSpouseIncome: e.target.checked }
                            }))}
                            className="w-4 h-4 rounded border-zinc-800 bg-zinc-950 text-teal-400 accent-teal-400"
                          />
                          <span>Cónyuge percibe mensualidad adicional (Opcional)</span>
                        </label>

                        {application.family.hasSpouseIncome && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="mt-2 text-left"
                          >
                            <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Monto Neto Mensual Cónyuge (S/.):</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="S/. Monto"
                              value={financeInputs.spouseMonthlyIncome}
                              onChange={(e) => handleFinanceFieldType('spouseMonthlyIncome', e.target.value, (val) => {
                                      setApplication(prev => ({
                                        ...prev,
                                        family: { ...prev.family, spouseMonthlyIncome: val }
                                      }));
                                    })}
                              className="w-full h-10 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none"
                            />
                          </motion.div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </div>

              </div>
            )}

            {/* Step 3: Información Económica e Información de Vivienda */}
            {currentStep === 3 && (
              <div id="step_3_content" className="space-y-3">
                
                {/* Ingresos Netos */}
                <div className="flex flex-col">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">
                    {application.registrationType === 'juridica' ? 'Ventas Mensuales Facturadas' : 'Ingreso Mensual Neto Declarado'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-xs font-bold">S/.</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={financeInputs.monthlyIncome}
                      onChange={(e) => handleFinanceFieldType('monthlyIncome', e.target.value, (val) => {
                        setApplication(prev => ({
                          ...prev,
                          economic: { ...prev.economic, monthlyIncome: val }
                        }));
                      })}
                      className="w-full h-11 bg-zinc-900 border border-zinc-800 pl-9 pr-3 rounded-xl text-xs font-bold text-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Perfil Laboral y de Actividad */}
                <div className="p-3.5 bg-zinc-950/60 border border-zinc-850/80 rounded-2xl space-y-3 text-left">
                  <span className="text-[10px] font-bold text-teal-400 uppercase tracking-widest block">
                    Clasificación y Perfil Laboral (Requerido)
                  </span>

                  {/* Toggle buttons for Dependiente / Independiente */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase block">
                      Tipo de Actividad Laboral
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'dependiente', label: 'Trabajador Dependiente', desc: 'Sueldo fijo / Asalariado' },
                        { id: 'independiente', label: 'Trabajador Independiente', desc: 'Negocio / Cuenta propia' },
                      ].map((type) => (
                        <button
                          key={type.id}
                          type="button"
                          onClick={() => setApplication(prev => ({
                            ...prev,
                            economic: { 
                              ...prev.economic, 
                              employmentType: type.id as any,
                              independentSubtype: type.id === 'independiente' ? 'emprendedor' : undefined,
                              dependentDurationMonths: type.id === 'dependiente' ? 12 : undefined,
                              dependentEmploymentFormality: type.id === 'dependiente' ? 'planilla' : undefined
                            }
                          }))}
                          className={`py-2 px-1.5 border text-center rounded-xl transition-all duration-150 cursor-pointer flex flex-col justify-center items-center h-12 ${
                            (application.economic.employmentType || 'dependiente') === type.id
                              ? 'border-teal-500 bg-teal-500/10 text-teal-400 font-bold'
                              : 'border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/30 text-zinc-400'
                          }`}
                        >
                          <span className="text-[10px] leading-tight font-medium block">{type.label}</span>
                          <span className="text-[7.5px] text-zinc-500 uppercase tracking-tight block mt-0.5 leading-none">{type.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Conditional inputs for DEPENDIENTE */}
                  {(application.economic.employmentType || 'dependiente') === 'dependiente' && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="grid grid-cols-2 gap-2 pt-1.5 border-t border-zinc-900/40"
                    >
                      {/* Formalidad: Planilla vs Sin Planilla */}
                      <div className="flex flex-col">
                        <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">
                          Formalidad Laboral
                        </label>
                        <select
                          value={application.economic.dependentEmploymentFormality || 'planilla'}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            economic: { 
                              ...prev.economic, 
                              dependentEmploymentFormality: e.target.value as any 
                            }
                          }))}
                          className="w-full h-10 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                        >
                          <option value="planilla">En Planilla (Formal)</option>
                          <option value="sin_planilla">Sin Planilla (Informal)</option>
                        </select>
                      </div>

                      {/* Tiempo de Permanencia (Meses) */}
                      <div className="flex flex-col">
                        
                      {/* Modalidad de Pago de Sueldo */}
                      <div className="flex flex-col col-span-2 sm:col-span-1 mt-1">
                        <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">
                          Recepción de Sueldo
                        </label>
                        <select
                          value={application.economic.salaryPaymentMethod || 'transferencia'}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            economic: { ...prev.economic, salaryPaymentMethod: e.target.value }
                          }))}
                          className="w-full h-10 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                        >
                          <option value="transferencia">Transferencia / Cuenta Sueldo</option>
                          <option value="efectivo">Pago en Efectivo</option>
                          <option value="cheque">Cheque</option>
                        </select>
                      </div>

                        <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1 font-sans">
                          Tiempo en el Trabajo (Meses)
                        </label>
                        <input
                          type="number" step="any"
                          min={1}
                          value={application.economic.dependentDurationMonths || ''}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            economic: { 
                              ...prev.economic, 
                              dependentDurationMonths: Math.max(1, parseInt(e.target.value) || 0) 
                            }
                          }))}
                          className="w-full h-10 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                          placeholder="Ej. Tiempo en meses"
                        />
                      </div>
                    </motion.div>
                  )}

                  {/* Conditional inputs for INDEPENDIENTE */}
                  {(application.economic.employmentType === 'independiente') && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col gap-1.5 pt-1.5 border-t border-zinc-900/40"
                    >
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block">
                        Clasificación Independiente
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'emprendedor', label: 'Emprendedor', desc: 'Autoempleado' },
                          { id: 'comerciante', label: 'Comerciante', desc: 'Compra/Venta' },
                          { id: 'empresario', label: 'Empresario', desc: 'Negocio formal' },
                        ].map((subType) => (
                          <button
                            key={subType.id}
                            type="button"
                            onClick={() => setApplication(prev => ({
                              ...prev,
                              economic: { ...prev.economic, independentSubtype: subType.id as any }
                            }))}
                            className={`py-1.5 px-1 border text-center rounded-xl transition-all h-11 flex flex-col justify-center items-center ${
                              application.economic.independentSubtype === subType.id
                                ? 'border-teal-500 bg-teal-500/10 text-teal-400 font-bold'
                                : 'border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:bg-zinc-900/20'
                            }`}
                          >
                            <span className="text-[10px] leading-none block font-medium">{subType.label}</span>
                            <span className="text-[7px] text-zinc-500 uppercase tracking-tight block mt-0.5 leading-none">{subType.desc}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {/* Detalles de Trabajo o Negocio */}
                  <div className="mt-3 p-3 bg-zinc-950/60 border border-zinc-900/60 rounded-xl space-y-2.5 text-left">
                    <label className="text-[9.5px] font-bold text-teal-400 uppercase tracking-widest block border-b border-zinc-900/40 pb-1">
                      Centro de Trabajo / Negocio (Indispensable para Validación de Ingresos)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Nombre de la Empresa / Negocio</label>
                        <input
                          type="text"
                          placeholder="Ej. Corporación Ripley S.A. o Bodega Don Pepe"
                          value={application.economic.employerName || ''}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            economic: { ...prev.economic, employerName: e.target.value }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500 px-3 rounded-xl text-xs text-white placeholder-zinc-700 focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Cargo / Profesión / Actividad</label>
                        <input
                          type="text"
                          placeholder="Ej. Asistente Administrativo o Propietario"
                          value={application.economic.occupation || ''}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            economic: { ...prev.economic, occupation: e.target.value }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500 px-3 rounded-xl text-xs text-white placeholder-zinc-700 focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Dirección de Trabajo</label>
                        <input
                          type="text"
                          placeholder="Ej. Av. Javier Prado Este 1040, San Isidro"
                          value={application.economic.workAddress || ''}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            economic: { ...prev.economic, workAddress: e.target.value }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500 px-3 rounded-xl text-xs text-white placeholder-zinc-700 focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Teléfono de Trabajo</label>
                        <input
                          type="text"
                          maxLength={11}
                          placeholder="Ej. 01 6112000 o 987654321"
                          value={application.economic.workPhone || ''}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            economic: { ...prev.economic, workPhone: e.target.value.replace(/[^\d\s-]/g, '') }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500 px-3 rounded-xl text-xs text-white placeholder-zinc-700 focus:outline-none font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Nuevos Campos de Auditoría Financiera */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 pt-2 border-t border-zinc-850">
                  <div className="flex flex-col">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1" title="Alquileres, remesas, u otros ingresos demostrables">Otros Ingresos (Adicionales)</label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 text-xs select-none">S/.</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={financeInputs.additionalIncome}
                        onChange={(e) => handleFinanceFieldType('additionalIncome', e.target.value, (val) => {
                          setApplication(prev => ({
                            ...prev,
                            economic: { ...prev.economic, additionalIncome: val }
                          }));
                        })}
                        className="w-full h-10 bg-zinc-900 border border-zinc-800 pl-8 pr-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col">
                    <label className="text-[9px] font-bold text-rose-500/80 uppercase block mb-1" title="Pago mensual a otros bancos, cajas, tarjetas">Deudas Existentes (Mensual)</label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-rose-500/70 text-xs select-none">S/.</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={financeInputs.existingDebts}
                        onChange={(e) => handleFinanceFieldType('existingDebts', e.target.value, (val) => {
                          setApplication(prev => ({
                            ...prev,
                            economic: { ...prev.economic, existingDebts: val }
                          }));
                        })}
                        className="w-full h-10 bg-zinc-900 border border-rose-900/40 pl-8 pr-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-rose-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Gastos Mensuales */}
                <div className="flex flex-col mt-2">
                  <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Gastos Mensuales Básicos</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 text-xs text-zinc-550 select-none">S/.</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={financeInputs.monthlyExpenses}
                      onChange={(e) => handleFinanceFieldType('monthlyExpenses', e.target.value, (val) => {
                        setApplication(prev => ({
                          ...prev,
                          economic: { ...prev.economic, monthlyExpenses: val }
                        }));
                      })}
                      className="w-full h-10 bg-zinc-900 border border-zinc-800 pl-8 pr-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                    />
                  </div>
                </div>

                {/* Specific field if Business */}
                {(application.registrationType === 'negocio' || application.registrationType === 'juridica') && (
                  <div className="grid grid-cols-2 gap-2 p-2 bg-zinc-950 rounded-xl relative border border-white/5">
                    <div className="flex flex-col">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Giro de Comercio</label>
                      <select
                        value={application.economic.businessSector}
                        onChange={(e) => setApplication(prev => ({
                          ...prev,
                          economic: { ...prev.economic, businessSector: e.target.value }
                        }))}
                        className="w-full h-9 bg-zinc-90 w-full bg-zinc-900 px-2 rounded-lg text-[10.5px] text-white focus:outline-none"
                      >
                        <option value="Comercio minorista (Bodega, mercados)">Bodega / Minorista</option>
                        <option value="Comercio Mayorista / Distribución">Distribución / Mayorista</option>
                        <option value="Servicios Administrativos o Consulta">Servicios</option>
                        <option value="Gastronomía / Restaurantes / Cafés">Restauración</option>
                        <option value="Transporte y Carga">Transporte</option>
                      </select>
                    </div>

                    <div className="flex flex-col">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Tiempo Activo (Años)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={financeInputs.businessYears}
                        onChange={(e) => handleFinanceFieldType('businessYears', e.target.value, (val) => {
                          setApplication(prev => ({
                            ...prev,
                            economic: { ...prev.economic, businessYears: val }
                          }));
                        }, true)}
                        className="w-full h-9 bg-zinc-900 px-3 rounded-lg text-xs text-white focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Vivienda e Ubicacion */}
                <div className="border-t border-zinc-850 pt-2.5 mt-2.5">
                  <label className="text-[10px] font-bold text-teal-400 uppercase tracking-widest block mb-2">
                    Lugar de Vivienda y Residencia
                  </label>

                  <div className="grid grid-cols-2 gap-2 mb-2">
                    {/* Tipo de propiedad */}
                    <div className="flex flex-col">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Propiedad</label>
                      <select
                        value={application.housing.housingType}
                        onChange={(e) => {
                          const type = e.target.value;
                          setApplication(prev => ({
                            ...prev,
                            housing: { 
                              ...prev.housing, 
                              housingType: type as any,
                              monthlyPayment: type === 'propia' || type === 'familiar' ? 0 : prev.housing.monthlyPayment
                            }
                          }));
                        }}
                        className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white"
                      >
                        <option value="propia">Propia</option>
                        <option value="familiar">Familiar</option>
                        <option value="alquilada">Alquilada</option>
                        <option value="hipotecada">Hipotecada</option>
                      </select>
                    </div>

                    {/* Tiempo de propiedad */}
                    <div className="flex flex-col">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Tiempo (Años)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={financeInputs.yearsLivingThere}
                        onChange={(e) => handleFinanceFieldType('yearsLivingThere', e.target.value, (val) => {
                          setApplication(prev => ({
                            ...prev,
                            housing: { ...prev.housing, yearsLivingThere: val }
                          }));
                        }, true)}
                        className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Monthly payment if rented/mortgaged */}
                  {(application.housing.housingType === 'alquilada' || application.housing.housingType === 'hipotecada') && (
                    <div className="flex flex-col mb-2">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Pago Mensual de Vivienda (S/.)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={financeInputs.monthlyPayment}
                        onChange={(e) => handleFinanceFieldType('monthlyPayment', e.target.value, (val) => {
                          setApplication(prev => ({
                            ...prev,
                            housing: { ...prev.housing, monthlyPayment: val }
                          }));
                        })}
                        className="w-full h-9 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white"
                      />
                    </div>
                  )}

                  {/* Peruvian regions list */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                     {/* Dept */}
                     <div className="flex flex-col">
                       <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Dpto. <span className="text-rose-400">*</span></label>
                       <select
                         value={application.housing.department || ''}
                         onChange={(e) => {
                           const newDept = e.target.value;
                           if (!newDept) {
                             setApplication(prev => ({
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
                             setApplication(prev => ({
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
                           
                           setApplication(prev => ({
                             ...prev,
                             housing: {
                               ...prev.housing,
                               department: newDept,
                               province: firstProv,
                               district: firstDist,
                               city: `${newDept} - ${firstProv} - ${firstDist}`,
                             }
                           }));
                         }}
                         className="w-full h-9 bg-zinc-900 text-[11px] text-white px-1.5 rounded-xl border border-zinc-800 focus:outline-none focus:ring-1 focus:ring-teal-500"
                       >
                         <option value="">-- Dpto --</option>
                         {Object.keys(peruRegionsData).map(dept => (
                           <option key={dept} value={dept}>{dept}</option>
                         ))}
                         <option value="Otro">Otro (Especificar)</option>
                       </select>
                     </div>
 
                     {/* Prov */}
                     <div className="flex flex-col">
                       <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Prov. <span className="text-rose-400">*</span></label>
                       <select
                         value={application.housing.province || ''}
                         disabled={!application.housing.department}
                         onChange={(e) => {
                           const newProv = e.target.value;
                           if (!newProv) {
                             setApplication(prev => ({
                               ...prev,
                               housing: {
                                 ...prev.housing,
                                 province: '',
                                 district: '',
                                 city: `${application.housing.department}`
                               }
                             }));
                             return;
                           }
                           if (newProv === 'Otro') {
                             setApplication(prev => ({
                               ...prev,
                               housing: {
                                 ...prev.housing,
                                 province: 'Otro',
                                 district: 'Otro',
                                 city: `${application.housing.department} - Otro - Otro`
                               }
                             }));
                             return;
                           }
                           const dists = peruRegionsData[application.housing.department]?.provinces[newProv] || [];
                           const firstDist = dists[0] || '';
                           
                           setApplication(prev => ({
                             ...prev,
                             housing: {
                               ...prev.housing,
                               province: newProv,
                               district: firstDist,
                               city: `${application.housing.department} - ${newProv} - ${firstDist}`,
                             }
                           }));
                         }}
                         className="w-full h-9 bg-zinc-900 text-[11px] text-white px-1.5 rounded-xl border border-zinc-800 disabled:opacity-55 disabled:cursor-not-allowed focus:outline-none focus:ring-1 focus:ring-teal-500"
                       >
                         <option value="">-- Prov --</option>
                         {application.housing.department && peruRegionsData[application.housing.department] && Object.keys(peruRegionsData[application.housing.department]?.provinces || {}).map(prov => (
                           <option key={prov} value={prov}>{prov}</option>
                         ))}
                         {application.housing.department && <option value="Otro">Otro (Especificar)</option>}
                       </select>
                     </div>
 
                     {/* Dist */}
                     <div className="flex flex-col">
                       <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Dist. <span className="text-rose-400">*</span></label>
                       <select
                         value={application.housing.district || ''}
                         disabled={!application.housing.province}
                         onChange={(e) => {
                           const newDist = e.target.value;
                           setApplication(prev => ({
                             ...prev,
                             housing: {
                               ...prev.housing,
                               district: newDist,
                               city: `${application.housing.department} - ${application.housing.province} - ${newDist}`
                             }
                           }));
                         }}
                         className="w-full h-9 bg-zinc-900 text-[11px] text-white px-1.5 rounded-xl border border-zinc-800 disabled:opacity-55 disabled:cursor-not-allowed focus:outline-none focus:ring-1 focus:ring-teal-500"
                       >
                         <option value="">-- Dist --</option>
                         {application.housing.department && application.housing.province && peruRegionsData[application.housing.department]?.provinces[application.housing.province] && (peruRegionsData[application.housing.department]?.provinces[application.housing.province] || []).map(dist => (
                           <option key={dist} value={dist}>{dist}</option>
                         ))}
                         {application.housing.province && <option value="Otro">Otro (Especificar)</option>}
                       </select>
                     </div>
                   </div>
 
                   {/* Conditional custom location text fields for Peruvian geography overrides */}
                   {(application.housing.department === "Otro" ||
                     application.housing.province === "Otro" ||
                     application.housing.district === "Otro" ||
                     application.housing.department === "Ajuste Adicional (Otro)") && (
                     <div className="grid grid-cols-3 gap-1.5 mt-2.5 step-entrance">
                       <div className="flex flex-col">
                         <label className="text-[9px] font-bold text-teal-400 uppercase block mb-1">Espec. Dpto <span className="text-rose-400">*</span></label>
                         <input
                           type="text"
                           placeholder="Ej: Loreto"
                           value={customDept}
                           onChange={(e) => {
                             const val = e.target.value;
                             setCustomDept(val);
                             setApplication(prev => {
                               prev.housing.department = val; const newCity = `${val} - ${customProv || prev.housing.province || 'Otra Provincia'} - ${customDist || prev.housing.district || 'Otro Distrito'}`;
                               return {
                                 ...prev,
                                 housing: {
                                   ...prev.housing,
                                   city: newCity
                                 }
                               };
                             });
                           }}
                           className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-[11px] text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                         />
                       </div>
                       <div className="flex flex-col">
                         <label className="text-[9px] font-bold text-teal-400 uppercase block mb-1">Espec. Prov <span className="text-rose-400">*</span></label>
                         <input
                           type="text"
                           placeholder="Ej: Maynas"
                           value={customProv}
                           onChange={(e) => {
                             const val = e.target.value;
                             setCustomProv(val);
                             setApplication(prev => {
                               prev.housing.province = val; const newCity = `${customDept || prev.housing.department || 'Otro Dpto'} - ${val} - ${customDist || prev.housing.district || 'Otro Distrito'}`;
                               return {
                                 ...prev,
                                 housing: {
                                   ...prev.housing,
                                   city: newCity
                                 }
                               };
                             });
                           }}
                           className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-[11px] text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                         />
                       </div>
                       <div className="flex flex-col">
                         <label className="text-[9px] font-bold text-teal-400 uppercase block mb-1">Espec. Dist <span className="text-rose-400">*</span></label>
                         <input
                           type="text"
                           placeholder="Ej: Iquitos"
                           value={customDist}
                           onChange={(e) => {
                             const val = e.target.value;
                             setCustomDist(val);
                             setApplication(prev => {
                               prev.housing.district = val; const newCity = `${customDept || prev.housing.department || 'Otro Dpto'} - ${customProv || prev.housing.province || 'Otra Provincia'} - ${val}`;
                               return {
                                 ...prev,
                                 housing: {
                                   ...prev.housing,
                                   city: newCity
                                 }
                               };
                             });
                           }}
                           className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-[11px] text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                         />
                       </div>
                     </div>
                   )}

                  {/* Dirección de texto */}
                  <div className="flex flex-col mt-2.5">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Dirección Exacta (Av/Jr, Calle, Nro)</label>
                    <input
                      type="text"
                      placeholder="Dirección residiendo"
                      value={application.housing.address}
                      onChange={(e) => setApplication(prev => ({
                        ...prev,
                        housing: { ...prev.housing, address: e.target.value }
                      }))}
                      className="w-full h-10 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>

                  {/* Referencia y Teléfono Fijo de Vivienda */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2.5">
                    <div className="flex flex-col">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Referencia / Punto de Ubicación</label>
                      <input
                        type="text"
                        placeholder="Ej: Frente al parque central, portón verde"
                        value={application.housing.housingLandmark || ''}
                        onChange={(e) => setApplication(prev => ({
                          ...prev,
                          housing: { ...prev.housing, housingLandmark: e.target.value }
                        }))}
                        className="w-full h-10 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Teléfono de Vivienda / Alternativo</label>
                      <input
                        type="text"
                        maxLength={11}
                        placeholder="Ej: 01 4567890 o 987654321"
                        value={application.housing.housingLandline || ''}
                        onChange={(e) => setApplication(prev => ({
                          ...prev,
                          housing: { ...prev.housing, housingLandline: e.target.value.replace(/[^\d\s-]/g, '') }
                        }))}
                        className="w-full h-10 bg-zinc-900 border border-zinc-800 px-3 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500 font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Referencias Personales y Familiares (Obligatorias para Auditoría) */}
                <div className="bg-[#121215]/80 p-3.5 border border-zinc-850 rounded-2xl space-y-3.5 mt-3 text-left">
                  <span className="text-[10px] font-bold text-teal-400 uppercase tracking-widest block border-b border-zinc-800 pb-1.5">
                    Contactos de Referencia Obligatorios (Auditoría de Crédito)
                  </span>
                  
                  {/* Reference 1: Personal (Friend, Coworker, etc.) */}
                  <div className="space-y-2.5">
                    <span className="text-[8.5px] font-bold text-zinc-400 uppercase tracking-wide block">
                      Referencia 1: Personal (Amigo, Vecino, Compañero de Trabajo)
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[8px] font-bold text-zinc-500 uppercase">Nombre Completo</label>
                        <input
                          type="text"
                          placeholder="Ej. Carlos Torres"
                          value={application.personalReference?.fullName || ''}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            personalReference: {
                              fullName: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, ''),
                              phone: prev.personalReference?.phone || '',
                              relationship: prev.personalReference?.relationship || 'amigo'
                            }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500 px-2.5 rounded-xl text-xs text-white placeholder-zinc-700"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[8px] font-bold text-zinc-500 uppercase">Celular (9 dígitos)</label>
                        <input
                          type="text"
                          maxLength={9}
                          placeholder="Ej. 987654321"
                          value={application.personalReference?.phone || ''}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            personalReference: {
                              fullName: prev.personalReference?.fullName || '',
                              phone: e.target.value.replace(/\D/g, ''),
                              relationship: prev.personalReference?.relationship || 'amigo'
                            }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500 px-2.5 rounded-xl text-xs text-white placeholder-zinc-700 font-mono"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[8px] font-bold text-zinc-500 uppercase">Relación / Parentesco</label>
                        <select
                          value={application.personalReference?.relationship || 'amigo'}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            personalReference: {
                              fullName: prev.personalReference?.fullName || '',
                              phone: prev.personalReference?.phone || '',
                              relationship: e.target.value
                            }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white"
                        >
                          <option value="amigo">Amigo(a)</option>
                          <option value="companero_trabajo">Compañero de Trabajo</option>
                          <option value="vecino">Vecino(a)</option>
                          <option value="otros">Otro</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Reference 2: Family (Parent, Sibling, Uncle/Aunt) */}
                  <div className="space-y-2.5 pt-2 border-t border-zinc-900/60">
                    <span className="text-[8.5px] font-bold text-zinc-400 uppercase tracking-wide block">
                      Referencia 2: Familiar Directo (Padres, Hermanos, Tíos)
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[8px] font-bold text-zinc-500 uppercase">Nombre Completo</label>
                        <input
                          type="text"
                          placeholder="Ej. María Elena Cárdenas"
                          value={application.familyReference?.fullName || ''}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            familyReference: {
                              fullName: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ ]/g, ''),
                              phone: prev.familyReference?.phone || '',
                              relationship: prev.familyReference?.relationship || 'familiar'
                            }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500 px-2.5 rounded-xl text-xs text-white placeholder-zinc-700"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[8px] font-bold text-zinc-500 uppercase">Celular (9 dígitos)</label>
                        <input
                          type="text"
                          maxLength={9}
                          placeholder="Ej. 912345678"
                          value={application.familyReference?.phone || ''}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            familyReference: {
                              fullName: prev.familyReference?.fullName || '',
                              phone: e.target.value.replace(/\D/g, ''),
                              relationship: prev.familyReference?.relationship || 'familiar'
                            }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 focus:border-teal-500 px-2.5 rounded-xl text-xs text-white placeholder-zinc-700 font-mono"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[8px] font-bold text-zinc-500 uppercase">Parentesco</label>
                        <select
                          value={application.familyReference?.relationship || 'familiar'}
                          onChange={(e) => setApplication(prev => ({
                            ...prev,
                            familyReference: {
                              fullName: prev.familyReference?.fullName || '',
                              phone: prev.familyReference?.phone || '',
                              relationship: e.target.value
                            }
                          }))}
                          className="w-full h-9 bg-zinc-900 border border-zinc-800 px-2 rounded-xl text-xs text-white"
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
            )}

            {/* Step 4: Confirmación & Envío */}
            {currentStep === 4 && (
              <div id="step_4_content" className="space-y-4">
                
                {/* Visual outline receipt structure representing step summary */}
                <div className="relative bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden p-3.5 space-y-3 shadow-inner">
                  {/* Decorative stamp clip */}
                  <div className="absolute top-2.5 right-2 px-2 py-0.5 border border-teal-500/30 bg-teal-500/10 text-teal-400 text-[8px] font-mono rounded tracking-tight">
                    APTO - PRECHECK
                  </div>
                  
                  <span className="text-[10px] font-bold text-teal-400 uppercase tracking-widest block border-b border-zinc-900 pb-1.5">
                    Resumen del Expediente
                  </span>

                  <div className="space-y-2 font-mono text-[10.5px]">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">REGISTRO:</span>
                      <span className="text-zinc-300 font-bold">
                        {application.registrationType === 'natural' ? 'Persona Natural' : application.registrationType === 'negocio' ? 'Reg. de Negocio' : 'Persona Jurídica'}
                      </span>
                    </div>

                    {application.economic.rucNumber && (
                      <div className="flex justify-between">
                        <span className="text-zinc-500">NUMERO RUC:</span>
                        <span className="text-zinc-300 font-bold">{application.economic.rucNumber}</span>
                      </div>
                    )}

                    <div className="flex justify-between">
                      <span className="text-zinc-500">UBICACIÓN:</span>
                      <span className="text-zinc-300 truncate max-w-[180px] text-right font-display font-medium">
                        {application.housing.district}, {application.housing.province}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-zinc-500">INGRESO MENSUAL:</span>
                      <span className="text-white font-bold">
                        S/. {(application.economic.monthlyIncome || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-zinc-500 font-sans">EGRESOS DECLARADOS:</span>
                      <span className="text-white font-sans font-bold">
                        S/. {(application.economic.monthlyExpenses || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    <div className="flex justify-between border-t border-zinc-900 pt-2.5">
                      <span className="text-zinc-500">F. NACIMIENTO:</span>
                      <span className="text-zinc-300 font-sans font-bold">
                        {application.birthDate || 'No especificada'}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-zinc-500">EDAD CALCULADA:</span>
                      <span className="text-teal-450 font-sans font-bold">
                        {application.age || 21} años
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-zinc-500">ESTADO CIVIL:</span>
                      <div className="text-right max-w-[170px]">
                        <span className="text-zinc-350 font-sans font-bold block">
                          {application.family.maritalStatus}
                        </span>
                        {application.family.maritalStatus === 'Casado(a)' && (
                          <span className="text-[8px] font-mono text-teal-400 font-bold uppercase tracking-tight block mt-0.5 leading-none">
                            {application.family.maritalRegime === 'bienes_separados' ? 'Bienes Separados' : 'Bienes Mancomunados'}
                          </span>
                        )}
                      </div>
                    </div>

                    {application.family.maritalStatus === 'Casado(a)' && application.family.maritalRegime === 'mancomunados' && (
                      <div className="flex justify-between">
                        <span className="text-zinc-500">DNI CÓNYUGE:</span>
                        <span className="text-teal-400 font-display font-medium text-[10px] bg-teal-950/20 px-1.5 py-0.5 rounded border border-teal-900/50">
                          {application.family.spouseDni || 'No ingresado'}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between border-t border-zinc-900 pt-2">
                      <span className="text-zinc-500">PERFIL LABORAL:</span>
                      <div className="text-right max-w-[170px]">
                        <span className="text-zinc-300 font-sans font-bold uppercase block text-[10px]">
                          {(application.economic.employmentType || 'dependiente') === 'dependiente' ? 'Dependiente' : 'Independiente'}
                        </span>
                        {(application.economic.employmentType || 'dependiente') === 'dependiente' ? (
                          <span className="text-[8px] font-mono text-zinc-400 block mt-0.5 leading-none">
                            {application.economic.dependentDurationMonths || 0} meses | {application.economic.dependentEmploymentFormality === 'planilla' ? 'En Planilla' : 'Sin Planilla'}
                          </span>
                        ) : (
                          <span className="text-[8px] font-mono text-teal-400 block mt-0.5 leading-none font-bold uppercase text-[7.5px]">
                            {application.economic.independentSubtype || 'emprendedor'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-between border-t border-zinc-900 pt-2.5">
                      <span className="text-zinc-500">CARGA FAMILIAR:</span>
                      <span className="text-zinc-300 font-sans font-bold">
                        {application.family.dependentsCount} persona(s)
                      </span>
                    </div>

                    {/* Preferred repayment frequency select */}
                    <div className="border-t border-zinc-900 pt-2.5 space-y-1 text-left">
                      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block font-mono">
                        Frecuencia de Pago Deseada
                      </span>
                      <select
                        id="input_payment_frequency"
                        value={application.paymentFrequency || 'mensual'}
                        onChange={(e) => {
                          const freq = e.target.value as 'semanal' | 'quincenal' | 'mensual';
                          setApplication(prev => ({ ...prev, paymentFrequency: freq }));
                        }}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-1 px-2 text-xs text-white font-medium focus:ring-1 focus:ring-teal-500 focus:outline-none"
                      >
                        <option value="semanal">Pago Semanal</option>
                        <option value="quincenal">Pago Quincenal</option>
                        <option value="mensual">Pago Mensual (Estándar)</option>
                      </select>
                    </div>

                  </div>

                  <div className="border-t border-zinc-900 pt-2 flex flex-col gap-1.5 select-none mt-2">
                    <span className="text-[9.5px] font-sans font-bold text-zinc-500 uppercase tracking-wider">
                      Firma de Verificación
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
                      <div className="flex items-center gap-1 text-teal-400">
                        <CheckCircle2 className="w-3 h-3 text-teal-400 shrink-0" />
                        <span>Selfie Biométrico</span>
                      </div>
                      <div className="flex items-center gap-1 text-teal-400">
                        <CheckCircle2 className="w-3 h-3 text-teal-400 shrink-0" />
                        <span>DNI Cara Frontal</span>
                      </div>
                      <div className="flex items-center gap-1 text-lime-400">
                        <CheckCircle2 className="w-3 h-3 text-lime-400 shrink-0" />
                        <span>DNI Cara Posterior</span>
                      </div>
                      <div className="flex items-center gap-1 text-lime-400">
                        <CheckCircle2 className="w-3 h-3 text-lime-400 shrink-0" />
                        <span>Recibo Comprobante</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Terms disclaimer styled securely for mini screens */}
                <div className="p-3 bg-lime-950/10 border border-lime-500/20 rounded-xl flex gap-2">
                  <Shield className="w-5 h-5 text-lime-400 shrink-0 mt-0.5" />
                  <p className="text-[9.5px] text-lime-400/80 leading-normal font-sans text-left">
                    <strong>Ley de Datos Personales N° 29733:</strong> Al iniciar, autoriza a Prestakash Wk a realizar validaciones biométricas de identidad y consultas automáticas de centrales de riesgo bancarias.
                  </p>
                </div>

                {/* Bank account register block inside RegistrationFlow */}
                <div className="p-4 bg-zinc-950/80 border border-zinc-800 rounded-2xl text-left space-y-3 mt-3">
                  <div className="flex items-center gap-1.5 border-b border-zinc-900 pb-2">
                    <Landmark className="w-4.5 h-4.5 text-amber-500 shrink-0" />
                    <span className="text-[10px] font-sans font-black text-amber-400 uppercase tracking-wider">
                      🏦 Cuenta Bancaria para el Desembolso Sincronizado
                    </span>
                  </div>

                  {(!bankAccounts || bankAccounts.length === 0) ? (
                    <>
                      <div className="p-3 bg-rose-500/5 border border-rose-500/15 text-rose-300 rounded-xl text-[9.5px] leading-relaxed flex gap-1.5">
                        <AlertCircle className="w-4 h-4 text-rose-450 shrink-0 mt-0.5" />
                        <div>
                          <strong>Por favor registre su cuenta bancaria.</strong> Para poder desembolsar sus fondos rápidos una vez evaluados, el sistema requiere vincular una cuenta local en Soles o Dólares.
                        </div>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Banco:</label>
                            <select
                              value={flowBankName}
                              onChange={(e) => setFlowBankName(e.target.value)}
                              className="bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500 hover:border-zinc-700 transition-all cursor-pointer"
                            >
                              <option value="BCP (Banco de Crédito)">BCP</option>
                              <option value="Interbank">Interbank</option>
                              <option value="BBVA">BBVA Continental</option>
                              <option value="Scotiabank">Scotiabank</option>
                              <option value="Banco de la Nación">Banco de la Nación</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Moneda:</label>
                            <select
                              value={flowCurrency}
                              onChange={(e) => setFlowCurrency(e.target.value as any)}
                              className="bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500 hover:border-zinc-700 transition-all cursor-pointer"
                            >
                              <option value="SOL">Soles S/.</option>
                              <option value="USD">Dólares $</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Tipo:</label>
                            <select
                              value={flowAccountType}
                              onChange={(e) => setFlowAccountType(e.target.value)}
                              className="bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500 hover:border-zinc-700 transition-all cursor-pointer"
                            >
                              <option value="ahorros">Ahorros</option>
                              <option value="corriente">Corriente</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Nº de Cuenta <span className="text-rose-450">*</span>:</label>
                            <input
                              type="text"
                              value={flowAccountNumber}
                              onChange={(e) => setFlowAccountNumber(e.target.value.replace(/\D/g, ''))}
                              placeholder="Ej. 191984712390"
                              className="bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500 font-mono tracking-wider hover:border-zinc-700 transition-all"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[8.5px] font-bold text-zinc-400 uppercase">Código CCI (20 dígitos) <span className="text-rose-450">*</span>:</label>
                          <input
                            type="text"
                            value={flowCci}
                            onChange={(e) => setFlowCci(e.target.value.replace(/\D/g, ''))}
                            placeholder="Ej. 00219100984712390453"
                            className="bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-500 font-mono tracking-widest hover:border-zinc-700 transition-all"
                          />
                        </div>

                        {flowBankError && (
                          <span className="text-[9px] text-rose-450 block font-bold mt-1">⚠️ {flowBankError}</span>
                        )}

                        <button
                          type="button"
                          onClick={handleAddFlowBankAccount}
                          className="w-full mt-2 py-3 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-350 text-black font-sans font-black text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-xl shadow-amber-500/30 active:scale-[0.99] border-2 border-amber-300 flex items-center justify-center gap-1.5"
                          style={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}
                        >
                          <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
                          ✓ Clic aquí para Vincular Cuenta de Destino
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <div className="p-3 bg-emerald-500/5 border border-emerald-500/15 text-emerald-400 rounded-xl text-[9.5px] leading-relaxed flex gap-1.5 items-center">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div>
                          <strong>¡Cuenta vinculada con éxito!</strong> El desembolso se remitirá a la cuenta registrada abajo.
                        </div>
                      </div>

                      <div className="bg-black/40 p-3 rounded-xl border border-zinc-900 flex justify-between items-center text-[10px] font-mono">
                        <div>
                          <strong className="text-amber-400 uppercase">{bankAccounts[0].bankName}</strong>
                          <span className="text-zinc-300 block select-all">Nº {bankAccounts[0].accountNumber}</span>
                          <span className="text-zinc-550 block select-all text-[8px]">CCI {bankAccounts[0].cci}</span>
                        </div>
                        <div className="text-right">
                          <strong className="text-white block text-[11px]">{bankAccounts[0].currency}</strong>
                          <span className="text-zinc-500 text-[8px] uppercase">{bankAccounts[0].type}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (setBankAccounts) {
                            setBankAccounts([]);
                            localStorage.removeItem('wk_bank_accounts');
                          }
                        }}
                        className="text-[8.5px] text-zinc-500 hover:text-rose-450 font-bold uppercase transition-colors"
                      >
                        ✕ Cambiar Cuenta Bancaria
                      </button>
                    </div>
                  )}
                </div>

                {/* Warning on missing constraints before submit */}
                {(!application.documents.selfie || !application.documents.dniFront || !application.documents.dniBack || !bankAccounts || bankAccounts.length === 0) && (
                  <div className="p-3 bg-zinc-950 border border-amber-500/20 text-zinc-350 rounded-xl text-[9.5px] leading-relaxed flex gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-amber-400 block mb-0.5 uppercase tracking-wide">Requisitos de la Solicitud Pendientes:</strong>
                      {(!application.documents.selfie || !application.documents.dniFront || !application.documents.dniBack) && (
                        <span className="block">• Debe capturar su selfie biométrica y fotos de DNI en tiempo real (Paso 1).</span>
                      )}
                      {(!bankAccounts || bankAccounts.length === 0) && (
                        <span className="block">• Debe registrar y vincular su cuenta bancaria para el desembolso (Paso 4).</span>
                      )}
                    </div>
                  </div>
                )}

              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Buttons tray at extreme bottom, perfectly matched and aligned */}
      <div id="buttons_tray" className="flex items-center justify-between border-t border-white/5 pt-3 mt-4">
        <div>
          {currentStep > 1 ? (
            <button
              id="btn_prev_step"
              type="button"
              onClick={prevStep}
              disabled={isLoading}
              className="flex items-center gap-1 font-display text-xs font-bold text-zinc-400 hover:text-white py-2 px-3 bg-zinc-950 border border-zinc-800 hover:bg-zinc-900 rounded-xl transition-all cursor-pointer disabled:opacity-40"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Atrás
            </button>
          ) : (
            <div className="w-1"></div>
          )}
        </div>

        <div>
          {currentStep < 4 ? (
            <button
              id="btn_next_step"
              type="button"
              onClick={nextStep}
              className="flex items-center gap-1 bg-teal-500 hover:bg-teal-400 text-black font-display text-xs font-black py-2 px-4.5 rounded-xl hover:shadow-lg transition-all cursor-pointer active:scale-[0.98]"
            >
              Continuar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              id="btn_trigger_eval"
              type="button"
              disabled={isLoading || !application.documents.selfie || !application.documents.dniFront || !application.documents.dniBack || !bankAccounts || bankAccounts.length === 0}
              onClick={() => onStartEvaluation(application)}
              className={`flex items-center gap-1.5 font-display text-xs font-black py-2.5 px-5 rounded-xl cursor-pointer transition-all active:scale-[0.98] ${
                isLoading || !application.documents.selfie || !application.documents.dniFront || !application.documents.dniBack || !bankAccounts || bankAccounts.length === 0
                  ? 'bg-zinc-900 border border-zinc-800 text-zinc-400 opacity-60 cursor-not-allowed'
                  : 'bg-teal-500 text-black hover:bg-teal-400 hover:shadow-teal-500/20 hover:shadow-lg font-black tracking-tight'
              }`}
            >
              {isLoading ? (
                <>
                   <RefreshCw className="w-3.5 h-3.5 animate-spin text-zinc-400" />
                   Procesando...
                </>
              ) : (
                <>
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${
                    isLoading || !application.documents.selfie || !application.documents.dniFront || !application.documents.dniBack || !bankAccounts || bankAccounts.length === 0
                      ? 'text-zinc-400'
                      : 'text-black'
                  }`} />
                  Enviar solicitud
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Real-time Camera capture modal */}
      <AnimatePresence>
        {activeCameraField && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl"
            >
              {/* Header */}
              <div className="p-4 border-b border-zinc-900 flex justify-between items-center bg-zinc-950">
                <div className="text-left">
                  <span className="text-[10px] font-bold text-teal-400 uppercase tracking-widest block mb-0.5">
                    CÁMARA DE VERIFICACIÓN
                  </span>
                  <h3 className="text-sm font-bold text-white font-display">
                    {activeCameraField === 'selfie' && 'Tomar Foto Selfie'}
                    {activeCameraField === 'dniFront' && 'Tomar Foto DNI Frente'}
                    {activeCameraField === 'dniBack' && 'Tomar Foto DNI Dorso'}
                    {activeCameraField === 'utilityBill' && 'Tomar Foto Recibo Agua/Luz'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="p-1.5 hover:bg-zinc-900 rounded-xl text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Video container */}
              <div className="relative aspect-[4/3] bg-black flex items-center justify-center overflow-hidden border-b border-zinc-900">
                {cameraStream ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${activeCameraField === 'selfie' ? 'scale-x-[-1]' : ''}`}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 text-zinc-500 p-8 text-center">
                    <RefreshCw className="w-7 h-7 text-teal-400 animate-spin" />
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Iniciando dispositivo de cámara...
                    </span>
                    <span className="text-[10px] text-zinc-500 max-w-xs font-sans">
                      Por favor acepte el permiso de cámara cuando su navegador lo solicite.
                    </span>
                  </div>
                )}

                {/* Overlay instructions depending on field */}
                {cameraStream && (
                  <div className="absolute inset-x-4 bottom-4 bg-black/60 backdrop-blur-md border border-zinc-800/50 p-2.5 rounded-xl text-center">
                    <p className="text-[10px] text-zinc-300 font-sans leading-normal">
                      {activeCameraField === 'selfie' && 'Encuadre su rostro en el centro de la pantalla'}
                      {activeCameraField === 'dniFront' && 'Alinee el frente de su DNI de forma legible y nítida'}
                      {activeCameraField === 'dniBack' && 'Alinee el dorso de su DNI de forma legible y nítida'}
                      {activeCameraField === 'utilityBill' && 'Asegure que la dirección y el nombre sean legibles'}
                    </p>
                  </div>
                )}
              </div>

              {/* Action tray */}
              <div className="p-4 bg-zinc-950 flex gap-3 items-center justify-end">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white font-bold rounded-xl text-xs uppercase tracking-wider border border-white/5 transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!cameraStream}
                  onClick={capturePhoto}
                  className={`flex items-center gap-1.5 px-6 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest transition-all cursor-pointer ${
                    cameraStream
                      ? 'bg-teal-500 hover:bg-teal-400 text-black active:scale-[0.98]'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                  Tomar Foto
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
