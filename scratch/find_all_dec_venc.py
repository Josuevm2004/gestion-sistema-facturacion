import psycopg2
from psycopg2.extras import RealDictCursor

DB_URL = "postgresql://josuevm18:yK9b7gYvRHi6oZMYCKQllw@brass-ogress-19371.jxf.gcp-us-east1.cockroachlabs.cloud:26257/defaultdb?sslmode=require"
conn = psycopg2.connect(DB_URL)
cur = conn.cursor(cursor_factory=RealDictCursor)

# Let's inspect active services with fecha_fin in Dec 2026 (e.g. 2026-12-01)
cur.execute("""
    SELECT c.id, c.ruc, c.razon_social, sc.id as sc_id, sc.fecha_inicio, sc.fecha_fin, sc.fecha_capacitacion, sc.estado,
           latest_pago.fecha_pago, latest_pago.monto, latest_pago.obs as pago_obs
    FROM cliente c
    JOIN servicio_cliente sc ON c.id = sc.cliente_id AND sc.estado = 'ACTIVO'
    LEFT JOIN LATERAL (
        SELECT p.fecha_pago, p.monto, p.observaciones as obs
        FROM pago p
        JOIN venta v ON p.venta_id = v.id
        WHERE v.cliente_id = c.id
        ORDER BY p.fecha_pago DESC
        LIMIT 1
    ) latest_pago ON true
    WHERE sc.fecha_fin >= '2026-12-01' AND sc.fecha_fin < '2026-12-02'
    ORDER BY latest_pago.fecha_pago ASC
""")

print("=== CLIENTES ACTIVOS CON VENCIMIENTO 01/12/2026 ===")
for r in cur.fetchall():
    fp = r['fecha_pago']
    f_dia = fp.day if fp else None
    f_mes = fp.month if fp else None
    cap = r['fecha_capacitacion']
    c_dia = cap.day if cap else None
    c_mes = cap.month if cap else None
    print(f"RUC: {r['ruc']} | SC_ID: {r['sc_id']} | SC: {r['fecha_inicio']} -> {r['fecha_fin']} | Cap: {cap} | Pago: {fp} (mes {f_mes}, dia {f_dia}, monto {r['monto']}) | {r['razon_social']}")

cur.close()
conn.close()
