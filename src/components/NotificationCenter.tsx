/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, 
  X, 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  DollarSign, 
  Info, 
  Sparkles, 
  FileText, 
  Volume2, 
  VolumeX, 
  Trash2, 
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { NotificationItem, NotificationType } from '../types';

interface NotificationCenterProps {
  notifications: NotificationItem[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onClearAll: () => void;
  onAddNotification: (title: string, body: string, type: NotificationType) => void;
  activeToasts: NotificationItem[];
  onRemoveToast: (id: string) => void;
}

// Custom built-in programmatic Web Audio synthesizer to play chimes without requiring static file assets!
export const playNotificationChime = () => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    
    // Create nodes
    const oscMain = ctx.createOscillator();
    const oscAccent = ctx.createOscillator();
    const gainNode = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    
    // Waveforms
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    oscMain.frequency.exponentialRampToValueAtTime(880.00, ctx.currentTime + 0.08); // A5
    
    oscAccent.type = 'triangle';
    oscAccent.frequency.setValueAtTime(783.99, ctx.currentTime); // G5
    oscAccent.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.12); // D6
    
    // Clean low-pass filter
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2000, ctx.currentTime);
    
    // Envelope logic
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.04);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    
    // Connections
    oscMain.connect(filter);
    oscAccent.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    // Start/Stop
    oscMain.start(ctx.currentTime);
    oscAccent.start(ctx.currentTime + 0.015);
    
    oscMain.stop(ctx.currentTime + 0.65);
    oscAccent.stop(ctx.currentTime + 0.65);
  } catch (error) {
    console.log("AudioContext blocked or uninitialized. Requires user interaction gesture first.", error);
  }
};

