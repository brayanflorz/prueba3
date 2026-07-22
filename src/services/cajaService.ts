import React from "react";
import { db } from '../lib/firebase';
import { collection, doc, getDoc, getDocs, query, where, updateDoc, setDoc } from 'firebase/firestore';

export interface Caja {
  id: string;
  name: string;
  currency: 'SOL' | 'USD';
  balance: number;
  realBalance?: number;
  status: string;
}

export interface CajaMovimiento {
  id: string;
  cajaId: string;
  cajaName: string;
  currency: string;
  type: 'INGRESO' | 'EGRESO' | 'TRANSFERENCIA' | 'GASTO';
  amount: number;
  concept: string;
  details?: string;
  timestamp: number;
}

/** Fetch a caja by its ID */
export async function getCajaById(cajaId: string): Promise<Caja | null> {
  const docSnap = await getDoc(doc(db, 'cajas', cajaId));
  if (!docSnap.exists()) return null;
  return { id: docSnap.id, ...(docSnap.data() as Omit<Caja, 'id'>) };
}

/** Fetch movements for a specific caja */
export async function getMovementsByCajaId(cajaId: string): Promise<CajaMovimiento[]> {
  const q = query(collection(db, 'caja_movimientos'), where('cajaId', '==', cajaId));
  const snap = await getDocs(q);
  const list: CajaMovimiento[] = [];
  snap.forEach(d => list.push({ id: d.id, ...(d.data() as Omit<CajaMovimiento, 'id'>) }));
  list.sort((a, b) => b.timestamp - a.timestamp);
  return list;
}

/** Transfer amount from source caja to destination caja */
export async function transferBetweenCajas(
  sourceCaja: Caja,
  targetCajaId: string,
  amount: number,
  concept: string,
  details?: string
) {
  if (amount <= 0) throw new Error('Monto debe ser positivo');
  if (sourceCaja.balance < amount) throw new Error('Saldo insuficiente en la caja origen');

  const targetCajaSnap = await getDoc(doc(db, 'cajas', targetCajaId));
  if (!targetCajaSnap.exists()) throw new Error('Caja destino no encontrada');
  const targetCaja = { id: targetCajaSnap.id, ...(targetCajaSnap.data() as Omit<Caja, 'id'>) };

  // Update balances
  await updateDoc(doc(db, 'cajas', sourceCaja.id), {
    balance: sourceCaja.balance - amount,
    realBalance: sourceCaja.realBalance ? sourceCaja.realBalance - amount : sourceCaja.balance - amount,
    updatedAt: new Date().toISOString()
  });

  await updateDoc(doc(db, 'cajas', targetCaja.id), {
    balance: (targetCaja.balance || 0) + amount,
    realBalance: targetCaja.realBalance ? targetCaja.realBalance + amount : (targetCaja.balance || 0) + amount,
    updatedAt: new Date().toISOString()
  });

  const ts = Date.now();
  const movIdOut = `mov-transfer-out-${ts}-${Math.floor(Math.random() * 9000)}`;
  const movIdIn = `mov-transfer-in-${ts}-${Math.floor(Math.random() * 9000)}`;

  // Record outgoing movement
  await setDoc(doc(db, 'caja_movimientos', movIdOut), {
    id: movIdOut,
    cajaId: sourceCaja.id,
    cajaName: sourceCaja.name,
    currency: sourceCaja.currency,
    type: 'EGRESO',
    amount,
    concept: `Transferencia saliente: ${concept}`,
    details,
    timestamp: ts
  });

  // Record incoming movement
  await setDoc(doc(db, 'caja_movimientos', movIdIn), {
    id: movIdIn,
    cajaId: targetCaja.id,
    cajaName: targetCaja.name,
    currency: targetCaja.currency,
    type: 'INGRESO',
    amount,
    concept: `Transferencia entrante: ${concept}`,
    details,
    timestamp: ts
  });
}

/** Register an expense (egreso) for a caja */
export async function registerExpense(
  caja: Caja,
  amount: number,
  concept: string,
  details?: string
) {
  if (amount <= 0) throw new Error('Monto debe ser positivo');
  if (caja.balance < amount) throw new Error('Saldo insuficiente para el gasto');

  await updateDoc(doc(db, 'cajas', caja.id), {
    balance: caja.balance - amount,
    realBalance: caja.realBalance ? caja.realBalance - amount : caja.balance - amount,
    updatedAt: new Date().toISOString()
  });

  const ts = Date.now();
  const movId = `mov-gasto-${ts}-${Math.floor(Math.random() * 9000)}`;
  await setDoc(doc(db, 'caja_movimientos', movId), {
    id: movId,
    cajaId: caja.id,
    cajaName: caja.name,
    currency: caja.currency,
    type: 'EGRESO',
    amount,
    concept: concept || 'Gasto',
    details,
    timestamp: ts
  });
}
