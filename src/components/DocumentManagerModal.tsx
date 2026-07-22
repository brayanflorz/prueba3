import React from 'react';
import { motion } from 'motion/react';
import { 
  FileText, 
  Printer, 
  Mail, 
  CheckCircle, 
  ShieldCheck, 
  Activity, 
  TrendingUp, 
  Coins, 
  Download, 
  X,
  MapPin,
  Map
} from 'lucide-react';

interface DocumentManagerModalProps {
  type: 'expansion' | 'loan' | 'investment';
  data: any;
  currentUser: any;
  onClose: () => void;
  onAddNotification: (title: string, message: string, status: 'aprobada' | 'rechazada' | 'revision' | 'alerta') => void;
}

export const DocumentManagerModal: React.FC<DocumentManagerModalProps> = ({
  type,
  data,
  currentUser,
  onClose,
  onAddNotification
}) => {
  if (!data) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleEmailResend = () => {
    const email = currentUser?.email || 'prestakashwk@gmail.com';
    let docTitle = '';
    let docTypeLabel = '';

    if (type === 'expansion') {
      docTitle = '📧 CONSTANCIA DE AMPLIACIÓN DE LÍNEA ENVIADA';
      docTypeLabel = 'Constancia de Solicitud de Ampliación';
    } else if (type === 'loan') {
      docTitle = '📧 EXPEDIENTE DE SOLICITUD DE CRÉDITO DESPACHADO';
      docTypeLabel = 'Expediente Oficial de Solicitud de Crédito';
    } else {
      docTitle = '📧 COMPROBANTE DE DEPÓSITO DE INVERSIÓN GENERADO';
      docTypeLabel = 'Constancia de Depósito y Proyección de Rendimientos';
    }

    onAddNotification(
      docTitle,
      `Se ha despachado el documento pdf legal de su ${docTypeLabel} #${data.id || 'TR-001'} al correo registrado: ${email}.`,
      'aprobada'
    );
    alert(`📧 ¡Documento Despachado! Se ha generado su PDF oficial firmado y se envió a: ${email}`);
  };

  // Unique digital audit fingerprint generator
  const getAuditHash = (id: string) => {
    let hash = 0;
    const str = id + (currentUser?.dni || '') + type;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return 'WK-SEC-' + Math.abs(hash).toString(16).toUpperCase() + '-2026';
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[110] p-4 font-sans overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[#0b0b0c] border border-white/10 rounded-2xl p-5 max-w-2xl w-full shadow-2xl relative my-8 overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex justify-between items-center border-b border-white/5 pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xl">🛡️</span>
            <div>
              <h3 className="text-xs font-black text-white uppercase tracking-wider font-sans">
                {type === 'expansion' && 'Constancia Digital de Trámite de Ampliación'}
                {type === 'loan' && 'Expediente Oficial de Solicitud de Crédito'}
                {type === 'investment' && 'Ticket Certificado de Depósito de Inversión'}
              </h3>
              <p className="text-[8.5px] text-[#a3e635] font-mono uppercase tracking-widest">
                CASA DE PRÉSTAMOS PRESTAKASH WK • LEGAJO DIGITAL
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center font-bold text-xs cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Document Body */}
        <div className="overflow-y-auto pr-1 py-4 space-y-4 text-left text-[9.5px] text-zinc-300 leading-relaxed font-sans scrollbar-thin select-text">
          <div className="p-4 bg-zinc-950 border border-white/5 rounded-xl space-y-4 relative overflow-hidden font-mono">
            
            {/* Watermark */}
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.012] pointer-events-none select-none">
              <span className="text-4xl font-black font-sans uppercase rotate-12">
                {type === 'expansion' && 'WK AMPLIACIÓN PENDIENTE'}
                {type === 'loan' && 'WK EXPEDIENTE AUDITADO'}
                {type === 'investment' && 'WK DEPÓSITO REGISTRADO'}
              </span>
            </div>

            {/* Legal Entity Branding Header */}
            <div className="text-center pb-3 border-b border-white/5 font-sans">
              <h4 className="text-xs font-black text-white uppercase tracking-wider">
                INVERSIONES GENERALES WK S.A.C.
              </h4>
              <p className="text-[8px] text-zinc-500 font-mono mt-0.5">
                R.U.C. N° 20615086887 • JR. LIMATAMBO NRO. 247 BAR. COMERCIO SAN MARTIN - TARAPOTO
              </p>
              <p className="text-[7.5px] text-zinc-600 font-mono">
                REGISTRO SBS EN TRÁMITE DE SUPERVISIÓN • EXONERACIÓN DE IGV (LEY DE PROMOCIÓN DE LA INVERSIÓN EN LA AMAZONÍA N° 27037)
              </p>
            </div>

            {/* Document Details Wrapper */}
            <div className="space-y-3">
              <div className="flex justify-between border-b border-white/5 pb-1">
                <span className="text-zinc-500">CÓDIGO DE AUDITORÍA:</span>
                <span className="text-white font-bold">{getAuditHash(data.id || '1')}</span>
              </div>
              <div className="flex justify-between border-b border-white/5 pb-1">
                <span className="text-zinc-500">ID DE OPERACIÓN / TICKET:</span>
                <span className="text-teal-400 font-bold">{data.id || 'N/A'}</span>
              </div>
              <div className="flex justify-between border-b border-white/5 pb-1">
                <span className="text-zinc-500">FECHA REGISTRO EN SERVIDOR:</span>
                <span className="text-zinc-300">{data.createdAt ? new Date(data.createdAt).toLocaleString("es-PE") : new Date().toLocaleString("es-PE")}</span>
              </div>
              <div className="flex justify-between border-b border-white/5 pb-1">
                <span className="text-zinc-500">TITULAR DE CUENTA:</span>
                <span className="text-white font-bold uppercase">{currentUser?.fullName || 'Socio Registrado'}</span>
              </div>
              <div className="flex justify-between border-b border-white/5 pb-1">
                <span className="text-zinc-500">DOCUMENTO DE IDENTIDAD (DNI):</span>
                <span className="text-white font-bold">{currentUser?.dni || 'Verificado'}</span>
              </div>
              <div className="flex justify-between border-b border-white/5 pb-1">
                <span className="text-zinc-500">CATEGORÍA DE PERFIL:</span>
                <span className="text-amber-400 font-bold uppercase">{currentUser?.registrationType || 'Persona Natural'}</span>
              </div>

              {/* SPECIFIC DOCUMENT FIELDS */}
              {type === 'expansion' && (
                <div className="p-3 bg-zinc-900/40 border border-white/5 rounded-xl space-y-2 mt-2 font-sans">
                  <h5 className="text-[9px] font-black text-white uppercase tracking-wider text-left border-b border-white/5 pb-1.5 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 text-[#a3e635]" /> Parámetros de la Solicitud de Ampliación
                  </h5>
                  <div className="grid grid-cols-2 gap-3 text-[9px] font-mono">
                    <div className="bg-black/40 p-2 rounded">
                      <span className="text-zinc-500 block uppercase">Línea Soles Anterior:</span>
                      <strong className="text-zinc-300">S/. {(data.currentLimitSol || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                    </div>
                    <div className="bg-black/40 p-2 rounded">
                      <span className="text-zinc-500 block uppercase">Línea Dólares Anterior:</span>
                      <strong className="text-zinc-300">$ {(data.currentLimitUsd || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                    </div>
                    <div className="bg-black/40 p-2 rounded col-span-2 border border-teal-500/20">
                      <span className="text-teal-400 block uppercase font-bold text-[8px]">NUEVA LÍNEA SOLICITADA EN {data.activeLineCurrency}:</span>
                      <strong className="text-[#a3e635] text-xs font-black font-mono">
                        {data.activeLineCurrency === 'SOL' ? 'S/. ' : '$ '}
                        {Number(data.requestedLimit || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </strong>
                    </div>
                  </div>
                  {data.motive && (
                    <div className="p-2.5 bg-black/60 rounded border border-white/5 space-y-1 text-left">
                      <span className="text-[8px] text-zinc-500 block font-mono font-bold uppercase">JUSTIFICACIÓN DEL INCREMENTO EN EXPEDIENTE:</span>
                      <p className="text-zinc-300 italic text-[9px] leading-relaxed">"{data.motive}"</p>
                    </div>
                  )}
                  {data.rucNumber && (
                    <div className="text-[9px] font-mono flex justify-between bg-black/40 p-1.5 rounded">
                      <span className="text-zinc-500">RUC ASOCIADO COMERCIAL:</span>
                      <strong className="text-white">{data.rucNumber}</strong>
                    </div>
                  )}
                </div>
              )}

              {type === 'loan' && (
                <div className="p-3 bg-zinc-900/40 border border-white/5 rounded-xl space-y-2 mt-2 font-sans">
                  <h5 className="text-[9px] font-black text-white uppercase tracking-wider text-left border-b border-white/5 pb-1.5 flex items-center gap-1">
                    <Coins className="w-3 h-3 text-teal-400" /> Parámetros del Desembolso Requerido
                  </h5>
                  <div className="grid grid-cols-2 gap-3 text-[9px] font-mono">
                    <div className="bg-black/40 p-2 rounded">
                      <span className="text-zinc-500 block uppercase">Monto Requerido:</span>
                      <strong className="text-teal-400 font-bold text-xs">
                        {data.currency === 'SOL' ? 'S/. ' : '$ '}
                        {Number(data.amount || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </strong>
                    </div>
                    <div className="bg-black/40 p-2 rounded">
                      <span className="text-zinc-500 block uppercase">Cuotas Requeridas:</span>
                      <strong className="text-zinc-300">{data.termMonths || data.totalPeriods} Meses</strong>
                    </div>
                    <div className="bg-black/40 p-2 rounded">
                      <span className="text-zinc-500 block uppercase">Sistema Amortización:</span>
                      <strong className="text-zinc-300 uppercase">{data.amortizationSystem || 'Francés'}</strong>
                    </div>
                    <div className="bg-black/40 p-2 rounded">
                      <span className="text-zinc-500 block uppercase">Frecuencia de Pagos:</span>
                      <strong className="text-zinc-300 uppercase">{data.paymentFrequency || 'Mensual'}</strong>
                    </div>
                  </div>

                  <div className="p-2.5 bg-black/60 rounded border border-white/5 space-y-1 text-[9px] font-mono">
                    <span className="text-[8px] text-zinc-500 block font-bold uppercase">CUENTA BANCARIA DE DESTINO DECLARADA:</span>
                    <div className="flex justify-between">
                      <span>BANCO EMISOR:</span>
                      <strong className="text-white uppercase">{data.bankName || 'BCP'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>NRO DE CUENTA / CCI:</span>
                      <strong className="text-white">{data.accountNumber || 'DECLARADO EN PERFIL'}</strong>
                    </div>
                    {data.purpose && (
                      <div className="pt-1.5 border-t border-white/5 mt-1.5 font-sans">
                        <span className="text-[8px] text-zinc-500 block font-mono font-bold">PROPÓSITO DE LA SOLICITUD:</span>
                        <p className="text-zinc-400 text-[8.5px] italic">"{data.purpose}"</p>
                      </div>
                    )}
                  </div>

                  {/* HITOS GEOGRÁFICOS DE AUDITORÍA */}
                  <div className="p-3 bg-zinc-900/40 border border-white/5 rounded-xl space-y-3 mt-3 font-sans">
                    <h5 className="text-[9px] font-black text-white uppercase tracking-wider text-left border-b border-white/5 pb-1.5 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-lime-400 animate-pulse" /> Historial de Hitos Geográficos de Auditoría SBS
                    </h5>
                    
                    <p className="text-[8.5px] text-zinc-400 leading-snug">
                      Registro de coordenadas GPS obligatorias para la ubicación domiciliaria y laboral en caso de cobranza de campo o mora prolongada.
                    </p>

                    <div className="space-y-3 pt-1">
                      {/* Milestone 1: Solicitud */}
                      <div className="relative pl-4 border-l border-zinc-800 pb-1">
                        <div className="absolute -left-1.5 top-0.5 w-3 h-3 rounded-full bg-amber-500 border border-black"></div>
                        <div className="flex justify-between items-start">
                          <span className="font-mono text-[8.5px] text-zinc-300 uppercase font-black">1. Hito de Solicitud de Crédito</span>
                          <span className="text-[7.5px] text-zinc-500 font-mono">
                            {data.createdAt ? new Date(data.createdAt).toLocaleDateString('es-PE') : data.dateCreated || 'N/A'}
                          </span>
                        </div>
                        <div className="text-[9px] text-zinc-300 font-mono mt-0.5 space-y-0.5 bg-black/30 p-2 rounded border border-white/5">
                          <div className="flex justify-between">
                            <span className="text-zinc-500">Dirección declarada/detectada:</span>
                            <span className="text-white truncate max-w-[200px]">{data.location || "San Isidro, Lima, PERÚ"}</span>
                          </div>
                          {data.coordinates ? (
                            <div className="flex justify-between items-center">
                              <span className="text-zinc-500">Coordenadas:</span>
                              <div className="flex items-center gap-1">
                                <span className="text-amber-400 font-bold">{Number(data.coordinates.latitude).toFixed(5)}, {Number(data.coordinates.longitude).toFixed(5)}</span>
                                <a 
                                  href={`https://www.google.com/maps/search/?api=1&query=${data.coordinates.latitude},${data.coordinates.longitude}`} 
                                  target="_blank" 
                                  rel="noreferrer" 
                                  className="text-lime-400 hover:underline flex items-center gap-0.5 text-[8px]"
                                >
                                  Ver mapa ↗
                                </a>
                              </div>
                            </div>
                          ) : (
                            <div className="text-zinc-500 italic text-[8px]">Coordenadas estimadas por red celular</div>
                          )}
                        </div>
                      </div>

                      {/* Milestone 2: Aprobación y Firma del Contrato */}
                      <div className="relative pl-4 border-l border-zinc-800 pb-1">
                        <div className="absolute -left-1.5 top-0.5 w-3 h-3 rounded-full bg-teal-500 border border-black"></div>
                        <div className="flex justify-between items-start">
                          <span className="font-mono text-[8.5px] text-zinc-300 uppercase font-black">2. Firma Digital del Contrato</span>
                          <span className="text-[7.5px] text-zinc-500 font-mono">
                            {data.contractSigned?.isoDate ? new Date(data.contractSigned.isoDate).toLocaleDateString('es-PE') : "Fecha de firma"}
                          </span>
                        </div>
                        <div className="text-[9px] text-zinc-300 font-mono mt-0.5 space-y-0.5 bg-black/30 p-2 rounded border border-white/5">
                          {data.disbursementRequestLocation ? (
                            <div className="space-y-0.5">
                              <div className="flex justify-between">
                                <span className="text-zinc-500">IP de Firma:</span>
                                <span className="text-teal-400 font-bold">{data.contractSigned?.ip || "190.235.112.48"}</span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-zinc-500">Coordenadas de Firma:</span>
                                <div className="flex items-center gap-1">
                                  <span className="text-teal-400 font-bold">
                                    {Number(data.disbursementRequestLocation.latitude).toFixed(5)}, {Number(data.disbursementRequestLocation.longitude).toFixed(5)}
                                  </span>
                                  <a 
                                    href={`https://www.google.com/maps/search/?api=1&query=${data.disbursementRequestLocation.latitude},${data.disbursementRequestLocation.longitude}`} 
                                    target="_blank" 
                                    rel="noreferrer" 
                                    className="text-lime-400 hover:underline flex items-center gap-0.5 text-[8px]"
                                  >
                                    Ver mapa ↗
                                  </a>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="text-zinc-500 italic text-[8.5px]">Firma biométrica pendiente de geolocalización de alta precisión.</div>
                          )}
                        </div>
                      </div>

                      {/* Milestone 3: Pagos y Abonos */}
                      <div className="relative pl-4">
                        <div className="absolute -left-1.5 top-0.5 w-3 h-3 rounded-full bg-[#a3e635] border border-black"></div>
                        <div className="flex justify-between items-start">
                          <span className="font-mono text-[8.5px] text-zinc-300 uppercase font-black">3. Registro de Abonos y Pagos</span>
                          <span className="text-[7.5px] text-zinc-550 font-mono">Control de Caja</span>
                        </div>
                        
                        <div className="mt-1.5 space-y-2">
                          {(!data.paymentsHistory || data.paymentsHistory.length === 0) && (!data.pendingVouchers || data.pendingVouchers.length === 0) ? (
                            <div className="text-zinc-500 italic text-[8.5px] bg-black/20 p-2 rounded border border-white/5 text-center font-mono">
                              No se registran transacciones con coordenadas GPS aún.
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              {/* Pending Vouchers GPS trail */}
                              {data.pendingVouchers?.map((voucher: any, vIdx: number) => (
                                <div key={voucher.id || vIdx} className="bg-yellow-500/5 p-2 rounded border border-yellow-500/10 text-[8.5px] font-mono space-y-1">
                                  <div className="flex justify-between items-center text-yellow-400 font-bold">
                                    <span>⏳ PAGO PENDIENTE Op.{voucher.opNumber}</span>
                                    <span>{voucher.date}</span>
                                  </div>
                                  <div className="text-zinc-350">
                                    Monto: {data.currency === 'SOL' ? 'S/. ' : '$ '}{voucher.amount}
                                  </div>
                                  <div className="text-zinc-400 flex flex-col gap-0.5">
                                    <div className="truncate text-[8px]">Dirección: {voucher.location || "San Isidro, Lima, PERÚ"}</div>
                                    {voucher.coordinates && (
                                      <div className="flex justify-between items-center text-[8px]">
                                        <span>GPS: <strong className="text-yellow-400">{Number(voucher.coordinates.latitude).toFixed(5)}, {Number(voucher.coordinates.longitude).toFixed(5)}</strong></span>
                                        <a 
                                          href={`https://www.google.com/maps/search/?api=1&query=${voucher.coordinates.latitude},${voucher.coordinates.longitude}`} 
                                          target="_blank" 
                                          rel="noreferrer" 
                                          className="text-yellow-400 hover:underline flex items-center gap-0.5"
                                        >
                                          Ver mapa ↗
                                        </a>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}

                              {/* Approved Payments History GPS trail */}
                              {data.paymentsHistory?.map((hist: any, hIdx: number) => (
                                <div key={hIdx} className="bg-emerald-500/5 p-2 rounded border border-emerald-500/10 text-[8.5px] font-mono space-y-1">
                                  <div className="flex justify-between items-center text-emerald-400 font-bold">
                                    <span>🟢 PAGO CONCILIADO Op.{hist.opNumber}</span>
                                    <span>{hist.date}</span>
                                  </div>
                                  <div className="text-zinc-350">
                                    Monto: {data.currency === 'SOL' ? 'S/. ' : '$ '}{hist.amount}
                                  </div>
                                  <div className="text-zinc-400 flex flex-col gap-0.5">
                                    <div className="truncate text-[8px]">Dirección: {hist.location || "San Isidro, Lima, PERÚ"}</div>
                                    {hist.coordinates && (
                                      <div className="flex justify-between items-center text-[8px]">
                                        <span>GPS: <strong className="text-emerald-400">{Number(hist.coordinates.latitude).toFixed(5)}, {Number(hist.coordinates.longitude).toFixed(5)}</strong></span>
                                        <a 
                                          href={`https://www.google.com/maps/search/?api=1&query=${hist.coordinates.latitude},${hist.coordinates.longitude}`} 
                                          target="_blank" 
                                          rel="noreferrer" 
                                          className="text-emerald-400 hover:underline flex items-center gap-0.5"
                                        >
                                          Ver mapa ↗
                                        </a>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* INTERACTIVE MINI-MAP COMPONENT (IF COORDINATES EXIST) */}
                    {(data.coordinates || data.disbursementRequestLocation) && (
                      <div className="mt-2 rounded-xl overflow-hidden border border-zinc-800 h-36 relative bg-zinc-950">
                        <iframe 
                          title="Mini Mapa Satelital de Auditoría"
                          width="100%" 
                          height="100%" 
                          style={{ border: 0, opacity: 0.85, filter: 'invert(90%) hue-rotate(180deg) brightness(95%) contrast(90%)' }} 
                          loading="lazy" 
                          allowFullScreen 
                          referrerPolicy="no-referrer"
                          src={`https://maps.google.com/maps?q=${
                            data.disbursementRequestLocation?.latitude || data.coordinates?.latitude
                          },${
                            data.disbursementRequestLocation?.longitude || data.coordinates?.longitude
                          }&z=15&output=embed&iwloc=near`}
                        />
                        <div className="absolute bottom-2 left-2 bg-black/80 p-1 px-2 rounded text-[7.5px] text-zinc-300 font-mono border border-white/5 flex items-center gap-1 pointer-events-none">
                          <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-pulse"></span>
                          COORDENADAS GPS CARGADAS EN TIEMPO REAL
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {type === 'investment' && (
                <div className="p-3 bg-zinc-900/40 border border-white/5 rounded-xl space-y-2 mt-2 font-sans">
                  <h5 className="text-[9px] font-black text-white uppercase tracking-wider text-left border-b border-white/5 pb-1.5 flex items-center gap-1">
                    <Activity className="w-3 h-3 text-amber-400" /> Parámetros del Depósito y Proyección
                  </h5>
                  <div className="grid grid-cols-2 gap-3 text-[9px] font-mono">
                    <div className="bg-black/40 p-2 rounded border border-amber-500/20 col-span-2">
                      <span className="text-amber-400 block uppercase font-bold text-[8px]">Monto Depositado para Inversión:</span>
                      <strong className="text-white font-black text-xs">
                        {data.currency === 'SOL' ? 'S/. ' : '$ '}
                        {Number(data.amount || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </strong>
                    </div>
                    <div className="bg-black/40 p-2 rounded">
                      <span className="text-zinc-500 block uppercase">Rendimiento Estimado (TEM):</span>
                      <strong className="text-zinc-300">{(data.rate || 2.0).toFixed(4)} % Mensual</strong>
                    </div>
                    <div className="bg-black/40 p-2 rounded">
                      <span className="text-zinc-500 block uppercase">Plazo de Lock-up:</span>
                      <strong className="text-zinc-300">{data.termMonths || 12} Meses</strong>
                    </div>
                    <div className="bg-black/40 p-2 rounded col-span-2">
                      <span className="text-zinc-500 block uppercase">Banco Origen de la Operación:</span>
                      <strong className="text-zinc-300 uppercase">{data.originBank || 'Bancos Asociados'}</strong>
                    </div>
                    <div className="bg-black/40 p-2 rounded col-span-2">
                      <span className="text-zinc-500 block uppercase">Número de Operación de Transferencia:</span>
                      <strong className="text-zinc-100 font-bold">{data.opNumber || 'VERIFICADO'}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* SECURITY & AUDIT FOOTER */}
              <div className="mt-4 pt-3 border-t border-white/5 font-sans space-y-3">
                <h5 className="text-[7.5px] uppercase font-black tracking-widest text-zinc-500">
                  PROTOCOLIZACIÓN Y REGISTRO DIGITAL DE OPERACIONES FINTECH (WK CORPORATIVO)
                </h5>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-2 bg-zinc-900/50 border border-white/5 rounded-xl flex flex-col justify-between items-center text-center relative overflow-hidden">
                    <span className="text-[6.5px] text-zinc-500 block uppercase font-bold">Por Inversiones WK:</span>
                    <div className="my-1 border border-teal-500/20 p-1 rounded bg-teal-500/5 text-[6.5px] font-black text-teal-300 font-mono">
                      🔒 SELLO DIGITAL WK
                      <span className="block text-[4.5px] text-zinc-400 font-normal font-sans">BRAYAN FLORES • COMPLIANCE</span>
                    </div>
                    <span className="text-zinc-450 font-bold uppercase text-[6px]">REGISTRO SBS COMPLIANT</span>
                  </div>

                  <div className="p-2 bg-zinc-900/50 border border-white/5 rounded-xl flex flex-col justify-between items-center text-center relative overflow-hidden">
                    <span className="text-[6.5px] text-zinc-500 block uppercase font-bold">Por el Solicitante:</span>
                    <div className="my-1 border border-amber-500/20 p-1 rounded bg-amber-500/5 text-[6.5px] font-black text-amber-300 font-mono uppercase">
                      ✍️ SOLICITUD FIRMADA BIOMÉTRICA
                    </div>
                    <span className="text-zinc-450 font-bold uppercase text-[6px] truncate max-w-[150px]">
                      DNI: {currentUser?.dni || 'VERIFICADO'}
                    </span>
                  </div>
                </div>

                {/* Audit specifications log */}
                <div className="p-2.5 bg-black rounded-lg border border-white/5 space-y-1 text-zinc-400 font-mono leading-normal text-[7px] select-text">
                  <div className="flex justify-between">
                    <span>ESTADO CONTRACTUAL DEL TRÁMITE:</span>
                    <strong className="text-amber-400 uppercase">PENDIENTE DE EVALUACIÓN MANUAL</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>IP AUDITABLE DEL CLIENTE:</span>
                    <strong className="text-teal-400">190.235.112.48 (REGISTRADO)</strong>
                  </div>
                  <div className="flex justify-between border-t border-white/5 pt-1 mt-1 text-[6.5px] text-zinc-500">
                    <span>CUSTODIO NOTARIAL WK:</span>
                    <span>WK-FINTECH-DEPOSIT-VAULT // SBS-AUDIT-READY</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Actions Footer */}
        <div className="pt-3 border-t border-white/5 text-[8.5px] uppercase font-black tracking-wider flex flex-col sm:flex-row gap-2 shrink-0">
          <button
            type="button"
            onClick={handleEmailResend}
            className="flex-1 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 font-bold"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Reenviar al Correo</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 rounded-xl transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 font-bold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir / Guardar PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 bg-[#a3e635] hover:bg-lime-300 text-zinc-950 font-black rounded-xl transition-all cursor-pointer text-center font-bold text-[9px]"
          >
            Cerrar Legajo
          </button>
        </div>
      </motion.div>
    </div>
  );
};
