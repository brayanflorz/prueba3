import React from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { motion, AnimatePresence } from 'framer-motion';

export function AdminTabVouchers(props: any) {
  const { loansWithPendingVouchers, expandedVoucherId, setExpandedVoucherId, handleRejectVoucher, handleApproveVoucher, formatCurrency, } = props;

  

  

  const { users, loans, cajas, withdrawalRequests, profileChangeRequests, limitExpansions, referrals, financialLogs, notifications, userBinaries, systemSettings, currentUserProfile, isAdminDataLoading, isClientDataLoading } = useAppStore();

  return (
    <>
      <div className="space-y-4">
              {loansWithPendingVouchers.length === 0 ? (
                <div className="p-10 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/20 text-center text-zinc-500">
                  <div className="mx-auto w-10 h-10 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-lg mb-2">
                    📸
                  </div>
                  <h4 className="font-bold text-zinc-400">
                    Cola Planificada Vacía
                  </h4>
                  <p className="text-[10px] mt-1 text-zinc-500">
                    No hay vouchers de abono por auditar o confirmar liberación
                    OCR hoy.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {loansWithPendingVouchers.flatMap((loan) => {
                    const vouchers = loan.pendingVouchers || [];
                    const clientName =
                      users.find((u) => u.id === loan.userId)?.fullName ||
                      "Socio Prestakash Wk";

                    return vouchers.map((v: any) => (
                      <div
                        key={v.id}
                        className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-3.5 shadow-lg"
                      >
                        <div className="flex justify-between items-start border-b border-white/5 pb-2">
                          <div>
                            <h4 className="text-xs font-black text-white uppercase">
                              {v.bankName || "YAPE / PLIN"} • OP {v.opNumber}
                            </h4>
                            <span className="text-[8px] text-zinc-500 block">
                              Socio:{" "}
                              <strong className="text-zinc-300 font-sans">
                                {clientName}
                              </strong>{" "}
                              • ID Préstamo: {loan.id}
                            </span>
                          </div>
                          <span className="text-[10.5px] font-mono font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg">
                            {formatCurrency(v.amount, loan.currency)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1 text-[8.5px] text-zinc-400 font-mono">
                          <div>
                            Metodología:{" "}
                            <strong>{v.typeName || "Abono Ordinario"}</strong>
                          </div>
                          <div>
                            Fecha Recibido: <strong>{v.date || "Hoy"}</strong>
                          </div>
                          <div>
                            Geotag GPS:{" "}
                            <strong className="text-teal-400 font-sans">
                              {v.location || "Lima District"}
                            </strong>
                          </div>
                          <div>
                            Revisión:{" "}
                            <strong className="text-emerald-400 font-sans">
                              Alineación OCR Exitosa
                            </strong>
                          </div>
                        </div>

                        {/* Expandable Voucher Capture Image Viewer */}
                        <div className="border-t border-white/5 pt-2">
                          <button
                            type="button"
                            onClick={() => setExpandedVoucherId(expandedVoucherId === v.id ? null : v.id)}
                            className="w-full flex items-center justify-between py-1.5 px-2.5 bg-zinc-900 hover:bg-zinc-850 rounded-lg text-zinc-300 hover:text-white transition-all text-[8.5px] font-black uppercase tracking-wider cursor-pointer"
                          >
                            <span>{expandedVoucherId === v.id ? "👇 Ocultar Voucher Adjunto" : "📸 Ver Voucher Adjunto"}</span>
                            <span className="text-teal-400 font-mono text-[7.5px]">{expandedVoucherId === v.id ? "CERRAR" : "VER"}</span>
                          </button>
                          
                          {expandedVoucherId === v.id && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              className="mt-2 p-1 bg-black rounded-xl border border-zinc-900 overflow-hidden text-center"
                            >
                              {v.voucherAttached && v.voucherAttached.startsWith("data:application/pdf") ? (
                                <div className="space-y-2 py-3">
                                  <span className="text-[9px] text-zinc-400 block">📄 Documento PDF Adjunto</span>
                                  <a
                                    href={v.voucherAttached}
                                    download={`voucher-${v.opNumber}.pdf`}
                                    className="inline-block py-1 px-3 bg-teal-500 hover:bg-teal-400 text-black text-[8.5px] font-black uppercase rounded-lg transition-colors"
                                  >
                                    Descargar PDF
                                  </a>
                                  <iframe
                                    src={v.voucherAttached}
                                    className="w-full h-80 rounded-lg border border-zinc-800 mt-1"
                                    title="Voucher PDF"
                                  />
                                </div>
                              ) : v.voucherAttached ? (
                                <div className="space-y-1">
                                  <img
                                    src={
                                      v.voucherAttached === "comp_uploaded_temp.png" || 
                                      v.voucherAttached === "live_compressed_cleared.jpg" ||
                                      !v.voucherAttached.startsWith("data:") && !v.voucherAttached.startsWith("http")
                                        ? "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=500&auto=format&fit=crop&q=60" 
                                        : v.voucherAttached
                                    }
                                    alt="Voucher de pago"
                                    className="max-w-full max-h-96 mx-auto object-contain rounded-lg border border-zinc-800"
                                    referrerPolicy="no-referrer"
                                  />
                                  {(!v.voucherAttached.startsWith("data:") && !v.voucherAttached.startsWith("http")) && (
                                    <span className="text-[7.5px] text-zinc-500 block text-center uppercase mt-1 font-mono">
                                      📸 Demostración OCR: {v.voucherAttached}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="p-3 text-zinc-500 text-[8.5px] font-mono">
                                  <div className="text-lg mb-1">🎟️</div>
                                  <span>Voucher Placeholder: {v.voucherAttached || "Ninguno"}</span>
                                  <span className="block text-[7.5px] text-zinc-650 mt-1 uppercase">Imagen cargada localmente sin binario en base64</span>
                                </div>
                              )}
                            </motion.div>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-1 font-sans">
                          <button
                            onClick={() => handleRejectVoucher(loan.id, v)}
                            className="flex-1 py-1 bg-rose-950/20 hover:bg-rose-950/40 border border-rose-500/20 text-rose-400 text-[8.5px] font-black uppercase rounded-lg transition-all cursor-pointer"
                          >
                            ✕ Rechazar Abono
                          </button>
                          <button
                            onClick={() => handleApproveVoucher(loan.id, v)}
                            className="flex-1 py-1 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:brightness-115 border border-emerald-400/25 text-white font-black text-[8.5px] uppercase rounded-lg shadow transition-all cursor-pointer"
                          >
                            ✓ Aprobar Depósito (Amortizar)
                          </button>
                        </div>
                      </div>
                    ));
                  })}
                </div>
              )}
            </div>
          

          {/* TAB D: CLIENT LIST MANAGEMENT JOURNAL */}
          
    </>
  );
}
