'use client';

import React from 'react';
import {
  Users,
  Search,
  Check,
  TrendingUp,
  MessageCircle,
  RotateCcw,
  UserPlus,
  SlidersHorizontal,
  MoreVertical,
  ChevronDown,
  Edit2,
  Trash2,
  Eye,
  MessageSquare,
  BellRing,
  CheckCircle2,
  CalendarPlus,
  Download,
} from 'lucide-react';
import PaginationControls from './PaginationControls';
import BillingMessageModal from '../modals/BillingMessageModal';
import RegistrarPagoModal from '../modals/RegistrarPagoModal';
import { exportTableToExcel } from '../utils/exportTableReport';
import { TableActionDropdown } from './TableActionDropdown';
import ClientPortal from './ClientPortal';
import { parseLocalDate, getDiffDays } from '@/lib/billing';

export type EntityId = number | string;
export type ColorTagType = 'VERDE' | 'ROJO' | 'AMARILLO' | 'AZUL' | string;
export type SubscriptionType = 'MENSUAL' | 'ANUAL' | string;

export type Client = {
  id: EntityId;
  ruc: string;
  razonSocial: string;
  nombreComercial?: string;
  email?: string;
  telefono?: string;
  telefonoPersonal?: string;
  usuarioWsp?: string;
  nombres?: string;
  apellidos?: string;
  dni?: string;
  emailPersonal?: string;
  direccion?: string;
  departamento?: string;
  provincia?: string;
  distrito?: string;
  regimenTributario?: string;
  usuarioSol?: string;
  claveSolCifrada?: string;
  planContratado?: string;
  tipoSuscripcion?: string;
  montoMensual?: number;
  montoSiguienteCobro?: number;
  precioPlan?: number;
  ventaId?: string;
  diasProrrateados?: number;
  tipoProrrateo?: string;
  montoProrrateoAdicional?: number;
  diasProrrateoAdicional?: number;
  fechaInicioProrrateoAdicional?: string;
  fechaFinProrrateoAdicional?: string;
  estadoCuenta?: string;
  estadoCapacitacion?: string;
  fechaRegistro?: string;
  fechaCreacion?: string;
  fechaInicioServicio?: string;
  fechaFinServicio?: string;
  fechaVencimientoMensual?: string;
  fechaCapacitacion?: string;
  vendedor?: string;
  vendedorId?: EntityId | null;
  linkSistema?: string;
  usuarioSistema?: string;
  claveSistema?: string;
  colorTag?: ColorTagType;
  colorCodigo?: string;
  avisado?: boolean;
  entornoId?: EntityId | null;
  entornoNombre?: string;
  dniRepresentante?: string;
  correoRepresentante?: string;
  primeraVezOProviene?: string;
  usabaSunatAnteriormente?: string;
  tipoIgv?: string;
  [key: string]: any;
};

export interface ColumnConfig {
  id: string;
  label: string;
  defaultVisible: boolean;
}

export const AVAILABLE_COLUMNS: ColumnConfig[] = [
  { id: 'index', label: '#', defaultVisible: true },
  { id: 'empresa', label: 'Empresa / Razón Social', defaultVisible: true },
  { id: 'ruc', label: 'RUC', defaultVisible: true },
  { id: 'representante', label: 'Representante Legal', defaultVisible: false },
  { id: 'dni', label: 'DNI / C.E.', defaultVisible: false },
  { id: 'regimen', label: 'Régimen Tributario', defaultVisible: true },
  { id: 'contacto', label: 'Contacto / Teléfono', defaultVisible: true },
  { id: 'usuarioWsp', label: 'Usuario WSP', defaultVisible: false },
  { id: 'plan', label: 'Plan / Suscripción', defaultVisible: true },
  { id: 'proximoCobro', label: 'Próximo Cobro', defaultVisible: true },
  { id: 'vencimiento', label: 'Vencimiento', defaultVisible: true },
  { id: 'plazo', label: 'Plazo (Días)', defaultVisible: true },
  { id: 'vendedor', label: 'Vendedor / Asesor', defaultVisible: true },
  { id: 'estado', label: 'Estado de Cuenta', defaultVisible: true },
  { id: 'avisado', label: 'Estado de Aviso', defaultVisible: true },
  { id: 'acciones', label: 'Acciones', defaultVisible: true },
];

const STORAGE_KEY = 'miquipu_clientes_columnas_visibles';

interface ClientesTodosTabProps {
  clients?: Client[];
  allFilteredClients: Client[];
  search?: string;
  setSearch?: (v: string) => void;
  searchTerm?: string;
  setSearchTerm?: (v: string) => void;
  regimenFilter: string;
  setRegimenFilter: (v: string) => void;
  planFilter: string;
  setPlanFilter: (v: string) => void;
  estadoCuentaFilter?: string;
  setEstadoCuentaFilter?: (v: string) => void;
  capacitacionFilter?: string;
  setCapacitacionFilter?: (v: string) => void;
  suscripcionFilter?: string;
  setSuscripcionFilter?: (v: string) => void;
  sellerFilter?: string;
  setSellerFilter?: (v: string) => void;
  uniqueSellers?: string[];
  handleAssignVendedor: (client: Client, vendedorName: string) => void;
  handleSelfAssignVendedor: (client: Client) => void;
  usersList?: Array<{ id: EntityId; nombre?: string; username?: string; activo?: boolean }>;
  showSolKeys?: Record<string, boolean>;
  setShowSolKeys?: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  currentUser: any;
  setEditingClient: (client: Client) => void;
  setMejoraPlanClient: (client: Client) => void;
  setMejoraPlanSeleccionado: (plan: string) => void;
  setDeletingClient: (client: Client) => void;
  onOpenCreateClient?: () => void;
  handleToggleAvisado?: (client: Client, nextAvisado?: boolean) => void;
  handleAdelantoPago?: (client: Client, monto?: number, observaciones?: string, paymentDetails?: any) => Promise<void> | void;
  handleRenovarPlan?: (client: Client, nuevoPlan?: string, nuevoTipo?: string, paymentDetails?: any) => Promise<void> | void;
  setHistoryClient?: (client: Client) => void;
}

