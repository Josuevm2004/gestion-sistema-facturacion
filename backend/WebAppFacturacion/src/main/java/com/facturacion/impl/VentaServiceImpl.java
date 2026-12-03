package com.facturacion.impl;

import com.facturacion.entity.Cliente;
import com.facturacion.entity.EstadoCliente;
import com.facturacion.entity.HistorialEstadoCliente;
import com.facturacion.entity.Pago;
import com.facturacion.entity.ServicioCliente;
import com.facturacion.entity.Suscripcion;
import com.facturacion.entity.UsuarioAdmin;
import com.facturacion.entity.Venta;
import com.facturacion.enums.EstadoPago;
import com.facturacion.enums.EstadoServicio;
import com.facturacion.enums.EstadoVenta;
import com.facturacion.enums.MedioPago;
import com.facturacion.enums.TipoProrrateo;
import com.facturacion.enums.TipoSuscripcion;
import com.facturacion.enums.TipoVenta;
import com.facturacion.exception.ResourceNotFoundException;
import com.facturacion.exception.VentaInvalidaException;
import com.facturacion.repository.ClienteRepository;
import com.facturacion.repository.EstadoClienteRepository;
import com.facturacion.repository.HistorialEstadoClienteRepository;
import com.facturacion.repository.PagoRepository;
import com.facturacion.repository.ServicioClienteRepository;
import com.facturacion.repository.SuscripcionRepository;
import com.facturacion.repository.UsuarioAdminRepository;
import com.facturacion.repository.VentaRepository;
import com.facturacion.request.ProcesarOperacionVentaRequest;
import com.facturacion.service.VentaService;
import com.facturacion.util.ProrrateoCalculatorUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;

@Service
public class VentaServiceImpl implements VentaService {

    private static final LocalTime BILLING_CUTOFF_TIME = LocalTime.MIDNIGHT;

    @Autowired
    private VentaRepository ventaRepository;
    @Autowired
    private ClienteRepository clienteRepository;
    @Autowired
    private UsuarioAdminRepository usuarioAdminRepository;
    @Autowired
    private SuscripcionRepository suscripcionRepository;
    @Autowired
    private ServicioClienteRepository servicioClienteRepository;
    @Autowired
    private EstadoClienteRepository estadoClienteRepository;
    @Autowired
    private HistorialEstadoClienteRepository historialEstadoClienteRepository;
    @Autowired
    private PagoRepository pagoRepository;

    @Value("${app.billing.monthly-billing-day:1}")
    private int monthlyBillingDay;

