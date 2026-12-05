'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  KeyRound,
  ArrowRight,
  Info,
  RefreshCw,
  Camera,
  ShieldCheck,
  FileText,
  Headphones,
  ChevronRight,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { api } from '@/lib/api';
import './public-registration.css';

type ClientRegistration = {
  id: number;
  ruc: string;
  razonSocial: string;
  nombreComercial?: string;
  planContratado: string;
  montoMensual: number;
  tipoSuscripcion?: 'MENSUAL' | 'ANUAL';
  subdominio?: string;
  usuarioAdminFacturador?: string;
  claveTemporal?: string;
  urlAcceso?: string;
  estadoPago?: string;
  telefono?: string;
  email?: string;
  direccion?: string;
  departamento?: string;
  provincia?: string;
  distrito?: string;
  nombres?: string;
  apellidos?: string;
  dni?: string;
  entornoNombre?: string;
};

type DbSubscription = {
  id: number;
  planId: number;
  planNombre: string;
  tipoSuscripcion: 'MENSUAL' | 'ANUAL';
  precio: number;
};

type DbEntorno = {
  id: number;
  nombre: string;
};

const PLAN_DETAILS: Record<string, { docs: string; users: string; features: string }> = {
  INICIA: { docs: '50 Boletas o Facturas', users: '1 Usuario', features: 'Web y aplicativo' },
  EMPRENDE: { docs: '100 Boletas o Facturas', users: '2 Usuarios', features: 'Web y aplicativo' },
  IMPULSA: { docs: '200 Boletas o Facturas', users: '3 Usuarios', features: 'Web, app y ticketera' },
  EMPRESARIAL: { docs: '500 Boletas o Facturas', users: '4 Usuarios', features: 'Web, app y ticketera' },
  LIDER: { docs: '1000 Boletas o Facturas', users: '6 Usuarios', features: 'Web, app y ticketera' },
  REST: { docs: 'Comprobantes Ilimitados', users: 'Usuarios Ilimitados', features: 'Web, app, ticketera y restaurantes' },
};

function normalizePlanName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/^PLAN\s+/, '')
    .replace('INICIAL', 'INICIA')
    .trim();
}

