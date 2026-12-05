'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Client } from '../components/ClientesTodosTab';
import ClientPortal from '../components/ClientPortal';
import { normalizeRegimen } from '../hooks/useAdminData';

interface EditClientModalProps {
  editingClient: Client | null;
  setEditingClient: (client: Client | null) => void;
  handleSaveEditClient: (e: React.FormEvent<HTMLFormElement>) => void;
  currentUser?: any;
  usersList?: any[];
  uniqueSellers?: string[];
  entornos?: Array<{ id: string | number; nombre: string }>;
}

export default function EditClientModal({
  editingClient,
  setEditingClient,
  handleSaveEditClient,
  currentUser,
  usersList = [],
  uniqueSellers = [],
  entornos = [],
}: EditClientModalProps) {
  const normalizePlanKey = (planStr?: string) => {
    const normalized = (planStr || 'EMPRENDE')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/^PLAN\s+/, '')
      .trim();
    if (normalized === 'INICIAL' || normalized === 'INICIA') return 'INICIA';
    if (normalized.includes('89')) return 'LIDER_89';
    if (normalized.includes('109')) return 'REST_109';
    if (normalized.includes('LIDER')) return 'LIDER';
    if (normalized.includes('REST')) return 'REST';
    return normalized;
  };

  const [selectedPlan, setSelectedPlan] = React.useState<string>(
    normalizePlanKey(editingClient?.planContratado)
  );
  const [selectedTipo, setSelectedTipo] = React.useState<string>(
    (editingClient?.tipoSuscripcion || 'MENSUAL').toUpperCase()
  );
  const [selectedEntornoId, setSelectedEntornoId] = React.useState<string>(
    editingClient?.entornoId ? String(editingClient.entornoId) : ''
  );
  const [selectedRegimen, setSelectedRegimen] = React.useState<string>(
    normalizeRegimen(editingClient?.regimenTributario)
  );

  React.useEffect(() => {
    if (editingClient) {
      setSelectedPlan(normalizePlanKey(editingClient.planContratado));
      setSelectedTipo((editingClient.tipoSuscripcion || 'MENSUAL').toUpperCase());
      setSelectedEntornoId(editingClient.entornoId ? String(editingClient.entornoId) : '');
      setSelectedRegimen(normalizeRegimen(editingClient.regimenTributario));
    }
  }, [editingClient]);

  useEffect(() => {
    if (!editingClient) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingClient(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingClient, setEditingClient]);

  if (!editingClient) return null;

  const isAssigned = Boolean(
    editingClient.vendedor &&
    editingClient.vendedor !== 'Por asignar' &&
    editingClient.vendedor !== 'Sin Asignar'
  );

  const isAdmin =
    !currentUser ||
    !currentUser.rol ||
    String(currentUser.rol).toUpperCase() === 'ADMIN' ||
    currentUser.username === 'admin';
  const planLocked = Boolean(editingClient.fechaCapacitacion) ||
    ['HABILITADO', 'VENCIDO', 'BLOQUEADO'].includes(editingClient.estadoCuenta || '');

  const selectedEntornoObj = (entornos || []).find((e) => String(e.id) === selectedEntornoId);
  const selectedEntornoName = selectedEntornoObj?.nombre || editingClient.entornoNombre || '';
  const isSelectedProduccion = !selectedEntornoName.toLowerCase().includes('interno');
  const wasInterno = (editingClient.entornoNombre || '').toLowerCase().includes('interno');
  const isMigratingToProduccion = wasInterno && isSelectedProduccion;

  const PLAN_PRICES: Record<string, { MENSUAL: number; ANUAL: number }> = {
    INICIA: { MENSUAL: 19, ANUAL: 190 },
    EMPRENDE: { MENSUAL: 29, ANUAL: 290 },
    IMPULSA: { MENSUAL: 39, ANUAL: 390 },
    EMPRESARIAL: { MENSUAL: 59, ANUAL: 590 },
    LIDER: { MENSUAL: 99, ANUAL: 990 },
    LIDER_89: { MENSUAL: 89, ANUAL: 890 },
    REST: { MENSUAL: 129, ANUAL: 1290 },
    REST_109: { MENSUAL: 109, ANUAL: 1090 },
  };

  const activePrices = PLAN_PRICES[selectedPlan] || { MENSUAL: 29, ANUAL: 290 };
  const currentPrice = selectedTipo === 'ANUAL' ? activePrices.ANUAL : activePrices.MENSUAL;

  return (
    <ClientPortal>
      <div
        className="modal admin-dialog d-block bg-dark bg-opacity-50"
        tabIndex={-1}
        style={{ backdropFilter: 'blur(6px)', overflowY: 'auto', zIndex: 1000000 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setEditingClient(null);
        }}
      >
        <div className="modal-dialog modal-lg modal-dialog-centered my-3" style={{ maxWidth: '820px' }}>
        <div
          className="modal-content rounded-4 shadow-lg border-0"
          style={{ maxHeight: 'calc(100vh - 3rem)', display: 'flex', flexDirection: 'column' }}
        >
          <div className="modal-header border-bottom bg-white px-4 py-3 flex-shrink-0 d-flex justify-content-between align-items-center">
            <div>
              <h5 className="modal-title fw-bold text-dark mb-0">Editar Cliente: {editingClient.razonSocial}</h5>
              <small className="text-muted fw-semibold">RUC: {editingClient.ruc} | Estado: {editingClient.estadoCuenta}</small>
            </div>
            <button
              type="button"
              className="btn-circle-meta border-0 text-muted"
              onClick={() => setEditingClient(null)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
          <form
            onSubmit={handleSaveEditClient}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}
          >
            <div className="modal-body p-4" style={{ overflowY: 'auto', flex: 1 }}>
              <div className="row g-3">
                {/* --- Datos de la Empresa --- */}
                <div className="col-12">
                  <div className="admin-dialog-section-heading d-flex align-items-center gap-2 mb-2 pb-1 border-bottom">
                    <span className="badge bg-primary text-white px-2.5 py-1 text-uppercase" style={{ fontSize: '0.72rem' }}>1</span>
                    <h6 className="fw-bold text-dark mb-0 text-uppercase" style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}>Datos de la Empresa</h6>
                  </div>
                </div>
                <div className="col-md-4">
                  <label className="form-label">RUC <small className="text-muted">(opcional)</small></label>
                  <input className="form-control fw-bold text-dark" name="ruc" defaultValue={editingClient.ruc} />
                </div>
                <div className="col-md-8">
                  <label className="form-label">Razón Social <small className="text-muted">(opcional)</small></label>
                  <input className="form-control fw-semibold" name="razonSocial" defaultValue={editingClient.razonSocial} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Nombre Comercial</label>
                  <input className="form-control" name="nombreComercial" defaultValue={editingClient.nombreComercial || ''} placeholder="Ej. Mi Negocio SAC" />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Dirección Fiscal</label>
                  <input className="form-control" name="direccion" defaultValue={editingClient.direccion || ''} placeholder="Av. Principal 123" />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Departamento</label>
                  <input className="form-control" name="departamento" defaultValue={editingClient.departamento || ''} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Provincia</label>
                  <input className="form-control" name="provincia" defaultValue={editingClient.provincia || ''} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Distrito</label>
                  <input className="form-control" name="distrito" defaultValue={editingClient.distrito || ''} />
                </div>

                {/* --- Datos del Representante --- */}
                <div className="col-12 mt-4">
                  <div className="admin-dialog-section-heading d-flex align-items-center gap-2 mb-2 pb-1 border-bottom">
                    <span className="badge bg-primary text-white px-2.5 py-1 text-uppercase" style={{ fontSize: '0.72rem' }}>2</span>
                    <h6 className="fw-bold text-dark mb-0 text-uppercase" style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}>Representante Legal y Contacto</h6>
                  </div>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Nombres</label>
                  <input className="form-control" name="nombres" defaultValue={editingClient.nombres || ''} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Apellidos</label>
                  <input className="form-control" name="apellidos" defaultValue={editingClient.apellidos || ''} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">DNI / Carnet de Extranjería</label>
                  <input className="form-control" name="dni" defaultValue={editingClient.dni || ''} maxLength={12} placeholder="DNI o Carnet de Extranjería" />
                </div>
                <div className="col-md-4">
                  <label className="form-label">WhatsApp Empresa</label>
                  <input className="form-control fw-semibold" name="telefono" defaultValue={editingClient.telefono} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Email Empresa</label>
                  <input className="form-control" type="text" inputMode="email" name="email" defaultValue={editingClient.email || ''} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Teléfono Personal</label>
                  <input className="form-control" name="telefonoPersonal" defaultValue={editingClient.telefonoPersonal || ''} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Correo Personal</label>
                  <input className="form-control" name="emailPersonal" defaultValue={editingClient.emailPersonal || ''} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Usuario de WhatsApp</label>
                  <input
                    className="form-control"
                    name="usuarioWsp"
                    defaultValue={editingClient.usuarioWsp || ''}
                    placeholder="Usuario o número de WhatsApp"
                  />
                </div>

                {/* --- Plan y Acceso --- */}
                <div className="col-12 mt-4">
                  <div className="admin-dialog-section-heading d-flex align-items-center gap-2 mb-2 pb-1 border-bottom">
                    <span className="badge bg-primary text-white px-2.5 py-1 text-uppercase" style={{ fontSize: '0.72rem' }}>3</span>
                    <h6 className="fw-bold text-dark mb-0 text-uppercase" style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}>Plan, Asignación y Credenciales</h6>
                  </div>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Régimen Tributario</label>
                  <select
                    className="form-select"
                    name="regimenTributario"
                    value={selectedRegimen}
                    onChange={(e) => setSelectedRegimen(e.target.value)}
                  >
                    <option value="MYPE_TRIBUTARIO">MYPE Tributario</option>
                    <option value="REGIMEN_GENERAL">Régimen General</option>
                    <option value="RER">Régimen Especial - RER</option>
                    <option value="NRUS">Nuevo RUS - NRUS</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Plan Contratado</label>
                  <select
                    className="form-select fw-semibold"
                    name="planContratado"
                    value={selectedPlan}
                    onChange={(e) => setSelectedPlan(e.target.value)}
                  >
                    <option value="INICIA">Plan Inicia (S/ 19 / mes)</option>
                    <option value="EMPRENDE">Plan Emprende (S/ 29 / mes)</option>
                    <option value="IMPULSA">Plan Impulsa (S/ 39 / mes)</option>
                    <option value="EMPRESARIAL">Plan Empresarial (S/ 59 / mes)</option>
                    <option value="LIDER">Plan Líder (S/ 99 / mes)</option>
                    {selectedPlan === 'LIDER_89' && <option value="LIDER_89">Plan Líder (S/ 89 / mes)</option>}
                    <option value="REST">Plan REST (S/ 129 / mes)</option>
                    {selectedPlan === 'REST_109' && <option value="REST_109">Plan REST (S/ 109 / mes)</option>}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Tipo Suscripción</label>
                  <select
                    className="form-select fw-semibold"
                    name="tipoSuscripcion"
                    value={selectedTipo}
                    onChange={(e) => setSelectedTipo(e.target.value)}
                  >
                    <option value="MENSUAL">Mensual</option>
                    <option value="ANUAL">Anual (x10 meses)</option>
                  </select>
                </div>
                <div className="col-12 mt-2">
                  <div className="alert alert-info py-2 px-3 mb-0 d-flex justify-content-between align-items-center rounded-3 border-0 bg-opacity-75">
                    <div className="small">
                      <strong className="text-dark">Precio base de este plan:</strong> Plan {selectedPlan} ({selectedTipo})
                      {selectedPlan !== normalizePlanKey(editingClient.planContratado) && (
                        <span className="ms-2 text-success fw-bold">
                          • Se actualizará el plan y se recalculará cualquier prorrateo pendiente con esta tarifa
                        </span>
                      )}
                    </div>
                    <span className="badge bg-primary fs-6 px-3 py-1.5 fw-bold shadow-sm">
                      S/ {currentPrice.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="col-md-6">
                  <label className="form-label text-primary fw-bold">Vendedor Asignado</label>
                  {isAdmin ? (
                    <select
                      className="form-select border-primary fw-semibold"
                      name="vendedor"
                      defaultValue={editingClient.vendedor || 'Por asignar'}
                    >
                      <option value="Por asignar">-- Seleccionar Vendedor --</option>
                      {(usersList || []).filter(Boolean).map((u) => (
                        <option key={String(u.id)} value={u.nombre || u.username}>
                          {u.nombre || u.username} {u.rol ? `(${u.rol})` : ''}
                        </option>
                      ))}
                      {(uniqueSellers || [])
                        .filter((s) => s && s !== 'Por asignar' && !(usersList || []).some((u) => u && (u.nombre === s || u.username === s)))
                        .map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                    </select>
                  ) : (
                    <input
                      className="form-control bg-light"
                      name="vendedor"
                      value={editingClient.vendedor || 'Por asignar'}
                      readOnly
                      title="Solo el Administrador puede modificar el vendedor."
                    />
                  )}
                </div>

                <div className="col-md-6">
                  <label className="form-label">Link del Sistema Facturador</label>
                  <input className="form-control" name="linkSistema" defaultValue={editingClient.linkSistema || ''} placeholder="https://demo.facturacion.com" />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-bold">Entorno / Modalidad</label>
                  <select
                    className="form-select border-primary fw-semibold"
                    name="entornoId"
                    value={selectedEntornoId}
                    onChange={(e) => setSelectedEntornoId(e.target.value)}
                  >
                    <option value="">Sin entorno seleccionado</option>
                    {entornos.map((entorno) => (
                      <option key={String(entorno.id)} value={String(entorno.id)}>{entorno.nombre}</option>
                    ))}
                  </select>
                </div>
                {isMigratingToProduccion && (
                  <div className="col-12 mt-2">
                    <div className="alert alert-primary py-2.5 px-3 mb-0 rounded-3 border-0 d-flex align-items-center gap-2.5 shadow-sm" style={{ backgroundColor: '#e0f2fe', color: '#0369a1' }}>
                      <div>
                        <strong className="d-block">Migración a Producción detectada:</strong>
                        <span className="small">
                          Está pasando este cliente de Control Interno a Producción. Verifique que el RUC sea el número oficial de 11 dígitos y complete las credenciales Clave SOL (Usuario y Clave) y el Régimen Tributario para la activación ante SUNAT.
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                <div className="col-md-3">
                  <label className="form-label">Usuario Sistema</label>
                  <input className="form-control" name="usuarioSistema" defaultValue={editingClient.usuarioSistema || ''} />
                </div>
                <div className="col-md-3">
                  <label className="form-label">Clave Sistema</label>
                  <input className="form-control" name="claveSistema" defaultValue={editingClient.claveSistema || ''} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Usuario SOL</label>
                  <input className="form-control" name="usuarioSol" defaultValue={editingClient.usuarioSol || ''} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Clave SOL</label>
                  <input className="form-control" name="claveSol" defaultValue={editingClient.claveSolCifrada || ''} />
                </div>

                {/* --- DNI y Correo Representante --- */}
                <div className="col-12 mt-4">
                  <div className="admin-dialog-section-heading d-flex align-items-center gap-2 mb-2 pb-1 border-bottom">
                    <span className="badge bg-primary text-white px-2.5 py-1 text-uppercase" style={{ fontSize: '0.72rem' }}>4</span>
                    <h6 className="fw-bold text-dark mb-0 text-uppercase" style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}>Datos del Representante (Diferente al dueño y socios)</h6>
                  </div>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Número de DNI / Carnet de Extranjería (Diferente al dueño y socios, mayor de edad)</label>
                  <input className="form-control" name="dniRepresentante" defaultValue={editingClient.dniRepresentante || ''} maxLength={12} placeholder="DNI o C.E. diferente al dueño y socios" />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Correo (Diferente al dueño y socios)</label>
                  <input className="form-control" name="correoRepresentante" defaultValue={editingClient.correoRepresentante || ''} type="email" placeholder="correo@ejemplo.com" />
                </div>

                {/* --- Preguntas Adicionales --- */}
                <div className="col-12 mt-4">
                  <div className="admin-dialog-section-heading d-flex align-items-center gap-2 mb-2 pb-1 border-bottom">
                    <span className="badge bg-primary text-white px-2.5 py-1 text-uppercase" style={{ fontSize: '0.72rem' }}>5</span>
                    <h6 className="fw-bold text-dark mb-0 text-uppercase" style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}>Preguntas Adicionales</h6>
                  </div>
                </div>
                <div className="col-12">
                  <label className="form-label">1. ¿Es su primera vez usando un sistema de facturación o viene de otro sistema de facturación?:</label>
                  <input className="form-control" name="primeraVezOProviene" defaultValue={editingClient.primeraVezOProviene || ''} placeholder="Respuesta..." />
                </div>
                <div className="col-12">
                  <label className="form-label">2. ¿Usaba antes la plataforma de SUNAT para emitir comprobantes como boletas o facturas?:</label>
                  <input className="form-control" name="usabaSunatAnteriormente" defaultValue={editingClient.usabaSunatAnteriormente || ''} placeholder="Respuesta..." />
                </div>
                <div className="col-12">
                  <label className="form-label">3. ¿Está usted pagando IGV normal o está exonerado? (Solo aplica para la selva):</label>
                  <input className="form-control" name="tipoIgv" defaultValue={editingClient.tipoIgv || ''} placeholder="Respuesta..." />
                </div>
              </div>
            </div>
            <div className="modal-footer border-top bg-light px-4 py-3 flex-shrink-0 d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn-meta-action btn-meta-action-secondary"
                onClick={() => setEditingClient(null)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-meta-action btn-meta-action-primary"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
    </ClientPortal>
  );
}