export default function NotificationCenter({
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onClearAll,
  onAddNotification,
  activeToasts,
  onRemoveToast
}: NotificationCenterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const unreadCount = notifications.filter(n => !n.read).length;

  const handleTestTrigger = (type: NotificationType) => {
    let title = '';
    let body = '';
    
    switch (type) {
      case 'recibida':
        title = 'Solicitud Recibida / Prestakash Wk';
        body = 'Su postulación #20689 ha sido ingresada correctamente. Nuestro motor analítico iniciará el contraste biométrico en breve.';
        break;
      case 'revision':
        title = 'Solicitud en Revisión SBS';
        body = 'Se está contrastando su perfil crediticio y capacidad de amortización con centrales de riesgo nacionales de manera segura en tiempo real.';
        break;
      case 'aprobada':
        title = '🎉 ¡Felicidades! Solicitud Pre-Aprobada';
        body = 'Su evaluación con IA de Prestakash Wk ha resultado APTO con calificación de bajo riesgo. Su línea de crédito por hasta S/. 5,000 está lista.';
        break;
      case 'rechazada':
        title = '⚠️ Solicitud No Aprobada temporalmente';
        body = 'Cumpliendo con las directrices de crédito responsable, su solicitud ha sido cancelada por exceso de carga familiar o capacidad de pago comprometida.';
        break;
      case 'pago':
        title = '⏰ Recordatorio de Pago / Prestakash Wk';
        body = 'Estimado cliente, evite cargos por retraso de su préstamo activo. Recuerde pagar su cuota mensual en la fecha estipulada para preservar su récord.';
        break;
      default:
        title = 'Notificación de Seguridad';
        body = 'Mensaje del sistema de control e integridad de datos biométricos de Prestakash.';
    }

    onAddNotification(title, body, type);
    if (soundEnabled) {
      playNotificationChime();
    }
  };

  return (
    <>
      {/* 1. BELL ICON FLOATER WITH BADGE */}
      <div className="relative inline-block">
        <button
          id="toggle_notifications"
          onClick={() => {
            setIsOpen(!isOpen);
            // Play a soft sound if opening
            if (!isOpen && soundEnabled) playNotificationChime();
          }}
          className="relative p-2.5 bg-zinc-900 border border-white/5 rounded-xl hover:bg-zinc-800 transition-all cursor-pointer text-zinc-300 hover:text-white"
          title="Notificaciones de la Solicitud"
        >
          <MessageSquare className={`w-5 h-5 ${unreadCount > 0 ? 'animate-bounce' : ''}`} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-5 h-5 rounded-full bg-lime-400 font-mono text-[10px] font-bold text-black flex items-center justify-center px-1 shadow-md animate-pulse">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* 2. PUSH NOTIFICATION TOAST OVERLAY LIST */}
      <div className="fixed bottom-6 right-6 z-[9999] w-[calc(100%-3rem)] sm:max-w-md md:max-w-lg space-y-3 pointer-events-none">
        <AnimatePresence>
          {activeToasts.map((toast) => {
            const colors = getNotificationColors(toast.type);
            const Icon = getNotificationIcon(toast.type);
            return (
              <motion.div
                key={toast.id}
                id={`toast_item_${toast.id}`}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={{ left: 0.1, right: 0.8 }}
                onDragEnd={(event, info) => {
                  if (info.offset.x > 80) {
                    onRemoveToast(toast.id);
                  }
                }}
                initial={{ opacity: 0, y: 35, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 200, scale: 0.9 }}
                className="bg-black/95 backdrop-blur-xl border border-white/10 p-5 rounded-2xl shadow-2xl flex gap-4 pointer-events-auto relative overflow-hidden cursor-grab active:cursor-grabbing select-none"
              >
                {/* Visual strip */}
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${colors.stripe}`}></div>

                <div className={`p-2.5 rounded-xl shrink-0 h-fit ${colors.bg}`}>
                  <Icon className={`w-5 h-5 ${colors.text}`} />
                </div>

                <div className="flex-1 min-w-0 pr-6">
                  <span className="text-[10px] md:text-xs text-zinc-500 font-bold block uppercase tracking-wider mb-1">
                    Mensaje de Seguridad Push • Prestakash Wk
                  </span>
                  <h4 className="text-sm font-bold text-white leading-tight font-display">{toast.title}</h4>
                  <p className="text-xs md:text-sm text-zinc-400 mt-1.5 font-sans leading-relaxed">{toast.body}</p>
                </div>

                <button
                  onClick={() => onRemoveToast(toast.id)}
                  className="absolute top-3 right-3 text-zinc-500 hover:text-zinc-350 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* 3. SLIDEOUT PANEL DRAWER */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isOpen && (
            <>
              {/* Backdrop */}
              <div 
                className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[9999] cursor-pointer" 
                onClick={() => setIsOpen(false)}
              ></div>

              {/* Sidebar drawer Container */}
              <motion.div
                id="notification_drawer"
                initial={{ opacity: 0, x: '100%' }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                className="fixed top-0 right-0 bottom-0 w-full md:max-w-xl lg:max-w-2xl xl:max-w-3xl bg-zinc-950 border-l border-white/10 z-[9999] flex flex-col shadow-2xl font-sans"
              >
                {/* Drawer header */}
                <div className="p-6 border-b border-white/5 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg md:text-xl font-display font-black text-white flex items-center gap-2.5">
                      <MessageSquare className="w-5 h-5 text-lime-400" /> Buzón de Mensajes & Alertas
                    </h2>
                    <span className="text-xs text-zinc-500 uppercase tracking-widest font-semibold block mt-1">
                      Prestakash Wk
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSoundEnabled(!soundEnabled)}
                      className="p-2 rounded-xl bg-zinc-900 border border-white/5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                      title={soundEnabled ? "Silenciar" : "Activar Sonido"}
                    >
                      {soundEnabled ? <Volume2 className="w-5 h-5 text-lime-400" /> : <VolumeX className="w-5 h-5 text-zinc-500" />}
                    </button>
                    <button
                      onClick={() => setIsOpen(false)}
                      className="p-2 rounded-xl bg-zinc-900 border border-white/5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Utility action choices bar */}
                <div className="px-6 py-3.5 bg-zinc-950/80 border-b border-white/5 text-xs md:text-sm flex justify-between items-center text-zinc-400">
                  <span>Historial de Mensajería: {notifications.length} recibido(s)</span>
                  {notifications.length > 0 && (
                    <div className="flex gap-4">
                      <button onClick={onMarkAllAsRead} className="hover:text-lime-400 font-bold transition-colors">
                        Marcar todo leído
                      </button>
                      <span className="text-zinc-750">|</span>
                      <button onClick={onClearAll} className="hover:text-rose-400 font-bold transition-colors flex items-center gap-1.5">
                        <Trash2 className="w-4 h-4" /> Limpiar
                      </button>
                    </div>
                  )}
                </div>

                {/* Notification history logs */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-thin">
                  <AnimatePresence initial={false}>
                    {notifications.length === 0 ? (
                      <div className="h-64 flex flex-col items-center justify-center text-center p-8 text-zinc-550">
                        <MessageSquare className="w-12 h-12 text-zinc-700 mb-3.5" />
                        <p className="text-sm md:text-base font-semibold uppercase font-display text-zinc-400">Buzón de Mensajería Vacío</p>
                        <p className="text-xs md:text-sm text-zinc-555 mt-2 max-w-[280px] leading-relaxed">
                          Los disparos sobre el procesamiento de su DNI y sus cuotas por abonar aparecerán en este bloque seguro. Emplee los botones del simulador de arriba para experimentar de inmediato.
                        </p>
                      </div>
                    ) : (
                      notifications.map((notif) => {
                          const colors = getNotificationColors(notif.type);
                          const Icon = getNotificationIcon(notif.type);
                          return (
                            <motion.div
                              key={notif.id}
                              id={`notification_item_${notif.id}`}
                              initial={{ opacity: 0, y: -8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              className={`p-5 rounded-2xl border flex gap-4 text-left relative transition-all ${
                                notif.read 
                                  ? 'bg-zinc-900/30 border-white/5 opacity-75' 
                                  : 'bg-zinc-900 border-white/10 shadow-md ring-1 ring-teal-500/5'
                              }`}
                            >
                              <div className={`p-2.5 rounded-xl shrink-0 h-fit ${colors.bg}`}>
                                <Icon className={`w-5 h-5 ${colors.text}`} />
                              </div>

                              <div className="flex-1 min-w-0 font-sans">
                                <div className="flex justify-between items-start mb-1">
                                  <span className="text-[11px] md:text-xs text-zinc-500 font-mono font-bold">
                                    {notif.timestamp}
                                  </span>
                                  {!notif.read && (
                                    <button 
                                      onClick={() => onMarkAsRead(notif.id)}
                                      className="text-[10px] md:text-xs font-bold text-lime-400 bg-lime-500/10 border border-lime-500/20 px-2 py-0.5 rounded-lg"
                                    >
                                      marcar leído
                                    </button>
                                  )}
                                </div>
                                <h4 className="text-sm md:text-base font-bold text-white font-display leading-snug">{notif.title}</h4>
                                <p className="text-xs md:text-sm text-zinc-400 mt-1.5 leading-relaxed">{notif.body}</p>
                              </div>
                            </motion.div>
                          );
                        })
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Security info stamp */}
                  <div id="drawer_footer" className="p-5 border-t border-white/5 bg-zinc-900/20 text-xs text-zinc-500 font-sans text-center leading-normal">
                    Prestakash Wk emplea cifrado AES-256 en la transmisión y simulación de notificaciones push gubernamentales.
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

// Utility styling loaders based on types
function getNotificationColors(type: NotificationType) {
  switch (type) {
    case 'recibida':
      return {
        bg: 'bg-blue-500/10 border-blue-500/20',
        text: 'text-blue-400',
        stripe: 'bg-blue-500'
      };
    case 'revision':
      return {
        bg: 'bg-amber-500/10 border-amber-500/20',
        text: 'text-amber-400',
        stripe: 'bg-amber-500'
      };
    case 'aprobada':
      return {
        bg: 'bg-lime-500/10 border-lime-500/20',
        text: 'text-lime-400',
        stripe: 'bg-lime-400'
      };
    case 'rechazada':
      return {
        bg: 'bg-rose-500/10 border-rose-500/20',
        text: 'text-rose-400',
        stripe: 'bg-rose-550 bg-rose-550'
      };
    case 'pago':
      return {
        bg: 'bg-yellow-500/10 border-yellow-500/20',
        text: 'text-yellow-500',
        stripe: 'bg-yellow-500'
      };
    default:
      return {
        bg: 'bg-zinc-800 border-zinc-700',
        text: 'text-zinc-300',
        stripe: 'bg-zinc-500'
      };
  }
}

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case 'recibida': return FileText;
    case 'revision': return Clock;
    case 'aprobada': return CheckCircle;
    case 'rechazada': return AlertTriangle;
    case 'pago': return DollarSign;
    default: return Info;
  }
}
