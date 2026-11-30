import psycopg2
from psycopg2.extras import RealDictCursor

DB_URL = "postgresql://josuevm18:yK9b7gYvRHi6oZMYCKQllw@brass-ogress-19371.jxf.gcp-us-east1.cockroachlabs.cloud:26257/defaultdb?sslmode=require"
conn = psycopg2.connect(DB_URL)
cur = conn.cursor(cursor_factory=RealDictCursor)

# 1. Clientes con fecha_capacitacion
cur.execute("""
    SELECT c.id, c.ruc, c.razon_social, sc.fecha_capacitacion, sc.fecha_inicio, sc.fecha_fin, sc.estado, sc.id as sc_id
    FROM cliente c
    JOIN servicio_cliente sc ON c.id = sc.cliente_id
    WHERE sc.fecha_capacitacion IS NOT NULL
      AND sc.fecha_capacitacion >= '2026-10-01'
    ORDER BY sc.fecha_capacitacion DESC
""")
print("=== CLIENTES CON CAPACITACION DESDE OCTUBRE ===")
for r in cur.fetchall():
    cap = r['fecha_capacitacion']
    dia = cap.day if cap else None
    print(f"RUC: {r['ruc']} | Cap: {cap} (dia {dia}) | SC inicio: {r['fecha_inicio']}, fin: {r['fecha_fin']}, estado: {r['estado']} | {r['razon_social']}")

# 2. Clientes con pagos en Noviembre 2026
cur.execute("""
    SELECT c.id, c.ruc, c.razon_social, p.fecha_pago, p.monto, p.observaciones as pago_obs,
           sc.id as sc_id, sc.fecha_inicio, sc.fecha_fin, sc.estado as sc_estado, sc.observaciones as sc_obs,
           v.tipo_prorrateo, v.monto_total
    FROM pago p
    JOIN venta v ON p.venta_id = v.id
    JOIN cliente c ON v.cliente_id = c.id
    LEFT JOIN servicio_cliente sc ON sc.venta_id = v.id
    WHERE p.fecha_pago >= '2026-11-01'
    ORDER BY p.fecha_pago ASC
""")
print("\n=== PAGOS EN NOVIEMBRE 2026 Y SUS SERVICIOS ASOCIADOS ===")
for r in cur.fetchall():
    fp = r['fecha_pago']
    dia = fp.day if fp else None
    print(f"RUC: {r['ruc']} | Pago: {fp} (dia {dia}), Monto: {r['monto']} | SC: {r['fecha_inicio']} -> {r['fecha_fin']} ({r['sc_estado']}) | Venta prorr: {r['tipo_prorrateo']} | {r['razon_social']}")

cur.close()
conn.close()
