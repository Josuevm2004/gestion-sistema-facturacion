import psycopg2
from psycopg2.extras import RealDictCursor

DB_URL = "postgresql://josuevm18:yK9b7gYvRHi6oZMYCKQllw@brass-ogress-19371.jxf.gcp-us-east1.cockroachlabs.cloud:26257/defaultdb?sslmode=require"
conn = psycopg2.connect(DB_URL)
cur = conn.cursor(cursor_factory=RealDictCursor)

rucs = ['20615368041', '10463190751', '20611528745', '10725517632', '10704658503']

for ruc in rucs:
    print(f"\n--- RUC: {ruc} ---")
    cur.execute("SELECT id, ruc, razon_social, estado_id FROM cliente WHERE ruc = %s", (ruc,))
    c = cur.fetchone()
    cid = c['id']
    print(f"Razón: {c['razon_social']}")
    cur.execute("SELECT id, fecha_inicio, fecha_fin, fecha_capacitacion, estado, monto_prorrateo, dias_prorrateados, observaciones FROM servicio_cliente WHERE cliente_id = %s ORDER BY id DESC LIMIT 2", (cid,))
    for sc in cur.fetchall():
        print(f"  SC {sc['id']}: inicio={sc['fecha_inicio']}, fin={sc['fecha_fin']}, estado={sc['estado']}, obs={sc['observaciones']}")
    cur.execute("SELECT id, tipo_venta, estado_venta, monto_total, tipo_prorrateo, monto_prorrateo_adicional, dias_prorrateo_adicional, fecha_inicio_prorrateo_adicional, fecha_fin_prorrateo_adicional, fecha_venta, observaciones FROM venta WHERE cliente_id = %s ORDER BY id DESC LIMIT 3", (cid,))
    for v in cur.fetchall():
        print(f"  Venta {v['id']}: tipo={v['tipo_venta']}, estado={v['estado_venta']}, total={v['monto_total']}, prorr={v['tipo_prorrateo']}, obs={v['observaciones']}")
    cur.execute("SELECT p.id, p.monto, p.fecha_pago, p.observaciones FROM pago p JOIN venta v ON p.venta_id = v.id WHERE v.cliente_id = %s ORDER BY p.fecha_pago DESC LIMIT 2", (cid,))
    for p in cur.fetchall():
        print(f"  Pago {p['id']}: fecha={p['fecha_pago']}, monto={p['monto']}, obs={p['observaciones']}")

cur.close()
conn.close()