    @Override
    @Transactional
    public Venta procesarOperacion(ProcesarOperacionVentaRequest request) {
        Cliente cliente = clienteRepository.findByIdAndActivoTrue(request.getClienteId())
                .orElseThrow(() -> new ResourceNotFoundException("Cliente no encontrado"));

        UsuarioAdmin vendedor = resolverVendedor(request.getVendedorId());
        Suscripcion suscripcion = resolverSuscripcion(request);
        TipoVenta tipo = request.getTipoVenta() != null ? request.getTipoVenta() : TipoVenta.RENOVACION;
        LocalDateTime fechaRef = LocalDateTime.now();

        List<Venta> ventasCliente = ventaRepository.findByClienteIdOrderByFechaVentaDesc(cliente.getId());
        if (tipo == TipoVenta.MEJORA_PLAN) {
            return procesarMejoraPlan(cliente, vendedor, suscripcion, request, ventasCliente, fechaRef);
        }

        if (!Boolean.TRUE.equals(request.getConProrrateo())
                && cliente.getEstado() != null
                && "HABILITADO".equalsIgnoreCase(cliente.getEstado().getNombre())) {
            Venta operacionReciente = encontrarOperacionPagadaReciente(ventasCliente, tipo, suscripcion, fechaRef);
            if (operacionReciente != null) {
                return operacionReciente;
            }
        }

        ServicioCliente servicioActual = servicioClienteRepository.findTopByClienteIdOrderByFechaFinDesc(cliente.getId()).orElse(null);
        validarOperacionVencida(tipo, cliente, servicioActual, fechaRef);
        Venta ventaPendiente = encontrarVentaPendienteParaOperacion(ventasCliente, tipo, suscripcion, servicioActual);
        Venta ventaAnterior = ventasCliente.stream()
                .filter(v -> v.getEstadoVenta() == EstadoVenta.PAGADA)
                .findFirst()
                .orElse(ventasCliente.isEmpty() ? null : ventasCliente.get(0));

        if (tipo == TipoVenta.RENOVACION
                && ventaAnterior != null
                && ventaAnterior.getSuscripcion() != null
                && !mismaSuscripcion(ventaAnterior, suscripcion)) {
            throw new ResourceNotFoundException(
                    "La renovación debe conservar el plan y la modalidad vigentes. Usa Cambio de Plan para modificarlos");
        }

        LocalDateTime fechaPagoReal = resolverFechaPagoReal(request, fechaRef);
        boolean conProrrateo = Boolean.TRUE.equals(request.getConProrrateo());
        boolean tieneDeudaPendiente = ventaPendiente != null
                && ventaPendiente.getMontoTotal() != null
                && (ventaPendiente.getTipoProrrateo() == TipoProrrateo.SEGUNDO_PRORRATEO
                    || ventaPendiente.getTipoProrrateo() == TipoProrrateo.PRIMER_PRORRATEO);
        boolean usarMontoPendienteProgramado = tieneDeudaPendiente || (!conProrrateo && debeUsarMontoPendienteProgramado(ventaPendiente, fechaRef));

        // Determinar si el cliente tiene servicio activo vigente actualmente (adelanto de pago / pago anticipado)
        boolean tieneServicioActivoVigente = servicioActual != null
                && servicioActual.getEstado() == EstadoServicio.ACTIVO
                && servicioActual.getFechaFin() != null
                && servicioActual.getFechaFin().toLocalDate().isAfter(
                        fechaPagoReal != null ? fechaPagoReal.toLocalDate() : fechaRef.toLocalDate());

        BigDecimal precioLista = suscripcion.getPrecio();
        LocalDate fechaInicioDate;
        if (tipo == TipoVenta.RENOVACION && tieneServicioActivoVigente) {
            // Flujo ADELANTO: Inicia exactamente donde termina el servicio activo actual
            fechaInicioDate = servicioActual.getFechaFin().toLocalDate();
            conProrrateo = false;
        } else if (tipo == TipoVenta.RENOVACION && !conProrrateo) {
            // Flujo REANUDAR CICLO: Mantiene el día 1 de corte mensual
            fechaInicioDate = resolverFechaInicioProrrateoProgramado(ventaPendiente, fechaRef);
            if (servicioActual != null && servicioActual.getFechaFin() != null) {
                LocalDate finPrevio = servicioActual.getFechaFin().toLocalDate();
                if (!finPrevio.isAfter(fechaRef.toLocalDate()) && finPrevio.plusMonths(2).isAfter(fechaRef.toLocalDate())) {
                    fechaInicioDate = finPrevio;
                }
            }
        } else {
            // Flujo RENOVACION CON PRORRATEO o CAMBIO_PLAN: inicia en la fecha real de pago
            fechaInicioDate = (fechaPagoReal != null ? fechaPagoReal.toLocalDate() : fechaRef.toLocalDate());
        }
        LocalDateTime fechaInicio = LocalDateTime.of(fechaInicioDate, LocalTime.NOON);

        BigDecimal descuentoProrrateo = BigDecimal.ZERO;
        BigDecimal montoTotal = precioLista;
        LocalDateTime fechaFin;
        int diasProrrateados;
        TipoProrrateo tipoProrrateo = TipoProrrateo.NINGUNO;
        BigDecimal montoAdicionalProrrateo = BigDecimal.ZERO;
        int diasProrrateoAdicional = 0;
        LocalDateTime fechaInicioProrrateoAdicional = null;
        LocalDateTime fechaFinProrrateoAdicional = null;
        boolean programarProrrateoEnSiguiente = false;
        BigDecimal montoProrrateoServicio = null;

        if (suscripcion.getTipoSuscripcion() == TipoSuscripcion.ANUAL) {
            fechaFin = fechaInicio.plusYears(1);
            diasProrrateados = 365;
            descuentoProrrateo = BigDecimal.ZERO;
            montoTotal = precioLista;
            if (request.getMonto() != null && request.getMonto().compareTo(BigDecimal.ZERO) > 0) {
                montoTotal = request.getMonto();
            }
        } else if (usarMontoPendienteProgramado && !conProrrateo) {
            // Flujo REANUDAR CICLO pagando venta programada pendiente (incluye regularizacion de prorrateo previo)
            descuentoProrrateo = ventaPendiente.getMontoProrrateado() != null ? ventaPendiente.getMontoProrrateado() : BigDecimal.ZERO;
            montoTotal = ventaPendiente.getMontoTotal() != null ? ventaPendiente.getMontoTotal() : precioLista;
            tipoProrrateo = ventaPendiente.getTipoProrrateo() != null ? ventaPendiente.getTipoProrrateo() : TipoProrrateo.NINGUNO;
            montoAdicionalProrrateo = ventaPendiente.getMontoProrrateoAdicional() != null ? ventaPendiente.getMontoProrrateoAdicional() : BigDecimal.ZERO;
            diasProrrateoAdicional = ventaPendiente.getDiasProrrateoAdicional() != null ? ventaPendiente.getDiasProrrateoAdicional() : 0;
            fechaInicioProrrateoAdicional = ventaPendiente.getFechaInicioProrrateoAdicional();
            fechaFinProrrateoAdicional = ventaPendiente.getFechaFinProrrateoAdicional();
            LocalDate fechaFinMensual = ProrrateoCalculatorUtil.calcularFechaFinMensual(fechaInicioDate, monthlyBillingDay);
            fechaFin = LocalDateTime.of(fechaFinMensual, BILLING_CUTOFF_TIME);
            diasProrrateados = Math.max(1, (int) java.time.temporal.ChronoUnit.DAYS.between(fechaInicioDate, fechaFin.toLocalDate()));
            if (request.getMonto() != null && request.getMonto().compareTo(BigDecimal.ZERO) > 0) {
                montoTotal = request.getMonto();
            }
        } else if (tipo == TipoVenta.RENOVACION && !conProrrateo) {
            // FLUJO: "Reanudar fecha de pago" o "Adelanto" (ciclo regular completo desde el dia de corte)
            fechaFin = LocalDateTime.of(fechaInicioDate.plusMonths(1), BILLING_CUTOFF_TIME);
            diasProrrateados = Math.max(1, (int) java.time.temporal.ChronoUnit.DAYS.between(fechaInicioDate, fechaFin.toLocalDate()));
            descuentoProrrateo = BigDecimal.ZERO;
            montoTotal = precioLista;
            if (request.getMonto() != null && request.getMonto().compareTo(BigDecimal.ZERO) > 0) {
                montoTotal = request.getMonto();
            }
        } else if ((tipo == TipoVenta.RENOVACION && conProrrateo) || tipo == TipoVenta.CAMBIO_PLAN) {
            // FLUJO: "Renovar con prorrateo" / "Cambio de plan" desde la fecha real de pago
            if (usarMontoPendienteProgramado) {
                descuentoProrrateo = ventaPendiente.getMontoProrrateado() != null ? ventaPendiente.getMontoProrrateado() : BigDecimal.ZERO;
                tipoProrrateo = ventaPendiente.getTipoProrrateo() != null ? ventaPendiente.getTipoProrrateo() : TipoProrrateo.NINGUNO;
                montoAdicionalProrrateo = ventaPendiente.getMontoProrrateoAdicional() != null ? ventaPendiente.getMontoProrrateoAdicional() : BigDecimal.ZERO;
                diasProrrateoAdicional = ventaPendiente.getDiasProrrateoAdicional() != null ? ventaPendiente.getDiasProrrateoAdicional() : 0;
                fechaInicioProrrateoAdicional = ventaPendiente.getFechaInicioProrrateoAdicional();
                fechaFinProrrateoAdicional = ventaPendiente.getFechaFinProrrateoAdicional();
                montoTotal = (request.getMonto() != null && request.getMonto().compareTo(BigDecimal.ZERO) > 0)
                        ? request.getMonto()
                        : (ventaPendiente.getMontoTotal() != null ? ventaPendiente.getMontoTotal() : precioLista);
            } else {
                montoTotal = (request.getMonto() != null && request.getMonto().compareTo(BigDecimal.ZERO) > 0)
                        ? request.getMonto()
                        : precioLista;
            }

            if (correspondeSegundoProrrateo(fechaInicioDate)) {
                // SEGUNDO PRORRATEO (Dias 10 al 31): plazo hasta 01/(M+2)
                ProrrateoCalculatorUtil.ResultadoSegundoProrrateo resSegundo =
                        ProrrateoCalculatorUtil.calcularSegundoProrrateo(precioLista, fechaInicioDate);
                LocalDate fechaCobroSegundo = resSegundo.fechaFin().plusDays(1);
                fechaFin = LocalDateTime.of(fechaCobroSegundo, BILLING_CUTOFF_TIME);
                diasProrrateados = Math.max(1, (int) java.time.temporal.ChronoUnit.DAYS.between(fechaInicioDate, fechaCobroSegundo));

                boolean pagoSegundoAdelantadoHoy = !usarMontoPendienteProgramado
                        && montoTotal.compareTo(precioLista.add(resSegundo.montoAdicional())) >= 0;
                if (pagoSegundoAdelantadoHoy) {
                    // El cliente ya pago el mes base + dias adicionales hoy -> siguiente cuota es regular
                    tipoProrrateo = TipoProrrateo.SEGUNDO_PRORRATEO;
                    montoAdicionalProrrateo = resSegundo.montoAdicional();
                    diasProrrateoAdicional = resSegundo.diasProrrateados();
                    fechaInicioProrrateoAdicional = LocalDateTime.of(resSegundo.fechaInicio(), LocalTime.NOON);
                    fechaFinProrrateoAdicional = LocalDateTime.of(resSegundo.fechaFin(), LocalTime.NOON);
                    descuentoProrrateo = BigDecimal.ZERO;
                    programarProrrateoEnSiguiente = false;
                } else {
                    // El cliente pago su mes base hoy -> la cuota del 01/(M+2) lleva el SEGUNDO_PRORRATEO
                    programarProrrateoEnSiguiente = true;
                    montoProrrateoServicio = precioLista;
                }
            } else if (fechaInicioDate.getDayOfMonth() != monthlyBillingDay) {
                // PRIMER PRORRATEO (Dias 2 al 9): plazo hasta 01/(M+1)
                ProrrateoCalculatorUtil.ResultadoProrrateo resPrimer =
                        ProrrateoCalculatorUtil.calcularHastaDiaCobro(precioLista, fechaInicioDate, monthlyBillingDay);
                LocalDate fechaFinMensual = ProrrateoCalculatorUtil.calcularFechaFinMensual(fechaInicioDate, monthlyBillingDay);
                fechaFin = LocalDateTime.of(fechaFinMensual, BILLING_CUTOFF_TIME);
                diasProrrateados = Math.max(1, (int) java.time.temporal.ChronoUnit.DAYS.between(fechaInicioDate, fechaFinMensual));

                boolean pagoReducidoHoy = !usarMontoPendienteProgramado
                        && montoTotal.compareTo(precioLista) < 0;
                if (pagoReducidoHoy) {
                    // El cliente pago solo los dias proporcionales hasta el dia 1 -> siguiente cuota es regular
                    tipoProrrateo = TipoProrrateo.PRIMER_PRORRATEO;
                    descuentoProrrateo = resPrimer.descuento();
                    programarProrrateoEnSiguiente = false;
                } else {
                    // El cliente pago 1 mes completo hoy -> la cuota del 01/(M+1) lleva el PRIMER_PRORRATEO
                    programarProrrateoEnSiguiente = true;
                    montoProrrateoServicio = resPrimer.montoFinal();
                }
            } else {
                fechaFin = LocalDateTime.of(fechaInicioDate.plusMonths(1), BILLING_CUTOFF_TIME);
                diasProrrateados = Math.max(1, (int) java.time.temporal.ChronoUnit.DAYS.between(fechaInicioDate, fechaFin.toLocalDate()));
            }
        } else {
            fechaFin = LocalDateTime.of(fechaInicioDate.plusMonths(1), BILLING_CUTOFF_TIME);
            diasProrrateados = Math.max(1, (int) java.time.temporal.ChronoUnit.DAYS.between(fechaInicioDate, fechaFin.toLocalDate()));
            descuentoProrrateo = BigDecimal.ZERO;
            montoTotal = precioLista;
            if (request.getMonto() != null && request.getMonto().compareTo(BigDecimal.ZERO) > 0) {
                montoTotal = request.getMonto();
            }
        }

        if (tipo == TipoVenta.CAMBIO_PLAN) {
            cancelarVentasPendientesCliente(cliente.getId(), null, fechaRef);
        } else {
            cancelarVentasPendientesCliente(cliente.getId(), ventaPendiente, fechaRef);
        }

        marcarServicioAnteriorComoVencido(servicioActual, fechaRef);

        Venta ventaProcesada = ventaPendiente != null && tipo == TipoVenta.RENOVACION ? ventaPendiente : new Venta();
        ventaProcesada.setCliente(cliente);
        ventaProcesada.setVendedor(vendedor);
        ventaProcesada.setSuscripcion(suscripcion);
        ventaProcesada.setTipoVenta(tipo);
        if (ventaProcesada.getVentaAnterior() == null) {
            ventaProcesada.setVentaAnterior(ventaAnterior);
        }
        ventaProcesada.setPrecioLista(precioLista);
        ventaProcesada.setMontoProrrateado(descuentoProrrateo);
        ventaProcesada.setTipoProrrateo(tipoProrrateo);
        ventaProcesada.setMontoProrrateoAdicional(montoAdicionalProrrateo);
        ventaProcesada.setDiasProrrateoAdicional(diasProrrateoAdicional);
        ventaProcesada.setFechaInicioProrrateoAdicional(fechaInicioProrrateoAdicional);
        ventaProcesada.setFechaFinProrrateoAdicional(fechaFinProrrateoAdicional);
        ventaProcesada.setMontoTotal(montoTotal);
        ventaProcesada.setEstadoVenta(EstadoVenta.PAGADA);
        ventaProcesada.setObservaciones(request.getObservaciones() != null
                ? request.getObservaciones()
                : (conProrrateo ? "Renovación con prorrateo por atraso de pago" : "Reanudación de fecha de pago desde corte"));
        ventaProcesada.setFechaVenta(fechaPagoReal);
        ventaProcesada.setFechaActualizacion(fechaRef);
        ventaProcesada = ventaRepository.save(ventaProcesada);

        registrarPagoSiNoExiste(cliente, ventaProcesada, tipo, montoTotal, fechaRef, request);
        activarServicio(cliente, ventaProcesada, fechaInicio, fechaFin,
                montoProrrateoServicio != null ? montoProrrateoServicio : montoTotal,
                diasProrrateados, fechaRef);
        crearSiguienteRenovacionPendiente(ventaProcesada, fechaFin, fechaInicioDate, programarProrrateoEnSiguiente);
        habilitarCliente(cliente, vendedor, tipo, montoTotal, fechaRef);

        return ventaProcesada;
    }