export default function ClientesTodosTab({
  clients,
  allFilteredClients,
  search,
  setSearch,
  searchTerm,
  setSearchTerm,
  regimenFilter,
  setRegimenFilter,
  planFilter,
  setPlanFilter,
  estadoCuentaFilter = '',
  setEstadoCuentaFilter = () => {},
  capacitacionFilter = '',
  setCapacitacionFilter = () => {},
  suscripcionFilter = '',
  setSuscripcionFilter = () => {},
  sellerFilter = '',
  setSellerFilter = () => {},
  uniqueSellers = [],
  handleAssignVendedor,
  handleSelfAssignVendedor,
  usersList = [],
  currentUser,
  setEditingClient,
  setMejoraPlanClient,
  setMejoraPlanSeleccionado,
  setDeletingClient,
  onOpenCreateClient,
  handleToggleAvisado,
  handleAdelantoPago,
  handleRenovarPlan,
  setHistoryClient,
}: ClientesTodosTabProps) {
  const currentSearch = search !== undefined ? search : (searchTerm || '');
  const handleSearchChange = setSearch || setSearchTerm || (() => {});
  const [copiedMessageClientId, setCopiedMessageClientId] = React.useState<EntityId | null>(null);
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 10;

  // Estado del menú desplegable de acciones
  const [openActionClientId, setOpenActionClientId] = React.useState<EntityId | null>(null);

  // Modales adicionales unificados de Centro de Control
  const [billingMessageClient, setBillingMessageClient] = React.useState<Client | null>(null);
  const [adelantoClient, setAdelantoClient] = React.useState<Client | null>(null);
  const [avisadoFilter, setAvisadoFilter] = React.useState<string>('');
  const [cicloFilter, setCicloFilter] = React.useState<string>('');

  // Configuración de visibilidad de columnas
  const [visibleColumns, setVisibleColumns] = React.useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    AVAILABLE_COLUMNS.forEach((col) => {
      initial[col.id] = col.defaultVisible;
    });
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === 'object') {
            return { ...initial, ...parsed };
          }
        }
      } catch {}
    }
    return initial;
  });

  const [showColumnModal, setShowColumnModal] = React.useState(false);

  const toggleColumn = (columnId: string) => {
    setVisibleColumns((prev) => {
      const updated = { ...prev, [columnId]: !prev[columnId] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const setAllColumns = (visible: boolean) => {
    const updated: Record<string, boolean> = {};
    AVAILABLE_COLUMNS.forEach((c) => {
      updated[c.id] = visible;
    });
    setVisibleColumns(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  };

  const resetDefaultColumns = () => {
    const updated: Record<string, boolean> = {};
    AVAILABLE_COLUMNS.forEach((c) => {
      updated[c.id] = c.defaultVisible;
    });
    setVisibleColumns(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  };

  const formatRegimen = (value?: string) => {
    const labels: Record<string, string> = {
      MYPE_TRIBUTARIO: 'MYPE Tributario',
      REGIMEN_GENERAL: 'General',
      RER: 'RER',
      ESPECIAL: 'RER',
      NRUS: 'RUS',
      GENERAL: 'General',
    };
    return labels[value || ''] || value || '';
  };

  const buildAffiliationMessage = (client: Client) => {
    const nombreComercial = client.nombreComercial || client.razonSocial || '';
    const regimen = formatRegimen(client.regimenTributario);
    const celular = client.telefono || client.telefonoPersonal || client.usuarioWsp || '';
    const email = client.email || client.emailPersonal || '';

    const planRaw = (client.planContratado || '').toUpperCase().trim();
    const planFormatted = planRaw
      ? (planRaw.startsWith('PLAN ') ? planRaw : `PLAN ${planRaw}`)
      : '';
    const suscripcion = (client.tipoSuscripcion || 'MENSUAL').toUpperCase().trim();
    const planCompleto = planFormatted ? `${planFormatted} ${suscripcion}` : '';

    const esInterno = client.entornoNombre ? client.entornoNombre.toLowerCase().includes('interno') : false;

    if (esInterno) {
      return [
        '📌 *DATOS DE LA EMPRESA*',
        '',
        `👉🏼 Nombre Comercial:${nombreComercial ? ` ${nombreComercial}` : ''}`,
        ` 🌐 Modalidad:${client.entornoNombre ? ` ${client.entornoNombre}` : ' Control Interno'}`,
        '',
        `🔢 RUC:${client.ruc ? ` ${client.ruc}` : ''}`,
        `🗣️ DNI / C.E.:${client.dni ? ` ${client.dni}` : ''}`,
        `📞 Celular:${celular ? ` ${celular}` : ''}`,
        `📧 Correo (Tenga acceso actual):${email ? ` ${email}` : ''}`,
        `📍 Dirección Comercial o Fiscal:${client.direccion ? ` ${client.direccion}` : ''}`,
        '',
        ` 📍 Departamento:${client.departamento ? ` ${client.departamento}` : ''}`,
        ` 🏙️ Provincia:${client.provincia ? ` ${client.provincia}` : ''}`,
        ` 🏘️ Distrito:${client.distrito ? ` ${client.distrito}` : ''}`,
        '',
        ` 📦 Plan Mensual Contratado:${planCompleto ? ` ${planCompleto}` : ''}`,
      ].join('\n');
    }

    return [
      '📌 *DATOS DE LA EMPRESA*',
      '',
      `👉🏼 Nombre Comercial:${nombreComercial ? ` ${nombreComercial}` : ''}`,
      ` 📊 Régimen Tributario (RUS, RER, MYPE O GENERAL)${regimen ? `: ${regimen}` : ''}`,
      ` 🌐 Modalidad:${client.entornoNombre ? ` ${client.entornoNombre}` : ' Producción'}`,
      '',
      `🗣️ DNI / C.E.:${client.dni ? ` ${client.dni}` : ''}`,
      `📞 Celular:${celular ? ` ${celular}` : ''}`,
      `📧 Correo (Tenga acceso actual):${email ? ` ${email}` : ''}`,
      `📍 Dirección Comercial o Fiscal:${client.direccion ? ` ${client.direccion}` : ''}`,
      '',
      ` 📍 Departamento:${client.departamento ? ` ${client.departamento}` : ''}`,
      ` 🏙️ Provincia:${client.provincia ? ` ${client.provincia}` : ''}`,
      ` 🏘️ Distrito:${client.distrito ? ` ${client.distrito}` : ''}`,
      '',
      ` 📦 Plan Mensual Contratado:${planCompleto ? ` ${planCompleto}` : ''}`,
      '',
      ' 🔐 ACCESOS CLAVE SOL (ACTIVACIÓN A SUNAT) Enviar los datos reales que brinda la sunat, no enviar usuario secundario, protegemos sus datos según ley peruana de privacidad N° 29733.',
      ` 🔢 RUC:${client.ruc ? ` ${client.ruc}` : ''}`,
      `👤 Usuario SOL:${client.usuarioSol && client.usuarioSol !== 'SIN_USUARIO' ? ` ${client.usuarioSol}` : ''}`,
      `🔑 Contraseña SOL:${client.claveSolCifrada && client.claveSolCifrada !== 'SIN_CLAVE' ? ` ${client.claveSolCifrada}` : ''}`,
      `Número de DNI / C.E. (Diferente al dueño y socios, mayor de edad):${client.dniRepresentante ? ` ${client.dniRepresentante}` : ''}`,
      `Correo (Diferente al dueño y socios):${client.correoRepresentante ? ` ${client.correoRepresentante}` : ''}`,
      '',
      'PREGUNTAS ADICIONALES',
      '',
      `1. ¿Es su primera vez usando un sistema de facturación o viene de otro sistema de facturación?:${client.primeraVezOProviene ? ` ${client.primeraVezOProviene}` : ''}`,
      `2. ¿Usaba antes la plataforma de SUNAT para emitir comprobantes como boletas o facturas?:${client.usabaSunatAnteriormente ? ` ${client.usabaSunatAnteriormente}` : ''}`,
      `3. ¿Está usted pagando IGV normal o está exonerado? (Solo aplica para la selva):${client.tipoIgv ? ` ${client.tipoIgv}` : ''}`,
    ].join('\n');
  };

  const copyAffiliationMessage = async (client: Client) => {
    const message = buildAffiliationMessage(client);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(message);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = message;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedMessageClientId(client.id);
      setTimeout(() => {
        setCopiedMessageClientId(null);
      }, 2000);
    } catch (err) {
      console.error('No se pudo copiar el mensaje de afiliación', err);
    }
  };

  const hasActiveFilters = Boolean(
    currentSearch.trim() ||
    regimenFilter ||
    planFilter ||
    (estadoCuentaFilter && estadoCuentaFilter !== 'TODOS') ||
    (capacitacionFilter && capacitacionFilter !== 'TODOS') ||
    (suscripcionFilter && suscripcionFilter !== 'TODOS') ||
    sellerFilter ||
    avisadoFilter ||
    cicloFilter
  );

  const resetAllFilters = () => {
    handleSearchChange('');
    setRegimenFilter('');
    setPlanFilter('');
    setEstadoCuentaFilter('');
    setCapacitacionFilter('');
    setSuscripcionFilter('');
    setSellerFilter('');
    setAvisadoFilter('');
    setCicloFilter('');
  };

  // Clientes procesados con fechas de vencimiento, filtro de avisado y ciclo (prorrateo vs regular)
  const processedClients = React.useMemo(() => {
    return allFilteredClients
      .filter((c) => {
        if (avisadoFilter === 'AVISADO') {
          if (!c.avisado) return false;
        } else if (avisadoFilter === 'NO_AVISADO') {
          if (c.avisado) return false;
        }

        if (cicloFilter === 'PRORRATEO') {
          const rawTipoProrr = (c.tipoProrrateo || '').toUpperCase();
          const hasProrrateo =
            rawTipoProrr === 'PRIMER_PRORRATEO' ||
            rawTipoProrr === 'SEGUNDO_PRORRATEO' ||
            Number(c.diasProrrateoAdicional) > 0 ||
            Number(c.montoProrrateoAdicional) > 0 ||
            (Number(c.diasProrrateados) > 0 && Number(c.diasProrrateados) < 30);
          if (!hasProrrateo) return false;
        } else if (cicloFilter === 'REGULAR') {
          const rawTipoProrr = (c.tipoProrrateo || '').toUpperCase();
          const hasProrrateo =
            rawTipoProrr === 'PRIMER_PRORRATEO' ||
            rawTipoProrr === 'SEGUNDO_PRORRATEO' ||
            Number(c.diasProrrateoAdicional) > 0 ||
            Number(c.montoProrrateoAdicional) > 0 ||
            (Number(c.diasProrrateados) > 0 && Number(c.diasProrrateados) < 30);
          if (hasProrrateo) return false;
        }

        return true;
      })
      .map((c) => {
        const vencDate = parseLocalDate(c.fechaVencimientoMensual);
        const diffDays = getDiffDays(c.fechaVencimientoMensual);
        return { ...c, _vencDate: vencDate, _diffDays: diffDays };
      });
  }, [allFilteredClients, avisadoFilter, cicloFilter]);

  const totalPages = Math.max(1, Math.ceil(processedClients.length / pageSize));
  const visibleClients = React.useMemo(
    () => processedClients.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [processedClients, currentPage]
  );

  React.useEffect(() => {
    setCurrentPage(1);
  }, [
    currentSearch,
    regimenFilter,
    planFilter,
    estadoCuentaFilter,
    capacitacionFilter,
    suscripcionFilter,
    sellerFilter,
    avisadoFilter,
    cicloFilter,
    processedClients.length,
  ]);

  React.useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  const handleExportReport = () => {
    exportTableToExcel({
      filename: `Reporte_Clientes_General_${new Date().toISOString().slice(0, 10)}`,
      sheetName: 'Clientes',
      reportTitle: 'Reporte General de Clientes',
      reportSubtitle: 'Listado consolidado de cartera de clientes según filtros aplicados',
      columns: [
        { header: '#', key: 'idx', width: 40, align: 'center', getValue: (_, idx) => idx + 1 },
        { header: 'RUC', key: 'ruc', width: 110, align: 'center' },
        { header: 'Razón Social', key: 'razonSocial', width: 230 },
        { header: 'Nombre Comercial', key: 'nombreComercial', width: 180, getValue: (c) => c.nombreComercial || '—' },
        { header: 'Contacto / Teléfono', key: 'telefono', width: 130, getValue: (c) => c.telefono || c.telefonoPersonal || '—' },
        { header: 'Email', key: 'email', width: 180, getValue: (c) => c.email || c.emailPersonal || '—' },
        { header: 'Régimen', key: 'regimenTributario', width: 120, getValue: (c) => formatRegimen(c.regimenTributario) || '—' },
        { header: 'Plan Contratado', key: 'planContratado', width: 130, getValue: (c) => c.planContratado || 'Plan Estándar' },
        { header: 'Suscripción', key: 'tipoSuscripcion', width: 100, align: 'center', getValue: (c) => c.tipoSuscripcion || 'MENSUAL' },
        {
          header: 'Próximo Cobro (S/)',
          key: 'cobro',
          type: 'number',
          width: 120,
          getValue: (c) => Number(c.montoSiguienteCobro && Number(c.montoSiguienteCobro) > 0 ? c.montoSiguienteCobro : (c.montoMensual || c.precioPlan || 0)),
        },
        {
          header: 'Fecha Vencimiento',
          key: 'vencimiento',
          width: 120,
          align: 'center',
          getValue: (c) => c._vencDate ? c._vencDate.toLocaleDateString('es-PE') : (c.fechaVencimientoMensual ? new Date(c.fechaVencimientoMensual).toLocaleDateString('es-PE') : '—'),
        },
        { header: 'Estado Cuenta', key: 'estadoCuenta', width: 110, align: 'center', getValue: (c) => c.estadoCuenta || 'SIN_ESTADO' },
        { header: 'Capacitación', key: 'estadoCapacitacion', width: 110, align: 'center', getValue: (c) => c.estadoCapacitacion || '—' },
        { header: 'Asesor Comercial', key: 'vendedor', width: 140, getValue: (c) => c.vendedor || 'Por asignar' },
        {
          header: 'Fecha Registro',
          key: 'fechaRegistro',
          width: 110,
          align: 'center',
          getValue: (c) => c.fechaRegistro ? new Date(c.fechaRegistro).toLocaleDateString('es-PE') : '—',
        },
      ],
      data: processedClients,
    });
  };

  const visibleColumnCount = AVAILABLE_COLUMNS.filter((col) => visibleColumns[col.id]).length;

  return (
    <div className="w-100 admin-module admin-module--clients">
      <section className="admin-data-panel" aria-label="Listado de clientes">
      <div className="admin-module-heading d-flex justify-content-between align-items-center flex-wrap gap-3">
        <div className="d-flex align-items-center gap-3">
          <div className="section-header-icon section-header-icon-primary">
            <Users size={20} strokeWidth={2.2} />
          </div>
          <div>
            <h2 className="fw-bold text-dark mb-0 fs-5" style={{ letterSpacing: '-0.3px' }}>Gestión General de Clientes</h2>
            <small className="text-muted fw-semibold">Listado consolidado, monitoreo de vencimientos y cobranzas</small>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-wrap">
          {hasActiveFilters && (
            <button
              onClick={resetAllFilters}
              className="btn-meta-action btn-meta-action-secondary"
            >
              <RotateCcw size={13} />
              <span>Limpiar Filtros</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportReport}
            className="btn-meta-action btn-meta-action-secondary"
            title="Exportar listado actual de clientes a Excel"
          >
            <Download size={14} />
            <span>Exportar Reporte ({processedClients.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowColumnModal(true)}
            className="btn-meta-action btn-meta-action-secondary"
            title="Personalizar columnas visibles de la tabla"
          >
            <SlidersHorizontal size={14} />
            <span>Columnas ({visibleColumnCount})</span>
          </button>

          <span className="admin-badge-count-pill admin-badge-count-pill--primary">
            {processedClients.length} Registros
          </span>

          {onOpenCreateClient && (
            <button
              type="button"
              onClick={onOpenCreateClient}
              className="btn-meta-action btn-meta-action-primary"
              title="Crear un nuevo cliente de forma manual"
            >
              <UserPlus size={15} />
              <span>Crear Cliente</span>
            </button>
          )}
        </div>
      </div>

      {/* Panel Avanzado de Filtros (Stitch Style) */}
      <div className="stitch-filter-toolbar">
        <div className="row g-2 mb-2">
          <div className="col-lg-4 col-md-6">
            <div className="stitch-filter-search">
              <Search size={15} />
              <input
                type="text"
                className="form-control stitch-filter-input"
                placeholder="Buscar por RUC, Empresa, DNI, Teléfono..."
                value={currentSearch}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>
          </div>
          <div className="col-lg-2 col-md-3 col-6">
            <select
              className="form-select stitch-filter-select"
              value={estadoCuentaFilter}
              onChange={(e) => setEstadoCuentaFilter(e.target.value)}
            >
              <option value="">Estado: Todos</option>
              <option value="HABILITADO">Habilitado</option>
              <option value="POR_COBRAR">Por Cobrar</option>
              <option value="VENCIDO">Vencido</option>
              <option value="BLOQUEADO">Bloqueado</option>
              <option value="POR_CAPACITAR">Por Capacitar</option>
            </select>
          </div>
          <div className="col-lg-2 col-md-3 col-6">
            <select
              className="form-select stitch-filter-select"
              value={suscripcionFilter}
              onChange={(e) => setSuscripcionFilter(e.target.value)}
            >
              <option value="">Suscripción: Todas</option>
              <option value="MENSUAL">Mensual</option>
              <option value="ANUAL">Anual</option>
            </select>
          </div>
          <div className="col-lg-2 col-md-6 col-6">
            <select
              className="form-select stitch-filter-select"
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
            >
              <option value="">Plan: Todos</option>
              <option value="INICIA">Plan Inicia (S/ 19)</option>
              <option value="EMPRENDE">Plan Emprende (S/ 29)</option>
              <option value="IMPULSA">Plan Impulsa (S/ 39)</option>
              <option value="EMPRESARIAL">Plan Empresarial (S/ 59)</option>
              <option value="LIDER">Plan Líder (S/ 99)</option>
              <option value="LIDER_89">Plan Líder (S/ 89)</option>
              <option value="REST">Plan REST (S/ 129)</option>
              <option value="REST_109">Plan REST (S/ 109)</option>
            </select>
          </div>
          <div className="col-lg-2 col-md-6 col-6">
            <select
              className="form-select stitch-filter-select"
              value={regimenFilter}
              onChange={(e) => setRegimenFilter(e.target.value)}
            >
              <option value="">Régimen: Todos</option>
              <option value="MYPE_TRIBUTARIO">MYPE Tributario</option>
              <option value="REGIMEN_GENERAL">Régimen General</option>
              <option value="RER">RER</option>
              <option value="NRUS">Nuevo RUS</option>
            </select>
          </div>
        </div>

        <div className="row g-2">
          <div className="col-lg-3 col-md-4 col-6">
            <select
              className="form-select stitch-filter-select"
              value={capacitacionFilter}
              onChange={(e) => setCapacitacionFilter(e.target.value)}
            >
              <option value="">Capacitación: Todas</option>
              <option value="PENDIENTE">Pendiente de Capacitación</option>
              <option value="REALIZADA">Capacitado</option>
            </select>
          </div>
          <div className="col-lg-3 col-md-4 col-6">
            <select
              className="form-select stitch-filter-select"
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
            >
              <option value="">Vendedor: Todos</option>
              {uniqueSellers.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="col-lg-3 col-md-4 col-12">
            <select
              className="form-select stitch-filter-select"
              value={avisadoFilter}
              onChange={(e) => setAvisadoFilter(e.target.value)}
            >
              <option value="">Estado de Aviso: Todos</option>
              <option value="AVISADO">Sólo Avisados</option>
              <option value="NO_AVISADO">Sin Avisar (Pendientes)</option>
            </select>
          </div>
          <div className="col-lg-3 col-md-4 col-12">
            <select
              className="form-select stitch-filter-select"
              value={cicloFilter}
              onChange={(e) => setCicloFilter(e.target.value)}
            >
              <option value="">Ciclo: Todos</option>
              <option value="PRORRATEO">Con Prorrateo</option>
              <option value="REGULAR">Ciclo Regular</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabla de Clientes con Columnas Ajustables (TailAdmin Style) */}
      <div className="table-card-meta">
        <div className="table-responsive" style={{ minHeight: '380px' }}>
          <table className="table table-hover align-middle mb-0 table-meta">
          <thead>
            <tr>
              {visibleColumns.index && <th style={{ width: '45px' }} className="py-2.5">#</th>}
              {visibleColumns.empresa && <th className="py-2.5">Empresa / Razón Social</th>}
              {visibleColumns.ruc && <th className="py-2.5">RUC</th>}
              {visibleColumns.representante && <th className="py-2.5">Representante</th>}
              {visibleColumns.dni && <th className="py-2.5">DNI / C.E.</th>}
              {visibleColumns.regimen && <th className="py-2.5">Régimen</th>}
              {visibleColumns.contacto && <th className="py-2.5">Teléfono / Contacto</th>}
              {visibleColumns.usuarioWsp && <th className="py-2.5">Usuario WSP</th>}
              {visibleColumns.plan && <th className="py-2.5">Plan / Suscripción</th>}
              {visibleColumns.proximoCobro && <th className="py-2.5">Próximo Cobro</th>}
              {visibleColumns.vencimiento && <th className="py-2.5">Vencimiento</th>}
              {visibleColumns.plazo && <th className="py-2.5">Plazo</th>}
              {visibleColumns.vendedor && <th className="py-2.5">Vendedor</th>}
              {visibleColumns.estado && <th className="py-2.5">Estado</th>}
              {visibleColumns.avisado && <th className="py-2.5 text-center">Avisado</th>}
              {visibleColumns.acciones && <th className="py-2.5 text-center" style={{ minWidth: '130px' }}>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {visibleClients.length === 0 ? (
              <tr>
                <td colSpan={visibleColumnCount || 1} className="text-center text-muted py-4 fw-semibold">
                  No se encontraron clientes con los filtros seleccionados.
                </td>
              </tr>
            ) : (
              visibleClients.map((c, idx) => {
                const { _vencDate: vencDate, _diffDays: diffDays } = c;
                const estadoVisual = diffDays !== 9999 && diffDays <= 0 && c.estadoCuenta === 'HABILITADO'
                  ? 'VENCIDO'
                  : c.estadoCuenta;

                const cobroProximo = Number(c.montoSiguienteCobro && Number(c.montoSiguienteCobro) > 0 ? c.montoSiguienteCobro : (c.montoMensual || c.precioPlan || 0));
                const isNearExpiry = diffDays <= 3 && diffDays >= 0;
                const isExpired = diffDays <= 0;
                const clientInitial = c.razonSocial ? c.razonSocial.charAt(0).toUpperCase() : 'C';
                const isActionOpen = openActionClientId === c.id;

                return (
                  <tr
                    key={c.id}
                    className={isExpired ? 'bg-danger bg-opacity-10' : isNearExpiry ? 'bg-warning bg-opacity-10' : ''}
                    style={{ position: isActionOpen ? 'relative' : undefined, zIndex: isActionOpen ? 1050 : undefined }}
                  >
                    {visibleColumns.index && (
                      <td className="text-muted fw-semibold py-2.5">
                        {(currentPage - 1) * pageSize + idx + 1}
                      </td>
                    )}

                    {visibleColumns.empresa && (
                      <td className="py-2.5">
                        <div className="d-flex align-items-center gap-2.5">
                          <div className="d-flex align-items-center justify-content-center flex-shrink-0 fw-bold rounded-circle shadow-xs" style={{ width: '32px', height: '32px', minWidth: '32px', backgroundColor: '#EEF2FF', color: '#465FFF', fontSize: '0.78rem', border: '1px solid #DCE4FF' }}>
                            {clientInitial}
                          </div>
                          <div>
                            <span className="cell-title d-block">{c.razonSocial}</span>
                            {c.nombreComercial && c.nombreComercial !== c.razonSocial && (
                              <span className="cell-subtext">{c.nombreComercial}</span>
                            )}
                          </div>
                        </div>
                      </td>
                    )}

                    {visibleColumns.ruc && (
                      <td className="py-2.5">
                        <span className="cell-title font-monospace">{c.ruc}</span>
                      </td>
                    )}

                    {visibleColumns.representante && (
                      <td className="py-2.5">
                        {c.nombres || c.apellidos ? (
                          <span className="cell-title">
                            {c.nombres} {c.apellidos || ''}
                          </span>
                        ) : (
                          <span className="cell-subtext">Sin especificar</span>
                        )}
                      </td>
                    )}

                    {visibleColumns.dni && (
                      <td className="py-2.5">
                        {c.dni ? (
                          <span className="cell-title font-monospace">{c.dni}</span>
                        ) : (
                          <span className="cell-subtext">—</span>
                        )}
                      </td>
                    )}

                    {visibleColumns.regimen && (
                      <td className="py-2.5">
                        <span
                          className="badge px-2 py-1 text-dark fw-semibold"
                          style={{
                            fontSize: '0.74rem',
                            backgroundColor: '#F1F5F9',
                            border: '1px solid #CBD5E1',
                            borderRadius: '6px',
                          }}
                        >
                          {formatRegimen(c.regimenTributario)}
                        </span>
                      </td>
                    )}

                    {visibleColumns.contacto && (
                      <td className="py-2.5">
                        <span className="cell-title d-block">{c.telefono || c.telefonoPersonal || '—'}</span>
                        <span className="cell-subtext">{c.email || ''}</span>
                      </td>
                    )}

                    {visibleColumns.usuarioWsp && (
                      <td className="py-2.5">
                        {c.usuarioWsp ? (
                          <span className="badge-wsp-chip">{c.usuarioWsp}</span>
                        ) : (
                          <span className="cell-subtext">—</span>
                        )}
                      </td>
                    )}

                    {visibleColumns.plan && (
                      <td className="py-2.5">
                        <div className="d-flex align-items-center gap-1.5 flex-wrap">
                          <span className="badge-tag badge-plan-tag">{c.planContratado}</span>
                          <span className={`badge-tag ${c.tipoSuscripcion === 'ANUAL' ? 'badge-sub-anual' : 'badge-sub-mensual'}`}>
                            {c.tipoSuscripcion || 'MENSUAL'}
                          </span>
                        </div>
                        {c.entornoNombre && (
                          <span className="badge-tag badge-sub-entorno mt-1">
                            {c.entornoNombre}
                          </span>
                        )}
                      </td>
                    )}

                    {visibleColumns.proximoCobro && (
                      <td className="py-2.5">
                        <span className="cell-amount text-primary">S/ {cobroProximo.toFixed(2)}</span>
                      </td>
                    )}

                    {visibleColumns.vencimiento && (
                      <td className="py-2.5">
                        <span className={`cell-title ${isExpired ? 'text-danger' : isNearExpiry ? 'text-warning text-dark' : 'text-dark'}`}>
                          {vencDate
                            ? vencDate.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })
                            : 'Sin fecha'}
                        </span>
                      </td>
                    )}

                    {visibleColumns.plazo && (
                      <td className="py-2.5">
                        {diffDays === 9999 ? (
                          <span className="badge-tag badge-plazo-neutral">Sin fecha</span>
                        ) : diffDays === 0 ? (
                          <span className="badge-tag badge-plazo-today">
                            <span className="badge-dot badge-dot-danger badge-dot-pulse" />
                            HOY
                          </span>
                        ) : diffDays === 1 ? (
                          <span className="badge-tag badge-plazo-urgent">
                            <span className="badge-dot badge-dot-warning" />
                            Mañana
                          </span>
                        ) : diffDays > 1 && diffDays <= 3 ? (
                          <span className="badge-tag badge-plazo-urgent">
                            <span className="badge-dot badge-dot-warning" />
                            {diffDays} días
                          </span>
                        ) : diffDays >= 4 && diffDays <= 7 ? (
                          <span className="badge-tag badge-plazo-soon">
                            <span className="badge-dot badge-dot-info" />
                            {diffDays} días
                          </span>
                        ) : diffDays > 7 ? (
                          <span className="badge-tag badge-plazo-ok">
                            <span className="badge-dot badge-dot-success" />
                            {diffDays} días
                          </span>
                        ) : (
                          <span className="badge-tag badge-plazo-expired">
                            <span className="badge-dot badge-dot-danger" />
                            Vencido {Math.abs(diffDays)}d
                          </span>
                        )}
                      </td>
                    )}

                    {visibleColumns.vendedor && (
                      <td className="py-2.5">
                        {c.vendedor && c.vendedor !== 'Por asignar' && c.vendedor !== 'Sin Asignar' ? (
                          <span className="badge-seller-chip" title="Vendedor asignado">
                            {c.vendedor}
                          </span>
                        ) : currentUser?.rol === 'ADMIN' ? (
                          <select
                            className="form-select form-select-sm border-warning fw-semibold"
                            style={{ fontSize: '0.75rem', width: '130px' }}
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) handleAssignVendedor(c, e.target.value);
                            }}
                          >
                            <option value="" disabled>Asignar Asesor...</option>
                            {usersList.map((u) => (
                              <option key={u.id} value={u.nombre || u.username}>
                                {u.nombre || u.username}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <button
                            onClick={() => handleSelfAssignVendedor(c)}
                            className="btn btn-sm btn-outline-primary px-2 py-0.5"
                            style={{ fontSize: '0.75rem' }}
                          >
                            Asignarme
                          </button>
                        )}
                      </td>
                    )}

                    {visibleColumns.estado && (
                      <td className="py-2.5">
                        <span
                          className={`badge-fb ${
                            estadoVisual === 'HABILITADO'
                              ? 'badge-fb-success'
                              : estadoVisual === 'POR_COBRAR'
                              ? 'badge-fb-warning'
                              : estadoVisual === 'VENCIDO'
                              ? 'badge-fb-danger'
                              : 'badge-fb-secondary'
                          }`}
                        >
                          <span
                            className={`badge-dot ${
                              estadoVisual === 'HABILITADO'
                                ? 'badge-dot-success'
                                : estadoVisual === 'POR_COBRAR'
                                ? 'badge-dot-warning'
                                : estadoVisual === 'VENCIDO'
                                ? 'badge-dot-danger'
                                : 'badge-dot-neutral'
                            }`}
                          />
                          {estadoVisual || 'SIN ESTADO'}
                        </span>
                      </td>
                    )}

                    {visibleColumns.avisado && (
                      <td className="py-2.5 text-center">
                        {c.avisado ? (
                          <button
                            type="button"
                            className="btn-meta-action btn-meta-action-success shadow-sm"
                            style={{ fontSize: '0.74rem' }}
                            onClick={() => handleToggleAvisado?.(c, false)}
                            title="Cliente marcado como avisado. Clic para desmarcar."
                          >
                            <CheckCircle2 size={12} />
                            <span>Avisado</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-meta-action btn-meta-action-secondary shadow-sm"
                            style={{ fontSize: '0.74rem' }}
                            onClick={() => handleToggleAvisado?.(c, true)}
                            title="Marcar cliente como avisado para su cobranza"
                          >
                            <BellRing size={12} />
                            <span>Pendiente</span>
                          </button>
                        )}
                      </td>
                    )}

                    {visibleColumns.acciones && (
                      <td className="py-2.5 text-center">
                        <TableActionDropdown
                          isOpen={isActionOpen}
                          onToggle={() => setOpenActionClientId(isActionOpen ? null : c.id)}
                          onClose={() => setOpenActionClientId(null)}
                          buttonTitle="Opciones del cliente"
                          menuWidth={220}
                        >
                          {/* 1. Editar Datos */}
                          <button
                            type="button"
                            className="table-action-item item-primary"
                            onClick={() => {
                              setEditingClient(c);
                              setOpenActionClientId(null);
                            }}
                          >
                            <Edit2 size={15} />
                            <span>Editar Datos</span>
                          </button>

                          {/* 2. Mensaje de Cobranza (WhatsApp) */}
                          <button
                            type="button"
                            className="table-action-item item-success"
                            onClick={() => {
                              setBillingMessageClient(c);
                              setOpenActionClientId(null);
                            }}
                          >
                            <MessageSquare size={15} />
                            <span>Mensaje de Cobranza</span>
                          </button>

                          {/* 3. Copiar Afiliación */}
                          <button
                            type="button"
                            className="table-action-item"
                            onClick={() => {
                              copyAffiliationMessage(c);
                              setOpenActionClientId(null);
                            }}
                          >
                            <MessageCircle size={15} />
                            <span>{copiedMessageClientId === c.id ? '¡Copiado!' : 'Copiar Afiliación'}</span>
                          </button>

                          {/* 4. Avisar / Desmarcar */}
                          <button
                            type="button"
                            className="table-action-item"
                            onClick={() => {
                              handleToggleAvisado?.(c, !c.avisado);
                              setOpenActionClientId(null);
                            }}
                          >
                            {c.avisado ? (
                              <>
                                <CheckCircle2 size={15} className="text-success" />
                                <span>Desmarcar de Avisado</span>
                              </>
                            ) : (
                              <>
                                <BellRing size={15} className="text-secondary" />
                                <span>Marcar como Avisado</span>
                              </>
                            )}
                          </button>

                          {/* 5. Registrar Pago / Renovar */}
                          <button
                            type="button"
                            className="table-action-item item-primary"
                            onClick={() => {
                              setAdelantoClient(c);
                              setOpenActionClientId(null);
                            }}
                          >
                            <RotateCcw size={15} />
                            <span>Registrar Pago / Renovar</span>
                          </button>

                          {/* 6. Registrar Adelanto */}
                          <button
                            type="button"
                            className="table-action-item"
                            onClick={() => {
                              setAdelantoClient(c);
                              setOpenActionClientId(null);
                            }}
                          >
                            <CalendarPlus size={15} />
                            <span>Registrar Adelanto</span>
                          </button>

                          {/* 7. Ver Historial */}
                          <button
                            type="button"
                            className="table-action-item"
                            onClick={() => {
                              setHistoryClient?.(c);
                              setOpenActionClientId(null);
                            }}
                          >
                            <Eye size={15} />
                            <span>Ver Historial</span>
                          </button>

                          {/* 7. Mejorar Plan (Upgrade) */}
                          <button
                            type="button"
                            className="table-action-item"
                            onClick={() => {
                              setMejoraPlanClient(c);
                              setMejoraPlanSeleccionado(c.planContratado || '');
                              setOpenActionClientId(null);
                            }}
                          >
                            <TrendingUp size={15} />
                            <span>Mejorar Plan (Upgrade)</span>
                          </button>

                          {/* 8. Eliminar Cliente (solo ADMIN) */}
                          {currentUser?.rol === 'ADMIN' && (
                            <>
                              <div className="border-top my-1"></div>
                              <button
                                type="button"
                                className="table-action-item item-danger"
                                onClick={() => {
                                  setDeletingClient(c);
                                  setOpenActionClientId(null);
                                }}
                              >
                                <Trash2 size={15} />
                                <span>Eliminar Cliente</span>
                              </button>
                            </>
                          )}
                        </TableActionDropdown>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      </div>

      <PaginationControls
        currentPage={currentPage}
        totalItems={processedClients.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
      />
      </section>

      {/* Modal de Personalización de Columnas */}
      {showColumnModal && (
        <ClientPortal>
          <div
            className="modal fade show d-block admin-dialog admin-columns-modal"
            tabIndex={-1}
            style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000000 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowColumnModal(false);
            }}
          >
            <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content shadow-lg border-0 rounded-3">
              <div className="modal-header border-bottom py-3 px-4">
                <div className="d-flex align-items-center gap-2">
                  <div className="p-2 bg-primary bg-opacity-10 text-primary rounded-3">
                    <SlidersHorizontal size={18} />
                  </div>
                  <div>
                    <h5 className="modal-title fw-bold text-dark mb-0">Configuración de Columnas</h5>
                    <small className="text-muted">
                      Active o desactive las casillas para mostrar u ocultar columnas de la tabla
                    </small>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowColumnModal(false)}
                  aria-label="Cerrar"
                ></button>
              </div>

              <div className="modal-body p-4">
                <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom flex-wrap gap-2">
                  <span className="small text-muted fw-semibold">
                    Mostrando {visibleColumnCount} de {AVAILABLE_COLUMNS.length} columnas
                  </span>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-xs btn-outline-primary fw-semibold px-2.5 py-1"
                      style={{ fontSize: '0.78rem' }}
                      onClick={() => setAllColumns(true)}
                    >
                      Seleccionar Todas
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-outline-secondary fw-semibold px-2.5 py-1"
                      style={{ fontSize: '0.78rem' }}
                      onClick={resetDefaultColumns}
                    >
                      Restablecer por Defecto
                    </button>
                  </div>
                </div>

                <div className="row g-2">
                  {AVAILABLE_COLUMNS.map((col) => (
                    <div key={col.id} className="col-12 col-sm-6 col-md-4">
                      <div
                        className={`admin-column-option p-2.5 border rounded-2 d-flex align-items-center gap-2 transition-colors ${
                          visibleColumns[col.id] ? 'bg-light border-primary' : 'bg-white opacity-75'
                        }`}
                        style={{ cursor: 'pointer' }}
                        onClick={() => toggleColumn(col.id)}
                      >
                        <input
                          type="checkbox"
                          className="form-check-input mt-0 cursor-pointer"
                          id={`col-toggle-${col.id}`}
                          checked={Boolean(visibleColumns[col.id])}
                          onChange={() => toggleColumn(col.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <label
                          htmlFor={`col-toggle-${col.id}`}
                          className="form-check-label small fw-semibold text-dark mb-0 cursor-pointer flex-grow-1"
                        >
                          {col.label}
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="modal-footer border-top py-2.5 px-4 bg-light rounded-bottom-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
                <small className="text-muted">Las preferencias se guardan de forma persistente en su navegador.</small>
                <button
                  type="button"
                  className="btn-meta-action btn-meta-action-primary"
                  onClick={() => setShowColumnModal(false)}
                >
                  Aceptar y Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
        </ClientPortal>
      )}

      {/* Modal de Mensajes Inteligentes de Cobranza */}
      <BillingMessageModal
        client={billingMessageClient}
        onClose={() => setBillingMessageClient(null)}
        onAvisado={() => {
          if (billingMessageClient) {
            handleToggleAvisado?.(billingMessageClient, true);
          }
        }}
      />

      {/* Modal de Pago / Renovación / Adelanto */}
      {adelantoClient && (
        <RegistrarPagoModal
          client={adelantoClient}
          mode={
            adelantoClient.fechaFinServicio && new Date(adelantoClient.fechaFinServicio) >= new Date()
              ? 'ADELANTO'
              : 'REANUDAR_PAGO'
          }
          onClose={() => setAdelantoClient(null)}
          onConfirm={async (client, data) => {
            if (data.modalidad === 'ADELANTO' && handleAdelantoPago) {
              await handleAdelantoPago(client, data.monto, data.observaciones, {
                fechaPago: data.fechaPago,
                medioPago: data.medioPago,
                codigoOperacion: data.codigoOperacion,
                observaciones: data.observaciones,
              });
            } else if (handleRenovarPlan) {
              await handleRenovarPlan(client, undefined, undefined, {
                monto: data.monto,
                fechaPago: data.fechaPago,
                medioPago: data.medioPago,
                codigoOperacion: data.codigoOperacion,
                observaciones: data.observaciones,
                conProrrateo: data.conProrrateo,
                fechaInicioPeriodo: data.fechaInicioPeriodo,
                fechaFinPeriodo: data.fechaFinPeriodo,
              });
            }
            setAdelantoClient(null);
          }}
        />
      )}
    </div>
  );
}
