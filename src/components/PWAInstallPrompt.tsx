import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Download, X, Share, PlusSquare } from 'lucide-react';

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);

    // If it's iOS and not running standalone (already installed), show iOS prompt
    if (isIosDevice) {
      const isStandalone = ('standalone' in window.navigator) && (window.navigator as any).standalone;
      if (!isStandalone) {
        // Show after a small delay so it doesn't interrupt immediate rendering
        setTimeout(() => setShowPrompt(true), 3000);
      }
    }

    // For Android / Desktop Chrome PWA standard event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Check if app was installed to hide prompt
    window.addEventListener('appinstalled', () => {
      setShowPrompt(false);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowPrompt(false);
    }
    setDeferredPrompt(null);
  };

  if (!showPrompt) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="fixed bottom-4 left-4 right-4 z-[9999] bg-zinc-900 border border-teal-500/30 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="p-4 flex items-start gap-4">
          <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-emerald-700 rounded-xl flex items-center justify-center shrink-0">
            <span className="text-white font-black text-xl tracking-tighter">WK</span>
          </div>
          
          <div className="flex-1">
            <h3 className="text-white font-bold text-sm">Instala Prestakash WK</h3>
            
            {isIOS ? (
              <div className="mt-1 text-zinc-400 text-xs leading-relaxed">
                Para instalar en iPhone, toca el ícono de <Share className="inline w-3 h-3 mx-0.5" /> y luego selecciona <strong>"Agregar a Inicio"</strong> <PlusSquare className="inline w-3 h-3 mx-0.5" />
              </div>
            ) : (
              <div className="mt-1 text-zinc-400 text-xs leading-relaxed">
                Añade la aplicación a tu pantalla de inicio para acceso rápido y experiencia nativa.
              </div>
            )}
            
            {!isIOS && (
              <button
                onClick={handleInstallClick}
                className="mt-3 w-full py-2 bg-teal-500 hover:bg-teal-400 text-zinc-950 font-bold rounded-lg text-sm transition flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                Instalar Aplicación
              </button>
            )}
          </div>
          
          <button 
            onClick={() => setShowPrompt(false)}
            className="text-zinc-500 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
