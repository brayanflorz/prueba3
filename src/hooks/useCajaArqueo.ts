import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { doc, setDoc, updateDoc } from 'firebase/firestore';

export interface ArqueoParams {
  cajaId: string;
  cajaName: string;
  currency: string;
  expectedBalance: number;
  realBalance: number;
  notes: string;
}

export function useCajaArqueo() {
  const [isProcessing, setIsProcessing] = useState(false);

  const processArqueo = async (params: ArqueoParams) => {
    setIsProcessing(true);
    try {
      const { cajaId, cajaName, currency, expectedBalance, realBalance, notes } = params;
      const discrepancy = realBalance - expectedBalance;
      const arqueoId = `arq-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
      
      const timestamp = Date.now();
      const date = new Date().toLocaleDateString('es-PE') + ' ' + new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });

      // 1. Register event in caja_arqueos
      await setDoc(doc(db, 'caja_arqueos', arqueoId), {
        id: arqueoId,
        cajaId,
        cajaName,
        currency,
        expectedBalance,
        realBalance,
        discrepancy,
        notes: notes || 'Sin observaciones.',
        timestamp,
        date,
        auditorEmail: 'prestakashwk@gmail.com',
        auditorName: 'Administrador Principal WK'
      });

      // 2. Reset drawer / box to its physical / real balance
      await updateDoc(doc(db, 'cajas', cajaId), {
        balance: realBalance,
        realBalance: realBalance,
        updatedAt: new Date().toISOString()
      });

      // 3. Register transaction in caja_movimientos for the discrepancy adjustment if non-zero
      if (discrepancy !== 0) {
        const movId = `mov-arq-adj-${arqueoId}`;
        await setDoc(doc(db, 'caja_movimientos', movId), {
          id: movId,
          cajaId,
          cajaName,
          currency,
          type: discrepancy > 0 ? 'INGRESO' : 'EGRESO',
          amount: Math.abs(discrepancy),
          concept: 'Ajuste por Conciliación Física (Arqueo)',
          details: `Diferencia de arqueo física. Reportado: ${currency === 'SOL' ? 'S/. ' : '$ '}${realBalance.toFixed(2)} vs Esperado: ${currency === 'SOL' ? 'S/. ' : '$ '}${expectedBalance.toFixed(2)}. Notas: ${notes}`,
          timestamp,
          date
        });
      }

      return { success: true, discrepancy, arqueoId };
    } catch (error) {
      console.error('Error in useCajaArqueo:', error);
      throw error;
    } finally {
      setIsProcessing(false);
    }
  };

  return { processArqueo, isProcessing };
}
