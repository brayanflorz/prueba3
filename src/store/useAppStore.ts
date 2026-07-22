import React from "react";
import { create } from 'zustand';
import { db, auth } from '../lib/firebase';
import { collection, onSnapshot, query, where, doc } from 'firebase/firestore';

interface AppState {
  users: any[];
  loans: any[];
  cajas: any[];
  investments: any[];
  withdrawalRequests: any[];
  profileChangeRequests: any[];
  limitExpansions: any[];
  referrals: any[];
  financialLogs: any[];
  notifications: any[];
  userBinaries: Record<string, any>;
  systemSettings: any;
  currentUserProfile: any;

  // Loading states
  isAdminDataLoading: boolean;
  isClientDataLoading: boolean;

  // Listeners
  initializeAdminListeners: () => () => void;
  initializeClientListeners: (uid: string) => () => void;
}

export const useAppStore = create<AppState>((set, get) => {
  let adminUnsubscribes: (() => void)[] = [];
  let clientUnsubscribes: (() => void)[] = [];

  return {
    users: [],
    loans: [],
    cajas: [],
    investments: [],
    withdrawalRequests: [],
    profileChangeRequests: [],
    limitExpansions: [],
    referrals: [],
    financialLogs: [],
    notifications: [],
    userBinaries: {},
    systemSettings: null,
    currentUserProfile: null,

    isAdminDataLoading: false,
    isClientDataLoading: false,

    initializeAdminListeners: () => {
      // Prevent duplicate listeners
      if (adminUnsubscribes.length > 0) {
        return () => {};
      }

      set({ isAdminDataLoading: true });

      const unsubSettings = onSnapshot(doc(db, "system_settings", "controls"), (docSnap) => {
        if (docSnap.exists()) set({ systemSettings: docSnap.data() });
      });

      const unsubUsers = onSnapshot(collection(db, "users"), (snapshot) => {
        const uList: any[] = [];
        snapshot.forEach((doc) => uList.push({ id: doc.id, ...doc.data() }));
        set({ users: uList });
      });

      const unsubBinaries = onSnapshot(collection(db, "user_binaries"), (snapshot) => {
        const binMap: Record<string, any> = {};
        snapshot.forEach((d) => (binMap[d.id] = d.data()));
        set({ userBinaries: binMap });
      });

      const unsubLoans = onSnapshot(collection(db, "loans"), (snapshot) => {
        const lList: any[] = [];
        snapshot.forEach((doc) => lList.push({ id: doc.id, ...doc.data() }));
        set({ loans: lList });
      });

      const unsubInvestments = onSnapshot(collection(db, "investments"), (snapshot) => {
        const iList: any[] = [];
        snapshot.forEach((doc) => iList.push({ id: doc.id, ...doc.data() }));
        set({ investments: iList });
      });

      const unsubWithdrawals = onSnapshot(collection(db, "withdrawal_requests"), (snapshot) => {
        const wList: any[] = [];
        snapshot.forEach((doc) => wList.push({ id: doc.id, ...doc.data() }));
        set({ withdrawalRequests: wList });
      });

      const unsubProfileRequests = onSnapshot(collection(db, "profile_change_requests"), (snapshot) => {
        const pList: any[] = [];
        snapshot.forEach((doc) => pList.push({ id: doc.id, ...doc.data() }));
        set({ profileChangeRequests: pList });
      });

      const unsubCajas = onSnapshot(collection(db, "cajas"), (snapshot) => {
        const cList: any[] = [];
        snapshot.forEach((doc) => cList.push({ id: doc.id, ...doc.data() }));
        set({ cajas: cList });
      });

      const unsubExpansions = onSnapshot(collection(db, "limit_expansions"), (snapshot) => {
        const eList: any[] = [];
        snapshot.forEach((doc) => eList.push({ id: doc.id, ...doc.data() }));
        set({ limitExpansions: eList });
      });

      const unsubReferrals = onSnapshot(collection(db, "referrals"), (snapshot) => {
        const rList: any[] = [];
        snapshot.forEach((doc) => rList.push({ id: doc.id, ...doc.data() }));
        set({ referrals: rList });
      });

      const unsubLogs = onSnapshot(collection(db, "financial_logs"), (snapshot) => {
        const lList: any[] = [];
        snapshot.forEach((doc) => lList.push({ id: doc.id, ...doc.data() }));
        set({ financialLogs: lList });
      });
      
      const unsubNotifications = onSnapshot(collection(db, "notifications"), (snapshot) => {
        const nList: any[] = [];
        snapshot.forEach((doc) => nList.push({ id: doc.id, ...doc.data() }));
        set({ notifications: nList });
      });

      adminUnsubscribes = [
        unsubSettings, unsubUsers, unsubBinaries, unsubLoans, unsubInvestments, 
        unsubWithdrawals, unsubProfileRequests, unsubCajas, unsubExpansions, 
        unsubReferrals, unsubLogs, unsubNotifications
      ];

      set({ isAdminDataLoading: false });

      return () => {
        adminUnsubscribes.forEach(unsub => unsub());
        adminUnsubscribes = [];
      };
    },

    initializeClientListeners: (uid: string) => {
      if (clientUnsubscribes.length > 0) {
        return () => {};
      }

      set({ isClientDataLoading: true });

      const unsubUser = onSnapshot(doc(db, 'users', uid), (snapshot) => {
        if (snapshot.exists()) {
          set({ currentUserProfile: { id: snapshot.id, ...snapshot.data() } });
        }
      });

      const unsubLoans = onSnapshot(query(collection(db, 'loans'), where('userId', '==', uid)), (snapshot) => {
        const loans: any[] = [];
        snapshot.forEach((doc) => loans.push({ id: doc.id, ...doc.data() }));
        set({ loans });
      });

      const unsubInvestments = onSnapshot(query(collection(db, 'investments'), where('userId', '==', uid)), (snapshot) => {
        const invs: any[] = [];
        snapshot.forEach((doc) => invs.push({ id: doc.id, ...doc.data() }));
        set({ investments: invs });
      });

      const unsubNotifs = onSnapshot(query(collection(db, 'notifications'), where('userId', '==', uid)), (snapshot) => {
        const notifs: any[] = [];
        snapshot.forEach((doc) => notifs.push({ id: doc.id, ...doc.data() }));
        set({ notifications: notifs });
      });
      
      const unsubExpansions = onSnapshot(query(collection(db, 'limit_expansions'), where('userId', '==', uid)), (snapshot) => {
        const exps: any[] = [];
        snapshot.forEach((doc) => exps.push({ id: doc.id, ...doc.data() }));
        set({ limitExpansions: exps });
      });

      const unsubProfileRequests = onSnapshot(query(collection(db, 'profile_change_requests'), where('userId', '==', uid)), (snapshot) => {
        const pReqs: any[] = [];
        snapshot.forEach((doc) => pReqs.push({ id: doc.id, ...doc.data() }));
        set({ profileChangeRequests: pReqs });
      });

      const unsubReferrals = onSnapshot(query(collection(db, 'referrals'), where('referrerId', '==', uid)), (snapshot) => {
        const refs: any[] = [];
        snapshot.forEach((doc) => refs.push({ id: doc.id, ...doc.data() }));
        set({ referrals: refs });
      });

      clientUnsubscribes = [
        unsubUser, unsubLoans, unsubInvestments, unsubNotifs,
        unsubExpansions, unsubProfileRequests, unsubReferrals
      ];

      set({ isClientDataLoading: false });

      return () => {
        clientUnsubscribes.forEach(unsub => unsub());
        clientUnsubscribes = [];
      };
    }
  };
});