    @Override
    @Transactional
    public Venta procesarAdelantoPago(ProcesarOperacionVentaRequest request) {
        Cliente cliente = clienteRepository.findByIdAndActivoTrue(request.getClienteId())
                .orElseThrow(() -> new ResourceNotFoundException("Cliente no encontrado"));

        List<Venta> ventasCliente = ventaRepository.findByClienteIdOrderByFechaVentaDesc(cliente.getId());
        Venta ventaAnterior = ventasCliente.stream()
                .filter(v -> v.getEstadoVenta() == EstadoVenta.PAGADA)
                .findFirst()
                .orElse(ventasCliente.isEmpty() ? null : ventasCliente.get(0));

        ServicioCliente servicioActual = servicioClienteRepository.findTopByClienteIdOrderByFechaFinDesc(cliente.getId()).orElse(null);

        UsuarioAdmin vendedor = resolverVendedor(request.getVendedorId());
        if (vendedor == null && ventaAnterior != null && ventaAnterior.getVendedor() != null) {
            vendedor = ventaAnterior.getVendedor();
        }

        Suscripcion suscripcion = null;
        if (request.getSuscripcionId() != null || (request.getPlanId() != null && request.getTipoSuscripcion() != null)) {
            try {
                suscripcion = resolverSuscripcion(request);
            } catch (Exception ignored) {}
        }
        if (suscripcion == null) {
            suscripcion = ventasCliente.stream()
                    .filter(v -> v.getSuscripcion() != null)
                    .map(Venta::getSuscripcion)
                    .findFirst()
                    .orElse(null);
        }
        if (suscripcion == null && servicioActual != null && servicioActual.getVenta() != null && servicioActual.getVenta().getSuscripcion() != null) {
            suscripcion = servicioActual.getVenta().getSuscripcion();
        }
        if (suscripcion == null) {
            suscripcion = suscripcionRepository.findByPlanIdAndTipoSuscripcionAndActivoTrue(1L, TipoSuscripcion.MENSUAL)
                    .orElseGet(() -> suscripcionRepository.findAll().stream().filter(s -> Boolean.TRUE.equals(s.getActivo())).findFirst()
                            .orElseThrow(() -> new ResourceNotFoundException("No se encontró suscripción para procesar el adelanto")));
        }

        LocalDateTime fechaRef = LocalDateTime.now();
        LocalDateTime fechaPagoReal = resolverFechaPagoReal(request, fechaRef);

        if (cliente.getEstado() == null || !"HABILITADO".equalsIgnoreCase(cliente.getEstado().getNombre())) {
            throw new VentaInvalidaException("El cliente debe encontrarse en estado HABILITADO para registrar un adelanto de pago.");
        }

        if (servicioActual == null || servicioActual.getFechaFin() == null) {
            throw new VentaInvalidaException("El cliente no cuenta con un servicio previo activo para procesar adelanto.");
        }

        if (servicioActual.getEstado() != EstadoServicio.ACTIVO) {
            throw new VentaInvalidaException("No se puede adelantar pago: El servicio del cliente no se encuentra ACTIVO (estado actual: " 
                    + servicioActual.getEstado() + "). Para reactivar clientes vencidos debe utilizarse el flujo de Renovación.");
        }

        LocalDate hoy = fechaRef.toLocalDate();
        LocalDate vencimientoActual = servicioActual.getFechaFin().toLocalDate();

        if (!vencimientoActual.isAfter(hoy)) {
            throw new VentaInvalidaException("No se puede adelantar pago: El servicio del cliente ya venció o vence el día de hoy (" 
                    + vencimientoActual + "). Debe procesarse como Renovación para mantener su ciclo contractual.");
        }

        long diasRestantes = java.time.temporal.ChronoUnit.DAYS.between(hoy, vencimientoActual);
        if (diasRestantes > 10) {
            throw new VentaInvalidaException("No se puede adelantar pago: Al cliente aún le restan " + diasRestantes 
                    + " días de vigencia activa. Solo se permite adelantar pagos cuando faltan 10 días o menos para el vencimiento.");
        }

        // El nuevo periodo de adelanto inicia exactamente al finalizar la vigencia del servicio actual
        LocalDateTime fechaInicio = servicioActual.getFechaFin();
        LocalDateTime fechaFin;
        int diasProrrateados;
        if (suscripcion.getTipoSuscripcion() == TipoSuscripcion.ANUAL) {
            fechaFin = fechaInicio.plusYears(1);
            diasProrrateados = 365;
        } else {
            fechaFin = fechaInicio.plusMonths(1);
            diasProrrateados = Math.max(1, (int) java.time.temporal.ChronoUnit.DAYS.between(fechaInicio.toLocalDate(), fechaFin.toLocalDate()));
        }

        BigDecimal precioLista = suscripcion.getPrecio();
        BigDecimal montoTotal = precioLista;

        // Si ya existia una venta pendiente para este ciclo y plan especifico, se completa en vez de duplicar
        Venta ventaPendiente = encontrarVentaPendienteParaCiclo(ventasCliente, suscripcion, fechaInicio);

        Venta ventaAdelanto = ventaPendiente != null ? ventaPendiente : new Venta();

        if (request.getMonto() != null && request.getMonto().compareTo(BigDecimal.ZERO) > 0) {
            montoTotal = request.getMonto();
        } else if (ventaPendiente != null && ventaPendiente.getMontoTotal() != null && ventaPendiente.getMontoTotal().compareTo(BigDecimal.ZERO) > 0) {
            montoTotal = ventaPendiente.getMontoTotal();
        }

        // Cancelar unicamente pendientes obsoletas no relacionadas
        cancelarVentasPendientesCliente(cliente.getId(), ventaAdelanto, fechaRef);

        ventaAdelanto.setCliente(cliente);
        ventaAdelanto.setVendedor(vendedor);
        ventaAdelanto.setSuscripcion(suscripcion);
        ventaAdelanto.setTipoVenta(TipoVenta.RENOVACION);
        if (ventaAdelanto.getVentaAnterior() == null) {
            ventaAdelanto.setVentaAnterior(ventaAnterior);
        }
        ventaAdelanto.setPrecioLista(precioLista);
        if (ventaPendiente != null && ventaPendiente.getMontoProrrateado() != null) {
            ventaAdelanto.setMontoProrrateado(ventaPendiente.getMontoProrrateado());
        } else {
            ventaAdelanto.setMontoProrrateado(BigDecimal.ZERO);
        }
        ventaAdelanto.setMontoTotal(montoTotal);
        if (ventaPendiente != null) {
            if (ventaPendiente.getTipoProrrateo() != null && ventaPendiente.getTipoProrrateo() != TipoProrrateo.NINGUNO) {
                ventaAdelanto.setTipoProrrateo(ventaPendiente.getTipoProrrateo());
                ventaAdelanto.setMontoProrrateoAdicional(ventaPendiente.getMontoProrrateoAdicional());
                ventaAdelanto.setDiasProrrateoAdicional(ventaPendiente.getDiasProrrateoAdicional());
                ventaAdelanto.setFechaInicioProrrateoAdicional(ventaPendiente.getFechaInicioProrrateoAdicional());
                ventaAdelanto.setFechaFinProrrateoAdicional(ventaPendiente.getFechaFinProrrateoAdicional());
            }
        }
        ventaAdelanto.setEstadoVenta(EstadoVenta.PAGADA);
        ventaAdelanto.setObservaciones(request.getObservaciones() != null && !request.getObservaciones().isBlank()
                ? request.getObservaciones()
                : "Adelanto de Pago para el ciclo " + fechaInicio.toLocalDate() + " al " + fechaFin.toLocalDate());
        ventaAdelanto.setFechaVenta(fechaPagoReal);
        ventaAdelanto.setFechaActualizacion(fechaRef);
        ventaAdelanto = ventaRepository.save(ventaAdelanto);

        registrarPagoSiNoExiste(cliente, ventaAdelanto, TipoVenta.RENOVACION, montoTotal, fechaRef, request);

        // Activar el nuevo ciclo de servicio extendido
        activarServicio(cliente, ventaAdelanto, fechaInicio, fechaFin, montoTotal, diasProrrateados, fechaRef);

        crearSiguienteRenovacionPendiente(ventaAdelanto, fechaFin);
        habilitarCliente(cliente, vendedor, TipoVenta.RENOVACION, montoTotal, fechaRef);
        cliente.setAvisado(false);
        clienteRepository.save(cliente);

        return ventaAdelanto;
    }

