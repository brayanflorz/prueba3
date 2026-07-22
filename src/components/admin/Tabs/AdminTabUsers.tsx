import { doc, updateDoc } from 'firebase/firestore';
import React, { useState } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { 
  Users, Activity, DollarSign, Wallet, Percent, Map, UserX, Key, UserCheck, Smartphone, 
  Building, MapPin, CheckCircle, Clock, AlertTriangle, AlertCircle, RefreshCw, X, Filter,
  Phone, Mail, FileText, Search, CreditCard, Play, Send, Archive, Trash2, Home, ArrowRight,
  TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, User, Shield, Info, FileSignature, Fingerprint
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend, Cell, PieChart, Pie } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';

export function AdminTabUsers(props: any) {
  const { RestructuredUsersTab, searchQuery, usersSubTab, setUsersSubTab, setSelectedProfileUser, setActiveProfileTab, setSelectedUserDoc, handleToggleBlockUser, handleDeleteUserDoc, handleApproveCompliance, handleRejectCompliance, profileChangeRequests, processedInstalments, cajaMovimientos, onAddNotification, investments, selectedCurrency, users, loans } = props;

  

  

  

  const formatMoney = (amount: number, currency: 'SOL'|'USD' = selectedCurrency) => {
    return `${currency === 'SOL' ? 'S/.' : '$'} ${amount.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  };

  return (
    <>
            <RestructuredUsersTab
              users={users}
              loans={loans}
              investments={investments}
              searchQuery={searchQuery}
              usersSubTab={usersSubTab}
              setUsersSubTab={setUsersSubTab}
              setSelectedProfileUser={setSelectedProfileUser}
              setActiveProfileTab={setActiveProfileTab}
              setSelectedUserDoc={setSelectedUserDoc}
              handleToggleBlockUser={handleToggleBlockUser}
              handleDeleteUserDoc={handleDeleteUserDoc}
              handleApproveCompliance={handleApproveCompliance}
              handleRejectCompliance={handleRejectCompliance}
              profileChangeRequests={profileChangeRequests}
            />
    </>
  );
}
