import psycopg2
from psycopg2.extras import RealDictCursor

DB_URL = "postgresql://josuevm18:yK9b7gYvRHi6oZMYCKQllw@brass-ogress-19371.jxf.gcp-us-east1.cockroachlabs.cloud:26257/defaultdb?sslmode=require"

conn = psycopg2.connect(DB_URL)
cur = conn.cursor(cursor_factory=RealDictCursor)

rucs = [
    '10449275051',
    '20615368041',
    '10463190751',
    '20611528745',
    '10725517632',
    '10704658503',
    '10723219839',
]

for ruc in rucs:
    print("=" * 80)
    print(f"CLIENTE RUC: {ruc}")
    cur.execute("SELECT id, ruc, razon_social, estado_id, activo FROM cliente WHERE ruc = %s", (ruc,))
    c = cur.fetchone()
    if not c:
        print("  NO ENCONTRADO EN TABLA CLIENTE")
        continue
    cid = c['id']
    print(f"  ID: {cid} | Razón: {c['razon_social']} | EstadoID: {c['estado_id']} | Activo: {c['activo']}")

    # Servicios
    cur.execute("""
        SELECT id, venta_id, fecha_inicio, fecha_fin, fecha_capacitacion, estado, monto_prorrateo, dias_prorrateados, observaciones
        FROM servicio_cliente
        WHERE cliente_id = %s
        ORDER BY fecha_fin DESC, id DESC
    """, (cid,))
    servs = cur.fetchall()
    print("  SERVICIOS:")
    for sc in servs:
        print(f"    SC {sc['id']}: inicio={sc['fecha_inicio']}, fin={sc['fecha_fin']}, cap={sc['fecha_capacitacion']}, estado={sc['estado']}, prorr={sc['monto_prorrateo']}, dias={sc['dias_prorrateados']}, obs={sc['observaciones']}")

    # Ventas
    cur.execute("""
        SELECT v.id, v.suscripcion_id, v.tipo_venta, v.estado_venta, v.precio_lista, v.monto_total, v.tipo_prorrateo, v.monto_prorrateado, v.monto_prorrateo_adicional, v.dias_prorrateo_adicional, v.fecha_inicio_prorrateo_adicional, v.fecha_fin_prorrateo_adicional, v.fecha_venta, v.observaciones
        FROM venta v
        WHERE v.cliente_id = %s
        ORDER BY v.id DESC
    """, (cid,))
    ventas = cur.fetchall()
    print("  VENTAS:")
    for v in ventas:
        print(f"    Venta {v['id']}: tipo={v['tipo_venta']}, estado={v['estado_venta']}, lista={v['precio_lista']}, total={v['monto_total']}, prorr={v['tipo_prorrateo']}, prorr_adic={v['monto_prorrateo_adicional']}, dias_adic={v['dias_prorrateo_adicional']}, f_adic_ini={v['fecha_inicio_prorrateo_adicional']}, f_adic_fin={v['fecha_fin_prorrateo_adicional']}, fecha={v['fecha_venta']}, obs={v['observaciones']}")

    # Pagos
    cur.execute("""
        SELECT p.id, p.venta_id, p.monto, p.fecha_pago, p.medio_pago, p.codigo_operacion, p.observaciones
        FROM pago p
        JOIN venta v ON p.venta_id = v.id
        WHERE v.cliente_id = %s
        ORDER BY p.fecha_pago DESC
    """, (cid,))
    pagos = cur.fetchall()
    print("  PAGOS:")
    for p in pagos:
        print(f"    Pago {p['id']}: venta={p['venta_id']}, fecha={p['fecha_pago']}, monto={p['monto']}, medio={p['medio_pago']}, cod={p['codigo_operacion']}, obs={p['observaciones']}")

cur.close()
conn.close()