export default function FormularioPublicoPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [client, setClient] = useState<ClientRegistration | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<string>('EMPRENDE');
  const [regimenTributario, setRegimenTributario] = useState<string>('MYPE_TRIBUTARIO');
  const [tipoSuscripcion, setTipoSuscripcion] = useState<'MENSUAL' | 'ANUAL'>('MENSUAL');
  const [entornos, setEntornos] = useState<DbEntorno[]>([
    { id: 1, nombre: 'Producción' },
    { id: 2, nombre: 'Control Interno' },
  ]);
  const [selectedEntornoId, setSelectedEntornoId] = useState<number>(1);
  const [message, setMessage] = useState<{ type: 'success' | 'warning' | 'info' | 'danger'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subscriptions, setSubscriptions] = useState<DbSubscription[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [sunatValidation, setSunatValidation] = useState<'idle' | 'validating' | 'valid' | 'invalid' | 'unavailable'>('idle');
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let mounted = true;
    api.get('/admin/planes/suscripciones')
      .then((response) => {
        const rows = Array.isArray(response.data?.data) ? response.data.data : [];
        const normalized: DbSubscription[] = rows
          .filter((row: any) => row?.activo !== false && row?.plan?.id && row?.plan?.nombrePlan && row?.tipoSuscripcion && row?.precio != null)
          .map((row: any) => ({
            id: Number(row.id),
            planId: Number(row.plan.id),
            planNombre: row.plan.nombrePlan,
            tipoSuscripcion: String(row.tipoSuscripcion).toUpperCase() as 'MENSUAL' | 'ANUAL',
            precio: Number(row.precio),
          }))
          // Excluir Plan Inicial (ya no se ofrece al público), Plan Líder 89 y Plan REST 109 (planes legados)
          .filter((s: DbSubscription) => {
            const key = normalizePlanName(s.planNombre);
            if (key === 'INICIA' || key === 'INICIAL') return false;
            if (s.planNombre.includes('109') || s.precio === 109 || s.precio === 1090) return false;
            if (s.planNombre.includes('89') || s.precio === 89 || s.precio === 890) return false;
            return true;
          });
        if (!mounted) return;
        setSubscriptions(normalized);
        if (!normalized.some((s) => normalizePlanName(s.planNombre) === selectedPlan)) {
          setSelectedPlan(normalized.some((s) => normalizePlanName(s.planNombre) === 'EMPRENDE') ? 'EMPRENDE' : normalizePlanName(normalized[0]?.planNombre || ''));
        }
      })
      .catch(() => {
        if (mounted) setPlansError('No se pudieron cargar los planes desde la base de datos.');
      })
      .finally(() => {
        if (mounted) setPlansLoading(false);
      });

    api.get('/public/entornos')
      .then((response) => {
        const rows = Array.isArray(response.data?.data) ? response.data.data : [];
        if (mounted && rows.length > 0) {
          setEntornos(rows.map((r: any) => ({ id: Number(r.id), nombre: r.nombre })));
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const availablePlans = Array.from(
    new Map(
      subscriptions.map((subscription) => [
        subscription.planId,
        { id: subscription.planId, key: normalizePlanName(subscription.planNombre), name: subscription.planNombre },
      ])
    ).values()
  );
  const selectedSubscription = subscriptions.find(
    (subscription) => normalizePlanName(subscription.planNombre) === selectedPlan && subscription.tipoSuscripcion === tipoSuscripcion
  );

  const selectedEntorno = entornos.find((e) => e.id === selectedEntornoId) || entornos[0];
  const isProduccion = !selectedEntorno?.nombre?.toLowerCase().includes('interno');

  function subscriptionPrice(planId: number) {
    return subscriptions.find((subscription) => subscription.planId === planId && subscription.tipoSuscripcion === tipoSuscripcion)?.precio;
  }

  function resetSunatValidation() {
    setSunatValidation('idle');
  }

  async function handleValidateSunat() {
    if (!isProduccion) return;
    const form = formRef.current;
    if (!form) return;

    const formData = new FormData(form);
    const ruc = String(formData.get('ruc') || '').trim();
    const usuarioSol = String(formData.get('usuarioSol') || '').trim();
    const claveSol = String(formData.get('claveSol') || '');

    if (!/^\d{11}$/.test(ruc) || !usuarioSol || !claveSol) {
      setSunatValidation('invalid');
      setMessage({ type: 'warning', text: 'Completa el RUC, Usuario SOL y Clave SOL antes de validar.' });
      return;
    }

    setSunatValidation('validating');
    setMessage(null);

    try {
      const response = await api.post('/public/sunat/validar-credenciales', {
        ruc,
        usuarioSol,
        claveSol,
      });
      const resultado = response.data?.data;
      const codigo = resultado?.codigo;

      if (resultado?.valido) {
        setSunatValidation('valid');
        setMessage({ type: 'success', text: 'Perfil validado correctamente con SUNAT.' });
        return;
      }

      const noDisponible = codigo === 'SUNAT_NO_DISPONIBLE' || codigo === 'SUNAT_NO_CONFIGURADA';
      const requiereCaptcha = codigo === 'SUNAT_REQUIERE_CAPTCHA';
      setSunatValidation(noDisponible || requiereCaptcha ? 'unavailable' : 'invalid');
      setMessage({
        type: noDisponible || requiereCaptcha ? 'warning' : 'danger',
        text: codigo === 'SUNAT_NO_CONFIGURADA'
          ? 'La validación SUNAT aún no está configurada en el servidor.'
          : requiereCaptcha
            ? 'SUNAT solicita una verificación adicional. Ingresa directamente al portal de SUNAT para validarte.'
          : codigo === 'SUNAT_NO_DISPONIBLE'
            ? 'SUNAT no está disponible en este momento. Intenta nuevamente más tarde.'
            : 'El RUC, Usuario SOL o Clave SOL no fueron aceptados por SUNAT.',
      });
    } catch {
      setSunatValidation('unavailable');
      setMessage({ type: 'warning', text: 'No se pudo conectar con SUNAT. Intenta nuevamente.' });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;

    setIsSubmitting(true);
    setMessage(null);

    const formData = new FormData(form);
    const rawRuc = String(formData.get('ruc') || '').trim().replace(/\D/g, '');
    let rucFinal = rawRuc;
    if (!rucFinal) {
      rucFinal = (isProduccion ? '20' : '99') + Date.now().toString().slice(-9);
    } else if (rucFinal.length < 11) {
      rucFinal = rucFinal.padEnd(11, '0');
    } else if (rucFinal.length > 11) {
      rucFinal = rucFinal.slice(0, 11);
    }

    const razonSocialInput = String(formData.get('razonSocial') || '').trim();
    const nombreComercialInput = String(formData.get('nombreComercial') || '').trim();
    const finalRazonSocial = razonSocialInput || nombreComercialInput || `Cliente ${rucFinal}`;

    const sub = selectedSubscription || subscriptions[0];
    const planId = sub ? sub.planId : 2;

    const payload = {
      ruc: rucFinal,
      razonSocial: finalRazonSocial,
      nombreComercial: nombreComercialInput || finalRazonSocial,
      direccion: (formData.get('direccion') as string) || '',
      telefono: (formData.get('telefono') as string) || '',
      email: (formData.get('email') as string) || '',
      nombres: (formData.get('nombres') as string) || '',
      apellidos: (formData.get('apellidos') as string) || '',
      dni: (formData.get('dni') as string) || '',
      emailPersonal: (formData.get('emailPersonal') as string) || '',
      telefonoPersonal: (formData.get('telefonoPersonal') as string) || '',
      departamento: (formData.get('departamento') as string) || '',
      provincia: (formData.get('provincia') as string) || '',
      distrito: (formData.get('distrito') as string) || '',
      regimenTributario: isProduccion ? ((formData.get('regimenTributario') as string) || 'MYPE_TRIBUTARIO') : 'MYPE_TRIBUTARIO',
      planId: planId,
      planContratado: selectedPlan || 'EMPRENDE',
      tipoSuscripcion: tipoSuscripcion || 'MENSUAL',
      entornoId: selectedEntornoId || 1,
      usuarioSol: isProduccion ? (((formData.get('usuarioSol') as string) || '').trim() || 'SIN_USUARIO') : 'SIN_USUARIO',
      claveSol: isProduccion ? (((formData.get('claveSol') as string) || '').trim() || 'SIN_CLAVE') : 'SIN_CLAVE',
      dniRepresentante: isProduccion ? ((formData.get('dniRepresentante') as string) || null) : null,
      correoRepresentante: isProduccion ? ((formData.get('correoRepresentante') as string) || null) : null,
      primeraVezOProviene: isProduccion ? ((formData.get('primeraVezOProviene') as string) || null) : null,
      usabaSunatAnteriormente: isProduccion ? ((formData.get('usabaSunatAnteriormente') as string) || null) : null,
      tipoIgv: isProduccion ? ((formData.get('tipoIgv') as string) || null) : null,
      comoNosConocio: (formData.get('comoNosConocio') as string) || '',
      usoSistemaAnterior: formData.get('usoSistemaAnterior') === 'true',
      comentarios: (formData.get('comentarios') as string) || '',
    };

    try {
      const { data } = await api.post('/public/registro', payload);
      const registeredData = data.data;
      const entornoNombre = entornos.find(e => e.id === selectedEntornoId)?.nombre || (isProduccion ? 'Producción' : 'Control Interno');

      setClient({
        id: registeredData.id || registeredData.clienteId,
        ruc: registeredData.ruc || payload.ruc,
        razonSocial: registeredData.razonSocial || payload.razonSocial,
        nombreComercial: registeredData.nombreComercial || payload.nombreComercial,
        planContratado: registeredData.planNombre || registeredData.planContratado || selectedPlan,
        montoMensual: Number(registeredData.precioPlan ?? selectedSubscription?.precio ?? 29),
        tipoSuscripcion,
        telefono: payload.telefono,
        email: payload.email,
        direccion: payload.direccion,
        departamento: payload.departamento,
        provincia: payload.provincia,
        distrito: payload.distrito,
        nombres: payload.nombres,
        apellidos: payload.apellidos,
        dni: payload.dni,
        entornoNombre,
        subdominio: registeredData.subdominio || registeredData.acceso?.subdominio,
      });
      setStep(2);
      setMessage({ type: 'success', text: 'Datos registrados correctamente. Por favor bríndenos una captura del formulario para su activación.' });

      // Notificar en tiempo real al panel administrativo si está abierto en otra pestaña o ventana
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('miquipu_last_registration', Date.now().toString());
          if ('BroadcastChannel' in window) {
            const bc = new BroadcastChannel('miquipu_events');
            bc.postMessage({ type: 'NEW_CLIENT_REGISTERED', client: registeredData });
            bc.close();
          }
        }
      } catch (e) {}
    } catch (err: any) {
      const errorMsg = err.response?.data?.message || err.message || 'Error al procesar el registro del cliente';
      setMessage({ type: 'danger', text: `Error en el servidor: ${errorMsg}` });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="public-registration-page">
      <header className="public-site-header">
        <div className="public-site-header__inner">
          <Link href="/" className="public-brand text-decoration-none">
            <span className="public-brand__logo"><Image src="/logo.jpeg" alt="Miquipu Logo" width={38} height={38} /></span>
            <span className="public-brand__name"><strong>Miquipu</strong><small>Facturación electrónica</small></span>
          </Link>
          <div className="public-site-header__right">
            <span className="public-site-header__secure"><ShieldCheck size={16} /> Registro seguro</span>
            <span className="public-site-header__divider" />
            <span className="public-site-header__badge">Portal de afiliación</span>
          </div>
        </div>
      </header>

      <main className="public-main">
        <div className="public-page-heading">
          <div>
            <div className="public-breadcrumb"><span>Inicio</span><ChevronRight size={14} /><strong>Registro de cliente</strong></div>
            <p className="public-eyebrow">Comienza con Miquipu</p>
            <h1>Activa tu cuenta de facturación</h1>
            <p className="public-page-heading__description">Completa tus datos para preparar tu espacio de trabajo y elegir el plan que mejor se adapte a tu empresa.</p>
          </div>
          <div className="public-page-heading__status"><span className="public-status-dot" /> Proceso de afiliación</div>
        </div>

        <div className="public-stepper" aria-label="Progreso del registro">
          <div className={`public-stepper__item ${step >= 1 ? 'is-active' : ''}`}>
            <span className="public-stepper__number">{step > 1 ? <CheckCircle2 size={19} /> : '01'}</span>
            <span><strong>Datos de registro</strong><small>Empresa, representante y plan</small></span>
          </div>
          <span className={`public-stepper__connector ${step > 1 ? 'is-complete' : ''}`} />
          <div className={`public-stepper__item ${step >= 2 ? 'is-active' : ''}`}>
            <span className="public-stepper__number">02</span>
            <span><strong>Datos de pago</strong><small>Resumen y activación</small></span>
          </div>
        </div>

        {message && (
          <div className={`alert alert-${message.type} public-message d-flex align-items-center gap-2`} role="status">
            <Info size={18} />
            <div>{message.text}</div>
          </div>
        )}

        <div className="public-content-grid">
          <div className="public-content-main">
        {step === 1 && (
          <div className="public-form-card">
            <div className="public-form-card__heading">
              <div className="public-form-card__icon">
                <Building2 size={22} strokeWidth={2} />
              </div>
              <div>
                <h2>Formulario de registro de cliente</h2>
                <p>Información necesaria para configurar tu cuenta</p>
              </div>
            </div>

            <form ref={formRef} onSubmit={handleSubmit} className="needs-validation public-registration-form" noValidate>
              <section className="public-form-section public-form-section--intro">
                <div className="public-section-heading">
                  <span className="public-section-index">01</span>
                  <div>
                    <h2>Encuesta inicial</h2>
                    <p>Cuéntanos cómo llegaste a Miquipu.</p>
                  </div>
                </div>
                <div className="row g-3 public-section-body">

              <div className="col-md-6">
                <label className="form-label">¿Cómo nos conoció?</label>
                <select name="comoNosConocio" className="form-select">
                  <option value="RECOMENDACION">Recomendación de un conocido</option>
                  <option value="FACEBOOK">Facebook / Instagram</option>
                  <option value="GOOGLE">Búsqueda en Google</option>
                  <option value="TIKTOK">TikTok</option>
                  <option value="OTRO">Otro medio</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label">¿Usó un sistema de facturación anterior?</label>
                <select name="usoSistemaAnterior" className="form-select">
                  <option value="false">No, primera vez facturando</option>
                  <option value="true">Sí, emitía con otro sistema</option>
                </select>
              </div>

              <div className="col-12">
                <label className="form-label">Comentarios (opcional)</label>
                <input type="text" name="comentarios" className="form-control" placeholder="Notas adicionales..." />
              </div>
                </div>
              </section>

              {/* SECCIÓN 2: MODALIDAD DE ENTORNO */}
              <section className="public-form-section public-form-section--environment">
                <div className="public-section-heading">
                  <span className="public-section-index">02</span>
                  <div>
                    <h2>Modalidad de entorno</h2>
                    <p>Elige cómo se usará el sistema de facturación.</p>
                  </div>
                </div>

                <div className="row g-3 public-section-body">
                  {entornos.map((entorno) => {
                    const isSelected = selectedEntornoId === entorno.id;
                    const esProd = !entorno.nombre.toLowerCase().includes('interno');
                    return (
                      <div key={entorno.id} className="col-md-6">
                        <div
                          onClick={() => setSelectedEntornoId(entorno.id)}
                          className={`public-choice-card p-3 rounded-3 border h-100 transition-all ${
                            isSelected
                              ? 'border-primary bg-primary bg-opacity-10 shadow-sm'
                              : 'border-light-subtle bg-white'
                          }`}
                          style={{ cursor: 'pointer', borderWidth: isSelected ? '2px' : '1px' }}
                        >
                          <div className="d-flex align-items-center justify-content-between mb-1">
                            <strong className="text-dark fs-6">{entorno.nombre}</strong>
                            {isSelected && (
                              <span className="badge rounded-pill bg-primary" style={{ fontSize: '0.7rem' }}>
                                Seleccionado
                              </span>
                            )}
                          </div>
                          <p className="small text-muted mb-0">
                            {esProd
                              ? 'Facturación electrónica oficial conectada a SUNAT. Requiere credenciales Clave SOL.'
                              : 'Gestión y notas de venta de uso interno. No requiere credenciales Clave SOL.'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* SECCIÓN 3: DATOS TRIBUTARIOS */}
              <section className="public-form-section public-form-section--company">
                <div className="public-section-heading">
                  <span className="public-section-index">03</span>
                  <div>
                    <h2>Datos de la empresa</h2>
                    <p>Información comercial y tributaria de tu negocio.</p>
                  </div>
                </div>
                <div className="row g-3 public-section-body">

              <div className="col-md-4">
                <label className="form-label">RUC <small className="text-muted">(opcional)</small></label>
                <input
                  type="text"
                  name="ruc"
                  className="form-control"
                  placeholder={isProduccion ? '20601234567 (opcional)' : 'Opcional (11 dígitos)'}
                  maxLength={11}
                  onChange={resetSunatValidation}
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">Razón Social <small className="text-muted">(opcional)</small></label>
                <input type="text" name="razonSocial" className="form-control" placeholder="Mi Empresa S.A.C." />
              </div>

              <div className="col-md-4">
                <label className="form-label">Nombre Comercial</label>
                <input type="text" name="nombreComercial" className="form-control" placeholder="Marca comercial" />
              </div>

              <div className="col-md-6">
                <label className="form-label">Dirección Fiscal</label>
                <input type="text" name="direccion" className="form-control" placeholder="Av. Principal 123" />
              </div>

              <div className="col-md-3">
                <label className="form-label">Departamento</label>
                <input type="text" name="departamento" className="form-control" placeholder="Lima" />
              </div>

              <div className="col-md-3">
                <label className="form-label">Provincia</label>
                <input type="text" name="provincia" className="form-control" placeholder="Lima" />
              </div>

              <div className="col-md-3">
                <label className="form-label">Distrito</label>
                <input type="text" name="distrito" className="form-control" placeholder="Miraflores" />
              </div>

              <div className="col-md-3">
                <label className="form-label">Celular WhatsApp Empresa</label>
                <input type="text" name="telefono" className="form-control" placeholder="987654321" maxLength={9} />
              </div>

              <div className="col-md-6">
                <label className="form-label">Correo Electrónico Empresa</label>
                <input type="text" inputMode="email" name="email" className="form-control" placeholder="correo@miempresa.pe" />
              </div>

              {isProduccion && (
                <div className="col-md-6">
                  <label className="form-label">Régimen Tributario</label>
                  <select
                    name="regimenTributario"
                    className="form-select"
                    value={regimenTributario}
                    onChange={(e) => setRegimenTributario(e.target.value)}
                  >
                    <option value="MYPE_TRIBUTARIO">Régimen MYPE Tributario</option>
                    <option value="REGIMEN_GENERAL">Régimen General</option>
                    <option value="RER">Régimen Especial (RER)</option>
                    <option value="NRUS">Nuevo RUS (NRUS)</option>
                  </select>
                </div>
              )}

                </div>
              </section>

              {/* SECCIÓN 4: DATOS PERSONALES */}
              <section className="public-form-section public-form-section--person">
                <div className="public-section-heading">
                  <span className="public-section-index">04</span>
                  <div>
                    <h2>Datos personales del representante</h2>
                    <p>Contacto de la persona responsable de la cuenta.</p>
                  </div>
                </div>
                <div className="row g-3 public-section-body">

              <div className="col-md-4">
                <label className="form-label">Nombres</label>
                <input type="text" name="nombres" className="form-control" placeholder="Juan Carlos" />
              </div>

              <div className="col-md-4">
                <label className="form-label">Apellidos</label>
                <input type="text" name="apellidos" className="form-control" placeholder="Pérez Gómez" />
              </div>

              <div className="col-md-4">
                <label className="form-label">DNI / Carnet de Extranjería</label>
                <input type="text" name="dni" className="form-control" placeholder="DNI (8 dígitos) o C.E." maxLength={12} />
              </div>

              <div className="col-md-6">
                <label className="form-label">Correo Personal</label>
                <input type="text" inputMode="email" name="emailPersonal" className="form-control" placeholder="juan.perez@gmail.com" />
              </div>

              <div className="col-md-6">
                <label className="form-label">Celular Personal</label>
                <input type="text" name="telefonoPersonal" className="form-control" placeholder="912345678" maxLength={9} />
              </div>

                </div>
              </section>

              {/* CONDICIONAL: SOLO SI ES PRODUCCIÓN SE SOLICITAN CREDENCIALES SOL Y VINCULACIÓN */}
              {isProduccion ? (
                <>
                  {/* DATOS DEL REPRESENTANTE ADICIONAL */}
                  <section className="public-form-section public-form-section--representative">
                    <div className="public-section-heading">
                      <span className="public-section-index">05</span>
                      <div>
                        <h2>Datos de vinculación</h2>
                        <p>Representante diferente al dueño y socios para la gestión ante SUNAT.</p>
                      </div>
                    </div>
                    <div className="row g-3 public-section-body">

                  <div className="col-md-6">
                    <label className="form-label">Número de DNI / Carnet de Extranjería (Diferente al dueño y socios, mayor de edad)</label>
                    <input
                      type="text"
                      name="dniRepresentante"
                      className="form-control"
                      placeholder="DNI (8 dígitos) o C.E."
                      maxLength={12}
                    />
                    <div className="form-text text-muted small">
                      DNI o Carnet de Extranjería de un tercero mayor de edad diferente al dueño y socios.
                    </div>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Correo (Diferente al dueño y socios)</label>
                    <input
                      type="text"
                      inputMode="email"
                      name="correoRepresentante"
                      className="form-control"
                      placeholder="correo.tercero@ejemplo.com"
                    />
                    <div className="form-text text-muted small">
                      Correo electrónico diferente al dueño y socios.
                    </div>
                  </div>
                    </div>
                  </section>

                  {/* SECCIÓN 5: CLAVE SOL */}
                  <section className="public-form-section public-form-section--sunat">
                    <div className="public-section-heading">
                      <span className="public-section-index"><KeyRound size={16} /></span>
                      <div>
                        <h2>Credenciales Clave SOL (SUNAT)</h2>
                        <p>Conecta tu cuenta para emitir comprobantes electrónicos.</p>
                      </div>
                    </div>
                    <div className="public-section-body">
                     <div className="public-sunat-panel p-3 rounded-3 border bg-light">
                      <div className="alert alert-info d-flex align-items-center gap-2 mb-3 border-0 shadow-sm rounded-3" style={{ backgroundColor: '#eef6ff', color: '#0056b3' }}>
                        <Info size={20} className="flex-shrink-0" />
                        <div>
                          <strong>Importante:</strong> Estas credenciales son necesarias para activar nuestro sistema de facturación electrónica y completar la afiliación con SUNAT.
                        </div>
                      </div>
                      <div className="row g-3">
                        <div className="col-md-6">
                          <label className="form-label">Usuario SOL <small className="text-muted">(opcional)</small></label>
                          <input type="text" name="usuarioSol" className="form-control" placeholder="MODDATOS (opcional)" onChange={resetSunatValidation} />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label">Clave SOL <small className="text-muted">(opcional)</small></label>
                          <input type="password" name="claveSol" className="form-control" placeholder="•••••••• (opcional)" onChange={resetSunatValidation} />
                        </div>
                        <div className="col-12 d-flex flex-wrap align-items-center gap-2">
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-2"
                            onClick={handleValidateSunat}
                            disabled={sunatValidation === 'validating'}
                          >
                            <RefreshCw size={15} className={sunatValidation === 'validating' ? 'spin-anim' : ''} />
                            {sunatValidation === 'validating' ? 'Validando con SUNAT...' : 'Validar perfil'}
                          </button>
                          {sunatValidation === 'valid' && (
                            <span className="small text-success fw-semibold d-inline-flex align-items-center gap-1" aria-live="polite">
                              <CheckCircle2 size={15} /> Perfil validado
                            </span>
                          )}
                          {sunatValidation === 'invalid' && (
                            <span className="small text-danger fw-semibold" aria-live="polite">Credenciales no validadas</span>
                          )}
                          {sunatValidation === 'unavailable' && (
                            <span className="small text-warning-emphasis fw-semibold" aria-live="polite">Validación no disponible</span>
                          )}
                        </div>
                      </div>
                    </div>
                    </div>
                  </section>
                </>
              ) : (
                <div className="public-control-info">
                  <div className="alert alert-info d-flex align-items-center gap-3 p-3 shadow-sm rounded-3 border-0" style={{ backgroundColor: '#eef6ff', color: '#0056b3' }}>
                    <Info size={24} className="flex-shrink-0" />
                    <div>
                      <h6 className="fw-bold mb-1">Entorno de Control Interno</h6>
                      <p className="small mb-0">Para la modalidad de Control Interno <strong>no se requieren credenciales Clave SOL</strong> ni datos de vinculación secundaria ante SUNAT. El sistema quedará listo para notas de venta y gestión interna.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* SECCIÓN 6: PREGUNTAS ADICIONALES (SOLO PRODUCCIÓN) */}
              {isProduccion && (
                <section className="public-form-section public-form-section--questions">
                  <div className="public-section-heading">
                    <span className="public-section-index">06</span>
                    <div>
                      <h2>Preguntas adicionales</h2>
                      <p>Información que nos ayuda a configurar tu facturación.</p>
                    </div>
                  </div>
                  <div className="row g-3 public-section-body">

                  <div className="col-12">
                    <label className="form-label">1. ¿Es su primera vez usando un sistema de facturación o viene de otro sistema de facturación?:</label>
                    <input
                      type="text"
                      name="primeraVezOProviene"
                      className="form-control"
                      placeholder="Escriba su respuesta aquí..."
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label">2. ¿Usaba antes la plataforma de SUNAT para emitir comprobantes como boletas o facturas?:</label>
                    <input
                      type="text"
                      name="usabaSunatAnteriormente"
                      className="form-control"
                      placeholder="Escriba su respuesta aquí..."
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label">3. ¿Está usted pagando IGV normal o está exonerado? (Solo aplica para la selva):</label>
                    <input
                      type="text"
                      name="tipoIgv"
                      className="form-control"
                      placeholder="Escriba su respuesta aquí..."
                    />
                  </div>
                  </div>
                </section>
              )}

              <div className="public-privacy-note">
                <div className="alert alert-secondary d-flex align-items-start gap-2 mb-0 small border rounded-3">
                  <Info size={17} className="flex-shrink-0 mt-1" />
                  <div>
                    <strong>Importante: tus datos personales están protegidos.</strong>{' '}
                    Usaremos esta información únicamente para gestionar tu afiliación y activar nuestro sistema de facturación electrónica, conforme a la Ley N.° 29733 y su Reglamento, D.S. N.° 016-2024-JUS.{' '}
                    <a
                      href="https://www.gob.pe/institucion/anpd/normas-legales/2018427-29733-2011"
                      target="_blank"
                      rel="noreferrer"
                      className="fw-semibold"
                    >
                      Ver norma oficial
                    </a>
                  </div>
                </div>
              </div>

              {/* SECCIÓN 7: SELECCIÓN DE PLAN */}
              <section className="public-form-section public-form-section--plans public-plan-section">
                <div className="public-section-heading public-section-heading--plans">
                  <span className="public-section-index">07</span>
                  <div>
                    <h2>Selección de plan</h2>
                    <p>Elige la suscripción que mejor se adapta a tu empresa.</p>
                    {plansLoading && <small className="text-muted">Cargando tarifas desde la base de datos...</small>}
                    {plansError && <small className="text-danger d-block">{plansError}</small>}
                  </div>
                  
                  {/* Selector de Modalidad (Mensual vs Anual) */}
                  <div className="public-period-switch d-inline-flex p-1 rounded-pill border shadow-sm">
                    <button
                      type="button"
                      className={`btn btn-sm px-4 rounded-pill fw-bold transition-all border-0 ${tipoSuscripcion === 'MENSUAL' ? 'is-active shadow-sm text-white' : 'text-muted'}`}
                      onClick={() => setTipoSuscripcion('MENSUAL')}
                    >
                      Suscripción Mensual
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm px-4 rounded-pill fw-bold transition-all border-0 ${tipoSuscripcion === 'ANUAL' ? 'is-active shadow-sm text-white' : 'text-muted'}`}
                      onClick={() => setTipoSuscripcion('ANUAL')}
                    >
                      Suscripción Anual
                    </button>
                  </div>
                </div>

                <div className="row g-3 public-section-body">
                  {availablePlans.map((plan) => {
                    const details = PLAN_DETAILS[plan.key] || { docs: '', users: '', features: '' };
                    const price = subscriptionPrice(plan.id);
                    return (
                      <div key={plan.id} className="col-md-6 col-lg-4">
                        <div
                          onClick={() => setSelectedPlan(plan.key)}
                          className={`public-plan-card p-3.5 rounded-4 border position-relative ${
                            selectedPlan === plan.key ? 'is-selected shadow-sm' : ''
                          }`}
                        >
                          <div className="public-plan-card__header d-flex justify-content-between align-items-center">
                            <strong className="text-dark fs-6">{plan.name}</strong>
                            {selectedPlan === plan.key && (
                              <span className="public-selected-badge badge fw-bold text-white">Seleccionado</span>
                            )}
                          </div>
                          <span className={`public-price-badge badge fw-bold ${selectedPlan === plan.key ? 'is-selected' : ''}`}>
                            {price != null ? `S/ ${price.toFixed(2)}${tipoSuscripcion === 'ANUAL' ? '/año' : '/mes'}` : 'No disponible'}
                          </span>
                          <p className="small text-muted mb-1">{details.docs}</p>
                          <div className="d-flex gap-2 small text-muted">
                            <span>{details.users}</span>
                            <span>|</span>
                            <span>{details.features}</span>
                          </div>
                          <div className="text-end mt-1">
                            <span className="small text-muted">Precio correspondiente a la modalidad seleccionada</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <div className="public-submit-area">
                <button
                  type="submit"
                  disabled={isSubmitting || plansLoading || !selectedSubscription}
                  className="public-submit-button btn py-3 w-100 fw-bold d-flex align-items-center justify-content-center gap-2 text-white"
                >
                  {isSubmitting ? <RefreshCw size={18} className="spin" /> : <span>Enviar Datos e Ir a Pagar</span>}
                  <ArrowRight size={18} />
                </button>
              </div>
            </form>
          </div>
        )}

        {step === 2 && client && (
          <div className="row justify-content-center">
            <div className="col-12">
              <div className="card public-success-card text-center">
                <div className="mb-3">
                  <CheckCircle2 size={56} className="text-success" />
                </div>
                <h2 className="h4 fw-bold text-dark mb-2">¡Registro Exitoso!</h2>
                <p className="text-muted mb-4">
                  Estimado/a <strong className="text-dark">{client.razonSocial}</strong>, sus datos han sido registrados correctamente en el sistema.
                </p>

                {/* Banner Destacado: Solicitud de Captura de Pantalla */}
                <div className="alert alert-warning border-warning border-2 p-3 p-md-4 rounded-3 text-start mb-4 shadow-sm bg-warning bg-opacity-10">
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <Camera size={20} className="text-warning-emphasis" />
                    <h3 className="h6 fw-bold text-dark mb-0">AVISO IMPORTANTE: Envíenos una captura de este formulario</h3>
                  </div>
                  <p className="small text-dark mb-0 fw-semibold" style={{ lineHeight: '1.5' }}>
                    Por favor, <strong>tome una captura de pantalla de este formulario / resumen</strong> con sus datos de afiliación y envíenosla directamente por WhatsApp a su asesor o al canal oficial para proceder de inmediato con la activación de su cuenta y coordinar el acceso al sistema.
                  </p>
                </div>

                {/* Resumen de Datos del Afiliado */}
                <div className="bg-light p-4 rounded-3 text-start mb-4 border">
                  <h3 className="h6 fw-bold text-primary border-bottom pb-2 mb-3 text-uppercase" style={{ letterSpacing: '0.5px' }}>
                    Datos del Afiliado y Suscripción
                  </h3>

                  <div className="row g-2">
                    <div className="col-sm-6">
                      <span className="text-muted small d-block">Razón Social:</span>
                      <strong className="text-dark fs-6">{client.razonSocial}</strong>
                    </div>
                    {client.nombreComercial && (
                      <div className="col-sm-6">
                        <span className="text-muted small d-block">Nombre Comercial:</span>
                        <strong className="text-dark">{client.nombreComercial}</strong>
                      </div>
                    )}
                    <div className="col-sm-6">
                      <span className="text-muted small d-block">RUC:</span>
                      <strong className="text-dark font-monospace">{client.ruc}</strong>
                    </div>
                    <div className="col-sm-6">
                      <span className="text-muted small d-block">Modalidad de Entorno:</span>
                      <span className="badge bg-primary text-white">{client.entornoNombre || 'Producción'}</span>
                    </div>

                    <div className="col-12"><hr className="my-2 border-secondary border-opacity-25" /></div>

                    <div className="col-sm-6">
                      <span className="text-muted small d-block">Plan Contratado:</span>
                      <strong className="text-primary">{client.planContratado}</strong>
                      <span className="badge bg-secondary text-white ms-2">{client.tipoSuscripcion || 'MENSUAL'}</span>
                    </div>
                    <div className="col-sm-6">
                      <span className="text-muted small d-block">Monto a Facturar:</span>
                      <strong className="text-success fs-5">
                        S/ {client.montoMensual.toFixed(2)}
                        <small className="text-muted fs-6 fw-normal"> {client.tipoSuscripcion === 'ANUAL' ? '/ año' : '/ mes'}</small>
                      </strong>
                    </div>

                    <div className="col-12"><hr className="my-2 border-secondary border-opacity-25" /></div>

                    <div className="col-sm-6">
                      <span className="text-muted small d-block">Representante Legal:</span>
                      <strong className="text-dark">{[client.nombres, client.apellidos].filter(Boolean).join(' ') || 'Registrado'}</strong>
                      {client.dni && <span className="small text-muted ms-1">(DNI: {client.dni})</span>}
                    </div>
                    <div className="col-sm-6">
                      <span className="text-muted small d-block">Contacto (Celular / WhatsApp):</span>
                      <strong className="text-dark">{client.telefono || 'No registrado'}</strong>
                    </div>
                    <div className="col-sm-6">
                      <span className="text-muted small d-block">Correo Electrónico:</span>
                      <strong className="text-dark">{client.email || 'No registrado'}</strong>
                    </div>
                    <div className="col-sm-6">
                      <span className="text-muted small d-block">Dirección Comercial o Fiscal:</span>
                      <strong className="text-dark">
                        {[client.direccion, client.distrito, client.provincia, client.departamento].filter(Boolean).join(', ') || 'No registrada'}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="alert alert-info d-flex align-items-start gap-2 text-start mb-0">
                  <Info size={20} className="flex-shrink-0 mt-0.5" />
                  <div className="small">
                    Nos comunicaremos con usted al número registrado para coordinar la activación de sus accesos y programar su capacitación.
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
          </div>
          <aside className="public-side-panel" aria-label="Información del registro">
            <div className="public-aside-card public-aside-card--progress">
              <span className="public-aside-kicker">TU REGISTRO</span>
              <h2>{step === 1 ? 'Todo listo para comenzar' : 'Registro completado'}</h2>
              <p>{step === 1 ? 'Avanza por los datos de tu empresa y elige una suscripción.' : 'Ya tenemos tus datos. Un asesor te contactará para activar el servicio.'}</p>
              <div className="public-aside-progress"><span style={{ width: step === 1 ? '50%' : '100%' }} /></div>
              <small>Paso {step} de 2</small>
            </div>
            <div className="public-aside-card public-aside-card--help">
              <span className="public-aside-icon"><FileText size={20} /></span>
              <h3>Antes de empezar</h3>
              <p>Ten a mano la información de tu empresa, los datos del representante y el plan que deseas contratar.</p>
              <ul>
                <li><CheckCircle2 size={16} /> Datos empresariales</li>
                <li><CheckCircle2 size={16} /> Representante legal</li>
                <li><CheckCircle2 size={16} /> Modalidad y plan</li>
              </ul>
            </div>
            <div className="public-aside-support"><Headphones size={19} /><span><strong>¿Necesitas ayuda?</strong><small>Un asesor puede acompañarte en el registro.</small></span></div>
          </aside>
        </div>
      </main>
      <footer className="public-footer"><span>© Miquipu · Facturación electrónica</span><span>Un registro claro y seguro para tu empresa</span></footer>
    </div>
  );
}