    private void validarOperacionVencida(
            TipoVenta tipo,
            Cliente cliente,
            ServicioCliente servicio,
            LocalDateTime fechaRef) {
        // Para renovaciones y reanudaciones de pago no se bloquea por estado previo;
        // el objetivo comercial y operativo es habilitar al cliente y activar su nuevo periodo.
        if (tipo != TipoVenta.CAMBIO_PLAN) {
            return;
        }
        if (servicio != null && servicio.getEstado() == EstadoServicio.PENDIENTE_CAPACITACION) {
            throw new ResourceNotFoundException("El cliente aún está pendiente de capacitación");
        }
    }

    private void marcarServicioAnteriorComoVencido(ServicioCliente servicio, LocalDateTime fechaRef) {
        if (servicio != null
                && servicio.getEstado() == EstadoServicio.ACTIVO
                && servicio.getFechaFin() != null
                && !servicio.getFechaFin().toLocalDate().isAfter(fechaRef.toLocalDate())) {
            servicio.setEstado(EstadoServicio.VENCIDO);
            servicio.setFechaActualizacion(fechaRef);
            servicioClienteRepository.save(servicio);
        }
    }

    private Venta procesarMejoraPlan(
            Cliente cliente,
            UsuarioAdmin vendedor,
            Suscripcion nuevaSuscripcion,
            ProcesarOperacionVentaRequest request,
            List<Venta> ventasCliente,
            LocalDateTime fechaRef) {
        EstadoCliente estadoActual = cliente.getEstado();
        if (estadoActual == null || !"HABILITADO".equals(estadoActual.getNombre())) {
            throw new ResourceNotFoundException("La mejora de plan solo aplica a clientes con cuenta HABILITADA");
        }

        ServicioCliente servicioActual = servicioClienteRepository.findTopByClienteIdOrderByFechaFinDesc(cliente.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Servicio activo no encontrado para mejorar plan"));
        if (servicioActual.getEstado() != EstadoServicio.ACTIVO
                || servicioActual.getFechaInicio() == null
                || servicioActual.getFechaFin() == null
                || !servicioActual.getFechaFin().toLocalDate().isAfter(fechaRef.toLocalDate())) {
            throw new ResourceNotFoundException("El cliente no tiene un servicio activo vigente para mejorar plan");
        }

        Venta ventaActual = ventasCliente.stream()
                .filter(v -> v.getEstadoVenta() == EstadoVenta.PAGADA)
                .findFirst()
                .orElseGet(() -> ventasCliente.stream()
                        .filter(v -> v.getTipoVenta() == TipoVenta.ALTA)
                        .findFirst()
                        .orElse(null));
        if (ventaActual == null) {
            throw new ResourceNotFoundException("No existe una venta vigente para mejorar plan");
        }
        if (ventaActual.getSuscripcion() == null) {
            throw new ResourceNotFoundException("La venta vigente no tiene suscripción registrada");
        }
        if (nuevaSuscripcion.getTipoSuscripcion() != ventaActual.getSuscripcion().getTipoSuscripcion()) {
            throw new ResourceNotFoundException("Mejorar plan no cambia mensual/anual. Usa Cambio de Plan cuando el servicio venza");
        }

        BigDecimal precioActual = ventaActual.getSuscripcion().getPrecio();
        BigDecimal precioNuevo = nuevaSuscripcion.getPrecio();
        if (precioNuevo == null || precioActual == null || precioNuevo.compareTo(precioActual) <= 0) {
            throw new ResourceNotFoundException("La mejora debe ser hacia un plan de mayor precio");
        }

        BigDecimal diferenciaLista = precioNuevo.subtract(precioActual);
        LocalDate fechaBaseProrrateo = servicioActual.getFechaCapacitacion() != null
                ? servicioActual.getFechaCapacitacion().toLocalDate()
                : servicioActual.getFechaInicio().toLocalDate();
        // La mejora se cobra siempre por la diferencia completa entre planes.
        // El prorrateo del nuevo plan se actualiza por separado desde la capacitación.
        BigDecimal montoMejora = diferenciaLista;

        Venta mejora = new Venta();
        mejora.setCliente(cliente);
        // La mejora conserva el vendedor de la venta vigente. Solo se usa
        // otro vendedor cuando la operacion lo solicita explicitamente.
        UsuarioAdmin vendedorMejora = vendedor;
        if (request.getVendedorId() == null) {
            vendedorMejora = ventasCliente.stream()
                    .filter(v -> v.getTipoVenta() != TipoVenta.MEJORA_PLAN)
                    .filter(v -> v.getVendedor() != null)
                    .map(Venta::getVendedor)
                    .findFirst()
                    .orElse(ventaActual.getVendedor());
        }
        mejora.setVendedor(vendedorMejora);
        mejora.setSuscripcion(nuevaSuscripcion);
        mejora.setTipoVenta(TipoVenta.MEJORA_PLAN);
        mejora.setVentaAnterior(ventaActual);
        mejora.setPrecioLista(diferenciaLista);
        mejora.setMontoProrrateado(diferenciaLista.subtract(montoMejora).max(BigDecimal.ZERO));
        mejora.setMontoTotal(montoMejora);
        mejora.setEstadoVenta(EstadoVenta.PAGADA);
        mejora.setObservaciones(request.getObservaciones() != null
                ? request.getObservaciones()
                : "Mejora de plan sin modificar fecha de inicio ni vencimiento del servicio");
        mejora.setFechaVenta(fechaRef);
        mejora.setFechaActualizacion(fechaRef);
        mejora = ventaRepository.save(mejora);

        registrarPagoSiNoExiste(cliente, mejora, TipoVenta.MEJORA_PLAN, montoMejora, fechaRef);

        servicioActual.setFechaActualizacion(fechaRef);
        actualizarProrrateoVigente(servicioActual, precioNuevo, nuevaSuscripcion.getTipoSuscripcion(), fechaBaseProrrateo);
        servicioActual.setObservaciones("Plan mejorado a "
                + (nuevaSuscripcion.getPlan() != null ? nuevaSuscripcion.getPlan().getNombrePlan() : "nuevo plan")
                + " sin modificar vencimiento");
        servicioClienteRepository.save(servicioActual);
        actualizarRenovacionPendientePorMejora(
                cliente.getId(),
                nuevaSuscripcion,
                mejora,
                servicioActual,
                servicioActual.getFechaFin(),
                fechaRef
        );

        HistorialEstadoCliente h = new HistorialEstadoCliente();
        h.setCliente(cliente);
        h.setEstadoAnterior(estadoActual);
        h.setEstadoNuevo(estadoActual);
        h.setUsuarioAdmin(mejora.getVendedor());
        h.setMotivo("Mejora de plan registrada por S/ " + montoMejora + ". Fechas del servicio conservadas.");
        h.setFechaCambio(fechaRef);
        historialEstadoClienteRepository.save(h);

        return mejora;
    }

    private void actualizarRenovacionPendientePorMejora(
            Long clienteId,
            Suscripcion nuevaSuscripcion,
            Venta mejora,
            ServicioCliente servicioActual,
            LocalDateTime fechaFinServicio,
            LocalDateTime fechaRef) {
        Venta pendiente = ventaRepository.findByClienteIdOrderByFechaVentaDesc(clienteId).stream()
                .filter(v -> v.getEstadoVenta() == EstadoVenta.PENDIENTE_PAGO)
                .filter(v -> v.getTipoVenta() == TipoVenta.RENOVACION)
                .filter(v -> v.getFechaVenta() == null || !v.getFechaVenta().toLocalDate().isBefore(fechaRef.toLocalDate()))
                .min(Comparator.comparing(Venta::getFechaVenta, Comparator.nullsLast(Comparator.naturalOrder())))
                .orElse(null);

        if (pendiente == null) {
            pendiente = new Venta();
            pendiente.setCliente(mejora.getCliente());
            pendiente.setTipoVenta(TipoVenta.RENOVACION);
            pendiente.setEstadoVenta(EstadoVenta.PENDIENTE_PAGO);
        }

        pendiente.setVentaAnterior(mejora);
        pendiente.setSuscripcion(nuevaSuscripcion);
        pendiente.setVendedor(mejora.getVendedor());
        BigDecimal precioNuevo = nuevaSuscripcion.getPrecio();

        pendiente.setPrecioLista(precioNuevo);

        LocalDate fechaBaseProrrateo = (servicioActual != null && servicioActual.getFechaCapacitacion() != null)
                ? servicioActual.getFechaCapacitacion().toLocalDate()
                : (servicioActual != null && servicioActual.getFechaInicio() != null
                        ? servicioActual.getFechaInicio().toLocalDate()
                        : null);

        Venta ventaAnterior = mejora.getVentaAnterior();

        boolean eraSegundoProrrateo = (pendiente.getTipoProrrateo() == TipoProrrateo.SEGUNDO_PRORRATEO)
                || (ventaAnterior != null && ventaAnterior.getTipoProrrateo() == TipoProrrateo.SEGUNDO_PRORRATEO)
                || (ventaAnterior != null && ventaAnterior.getTipoVenta() == TipoVenta.ALTA
                        && correspondeSegundoProrrateo(fechaBaseProrrateo)
                        && nuevaSuscripcion.getTipoSuscripcion() == TipoSuscripcion.MENSUAL);

        boolean eraPrimerProrrateo = !eraSegundoProrrateo && (
                (pendiente.getTipoProrrateo() == TipoProrrateo.PRIMER_PRORRATEO)
                || (ventaAnterior != null && ventaAnterior.getTipoProrrateo() == TipoProrrateo.PRIMER_PRORRATEO)
        );

        if (nuevaSuscripcion.getTipoSuscripcion() == TipoSuscripcion.MENSUAL && eraSegundoProrrateo && fechaBaseProrrateo != null) {
            ProrrateoCalculatorUtil.ResultadoSegundoProrrateo resSegundo =
                    ProrrateoCalculatorUtil.calcularSegundoProrrateo(precioNuevo, fechaBaseProrrateo);

            Integer diasExistentes = pendiente.getDiasProrrateoAdicional() != null && pendiente.getDiasProrrateoAdicional() > 0
                    ? pendiente.getDiasProrrateoAdicional()
                    : (ventaAnterior != null && ventaAnterior.getDiasProrrateoAdicional() != null && ventaAnterior.getDiasProrrateoAdicional() > 0
                            ? ventaAnterior.getDiasProrrateoAdicional()
                            : null);

            int dias = diasExistentes != null ? diasExistentes : resSegundo.diasProrrateados();
            int diasDelMes = resSegundo.fechaInicio().lengthOfMonth();

            BigDecimal montoAdicional = (dias == resSegundo.diasProrrateados())
                    ? resSegundo.montoAdicional()
                    : precioNuevo.divide(BigDecimal.valueOf(diasDelMes), 10, RoundingMode.HALF_UP)
                            .multiply(BigDecimal.valueOf(dias))
                            .setScale(2, RoundingMode.HALF_UP);

            LocalDateTime fechaInicioAdicional = pendiente.getFechaInicioProrrateoAdicional() != null
                    ? pendiente.getFechaInicioProrrateoAdicional()
                    : (ventaAnterior != null && ventaAnterior.getFechaInicioProrrateoAdicional() != null
                            ? ventaAnterior.getFechaInicioProrrateoAdicional()
                            : LocalDateTime.of(resSegundo.fechaInicio(), LocalTime.NOON));

            LocalDateTime fechaFinAdicional = pendiente.getFechaFinProrrateoAdicional() != null
                    ? pendiente.getFechaFinProrrateoAdicional()
                    : (ventaAnterior != null && ventaAnterior.getFechaFinProrrateoAdicional() != null
                            ? ventaAnterior.getFechaFinProrrateoAdicional()
                            : LocalDateTime.of(resSegundo.fechaFin(), LocalTime.NOON));

            LocalDate fechaCobro = resSegundo.fechaFin().plusDays(1);

            pendiente.setTipoProrrateo(TipoProrrateo.SEGUNDO_PRORRATEO);
            pendiente.setMontoProrrateado(BigDecimal.ZERO);
            pendiente.setMontoProrrateoAdicional(montoAdicional);
            pendiente.setDiasProrrateoAdicional(dias);
            pendiente.setFechaInicioProrrateoAdicional(fechaInicioAdicional);
            pendiente.setFechaFinProrrateoAdicional(fechaFinAdicional);
            pendiente.setMontoTotal(precioNuevo.add(montoAdicional));
            pendiente.setFechaVenta(LocalDateTime.of(fechaCobro, LocalTime.NOON));
            pendiente.setObservaciones("Renovacion con segundo prorrateo del "
                    + fechaInicioAdicional.toLocalDate() + " al " + fechaFinAdicional.toLocalDate()
                    + " (" + (nuevaSuscripcion.getPlan() != null ? nuevaSuscripcion.getPlan().getNombrePlan() : "nuevo plan") + ")");

            if (servicioActual != null) {
                servicioActual.setMontoProrrateo(pendiente.getMontoTotal());
                servicioActual.setDiasProrrateados(dias);
                servicioClienteRepository.save(servicioActual);
            }
        } else if (nuevaSuscripcion.getTipoSuscripcion() == TipoSuscripcion.MENSUAL && eraPrimerProrrateo && fechaBaseProrrateo != null) {
            ProrrateoCalculatorUtil.ResultadoProrrateo resPrimer =
                    ProrrateoCalculatorUtil.calcularHastaDiaCobro(precioNuevo, fechaBaseProrrateo, monthlyBillingDay);

            LocalDate fechaCobro = ProrrateoCalculatorUtil.calcularFechaFinMensual(fechaBaseProrrateo, monthlyBillingDay);

            pendiente.setTipoProrrateo(TipoProrrateo.PRIMER_PRORRATEO);
            pendiente.setMontoProrrateado(resPrimer.descuento());
            pendiente.setMontoProrrateoAdicional(BigDecimal.ZERO);
            pendiente.setDiasProrrateoAdicional(0);
            pendiente.setFechaInicioProrrateoAdicional(null);
            pendiente.setFechaFinProrrateoAdicional(null);
            pendiente.setMontoTotal(resPrimer.montoFinal());
            pendiente.setFechaVenta(LocalDateTime.of(fechaCobro, LocalTime.NOON));
            pendiente.setObservaciones("Renovacion prorrateada del "
                    + (nuevaSuscripcion.getPlan() != null ? nuevaSuscripcion.getPlan().getNombrePlan() : "nuevo plan")
                    + " generada por capacitacion del " + fechaBaseProrrateo);

            if (servicioActual != null) {
                servicioActual.setMontoProrrateo(resPrimer.montoFinal());
                servicioActual.setDiasProrrateados(Math.max(1, resPrimer.diasTotales() - resPrimer.diasNoConsumidos()));
                servicioClienteRepository.save(servicioActual);
            }
        } else {
            // En una mejora de plan regular sin prorrateos, la siguiente renovación es el mes completo regular del nuevo plan
            pendiente.setTipoProrrateo(TipoProrrateo.NINGUNO);
            pendiente.setMontoProrrateado(BigDecimal.ZERO);
            pendiente.setMontoProrrateoAdicional(BigDecimal.ZERO);
            pendiente.setDiasProrrateoAdicional(0);
            pendiente.setFechaInicioProrrateoAdicional(null);
            pendiente.setFechaFinProrrateoAdicional(null);
            pendiente.setMontoTotal(precioNuevo);
            LocalDate fechaCobro = fechaFinServicio != null ? fechaFinServicio.toLocalDate() : fechaRef.toLocalDate().plusMonths(1);
            pendiente.setFechaVenta(LocalDateTime.of(fechaCobro, LocalTime.NOON));
            pendiente.setObservaciones("Renovacion mensual regular del " + (nuevaSuscripcion.getPlan() != null ? nuevaSuscripcion.getPlan().getNombrePlan() : "nuevo plan") + " para " + fechaCobro);
        }

        pendiente.setFechaActualizacion(fechaRef);
        pendiente = ventaRepository.save(pendiente);
        // Cancelar cualquier otra renovación pendiente obsoleta/duplicada del plan anterior
        cancelarVentasPendientesCliente(clienteId, pendiente, fechaRef);
    }

    private boolean correspondeSegundoProrrateo(LocalDate fechaBaseProrrateo) {
        return fechaBaseProrrateo != null
                && fechaBaseProrrateo.getDayOfMonth()
                >= ProrrateoCalculatorUtil.SECOND_PRORATION_TRANSITION_DAY;
    }

    private void actualizarProrrateoVigente(
            ServicioCliente servicio,
            BigDecimal precioNuevo,
            TipoSuscripcion tipoSuscripcion,
            LocalDate fechaBaseProrrateo) {
        servicio.setMontoProrrateo(precioNuevo);
        servicio.setDiasProrrateados(tipoSuscripcion == TipoSuscripcion.ANUAL ? 365 : 30);
        servicioClienteRepository.save(servicio);
    }

    private Venta encontrarVentaPendienteParaOperacion(
            List<Venta> ventasCliente,
            TipoVenta tipo,
            Suscripcion suscripcion,
            ServicioCliente servicioActual) {
        if (tipo != TipoVenta.RENOVACION || suscripcion == null) {
            return null;
        }

        LocalDate fechaEsperada = servicioActual != null && servicioActual.getFechaFin() != null
                ? servicioActual.getFechaFin().toLocalDate()
                : null;

        return ventasCliente.stream()
                .filter(v -> v.getEstadoVenta() == EstadoVenta.PENDIENTE_PAGO)
                .filter(v -> v.getTipoVenta() == TipoVenta.RENOVACION)
                .filter(v -> !esPendienteObsoleta(v, servicioActual))
                .filter(v -> mismaSuscripcion(v, suscripcion))
                .filter(v -> fechaEsperada == null || v.getFechaVenta() == null || Math.abs(java.time.temporal.ChronoUnit.DAYS.between(v.getFechaVenta().toLocalDate(), fechaEsperada)) <= 7)
                .sorted(Comparator.comparing(Venta::getFechaVenta, Comparator.nullsLast(Comparator.naturalOrder())))
                .findFirst()
                .orElse(null);
    }

    private Venta encontrarVentaPendienteParaCiclo(
            List<Venta> ventasCliente,
            Suscripcion suscripcion,
            LocalDateTime fechaInicioCiclo) {
        if (fechaInicioCiclo == null || suscripcion == null) {
            return null;
        }
        LocalDate fechaObjetivo = fechaInicioCiclo.toLocalDate();

        return ventasCliente.stream()
                .filter(v -> v.getEstadoVenta() == EstadoVenta.PENDIENTE_PAGO)
                .filter(v -> v.getTipoVenta() == TipoVenta.RENOVACION)
                .filter(v -> mismaSuscripcion(v, suscripcion))
                .filter(v -> v.getFechaVenta() != null && Math.abs(java.time.temporal.ChronoUnit.DAYS.between(v.getFechaVenta().toLocalDate(), fechaObjetivo)) <= 7)
                .sorted(Comparator.comparing(v -> Math.abs(java.time.temporal.ChronoUnit.DAYS.between(v.getFechaVenta().toLocalDate(), fechaObjetivo))))
                .findFirst()
                .orElse(null);
    }

    private boolean esPendienteObsoleta(Venta venta, ServicioCliente servicioActual) {
        return venta != null
                && venta.getFechaVenta() != null
                && servicioActual != null
                && servicioActual.getEstado() == EstadoServicio.ACTIVO
                && servicioActual.getFechaInicio() != null
                && venta.getFechaVenta().isBefore(servicioActual.getFechaInicio());
    }

    private boolean mismaSuscripcion(Venta venta, Suscripcion suscripcion) {
        return venta.getSuscripcion() != null
                && suscripcion != null
                && venta.getSuscripcion().getId() != null
                && venta.getSuscripcion().getId().equals(suscripcion.getId());
    }

    private Venta encontrarOperacionPagadaReciente(
            List<Venta> ventasCliente,
            TipoVenta tipo,
            Suscripcion suscripcion,
            LocalDateTime fechaRef) {
        return ventasCliente.stream()
                .filter(v -> v.getEstadoVenta() == EstadoVenta.PAGADA)
                .filter(v -> v.getTipoVenta() == tipo)
                .filter(v -> mismaSuscripcion(v, suscripcion))
                .filter(v -> (v.getFechaActualizacion() != null && !v.getFechaActualizacion().isBefore(fechaRef.minusSeconds(15)))
                        || (v.getFechaVenta() != null && !v.getFechaVenta().isBefore(fechaRef.minusSeconds(15))))
                .findFirst()
                .orElse(null);
    }

    private boolean debeUsarMontoPendienteProgramado(Venta ventaPendiente, LocalDateTime fechaRef) {
        return ventaPendiente != null
                && ventaPendiente.getMontoTotal() != null
                && ventaPendiente.getFechaVenta() != null
                && (ventaPendiente.getTipoProrrateo() == TipoProrrateo.SEGUNDO_PRORRATEO
                    || ventaPendiente.getTipoProrrateo() == TipoProrrateo.PRIMER_PRORRATEO
                    || !fechaRef.toLocalDate().isAfter(ventaPendiente.getFechaVenta().toLocalDate()));
    }

    private LocalDate resolverFechaInicioProrrateoProgramado(Venta ventaPendiente, LocalDateTime fechaRef) {
        LocalDate hoy = fechaRef.toLocalDate();
        int diaCobroHoy = Math.min(monthlyBillingDay, hoy.lengthOfMonth());
        LocalDate primerDiaMesActual = hoy.withDayOfMonth(diaCobroHoy);
        if (ventaPendiente != null && ventaPendiente.getFechaVenta() != null) {
            LocalDate fechaProgramada = ventaPendiente.getFechaVenta().toLocalDate();
            if (!fechaProgramada.isBefore(primerDiaMesActual)) {
                return fechaProgramada.withDayOfMonth(Math.min(monthlyBillingDay, fechaProgramada.lengthOfMonth()));
            }
        }
        return primerDiaMesActual;
    }

    private LocalDateTime resolverFechaPagoReal(ProcesarOperacionVentaRequest request, LocalDateTime fallback) {
        if (request != null && request.getFechaPago() != null && !request.getFechaPago().isBlank()) {
            try {
                String fp = request.getFechaPago().trim();
                if (fp.contains("T")) {
                    return LocalDateTime.parse(fp);
                } else {
                    return LocalDate.parse(fp).atTime(LocalTime.now());
                }
            } catch (Exception ignored) {}
        }
        return fallback;
    }

    private MedioPago resolverMedioPago(ProcesarOperacionVentaRequest request) {
        if (request != null && request.getMedioPago() != null && !request.getMedioPago().isBlank()) {
            try {
                return MedioPago.valueOf(request.getMedioPago().trim().toUpperCase());
            } catch (Exception ignored) {}
        }
        return MedioPago.TRANSFERENCIA;
    }

    private void cancelarVentasPendientesCliente(Long clienteId, Venta ventaExceptuada, LocalDateTime fechaRef) {
        List<Venta> pendientes = ventaRepository.findByClienteIdOrderByFechaVentaDesc(clienteId).stream()
                .filter(v -> v.getEstadoVenta() == EstadoVenta.PENDIENTE_PAGO)
                .filter(v -> ventaExceptuada == null || v.getId() == null || !v.getId().equals(ventaExceptuada.getId()))
                .toList();

        for (Venta pendiente : pendientes) {
            pendiente.setEstadoVenta(EstadoVenta.CANCELADA);
            pendiente.setFechaActualizacion(fechaRef);
        }
        if (!pendientes.isEmpty()) {
            ventaRepository.saveAll(pendientes);
        }
    }

    private void registrarPagoSiNoExiste(Cliente cliente, Venta venta, TipoVenta tipo, BigDecimal montoTotal, LocalDateTime fechaRef) {
        registrarPagoSiNoExiste(cliente, venta, tipo, montoTotal, fechaRef, null);
    }

    private void registrarPagoSiNoExiste(
            Cliente cliente,
            Venta venta,
            TipoVenta tipo,
            BigDecimal montoTotal,
            LocalDateTime fechaRef,
            ProcesarOperacionVentaRequest request) {
        Pago pagoExistente = pagoRepository.findTopByVentaIdAndEstadoPagoOrderByFechaRegistroDesc(venta.getId(), EstadoPago.PAGADO)
                .orElse(null);
        if (pagoExistente != null) {
            return;
        }

        LocalDateTime fechaPagoReal = resolverFechaPagoReal(request, fechaRef);
        MedioPago medioPago = resolverMedioPago(request);
        String codOp = (request != null && request.getCodigoOperacion() != null && !request.getCodigoOperacion().isBlank())
                ? request.getCodigoOperacion().trim()
                : tipo.name() + "-" + cliente.getId() + "-" + System.currentTimeMillis();

        Pago pago = new Pago();
        pago.setVenta(venta);
        pago.setCodigoOperacion(codOp);
        pago.setMonto(montoTotal);
        pago.setMedioPago(medioPago);
        pago.setEstadoPago(EstadoPago.PAGADO);
        pago.setFechaPago(fechaPagoReal);
        pago.setFechaRegistro(fechaRef);
        pago.setObservaciones(request != null && request.getObservaciones() != null && !request.getObservaciones().isBlank()
                ? request.getObservaciones()
                : "Pago registrado por " + tipo.name());
        pagoRepository.save(pago);
    }

    private void activarServicio(
            Cliente cliente,
            Venta venta,
            LocalDateTime fechaInicio,
            LocalDateTime fechaFin,
            BigDecimal montoTotal,
            int diasProrrateados,
            LocalDateTime fechaRef) {
        // Marcar como vencido cualquier servicio activo previo que ya haya finalizado en o antes de la fecha actual
        if (cliente != null && cliente.getId() != null) {
            List<ServicioCliente> serviciosPrevios = servicioClienteRepository.findByClienteIdOrderByFechaInicioDesc(cliente.getId());
            for (ServicioCliente previo : serviciosPrevios) {
                if (previo.getId() != null && (previo.getEstado() == EstadoServicio.ACTIVO || previo.getEstado() == EstadoServicio.BLOQUEADO)) {
                    if (previo.getFechaFin() != null && !previo.getFechaFin().isAfter(fechaRef)) {
                        previo.setEstado(EstadoServicio.VENCIDO);
                        previo.setFechaActualizacion(fechaRef);
                        servicioClienteRepository.save(previo);
                    }
                }
            }
        }

        ServicioCliente servicio = servicioClienteRepository.findByVentaId(venta.getId()).orElseGet(ServicioCliente::new);
        servicio.setCliente(cliente);
        servicio.setVenta(venta);
        servicio.setFechaInicio(fechaInicio);
        servicio.setFechaFin(fechaFin);
        if (venta.getTipoVenta() == TipoVenta.ALTA) {
            servicio.setFechaCapacitacion(fechaInicio);
        } else {
            LocalDateTime fechaCapOriginal = servicioClienteRepository.findTopByClienteIdOrderByFechaFinDesc(cliente.getId())
                    .map(ServicioCliente::getFechaCapacitacion)
                    .orElse(cliente.getFechaRegistro() != null ? cliente.getFechaRegistro() : fechaInicio);
            servicio.setFechaCapacitacion(fechaCapOriginal != null ? fechaCapOriginal : fechaInicio);
        }
        servicio.setEstado(EstadoServicio.ACTIVO);
        servicio.setMontoProrrateo(montoTotal);
        servicio.setDiasProrrateados(diasProrrateados);
        servicio.setObservaciones("Servicio activado por " + venta.getTipoVenta());
        if (servicio.getId() == null) {
            servicio.setFechaCreacion(fechaRef);
        }
        servicio.setFechaActualizacion(fechaRef);
        servicioClienteRepository.save(servicio);
    }

    private void habilitarCliente(Cliente cliente, UsuarioAdmin vendedor, TipoVenta tipo, BigDecimal montoTotal, LocalDateTime fechaRef) {
        EstadoCliente viejoEstado = cliente.getEstado();
        EstadoCliente estadoHabilitado = estadoClienteRepository.findByNombreAndActivoTrue("HABILITADO")
                .orElseGet(() -> {
                    EstadoCliente e = new EstadoCliente();
                    e.setNombre("HABILITADO");
                    e.setDescripcion("Cliente habilitado");
                    return estadoClienteRepository.save(e);
                });

        cliente.setEstado(estadoHabilitado);
        cliente.setAvisado(false);
        cliente.setFechaActualizacion(fechaRef);
        clienteRepository.save(cliente);

        HistorialEstadoCliente h = new HistorialEstadoCliente();
        h.setCliente(cliente);
        h.setEstadoAnterior(viejoEstado);
        h.setEstadoNuevo(estadoHabilitado);
        h.setUsuarioAdmin(vendedor);
        h.setMotivo("Operacion realizada: " + tipo.name() + " por S/ " + montoTotal);
        h.setFechaCambio(fechaRef);
        historialEstadoClienteRepository.save(h);
    }

    private UsuarioAdmin resolverVendedor(Long vendedorId) {
        if (vendedorId != null) {
            UsuarioAdmin vendedor = usuarioAdminRepository.findById(vendedorId).orElse(null);
            if (vendedor != null) {
                return vendedor;
            }
        }
        return usuarioAdminRepository.findAll().stream().findFirst().orElse(null);
    }

    private Suscripcion resolverSuscripcion(ProcesarOperacionVentaRequest request) {
        if (request.getPlanId() != null && request.getTipoSuscripcion() != null) {
            return suscripcionRepository.findByPlanIdAndTipoSuscripcionAndActivoTrue(request.getPlanId(), request.getTipoSuscripcion())
                    .orElseThrow(() -> new ResourceNotFoundException("Suscripcion no encontrada para el plan seleccionado"));
        }

        if (request.getSuscripcionId() != null) {
            Suscripcion suscripcion = suscripcionRepository.findById(request.getSuscripcionId()).orElse(null);
            if (suscripcion != null) {
                return suscripcion;
            }

            Suscripcion legacy = resolverSuscripcionLegacy(request.getSuscripcionId());
            if (legacy != null) {
                return legacy;
            }
        }

        throw new ResourceNotFoundException("Suscripcion no encontrada");
    }

    private Suscripcion resolverSuscripcionLegacy(Long legacySuscripcionId) {
        if (legacySuscripcionId == null || legacySuscripcionId < 1 || legacySuscripcionId > 10) {
            return null;
        }

        long planId = ((legacySuscripcionId - 1) / 2) + 1;
        TipoSuscripcion tipo = legacySuscripcionId % 2 == 0 ? TipoSuscripcion.ANUAL : TipoSuscripcion.MENSUAL;
        return suscripcionRepository.findByPlanIdAndTipoSuscripcionAndActivoTrue(planId, tipo).orElse(null);
    }

    private void crearSiguienteRenovacionPendiente(Venta ventaActual, LocalDateTime fechaFinServicio) {
        crearSiguienteRenovacionPendiente(ventaActual, fechaFinServicio, null, false);
    }

    private void crearSiguienteRenovacionPendiente(
            Venta ventaActual,
            LocalDateTime fechaFinServicio,
            LocalDate fechaInicioCiclo,
            boolean programarProrrateoEnSiguiente) {
        if (ventaActual.getId() == null
                || ventaActual.getSuscripcion() == null
                || fechaFinServicio == null
                || ventaRepository.existsByVentaAnteriorIdAndTipoVentaAndEstadoVenta(
                        ventaActual.getId(), TipoVenta.RENOVACION, EstadoVenta.PENDIENTE_PAGO)) {
            return;
        }

        BigDecimal precioLista = ventaActual.getSuscripcion().getPrecio();

        Venta siguienteVenta = new Venta();
        siguienteVenta.setCliente(ventaActual.getCliente());
        siguienteVenta.setVendedor(ventaActual.getVendedor());
        siguienteVenta.setSuscripcion(ventaActual.getSuscripcion());
        siguienteVenta.setTipoVenta(TipoVenta.RENOVACION);
        siguienteVenta.setVentaAnterior(ventaActual);
        siguienteVenta.setPrecioLista(precioLista);
        siguienteVenta.setEstadoVenta(EstadoVenta.PENDIENTE_PAGO);

        LocalDate fechaCobroDate = fechaFinServicio.toLocalDate();
        configurarSiguienteRenovacion(siguienteVenta, precioLista, fechaCobroDate, fechaInicioCiclo, programarProrrateoEnSiguiente);

        siguienteVenta.setFechaActualizacion(LocalDateTime.now());
        ventaRepository.save(siguienteVenta);
    }

    private void configurarSiguienteRenovacion(
            Venta siguienteVenta,
            BigDecimal precioLista,
            LocalDate fechaCobroDate,
            LocalDate fechaInicioCiclo,
            boolean programarProrrateoEnSiguiente) {
        if (programarProrrateoEnSiguiente
                && fechaInicioCiclo != null
                && siguienteVenta.getSuscripcion() != null
                && siguienteVenta.getSuscripcion().getTipoSuscripcion() == TipoSuscripcion.MENSUAL
                && fechaInicioCiclo.getDayOfMonth() != monthlyBillingDay) {
            if (correspondeSegundoProrrateo(fechaInicioCiclo)) {
                ProrrateoCalculatorUtil.ResultadoSegundoProrrateo resSegundo =
                        ProrrateoCalculatorUtil.calcularSegundoProrrateo(precioLista, fechaInicioCiclo);
                LocalDate fechaCobroSegundo = resSegundo.fechaFin().plusDays(1);
                siguienteVenta.setTipoProrrateo(TipoProrrateo.SEGUNDO_PRORRATEO);
                siguienteVenta.setMontoProrrateado(BigDecimal.ZERO);
                siguienteVenta.setMontoProrrateoAdicional(resSegundo.montoAdicional());
                siguienteVenta.setDiasProrrateoAdicional(resSegundo.diasProrrateados());
                siguienteVenta.setFechaInicioProrrateoAdicional(LocalDateTime.of(resSegundo.fechaInicio(), LocalTime.NOON));
                siguienteVenta.setFechaFinProrrateoAdicional(LocalDateTime.of(resSegundo.fechaFin(), LocalTime.NOON));
                siguienteVenta.setMontoTotal(precioLista.add(resSegundo.montoAdicional()));
                siguienteVenta.setFechaVenta(LocalDateTime.of(fechaCobroSegundo, LocalTime.NOON));
                siguienteVenta.setObservaciones(
                        "Renovacion con segundo prorrateo del " + resSegundo.fechaInicio() + " al " + resSegundo.fechaFin()
                );
                return;
            }

            ProrrateoCalculatorUtil.ResultadoProrrateo resPrimer =
                    ProrrateoCalculatorUtil.calcularHastaDiaCobro(precioLista, fechaInicioCiclo, monthlyBillingDay);
            LocalDate fechaCobroPrimer = ProrrateoCalculatorUtil.calcularFechaFinMensual(fechaInicioCiclo, monthlyBillingDay);
            siguienteVenta.setTipoProrrateo(TipoProrrateo.PRIMER_PRORRATEO);
            siguienteVenta.setMontoProrrateado(resPrimer.descuento());
            siguienteVenta.setMontoProrrateoAdicional(BigDecimal.ZERO);
            siguienteVenta.setDiasProrrateoAdicional(0);
            siguienteVenta.setFechaInicioProrrateoAdicional(null);
            siguienteVenta.setFechaFinProrrateoAdicional(null);
            siguienteVenta.setMontoTotal(resPrimer.montoFinal());
            siguienteVenta.setFechaVenta(LocalDateTime.of(fechaCobroPrimer, LocalTime.NOON));
            siguienteVenta.setObservaciones("Renovacion con primer prorrateo generada por renovacion del " + fechaInicioCiclo);
            return;
        }

        int diaCobro = fechaCobroDate.getDayOfMonth();
        boolean fueraDeCiclo = diaCobro != monthlyBillingDay;

        if (siguienteVenta.getSuscripcion() != null
                && siguienteVenta.getSuscripcion().getTipoSuscripcion() == TipoSuscripcion.MENSUAL
                && fueraDeCiclo) {
            if (diaCobro >= ProrrateoCalculatorUtil.SECOND_PRORATION_TRANSITION_DAY) {
                YearMonth ym = YearMonth.from(fechaCobroDate);
                int diasEnMes = ym.lengthOfMonth();
                int diasRestantes = Math.max(1, diasEnMes - diaCobro + 1);
                BigDecimal precioDiario = precioLista.divide(BigDecimal.valueOf(diasEnMes), 10, RoundingMode.HALF_UP);
                BigDecimal montoAdicional = precioDiario.multiply(BigDecimal.valueOf(diasRestantes)).setScale(2, RoundingMode.HALF_UP);

                LocalDate fechaFinAdicional = ym.atEndOfMonth();
                LocalDate fechaAlineacion = fechaFinAdicional.plusDays(1);

                siguienteVenta.setTipoProrrateo(TipoProrrateo.SEGUNDO_PRORRATEO);
                siguienteVenta.setMontoProrrateado(BigDecimal.ZERO);
                siguienteVenta.setMontoProrrateoAdicional(montoAdicional);
                siguienteVenta.setDiasProrrateoAdicional(diasRestantes);
                siguienteVenta.setFechaInicioProrrateoAdicional(LocalDateTime.of(fechaCobroDate, LocalTime.NOON));
                siguienteVenta.setFechaFinProrrateoAdicional(LocalDateTime.of(fechaFinAdicional, LocalTime.NOON));
                siguienteVenta.setMontoTotal(precioLista.add(montoAdicional));
                siguienteVenta.setFechaVenta(LocalDateTime.of(fechaAlineacion, LocalTime.NOON));
                String obsSegundo = "Renovacion con segundo prorrateo del " + fechaCobroDate + " al " + fechaFinAdicional;
                siguienteVenta.setObservaciones(obsSegundo);
                return;
            }

            ProrrateoCalculatorUtil.ResultadoProrrateo resultado =
                    ProrrateoCalculatorUtil.calcularHastaDiaCobro(precioLista, fechaCobroDate, monthlyBillingDay);
            LocalDate fechaFinMensual = ProrrateoCalculatorUtil.calcularFechaFinMensual(fechaCobroDate, monthlyBillingDay);
            siguienteVenta.setTipoProrrateo(TipoProrrateo.PRIMER_PRORRATEO);
            siguienteVenta.setMontoProrrateado(resultado.descuento());
            siguienteVenta.setMontoTotal(resultado.montoFinal());
            siguienteVenta.setFechaVenta(LocalDateTime.of(fechaFinMensual, LocalTime.NOON));
            String obsPrimer = "Renovacion con primer prorrateo del " + fechaCobroDate + " al " + fechaFinMensual;
            siguienteVenta.setObservaciones(obsPrimer);
            return;
        }

        siguienteVenta.setTipoProrrateo(TipoProrrateo.NINGUNO);
        siguienteVenta.setMontoProrrateado(BigDecimal.ZERO);
        siguienteVenta.setMontoProrrateoAdicional(BigDecimal.ZERO);
        siguienteVenta.setDiasProrrateoAdicional(0);
        siguienteVenta.setFechaInicioProrrateoAdicional(null);
        siguienteVenta.setFechaFinProrrateoAdicional(null);
        siguienteVenta.setMontoTotal(precioLista);
        siguienteVenta.setFechaVenta(LocalDateTime.of(fechaCobroDate, BILLING_CUTOFF_TIME));
        siguienteVenta.setObservaciones("Renovacion mensual regular para " + fechaCobroDate);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Venta> listarVentasPorCliente(Long clienteId) {
        return ventaRepository.findByClienteIdOrderByFechaVentaDesc(clienteId);
    }
}
