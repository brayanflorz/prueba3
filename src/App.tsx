/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

import { 
  Shield, 
  ShieldCheck,
  Sparkles, 
  Info, 
  AlertTriangle, 
  RefreshCw, 
  LogOut, 
  Signal, 
  Wifi, 
  Battery, 
  Building,
  CheckCircle,
  Bell
} from 'lucide-react';
import { LoanApplication, EvaluationResult, AppUser, NotificationItem, NotificationType, ClientLoan, BankAccount } from './types';
import { db, auth, handleFirestoreError, OperationType, sanitizeUserProfileFull, cleanDocumentData } from './lib/firebase';
import { 
  doc, 
  onSnapshot, 
  collection, 
  query, 
  where, 
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  deleteDoc
} from 'firebase/firestore';
import RegistrationFlow from './components/RegistrationFlow';
import EvaluationDashboard from './components/EvaluationDashboard';
import AuthScreen from './components/AuthScreen';
import NotificationCenter, { playNotificationChime } from './components/NotificationCenter';
import ClientDashboard from './components/ClientDashboard';
import { generateAmortizationScheduleStatic } from './utils/loanMath';
import AdminDashboard from './components/AdminDashboard';
import PWAInstallPrompt from './components/PWAInstallPrompt';

export default function App() {
  const [viewMode, setViewMode] = useState<'portal' | 'biometrics_form' | 'biometrics_result'>('portal');

  // Real-time ticking Clock for physical phone frame
  const [currentTime, setCurrentTime] = useState<string>('12:00');
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false }));
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // 1. Authentic client session state persisted with LocalStorage
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => {
    const saved = localStorage.getItem('wk_usersession');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  // 2. State-driven notification lists
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Transitory floating toasts overlay array (converted into sliding push notifications)
  const [activeToasts, setActiveToasts] = useState<NotificationItem[]>([]);

  const [evaluationResult, setEvaluationResult] = useState<EvaluationResult | null>(null);
  const [approvedInterestRate, setApprovedInterestRate] = useState<number>(15);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Lifted financial states for real-time dual phone synchronization
  const [isCompliant, setIsCompliant] = useState<boolean>(false);

  const [totalCreditLimitSol, setTotalCreditLimitSol] = useState<number>(0);

  const [totalCreditLimitUsd, setTotalCreditLimitUsd] = useState<number>(0);

  const [bankAccounts, setBankAccountsState] = useState<BankAccount[]>([]);

  // Real-time Firestore writer for bankAccounts
  const setBankAccounts = async (value: BankAccount[] | ((prev: BankAccount[]) => BankAccount[])) => {
    let nextValue: BankAccount[];
    if (typeof value === 'function') {
      nextValue = value(bankAccounts);
    } else {
      nextValue = value;
    }
    setBankAccountsState(nextValue);
    if (currentUser?.uid) {
      const userDocRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userDocRef, { bankAccounts: nextValue }).catch((err) => console.error("Error updating bank accounts on Firestore:", err));
    }
  };

  const [activeLoans, setActiveLoans] = useState<ClientLoan[]>([]);

  const [activeInvestments, setActiveInvestments] = useState<any[]>([]);

  const unsubscribesRef = React.useRef<(() => void)[]>([]);

  // --- BYPASS SYSTEMS FOR GEMINI STUDIO IFRAME TESTING ---
  const [bypassLocation, setBypassLocation] = useState<boolean>(() => {
    return typeof window !== 'undefined' && localStorage.getItem('bypass_location_local') === 'true';
  });
  const [bypassNotifications, setBypassNotifications] = useState<boolean>(() => {
    return typeof window !== 'undefined' && localStorage.getItem('bypass_notifications_local') === 'true';
  });

  // Listen to Firestore real-time controls setting
  useEffect(() => {
    const unsubControls = onSnapshot(doc(db, 'system_settings', 'controls'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const firestoreBypassLoc = !!data.bypassLocation;
        const firestoreBypassNot = !!data.bypassNotifications;
        
        setBypassLocation(firestoreBypassLoc);
        setBypassNotifications(firestoreBypassNot);
        
        localStorage.setItem('bypass_location_local', firestoreBypassLoc ? 'true' : 'false');
        localStorage.setItem('bypass_notifications_local', firestoreBypassNot ? 'true' : 'false');
      }
    }, (err) => {
      console.warn("Could not subscribe to system settings in App.tsx (falling back to localStorage):", err);
    });
    return () => unsubControls();
  }, []);

  // --- GEOLOCATION ENFORCEMENT & SHIELD STATE ---
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number; address: string } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isCheckingLocation, setIsCheckingLocation] = useState<boolean>(false);

  // --- NOTIFICATION ENFORCEMENT & SHIELD STATE ---
  const [notificationPermission, setNotificationPermission] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  // Sync state with active bypasses
  useEffect(() => {
    if (bypassLocation) {
      setUserLocation({
        latitude: -12.046374,
        longitude: -77.042793,
        address: 'Lima, Perú (Bypass de Desarrollo)'
      });
      setLocationError(null);
    }
  }, [bypassLocation]);

  useEffect(() => {
    if (bypassNotifications) {
      setNotificationPermission('unsupported_bypassed');
    }
  }, [bypassNotifications]);

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
    } catch (err) {
      console.error("Error requesting notification permission:", err);
      if ('Notification' in window) {
        setNotificationPermission(Notification.permission);
      }
    }
  };

  const recheckNotificationPermission = () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    } else {
      setNotificationPermission('unsupported');
    }
  };

  const fetchAndVerifyLocation = () => {
    if (bypassLocation) {
      setUserLocation({
        latitude: -12.046374,
        longitude: -77.042793,
        address: 'Lima, Perú (Bypass de Desarrollo)'
      });
      setLocationError(null);
      setIsCheckingLocation(false);
      return;
    }
    setIsCheckingLocation(true);
    setLocationError(null);

    if (!navigator.geolocation) {
      setLocationError('Tu navegador o dispositivo no soporta la Geolocalización GPS. Es obligatorio usar un celular moderno con Google Chrome y GPS activo para poder operar.');
      setIsCheckingLocation(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const response = await fetch('/api/reverse-geocode', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ latitude, longitude })
          });

          let address = 'Lima, Perú';
          if (response.ok) {
            const data = await response.json();
            if (data && data.address) {
              address = data.address;
            }
          } else {
            address = `Coordenadas (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
          }

          const locObj = { latitude, longitude, address };
          setUserLocation(locObj);
          setIsCheckingLocation(false);

          // Update user's login location in Firestore for audit & mapping!
          if (currentUser?.uid) {
            const userDocRef = doc(db, 'users', currentUser.uid);
            try {
              const uSnap = await getDoc(userDocRef);
              if (uSnap.exists()) {
                const uData = uSnap.data();
                const history = uData.loginLocationHistory || [];
                
                // Build new entry
                const logId = 'loc_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();
                const newLog = {
                  id: logId,
                  latitude,
                  longitude,
                  address,
                  timestamp: new Date().toISOString(),
                  userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Desconocido',
                  tag: ''
                };

                // Deduplicate logic: check if there's a record in the last 15 minutes at a similar place
                const fifteenMinsAgo = Date.now() - 15 * 60 * 1000;
                const isDuplicate = history.some((h: any) => {
                  const time = new Date(h.timestamp).getTime();
                  const dist = Math.abs((h.latitude || 0) - latitude) + Math.abs((h.longitude || 0) - longitude);
                  return time > fifteenMinsAgo && dist < 0.001;
                });

                if (!isDuplicate) {
                  const updatedHistory = [newLog, ...history].slice(0, 50); // limit to 50 logs
                  await updateDoc(userDocRef, {
                    lastLoginLocation: {
                      latitude,
                      longitude,
                      address,
                      timestamp: new Date().toISOString()
                    },
                    loginLocationHistory: updatedHistory
                  });
                } else {
                  await updateDoc(userDocRef, {
                    lastLoginLocation: {
                      latitude,
                      longitude,
                      address,
                      timestamp: new Date().toISOString()
                    }
                  });
                }
              }
            } catch (histErr) {
              console.error("Error managing loginLocationHistory:", histErr);
              await updateDoc(userDocRef, {
                lastLoginLocation: {
                  latitude,
                  longitude,
                  address,
                  timestamp: new Date().toISOString()
                }
              }).catch((e) => console.error("Fallback updateDoc failed:", e));
            }
          }
        } catch (err) {
          console.error("Error calling reverse geocode API:", err);
          setUserLocation({ latitude, longitude, address: `Coordenadas (${latitude.toFixed(4)}, ${longitude.toFixed(4)})` });
          setIsCheckingLocation(false);
        }
      },
      (error) => {
        console.warn("GPS Geolocation error:", error);
        setIsCheckingLocation(false);
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setLocationError('Acceso denegado al GPS. Para ingresar a Prestakash Wk es obligatorio compartir tu ubicación por GPS real. Por favor, habilita el permiso de ubicación en Google Chrome desde la configuración de tu celular.');
            break;
          case error.POSITION_UNAVAILABLE:
            setLocationError('No se pudo determinar tu posición geográfica actual. Asegúrate de tener el GPS encendido con alta precisión y cobertura de red.');
            break;
          case error.TIMEOUT:
            setLocationError('Se agotó el tiempo de espera al intentar obtener tu ubicación geográfica GPS de alta precisión. Inténtalo de nuevo.');
            break;
          default:
            setLocationError('Ocurrió un error inesperado al comprobar tu ubicación GPS obligatoria.');
        }
      },
      {
        enableHighAccuracy: true, // STRICT high accuracy requested by user
        timeout: 15000,
        maximumAge: 0
      }
    );
  };

  useEffect(() => {
    if (currentUser) {
      fetchAndVerifyLocation();
    } else {
      setUserLocation(null);
      setLocationError(null);
    }
  }, [currentUser?.uid]);

  // Real-time Firebase Firestore syncing
  useEffect(() => {
    // Clean up any remaining previous listeners explicitly
    unsubscribesRef.current.forEach((u) => u());
    unsubscribesRef.current = [];

    if (!currentUser || !currentUser.uid) return;

    const uid = currentUser.uid;

    // 1. Sync User Document
    const userDocRef = doc(db, 'users', uid);
    const handleSnapshotError = (error: any, collectionName: string) => {
      console.error(`Error de suscripción en tiempo real (${collectionName}):`, error);
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes("resource-exhausted") || msg.toLowerCase().includes("quota") || msg.includes("exceeded")) {
        setErrorText("⚠️ [Cuota Agotada] Se ha alcanzado el límite diario de operaciones gratuitas de Firebase Firestore en este demo. La base de datos se restablecerá automáticamente mañana.");
      } else {
        setErrorText(`Aviso de conexión: No se pudo sincronizar en tiempo real la sección '${collectionName}'.`);
      }
    };

    const unsubscribeUser = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const uData = docSnap.data();

        const sanitized = sanitizeUserProfileFull(uData);

        // El autosaneado automático en snapshot ha sido deshabilitado para prevenir bucles infinitos de escritura y saturación de cuota en Firestore.

        if (uData.isCompliant !== undefined && uData.isCompliant !== isCompliant) {
          setIsCompliant(uData.isCompliant);
        }
        if (uData.creditLimitSol !== undefined && uData.creditLimitSol !== totalCreditLimitSol) {
          setTotalCreditLimitSol(uData.creditLimitSol);
        }
        if (uData.creditLimitUsd !== undefined && uData.creditLimitUsd !== totalCreditLimitUsd) {
          setTotalCreditLimitUsd(uData.creditLimitUsd);
        }
        if (uData.bankAccounts !== undefined) {
          setBankAccountsState(uData.bankAccounts || []);
        }
        if (uData.approvedInterestRate !== undefined && uData.approvedInterestRate !== null) {
          setApprovedInterestRate(Number(uData.approvedInterestRate));
        }
        if (uData.evaluationResult !== undefined) {
          setEvaluationResult(uData.evaluationResult || null);
        }
      } else {
        // Strict Validation: Skip document auto-creation if mandatory registration variables aren't present
        const validatedNames = currentUser.names || '';
        const validatedLastNames = currentUser.lastNames || '';
        const validatedDni = currentUser.dni || '';

        if (!validatedDni.trim() || !validatedNames.trim() || !validatedLastNames.trim()) {
          console.error("Strict registration blocker triggered: Mandatory fields (DNI, Names, LastNames) are missing from profile.");
          setErrorText("Falta información de registro esencial (Nombres, Apellidos o DNI). Por seguridad, la inicialización de cuenta ha sido bloqueada.");
          return;
        }

        // Create document if doesn't exist and passes validation
        const initialUserDoc = {
          uid,
          email: currentUser.email,
          fullName: currentUser.fullName,
          names: validatedNames.trim(),
          lastNames: validatedLastNames.trim(),
          dni: validatedDni.trim(),
          phone: currentUser.phone || '',
          isAdmin: currentUser.isAdmin || currentUser.email === 'prestakashwk@gmail.com',
          isCompliant: isCompliant,
          creditLimitSol: totalCreditLimitSol,
          creditLimitUsd: totalCreditLimitUsd,
          bankAccounts: [],
          evaluationResult: null
        };
        setDoc(userDocRef, initialUserDoc).catch((fsErr) => {
          handleSnapshotError(fsErr, `usuario (creación)`);
        });
      }
    }, (error) => {
      handleSnapshotError(error, `perfil de usuario`);
    });

    // 2. Sync Loans List (Real-time updates!)
    const loansColRef = collection(db, 'loans');
    const loansQuery = currentUser.isAdmin
      ? query(loansColRef)
      : query(loansColRef, where('userId', '==', uid));

    const unsubscribeLoans = onSnapshot(loansQuery, (querySnap) => {
      const dbLoans: ClientLoan[] = [];
      querySnap.forEach((docSnap) => {
        dbLoans.push(docSnap.data() as ClientLoan);
      });
      dbLoans.sort((a, b) => b.id.localeCompare(a.id));
      setActiveLoans(dbLoans);
    }, (error) => {
      handleSnapshotError(error, `préstamos`);
    });

    // 3. Sync Investments
    const invColRef = collection(db, 'investments');
    const invQuery = currentUser.isAdmin
      ? query(invColRef)
      : query(invColRef, where('userId', '==', uid));

    const unsubscribeInvestments = onSnapshot(invQuery, (querySnap) => {
      const dbInv: any[] = [];
      querySnap.forEach((docSnap) => {
        dbInv.push(docSnap.data());
      });
      dbInv.sort((a, b) => b.id.localeCompare(a.id));
      setActiveInvestments(dbInv);
    }, (error) => {
      handleSnapshotError(error, `inversiones`);
    });

    // 4. Sync Notifications
    const notColRef = collection(db, 'notifications');
    const notQuery = currentUser.isAdmin
      ? query(notColRef)
      : query(notColRef, where('userId', '==', uid));
    const unsubscribeNotifications = onSnapshot(notQuery, (querySnap) => {
      const dbNot: NotificationItem[] = [];
      querySnap.forEach((docSnap) => {
        dbNot.push(docSnap.data() as NotificationItem);
      });
      dbNot.sort((a, b) => b.id.localeCompare(a.id));
      setNotifications(dbNot);
    }, (error) => {
      handleSnapshotError(error, `notificaciones`);
    });

    unsubscribesRef.current = [
      unsubscribeUser,
      unsubscribeLoans,
      unsubscribeInvestments,
      unsubscribeNotifications
    ];

    return () => {
      unsubscribesRef.current.forEach((u) => u());
      unsubscribesRef.current = [];
    };
  }, [currentUser]);

  // Helper inside App to push alerts
  const handleAddNewNotification = async (title: string, body: string, type: NotificationType) => {
    const item: NotificationItem = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
      title,
      body,
      type,
      timestamp: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
      read: false
    };

    if (currentUser?.uid) {
      const notRef = doc(db, 'notifications', item.id);
      await setDoc(notRef, { ...item, userId: currentUser.uid }).catch((e) => console.error(e));
    }

    // Fire sound
    playNotificationChime();

    // Spawn floating push toast
    setActiveToasts(prev => [item, ...prev]);

    // Auto fade after 5 seconds
    setTimeout(() => {
      setActiveToasts(prev => prev.filter(t => t.id !== item.id));
    }, 5000);
  };

  const handleRemoveToast = (id: string) => {
    setActiveToasts(prev => prev.filter(t => t.id !== id));
  };

  const handleMarkAsRead = async (id: string) => {
    if (currentUser?.uid) {
      const notRef = doc(db, 'notifications', id);
      await updateDoc(notRef, { read: true }).catch((e) => console.error(e));
    }
  };

  const handleMarkAllAsRead = async () => {
    if (currentUser?.uid) {
      for (const n of notifications) {
        if (!n.read) {
          const notRef = doc(db, 'notifications', n.id);
          await updateDoc(notRef, { read: true }).catch((e) => console.error(e));
        }
      }
    }
  };

  const handleClearAllNotifications = async () => {
    if (currentUser?.uid) {
      for (const n of notifications) {
        const notRef = doc(db, 'notifications', n.id);
        await deleteDoc(notRef).catch((e) => console.error(e));
      }
    }
  };

  // Auth logins
  const handleLoginSuccess = (user: AppUser) => {
    setCurrentUser(user);
    localStorage.setItem('wk_usersession', JSON.stringify(user));
    
    // Welcome push trigger
    setTimeout(() => {
      handleAddNewNotification(
        '¡Inicio de Sesión Exitoso! 🛡️',
        `Hola de nuevo, ${user.fullName}. Su canal de encriptación financiera se encuentra activo. Listo para simular.`,
        'info'
      );
    }, 800);
  };

  const handleLogout = async () => {
    // 1. Explicitly unsubscribe all active onSnapshot listeners to prevent stale background state updates
    unsubscribesRef.current.forEach((u) => u());
    unsubscribesRef.current = [];

    // 2. Clear all application state variables
    setCurrentUser(null);
    setNotifications([]);
    setActiveToasts([]);
    setEvaluationResult(null);
    setApprovedInterestRate(3.5);
    setIsLoading(false);
    setErrorText(null);
    setIsCompliant(false);
    setTotalCreditLimitSol(0);
    setTotalCreditLimitUsd(0);
    setBankAccountsState([]);
    setActiveLoans([]);
    setActiveInvestments([]);
    setViewMode('portal');

    // 3. Explicitly invoke auth.signOut() to clear Firebase session state
    try {
      await auth.signOut();
    } catch (e) {
      console.error("Error calling auth.signOut():", e);
    }

    // 4. Clear localStorage, sessionStorage, and browser caches
    localStorage.clear();
    sessionStorage.clear();

    if ('caches' in window) {
      try {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map(key => caches.delete(key)));
      } catch (e) {
        console.error("Error clearing browser caches:", e);
      }
    }
  };

  // Flow orchestrations & timed pushes trigger
  const handleStartEvaluation = async (applicationData: LoanApplication) => {
    setIsLoading(true);
    setErrorText(null);

    // [Trigger NOTIFICATION 1: RECIBIDA]
    handleAddNewNotification(
      '📥 Solicitud Recibida - Prestakash Wk',
      `Su documentación y expediente general han ingresado de forma fluida bajo el código #WK-${Math.floor(Math.random() * 80000 + 10000)}.`,
      'recibida'
    );

    try {
      let token = 'FALLBACK_SESSION';
      if (auth.currentUser) {
        try {
          token = await auth.currentUser.getIdToken(true);
        } catch (tokenErr) {
          console.warn('Could not retrieve active Firebase Auth ID token, fallback active:', tokenErr);
        }
      } else if (!currentUser) {
        throw new Error('Sesión de usuario no detectada. Su sesión podría haber expirado. Por favor, vuelva a ingresar a la plataforma y reintente.');
      }

      const enrichedApplicationData = {
        ...applicationData,
        userFullName: currentUser?.fullName || '',
        userDni: currentUser?.dni || '',
      };

      const response = await fetch('/api/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ applicationData: enrichedApplicationData }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Error del servidor (${response.status})`);
      }

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'No se pudo completar la evaluación de forma satisfactoria.');
      }

      // Settle response evaluation result
      setEvaluationResult(data);

      // Persist full registration dossier, evaluation result and mark as pending compliance evaluation
      if (currentUser?.uid) {
        const userRef = doc(db, 'users', currentUser.uid);
        // IMPORTANT: fullName and dni always use the user's declared data first.
        // AI OCR (extractedData) is stored only for internal reference but NEVER overwrites what the user typed.
        const canonicalFullName = (applicationData as any).userFullName?.trim() || currentUser.fullName || '';
        const canonicalDni = (applicationData as any).userDni?.trim() || currentUser.dni || '';
        const updatePayload = cleanDocumentData({
          academic: applicationData.academic || null,
          family: applicationData.family || null,
          economic: applicationData.economic || null,
          housing: applicationData.housing || null,
          personalReference: applicationData.personalReference || null,
          familyReference: applicationData.familyReference || null,
          documents: applicationData.documents || null,
          birthDate: applicationData.birthDate || '',
          age: applicationData.age || 0,
          registrationType: applicationData.registrationType || 'natural',
          evaluationResult: data,
          fullName: canonicalFullName,
          dni: canonicalDni,
          isCompliant: false, // Must remain false until Admin approves compliance manually
          complianceStatus: 'pendiente_revision', // Flagged as pending review
          approvedInterestRate: null // To be specified by back-office on approval
        });
        await updateDoc(userRef, updatePayload).catch((err) => console.error('Error persisting application details to Firestore:', err));
      }

      setViewMode('portal');

      setIsCompliant(false);
      setTotalCreditLimitSol(0);
      setTotalCreditLimitUsd(0);

      // Trigger compliance assessment received notification
      handleAddNewNotification(
        '📋 Solicitud en Evaluación - Prestakash Wk',
        'Tu solicitud de línea de crédito y tasa están siendo evaluadas, puede que el equipo de Prestakash Wk se ponga en contacto contigo.',
        'revision'
      );

    } catch (err: any) {
      console.error('Error durante la llamada del evaluador:', err);
      setErrorText(err.message || 'Error de conexión. Asegúrese que el servidor de evaluación esté ejecutándose.');
      
      handleAddNewNotification(
        '⚠️ Inconveniente en Fase de Evaluación',
        err.message || 'Error al procesar la evaluación de su expediente documental.',
        'rechazada'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisburseConfirm = async (amount: number, totalPeriods: number, installment: number, frequency: 'semanal' | 'quincenal' | 'mensual') => {
    const generatedId = `WK-${Math.floor(Math.random() * 9000 + 1000)}`;
    const newLoan = {
      id: generatedId,
      amount: amount,
      termMonths: frequency === 'semanal' ? Math.round(totalPeriods / 4) : frequency === 'quincenal' ? Math.round(totalPeriods / 2) : totalPeriods,
      monthlyInstallment: Math.round(installment * 100) / 100,
      dateCreated: new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }),
      nextPaymentDate: new Date(Date.now() + (frequency === 'semanal' ? 7 : frequency === 'quincenal' ? 15 : 30) * 24 * 60 * 60 * 1000).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }),
      status: 'pendiente_revision',
      bankName: 'BCP (Banco de Crédito)', // Default fallback bank for biometric evaluation disbursement
      currency: 'SOL', // Biometric is always Soles
      amortizationSystem: 'francés',
      paymentFrequency: frequency,
      totalPeriods: totalPeriods,
      installmentsPaid: 0,
      remainingPrincipal: amount,
      approvedInterestRate: approvedInterestRate,
      schedule: generateAmortizationScheduleStatic(amount, totalPeriods, 'francés', frequency, undefined, approvedInterestRate).schedule.map((s) => ({
        ...s,
        status: 'Pendiente'
      })),
      paymentsHistory: []
    };

    if (currentUser?.uid) {
      const lRef = doc(db, 'loans', generatedId);
      await setDoc(lRef, { ...newLoan, userId: currentUser.uid }).catch((e) => console.error(e));
    }

    setViewMode('portal');
    handleAddNewNotification(
      '⏳ Préstamo en Revisión',
      `Su solicitud de préstamo de S/. ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} se ha guardado en estado 'pendiente_revision'. Está esperando aprobación del administrador.`,
      'revision'
    );
  };

  const handleReset = async () => {
    setIsLoading(true);
    try {
      if (!currentUser || !currentUser.uid) {
        throw new Error("No hay una sesión activa de usuario.");
      }

      const uid = currentUser.uid;

      // 1. If user is an admin, offer to wipe the ENTIRE system database completely
      const isAdminUser = currentUser.isAdmin || currentUser.email === 'prestakashwk@gmail.com';
      if (isAdminUser) {
        let confirmWipeAll = false;
        try {
          confirmWipeAll = window.confirm("💥 ¡ALERTA DE ADMINISTRADOR!\n\n¿Desea realizar un BARRIDO COMPLETO de la Base de Datos para limpiar el sistema?\nEsto eliminará todos los préstamos, abonos, usuarios (excepto el administrador), cajas y movimientos del sistema.\n\nPulse ACEPTAR para continuar con la purga total.");
        } catch (iframeErr) {
          console.warn("window.confirm blocked by sandbox iframe. Auto-confirming admin database purge action safely.", iframeErr);
          confirmWipeAll = true;
        }
        if (confirmWipeAll) {
          const response = await fetch('/api/admin/clear-database', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            }
          });
          const result = await response.json();
          if (result.success) {
            try {
              alert("✅ Sistema de Base de Datos purgado por completo exitosamente. Redirigiendo a pantalla de acceso limpia.");
            } catch (alertErr) {
              console.warn("window.alert blocked by sandboxed iframe preview.", alertErr);
            }
            await handleLogout();
            return;
          } else {
            throw new Error(result.error || "Fallo en la purga del servidor.");
          }
        }
      }

      // 2. Personal user sweep (deleting their specific entries)
      const batchDeletes: Promise<void>[] = [];

      // A. Delete user document from 'users'
      const userRef = doc(db, 'users', uid);
      batchDeletes.push(deleteDoc(userRef).then(() => {}).catch(e => console.error("Error deleting user ref:", e)));

      // B. Delete user matching 'loans'
      try {
        const loansSnap = await getDocs(query(collection(db, 'loans'), where('userId', '==', uid)));
        loansSnap.forEach(d => {
          batchDeletes.push(deleteDoc(doc(db, 'loans', d.id)).then(() => {}));
        });
      } catch (e) { console.error("Error fetching matching loans:", e); }

      // C. Delete user matching 'notifications'
      try {
        const notifSnap = await getDocs(query(collection(db, 'notifications'), where('userId', '==', uid)));
        notifSnap.forEach(d => {
          batchDeletes.push(deleteDoc(doc(db, 'notifications', d.id)).then(() => {}));
        });
      } catch (e) { console.error("Error fetching matching notifications:", e); }

      // D. Delete user matching 'investments'
      try {
        const invSnap = await getDocs(query(collection(db, 'investments'), where('userId', '==', uid)));
        invSnap.forEach(d => {
          batchDeletes.push(deleteDoc(doc(db, 'investments', d.id)).then(() => {}));
        });
      } catch (e) { console.error("Error fetching matching investments:", e); }

      // E. Delete user matching 'cajas' (if any cajas have userId)
      try {
        const cajasSnap = await getDocs(query(collection(db, 'cajas'), where('userId', '==', uid)));
        cajasSnap.forEach(d => {
          batchDeletes.push(deleteDoc(doc(db, 'cajas', d.id)).then(() => {}));
        });
      } catch (e) { console.error("Error fetching matching cajas:", e); }

      // Wait for all deletions to finish in parallel
      await Promise.all(batchDeletes);

      // 3. Clear local states & sign out beautifully
      setEvaluationResult(null);
      setErrorText(null);
      alert("🧹 Su cuenta y datos asociados han sido purgados de forma exitosa de la Fintech Prestakash Wk. Iniciando sesión limpia.");
      await handleLogout();

    } catch (err: any) {
      console.error("Error during full reset:", err);
      setErrorText(`Error durante la purga de datos: ${err.message || err}`);
    } finally {
      setIsLoading(false);
    }
  };

  // --- INTEGRATED MULTI-DEVICE / RESPONSIVE WORKSPACE ---
  if (!currentUser) {
    return (
      <div id="unified_master_workspace" className="min-h-screen w-full bg-[#060608] bg-[radial-gradient(circle_at_center,rgba(163,200,53,0.06)_0%,transparent_70%)] text-[#fafafa] flex flex-col items-center justify-start sm:justify-center p-4 sm:p-6 font-sans select-none overflow-y-auto">
        {/* UPPER BRANDING - Beautifully responsive & genuine */}
        <div className="text-center space-y-1 mt-4 mb-6 pointer-events-none z-10 max-w-sm px-2 shrink-0">
          <div className="flex justify-center items-center gap-1.5">
            <span className="p-1 px-2 py-0.5 bg-lime-500/10 text-lime-400 border border-lime-500/20 text-[9px] font-black uppercase rounded tracking-wider font-mono">FINTECH PROTEGIDA SBS</span>
            <span className="w-2 h-2 rounded-full bg-lime-400 animate-pulse"></span>
          </div>
          <h1 className="font-display font-black text-2xl tracking-tight leading-none text-white uppercase mt-1">Prestakash Wk</h1>
          <p className="text-[10px] text-zinc-400">
            Módulo Bancario Digital Inteligente
          </p>
        </div>

        {/* High-fidelity client container with safe margins and flex constraint */}
        <div className="w-full max-w-md bg-[#09090b] sm:border sm:border-zinc-800 rounded-3xl sm:shadow-2xl px-6 py-8 relative my-auto shrink-0 mb-4 sm:mb-0">
          <AuthScreen 
            onLoginSuccess={handleLoginSuccess} 
            userEmailFromMetadata="prestakashwk@gmail.com" 
          />
        </div>
      </div>
    );
  }

  // Check if they are administrator or client
  const isUserAdmin = currentUser.isAdmin || currentUser.email === 'prestakashwk@gmail.com';

  // --- GEOLOCATION SHIELD BLOCKER ---
  if (!isUserAdmin && !userLocation) {
    return (
      <div id="unified_master_workspace" className="min-h-screen w-full bg-[#060608] bg-[radial-gradient(circle_at_center,rgba(163,200,53,0.06)_0%,transparent_70%)] text-[#fafafa] flex flex-col items-center justify-center p-4 sm:p-6 font-sans select-none">
        <div className="w-full max-w-md bg-[#09090b] border border-zinc-800 rounded-[32px] shadow-2xl p-6 sm:p-8 space-y-6 text-center relative overflow-hidden">
          {/* Decorative glowing gradient */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-lime-450/10 rounded-full blur-[40px] pointer-events-none"></div>

          <div className="flex flex-col items-center space-y-3 shrink-0">
            <div className="flex items-center gap-1.5 justify-center">
              <span className="p-1 px-2 py-0.5 bg-lime-500/10 text-lime-400 border border-lime-500/20 text-[9px] font-black uppercase rounded tracking-wider font-mono">FINTECH PROTEGIDA SBS</span>
              <span className="w-2 h-2 rounded-full bg-lime-400 animate-pulse"></span>
            </div>
            <h1 className="font-display font-black text-2xl tracking-tight leading-none text-white uppercase mt-1">Prestakash Wk</h1>
            <p className="text-[10px] text-zinc-400">Verificación de Geolocalización Obligatoria</p>
          </div>

          {isCheckingLocation ? (
            <div className="space-y-4 py-4 flex flex-col items-center">
              <div className="relative flex items-center justify-center w-14 h-14">
                <span className="absolute inset-0 rounded-full border-4 border-zinc-900 border-t-lime-400 animate-spin"></span>
                <span className="p-2.5 bg-lime-500/10 rounded-full text-lime-400 border border-lime-500/20">
                  <Shield className="w-5 h-5 animate-pulse" />
                </span>
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-sm text-white">Localizando Dispositivo...</h3>
                <p className="text-[10px] text-zinc-500 max-w-[280px] leading-relaxed mx-auto">
                  Por favor, permite el acceso a tu ubicación cuando el navegador lo solicite o espera la verificación de red en tiempo real...
                </p>
              </div>
            </div>
          ) : locationError ? (
            <div className="space-y-5 py-2">
              <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/25 text-rose-450 rounded-full flex items-center justify-center mx-auto">
                <AlertTriangle className="w-5 h-5" />
              </div>
              
              <div className="space-y-1.5">
                <h3 className="font-bold text-sm text-rose-450 uppercase tracking-wide font-mono">Acceso Bloqueado</h3>
                <p className="text-[10.5px] text-zinc-300 leading-relaxed max-w-[320px] mx-auto bg-zinc-950 p-3 rounded-2xl border border-white/5 font-sans">
                  {locationError}
                </p>
              </div>
 
              <div className="text-left bg-zinc-950 p-3 rounded-2xl border border-zinc-900 text-[10px] text-zinc-400 space-y-2 leading-relaxed">
                <p className="font-bold text-white text-[10.5px] border-b border-white/5 pb-1 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-lime-450" /> ¿Cómo habilitar los permisos?
                </p>
                <ul className="list-decimal pl-4.5 space-y-1">
                  <li>Haz clic en el candado <strong className="text-white">🔒</strong> en la barra de direcciones del navegador.</li>
                  <li>Cambia la opción de <strong className="text-white">Ubicación</strong> a <strong className="text-white">"Permitir"</strong>.</li>
                  <li>Si estás en celular, asegúrate de activar el <strong className="text-white">GPS / Ubicación</strong> de tu dispositivo.</li>
                  <li>Recarga la pestaña o haz clic en el botón de abajo.</li>
                </ul>
              </div>
 
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 py-2.5 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 text-zinc-400 font-bold uppercase tracking-wider text-[9px] rounded-xl transition-all cursor-pointer"
                >
                  Salir / Cambiar Cuenta
                </button>
                <button
                  type="button"
                  onClick={fetchAndVerifyLocation}
                  className="flex-1 py-2.5 bg-lime-400 hover:bg-lime-500 text-black font-black uppercase tracking-wider text-[9px] rounded-xl flex items-center justify-center gap-1 transition-all cursor-pointer shadow-[0_4px_20px_rgba(163,230,53,0.25)]"
                >
                  <RefreshCw className="w-3 h-3" /> Reintentar Acceso
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-4 flex flex-col items-center">
              <div className="w-12 h-12 bg-zinc-900 border border-zinc-800 text-zinc-400 rounded-full flex items-center justify-center">
                <Shield className="w-5 h-5 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-sm text-zinc-300">Inicializando Módulo de Seguridad...</h3>
                <p className="text-[10px] text-zinc-500">Comprobando permisos SBS en tu navegador.</p>
              </div>
              <button
                type="button"
                onClick={fetchAndVerifyLocation}
                className="mt-2 py-2 px-4 bg-lime-450 hover:bg-lime-500 text-black font-bold uppercase tracking-wider text-[9.5px] rounded-xl cursor-pointer"
              >
                Solicitar Ubicación
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-white/5 text-[8.5px] text-zinc-600 leading-normal">
            Conforme a la Resolución SBS de seguridad digital N° 5060-2018 y normativas de prevención de lavado de activos de la UIF en el Perú.
          </div>
        </div>
      </div>
    );
  }

  // If user is active:
  // --- NOTIFICATION SHIELD BLOCKER ---
  if (!isUserAdmin && notificationPermission !== 'granted' && notificationPermission !== 'unsupported_bypassed') {
    return (
      <div id="unified_notification_workspace" className="min-h-screen w-full bg-[#060608] bg-[radial-gradient(circle_at_center,rgba(163,200,53,0.06)_0%,transparent_70%)] text-[#fafafa] flex flex-col items-center justify-center p-4 sm:p-6 font-sans select-none">
        <div className="w-full max-w-md bg-[#09090b] border border-zinc-800 rounded-[32px] shadow-2xl p-6 sm:p-8 space-y-6 text-center relative overflow-hidden">
          {/* Decorative glowing gradient */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-lime-450/10 rounded-full blur-[40px] pointer-events-none"></div>

          <div className="flex flex-col items-center space-y-3 shrink-0">
            <div className="flex items-center gap-1.5 justify-center">
              <span className="p-1 px-2 py-0.5 bg-lime-500/10 text-lime-400 border border-lime-500/20 text-[9px] font-black uppercase rounded tracking-wider font-mono">ALERTAS EN TIEMPO REAL SBS</span>
              <span className="w-2 h-2 rounded-full bg-lime-400 animate-pulse"></span>
            </div>
            <h1 className="font-display font-black text-2xl tracking-tight leading-none text-white uppercase mt-1">Prestakash Wk</h1>
            <p className="text-[10px] text-zinc-400">Activación Obligatoria de Notificaciones</p>
          </div>

          {notificationPermission === 'denied' ? (
            <div className="space-y-5 py-2">
              <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/25 text-rose-450 rounded-full flex items-center justify-center mx-auto">
                <AlertTriangle className="w-5 h-5" />
              </div>
              
              <div className="space-y-1.5">
                <h3 className="font-bold text-sm text-rose-450 uppercase tracking-wide font-mono">Notificaciones Bloqueadas</h3>
                <p className="text-[10.5px] text-zinc-300 leading-relaxed max-w-[320px] mx-auto bg-zinc-950 p-3 rounded-2xl border border-white/5 font-sans">
                  Has denegado el permiso de notificaciones. Para poder operar de forma segura, recibir alertas de cobro, depósitos y avisos de desembolsos en tiempo real en tu celular, debes permitir las notificaciones.
                </p>
              </div>
 
              <div className="text-left bg-zinc-950 p-3 rounded-2xl border border-zinc-900 text-[10px] text-zinc-400 space-y-2 leading-relaxed">
                <p className="font-bold text-white text-[10.5px] border-b border-white/5 pb-1 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-lime-450" /> ¿Cómo desbloquear las Notificaciones?
                </p>
                <ul className="list-decimal pl-4.5 space-y-1">
                  <li>Haz clic en el candado <strong className="text-white">🔒</strong> o el ícono de opciones de sitio en la barra de direcciones de tu navegador Chrome.</li>
                  <li>Busca la opción de <strong className="text-white">Notificaciones</strong> y cámbiala a <strong className="text-white">"Permitir"</strong>.</li>
                  <li>Si estás en celular Android, ve a <strong className="text-white">Ajustes del Teléfono &gt; Aplicaciones &gt; Chrome &gt; Notificaciones</strong> y asegúrate de que estén activadas por completo.</li>
                  <li>Regresa aquí y haz clic en "Recomprobar Permiso".</li>
                </ul>
              </div>
 
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 py-2.5 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 text-zinc-400 font-bold uppercase tracking-wider text-[9px] rounded-xl transition-all cursor-pointer"
                >
                  Salir
                </button>
                <button
                  type="button"
                  onClick={recheckNotificationPermission}
                  className="flex-1 py-2.5 bg-lime-400 hover:bg-lime-500 text-black font-black uppercase tracking-wider text-[9px] rounded-xl flex items-center justify-center gap-1 transition-all cursor-pointer shadow-[0_4px_20px_rgba(163,230,53,0.25)]"
                >
                  <RefreshCw className="w-3 h-3" /> Recomprobar Permiso
                </button>
              </div>
            </div>
          ) : notificationPermission === 'unsupported' ? (
            <div className="space-y-5 py-2">
              <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/25 text-amber-450 rounded-full flex items-center justify-center mx-auto">
                <AlertTriangle className="w-5 h-5" />
              </div>
              
              <div className="space-y-1.5">
                <h3 className="font-bold text-sm text-amber-450 uppercase tracking-wide font-mono">Navegador No Soportado</h3>
                <p className="text-[10.5px] text-zinc-300 leading-relaxed max-w-[320px] mx-auto bg-zinc-950 p-3 rounded-2xl border border-white/5 font-sans">
                  Tu navegador o dispositivo actual no soporta la tecnología de Notificaciones Push Web en segundo plano (común en iOS Safari fuera de PWA, o dentro de previsualizaciones integradas).
                </p>
                <p className="text-[10px] text-zinc-500 max-w-[280px] leading-relaxed mx-auto">
                  Para una experiencia óptima y recibir alertas en tu celular en tiempo real, te recomendamos abrir esta aplicación en un celular Android con Google Chrome.
                </p>
              </div>
 
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setNotificationPermission('unsupported_bypassed')}
                  className="w-full py-2.5 bg-lime-400 hover:bg-lime-500 text-black font-black uppercase tracking-wider text-[10px] rounded-xl transition-all cursor-pointer shadow-[0_4px_20px_rgba(163,230,53,0.25)]"
                >
                  Continuar sin Alertas Push (Bypass)
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2 bg-zinc-950 hover:bg-zinc-900 border border-zinc-850 text-zinc-400 font-bold uppercase tracking-wider text-[9px] rounded-xl transition-all cursor-pointer"
                >
                  Salir / Cambiar Cuenta
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-4 flex flex-col items-center">
              <div className="w-12 h-12 bg-lime-500/10 border border-lime-500/25 text-lime-400 rounded-full flex items-center justify-center animate-bounce">
                <Bell className="w-5 h-5 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-sm text-zinc-300">Activar Alertas de Seguridad</h3>
                <p className="text-[10px] text-zinc-400 leading-relaxed max-w-[280px] mx-auto">
                  Es obligatorio activar las notificaciones para poder ingresar. De esta forma te enviaremos alertas inmediatas sobre depósitos, cobros, y avisos SBS a tu celular en tiempo real.
                </p>
              </div>
              
              <div className="w-full space-y-2 pt-2">
                <button
                  type="button"
                  onClick={requestNotificationPermission}
                  className="w-full py-3 bg-lime-450 hover:bg-lime-500 text-black font-black uppercase tracking-wider text-[11px] rounded-xl cursor-pointer shadow-[0_4px_25px_rgba(163,230,53,0.3)] transition-all flex items-center justify-center gap-1.5 font-sans"
                >
                  <Bell className="w-4 h-4 fill-black" /> Permitir Notificaciones
                </button>
                
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2 bg-zinc-950 hover:bg-zinc-900 border border-zinc-850 text-zinc-400 font-bold uppercase tracking-wider text-[9px] rounded-xl transition-all cursor-pointer"
                >
                  Salir de la Cuenta
                </button>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-white/5 text-[8.5px] text-zinc-600 leading-normal">
            Conforme a las políticas de seguridad en banca móvil de Prestakash Wk para alertar al socio ante cualquier transacción sospechosa de inmediato.
          </div>
        </div>
      </div>
    );
  }

  if (isUserAdmin) {
    // ----------------------------------------------------
    // FULL-SCREEN SPACIOUS RESPONSIVE WEB PORTAL FOR ADMINS
    // ----------------------------------------------------
    return (
      <div id="unified_master_workspace" className="min-h-screen md:h-screen md:max-h-screen md:overflow-hidden w-full bg-[#060608] bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.04)_0%,transparent_70%)] text-[#fafafa] flex flex-col justify-start p-4 sm:p-6 md:p-8 font-sans relative">
        
        {/* UPPER CONTROL HEADER - Premium Glassmorphism layout with Integrated Notification Center */}
        <header className="relative w-full flex items-center justify-between px-5 py-4 border-b border-zinc-900 bg-zinc-950/95 shrink-0 rounded-2xl mb-4 shadow-xl z-[40] backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-amber-600 rounded-xl flex items-center justify-center text-zinc-950 shadow-lg shadow-amber-500/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-white font-black text-base tracking-widest uppercase font-mono leading-none">WK INVERSIONES</h1>
              <span className="text-amber-500 text-[10px] uppercase font-bold tracking-widest block mt-1">Core Administrativo</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:block text-right">
              <span className="text-white font-bold text-[11px] block">{currentUser.email}</span>
              <span className="text-zinc-500 text-[9px] uppercase font-mono font-bold block mt-0.5">Admin System</span>
            </div>
            
            <NotificationCenter
              notifications={notifications}
              onMarkAsRead={handleMarkAsRead}
              onMarkAllAsRead={handleMarkAllAsRead}
              onClearAll={handleClearAllNotifications}
              onAddNotification={handleAddNewNotification}
              activeToasts={activeToasts}
              onRemoveToast={handleRemoveToast}
            />

            <button onClick={handleLogout} className="p-2.5 bg-rose-950/40 hover:bg-rose-900 border border-rose-900 rounded-xl text-rose-500 hover:text-white transition-all cursor-pointer shadow-lg shadow-rose-900/20">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Spacious Dashboard Grid - Locking container to internal scrolling with flex min-h-0 */}
        <div className="w-full flex-1 bg-[#09090b] border border-zinc-800 rounded-[28px] md:rounded-3xl shadow-2xl p-3 sm:p-6 md:p-8 overflow-y-auto min-h-0 scrollbar-hidden">
          <AdminDashboard
            onAddNotification={handleAddNewNotification}
            currentUserEmail={currentUser.email}
            onLogout={handleLogout}
          />
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // MOBILE-OPTIMIZED ADAPTIVE PORTAL FOR CLIENTS
  // ----------------------------------------------------
  return (
    <div id="unified_master_workspace" className="h-[100dvh] w-full overflow-hidden bg-[#060608] bg-[radial-gradient(circle_at_center,rgba(163,230,53,0.06)_0%,transparent_70%)] text-[#fafafa] flex flex-col items-center justify-center p-0 md:p-6 font-sans">
      
      {/* Container matches native mobile width on desktops and stretches full-width on smart screens - Locked viewport container */}
      <div className="w-full max-w-md md:max-w-3xl lg:max-w-5xl h-[100dvh] md:h-[calc(100dvh-3rem)] md:max-h-[850px] md:min-h-[600px] my-auto bg-[#09090b] md:border md:border-zinc-800 md:rounded-[36px] md:shadow-2xl overflow-hidden relative flex flex-col scrollbar-hidden transition-all duration-300 shrink-0">
        
        {/* Dynamic inside spacing */}
        <div className="flex-1 flex flex-col relative min-h-0">
          
          {/* TOAST SYSTEM ALERTS */}
          <div className="absolute top-1 left-0 right-0 px-4 space-y-2 z-50 pointer-events-none">
            <AnimatePresence>
              {activeToasts.map((toast) => (
                <motion.div
                  key={toast.id}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={{ left: 0.1, right: 0.8 }}
                  onDragEnd={(event, info) => {
                    if (info.offset.x > 80) {
                      handleRemoveToast(toast.id);
                    }
                  }}
                  initial={{ opacity: 0, y: -20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 200, scale: 0.95 }}
                  className="bg-black/95 border border-[#a3e635]/20 rounded-xl p-3 shadow-2xl pointer-events-auto flex items-start gap-2.5 relative overflow-hidden text-left cursor-grab active:cursor-grabbing select-none"
                >
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#a3e635]"></div>
                  <div className="p-1 px-1.5 bg-[#a3e635]/10 border border-[#a3e635]/25 rounded-lg text-[#a3e635] shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div className="flex-1 text-xs">
                    <div className="flex justify-between items-baseline">
                      <span className="font-bold text-white tracking-tight">{toast.title}</span>
                      <span className="text-[8px] font-mono text-zinc-500">{toast.timestamp}</span>
                    </div>
                    <p className="text-[10px] text-zinc-400 leading-normal mt-0.5">{toast.body}</p>
                  </div>
                  <button 
                    onClick={() => handleRemoveToast(toast.id)} 
                    className="text-zinc-650 hover:text-white leading-none font-bold text-[10px] pr-0.5 cursor-pointer"
                  >
                    ✕
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Inline Evaluation Spinner */}
          {isLoading && !evaluationResult && (
            <div className="flex-1 flex flex-col justify-center items-center space-y-5 py-6">
              <div className="relative flex items-center justify-center w-16 h-16">
                <span className="absolute inset-0 rounded-full border-4 border-zinc-900 border-t-transparent animate-spin"></span>
                <span className="p-3 bg-[#a3e635]/15 rounded-full border border-[#a3e635]/25 text-[#a3e635]">
                  <Sparkles className="w-6 h-6 animate-pulse" />
                </span>
              </div>
              <div className="space-y-1 text-center">
                <h4 className="font-display font-black text-sm text-white uppercase tracking-wider">Evaluando Expediente...</h4>
                <p className="text-[10.5px] text-zinc-500 max-w-xs leading-normal">
                  Nuestra Inteligencia Artificial está comprobando su DNI biométrico y analizando su solvencia.
                </p>
              </div>
              
              <div className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[9px] font-mono text-zinc-500 text-left space-y-1.5 leading-none shrink-0">
                <div className="flex justify-between">
                  <span>1. CONTRASTANDO IDENTIDAD RECON:</span>
                  <span className="text-[#a3e635] font-black animate-pulse">PASO 1/4</span>
                </div>
                <div className="flex justify-between">
                  <span>2. INTERPRETANDO DNI OCR:</span>
                  <span className="text-[#a3e635] font-black animate-pulse">PASO 2/4</span>
                </div>
                <div className="flex justify-between">
                  <span>3. EVALUANDO SOLVENCIA / RUC:</span>
                  <span className="text-[#a3e635] font-black animate-pulse">PASO 3/4</span>
                </div>
                <div className="flex justify-between">
                  <span>4. RECALCULANDO DOBLE LÍNEA:</span>
                  <span className="text-[#a3e635] font-black animate-pulse">PASO 4/4</span>
                </div>
              </div>
            </div>
          )}

          {/* ACTIVE CORE SECTIONS */}
          {!isLoading && (
            <>
              {/* Floating premium alert overlay (anti-stretch UI layout) */}
              <AnimatePresence>
                {errorText && (
                  <motion.div
                    initial={{ opacity: 0, y: -25, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -15, scale: 0.95 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                    className="absolute top-4 left-4 right-4 z-50 bg-zinc-950/95 border border-rose-500/30 shadow-[0_20px_50px_rgba(239,68,68,0.15)] rounded-2xl p-4.5 backdrop-blur-md space-y-3 text-left max-w-sm mx-auto"
                  >
                    <div className="flex gap-3 items-start">
                      <div className="w-8 h-8 rounded-full bg-rose-500/10 flex items-center justify-center shrink-0 border border-rose-500/20">
                        <AlertTriangle className="w-4 h-4 text-rose-450" />
                      </div>
                      <div className="space-y-1">
                        <h5 className="text-[10px] font-black text-rose-400 uppercase tracking-widest font-mono">Alerta o Inconveniente</h5>
                        <p className="leading-relaxed text-[10.5px] text-zinc-300 font-sans">{errorText}</p>
                      </div>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button 
                        onClick={() => setErrorText(null)}
                        className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 font-bold uppercase tracking-wider text-[9px] rounded-xl transition-all cursor-pointer"
                      >
                        Omitir
                      </button>
                      <button 
                        onClick={() => {
                          setErrorText(null);
                        }}
                        className="flex-1 py-1.5 bg-[#a3e635]/15 hover:bg-[#a3e635]/25 border border-[#a3e635]/20 text-[#a3e635] font-black uppercase tracking-wider text-[9px] rounded-xl flex items-center justify-center gap-1 transition-all cursor-pointer"
                      >
                        <RefreshCw className="w-2.5 h-2.5" /> Reintentar
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* VISTAS PRINCIPALES (CON ANIMACION) */}
              <AnimatePresence mode="wait">
                {/* SECTION A: MAIN PORTAL */}
                {viewMode === 'portal' && (
                  <motion.div
                    key="portal"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.2 }}
                    className="flex-1 flex flex-col h-full w-full overflow-hidden"
                  >
                    <ClientDashboard
                      onAddNotification={handleAddNewNotification}
                      onRequestRevaluation={() => setViewMode('biometrics_form')}
                      userFullName={currentUser.fullName}
                      onLogout={handleLogout}
                      isCompliant={isCompliant}
                      setIsCompliant={setIsCompliant}
                      totalCreditLimitSol={totalCreditLimitSol}
                      setTotalCreditLimitSol={setTotalCreditLimitSol}
                      totalCreditLimitUsd={totalCreditLimitUsd}
                      setTotalCreditLimitUsd={setTotalCreditLimitUsd}
                      bankAccounts={bankAccounts}
                      setBankAccounts={setBankAccounts}
                      activeLoans={activeLoans}
                      setActiveLoans={setActiveLoans}
                      activeInvestments={activeInvestments}
                      setActiveInvestments={setActiveInvestments}
                      forcedAdminMode={false}
                      userLocation={userLocation}
                    />
                  </motion.div>
                )}

                {/* SECTION B: DOCUMENT CAPTURE & REGISTRATION */}
                {viewMode === 'biometrics_form' && (
                  <motion.div
                    key="form"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 20 }}
                    transition={{ duration: 0.3 }}
                    className="flex-1 flex flex-col justify-start space-y-4 text-left h-full p-4 sm:p-5"
                  >
                    <div className="flex justify-between items-center pb-2 border-b border-white/5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewMode('portal')}
                        className="px-2.5 py-1 bg-zinc-950 hover:bg-zinc-900 border border-white/5 rounded-lg text-zinc-400 text-[10px] font-bold cursor-pointer transition-colors"
                      >
                        ← Volver
                      </button>
                      <span className="text-[10px] font-bold text-[#a3e635] uppercase font-mono tracking-wider">CUMPLIMIENTO SBS</span>
                    </div>

                    <div className="space-y-1 shrink-0 pb-1">
                      <h2 className="text-sm font-display font-black text-white uppercase tracking-wider">Activar mi Línea de Crédito</h2>
                      <p className="text-[10px] text-zinc-500 leading-relaxed font-sans">
                        Registre su expediente socioeconómico. Cargue fotos de su original DNI y el recibo de luz o agua.
                      </p>
                    </div>

                    <div className="flex-1 overflow-y-auto pr-0.5 scrollbar-hidden">
                      <RegistrationFlow
                        onStartEvaluation={handleStartEvaluation}
                        isLoading={isLoading}
                        bankAccounts={bankAccounts}
                        setBankAccounts={setBankAccounts}
                        userDni={currentUser?.dni}
                        userFullName={currentUser?.fullName}
                      />
                    </div>
                  </motion.div>
                )}

                {/* SECTION C: BIOMETRICS ANALYSIS RESULT */}
                {viewMode === 'biometrics_result' && evaluationResult && (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.3, type: "spring", bounce: 0.4 }}
                    className="flex-1 flex flex-col h-full text-left p-4 sm:p-5"
                  >
                    <div className="pb-2 border-b border-white/5 mb-3 flex justify-between items-center shrink-0">
                      <span className="text-[10px] font-black text-[#a3e635] uppercase font-mono">Decisión Analítica</span>
                      <button 
                        onClick={handleReset} 
                        className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-zinc-900 text-zinc-300 border border-white/5 rounded-md hover:bg-zinc-800 transition-colors"
                      >
                        Cerrar
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto pr-0.5 scrollbar-hidden">
                      <EvaluationDashboard 
                        result={evaluationResult} 
                        onReset={handleReset} 
                        onDisburseConfirm={handleDisburseConfirm}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          <PWAInstallPrompt />

        </div>
      </div>
    </div>
  );
}
