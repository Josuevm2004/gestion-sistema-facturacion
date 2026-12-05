package com.facturacion.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "cliente")
public class Cliente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 11)
    private String ruc;

    @Column(name = "usuario_sol", nullable = false, length = 50)
    private String usuarioSol;

    @Column(name = "clave_sol_cifrada", nullable = false, length = 500)
    private String claveSolCifrada;

    @Column(name = "razon_social", nullable = false, length = 150)
    private String razonSocial;

    @Column(name = "nombre_comercial", length = 150)
    private String nombreComercial;

    @Column(length = 255)
    private String direccion;

    @Column(length = 20)
    private String telefono;

    @Column(length = 100)
    private String email;

    @Column(length = 100)
    private String nombres;

    @Column(length = 100)
    private String apellidos;

    @Column(length = 20)
    private String dni;

    @Column(name = "email_personal", length = 100)
    private String emailPersonal;

    @Column(name = "telefono_personal", length = 20)
    private String telefonoPersonal;

    @Column(length = 50)
    private String departamento;

    @Column(length = 50)
    private String provincia;

    @Column(length = 50)
    private String distrito;

    @Column(name = "usuario_admin_facturador", length = 50)
    private String usuarioAdminFacturador;

    @Column(name = "clave_temporal", length = 100)
    private String claveTemporal;

    @Column(name = "url_acceso", length = 255)
    private String urlAcceso;

    @Column(name = "usuario_wsp", length = 20)
    private String usuarioWsp;

    @Column(name = "dni_representante", length = 20)
    private String dniRepresentante;

    @Column(name = "correo_representante", length = 100)
    private String correoRepresentante;

    @Column(name = "primera_vez_o_proviene", length = 500)
    private String primeraVezOProviene;

    @Column(name = "usaba_sunat_anteriormente", length = 500)
    private String usabaSunatAnteriormente;

    @Column(name = "tipo_igv", length = 500)
    private String tipoIgv;

    @Column(name = "regimen_tributario", length = 50)
    private String regimenTributario;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "estado_id")
    private EstadoCliente estado;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "color_tag_id")
    private ColorTag colorTag;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "entorno_id")
    private Entorno entorno;

    @Column(nullable = false)
    private Boolean activo = true;

    @Column(nullable = false)
    private Boolean avisado = false;

    @Column(name = "fecha_eliminacion")
    private LocalDateTime fechaEliminacion;

    @Column(name = "fecha_registro", nullable = false, updatable = false)
    private LocalDateTime fechaRegistro = LocalDateTime.now();

    @Column(name = "fecha_actualizacion", nullable = false)
    private LocalDateTime fechaActualizacion = LocalDateTime.now();

    @PreUpdate
    public void onUpdate() {
        this.fechaActualizacion = LocalDateTime.now();
    }

    public Cliente() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getRuc() { return ruc; }
    public void setRuc(String ruc) { this.ruc = ruc; }
    public String getUsuarioSol() { return usuarioSol; }
    public void setUsuarioSol(String usuarioSol) { this.usuarioSol = usuarioSol; }
    public String getClaveSolCifrada() { return claveSolCifrada; }
    public void setClaveSolCifrada(String claveSolCifrada) { this.claveSolCifrada = claveSolCifrada; }
    public String getRazonSocial() { return razonSocial; }
    public void setRazonSocial(String razonSocial) { this.razonSocial = razonSocial; }
    public String getNombreComercial() { return nombreComercial; }
    public void setNombreComercial(String nombreComercial) { this.nombreComercial = nombreComercial; }
    public String getDireccion() { return direccion; }
    public void setDireccion(String direccion) { this.direccion = direccion; }
    public String getTelefono() { return telefono; }
    public void setTelefono(String telefono) { this.telefono = telefono; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getNombres() { return nombres; }
    public void setNombres(String nombres) { this.nombres = nombres; }
    public String getApellidos() { return apellidos; }
    public void setApellidos(String apellidos) { this.apellidos = apellidos; }
    public String getDni() { return dni; }
    public void setDni(String dni) { this.dni = dni; }
    public String getEmailPersonal() { return emailPersonal; }
    public void setEmailPersonal(String emailPersonal) { this.emailPersonal = emailPersonal; }
    public String getTelefonoPersonal() { return telefonoPersonal; }
    public void setTelefonoPersonal(String telefonoPersonal) { this.telefonoPersonal = telefonoPersonal; }
    public String getDepartamento() { return departamento; }
    public void setDepartamento(String departamento) { this.departamento = departamento; }
    public String getProvincia() { return provincia; }
    public void setProvincia(String provincia) { this.provincia = provincia; }
    public String getDistrito() { return distrito; }
    public void setDistrito(String distrito) { this.distrito = distrito; }
    public String getUsuarioAdminFacturador() { return usuarioAdminFacturador; }
    public void setUsuarioAdminFacturador(String usuarioAdminFacturador) { this.usuarioAdminFacturador = usuarioAdminFacturador; }
    public String getClaveTemporal() { return claveTemporal; }
    public void setClaveTemporal(String claveTemporal) { this.claveTemporal = claveTemporal; }
    public String getUrlAcceso() { return urlAcceso; }
    public void setUrlAcceso(String urlAcceso) { this.urlAcceso = urlAcceso; }
    public String getUsuarioWsp() { return usuarioWsp; }
    public void setUsuarioWsp(String usuarioWsp) { this.usuarioWsp = usuarioWsp; }
    public String getDniRepresentante() { return dniRepresentante; }
    public void setDniRepresentante(String dniRepresentante) { this.dniRepresentante = dniRepresentante; }
    public String getCorreoRepresentante() { return correoRepresentante; }
    public void setCorreoRepresentante(String correoRepresentante) { this.correoRepresentante = correoRepresentante; }
    public String getPrimeraVezOProviene() { return primeraVezOProviene; }
    public void setPrimeraVezOProviene(String primeraVezOProviene) { this.primeraVezOProviene = primeraVezOProviene; }
    public String getUsabaSunatAnteriormente() { return usabaSunatAnteriormente; }
    public void setUsabaSunatAnteriormente(String usabaSunatAnteriormente) { this.usabaSunatAnteriormente = usabaSunatAnteriormente; }
    public String getTipoIgv() { return tipoIgv; }
    public void setTipoIgv(String tipoIgv) { this.tipoIgv = tipoIgv; }
    public String getRegimenTributario() { return regimenTributario; }
    public void setRegimenTributario(String regimenTributario) { this.regimenTributario = regimenTributario; }
    public EstadoCliente getEstado() { return estado; }
    public void setEstado(EstadoCliente estado) { this.estado = estado; }
    public ColorTag getColorTag() { return colorTag; }
    public void setColorTag(ColorTag colorTag) { this.colorTag = colorTag; }
    public Entorno getEntorno() { return entorno; }
    public void setEntorno(Entorno entorno) { this.entorno = entorno; }
    public Boolean getActivo() { return activo; }
    public void setActivo(Boolean activo) { this.activo = activo; }
    public Boolean getAvisado() { return avisado != null ? avisado : false; }
    public void setAvisado(Boolean avisado) { this.avisado = avisado; }
    public LocalDateTime getFechaEliminacion() { return fechaEliminacion; }
    public void setFechaEliminacion(LocalDateTime fechaEliminacion) { this.fechaEliminacion = fechaEliminacion; }
    public LocalDateTime getFechaRegistro() { return fechaRegistro; }
    public void setFechaRegistro(LocalDateTime fechaRegistro) { this.fechaRegistro = fechaRegistro; }
    public LocalDateTime getFechaActualizacion() { return fechaActualizacion; }
    public void setFechaActualizacion(LocalDateTime fechaActualizacion) { this.fechaActualizacion = fechaActualizacion; }
}
