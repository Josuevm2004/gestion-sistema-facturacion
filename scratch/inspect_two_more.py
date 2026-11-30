import psycopg2
from psycopg2.extras import RealDictCursor

DB_URL = "postgresql://josuevm18:yK9b7gYvRHi6oZMYCKQllw@brass-ogress-19371.jxf.gcp-us-east1.cockroachlabs.cloud:26257/defaultdb?sslmode=require"
conn = psycopg2.connect(DB_URL)
cur = conn.cursor(cursor_factory=RealDictCursor)

for ruc in ['10464029198', '20614969050']:
    print("="*60)
    print("RUC:", ruc)
    cur.execute("SELECT id, ruc, razon_social FROM cliente WHERE ruc = %s", (ruc,))
    c = cur.fetchone()
    print(c)
    cid = c['id']
    cur.execute("SELECT * FROM servicio_cliente WHERE cliente_id = %s ORDER BY id DESC LIMIT 3", (cid,))
    for sc in cur.fetchall():
        print("SC:", sc['id'], sc['fecha_inicio'], sc['fecha_fin'], sc['estado'], sc['observaciones'])
    cur.execute("SELECT * FROM venta WHERE cliente_id = %s ORDER BY id DESC LIMIT 3", (cid,))
    for v in cur.fetchall():
        print("Venta:", v['id'], v['tipo_venta'], v['estado_venta'], v['monto_total'], v['tipo_prorrateo'], v['fecha_venta'], v['observaciones'])
    cur.execute("SELECT * FROM pago p JOIN venta v ON p.venta_id = v.id WHERE v.cliente_id = %s ORDER BY p.fecha_pago DESC LIMIT 3", (cid,))
    for p in cur.fetchall():
        print("Pago:", p['id'], p['monto'], p['fecha_pago'], p['observaciones'])

cur.close()
conn.close()
