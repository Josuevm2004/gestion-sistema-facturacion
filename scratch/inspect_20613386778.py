import psycopg2
from psycopg2.extras import RealDictCursor

DB_URL = "postgresql://josuevm18:yK9b7gYvRHi6oZMYCKQllw@brass-ogress-19371.jxf.gcp-us-east1.cockroachlabs.cloud:26257/defaultdb?sslmode=require"
conn = psycopg2.connect(DB_URL)
cur = conn.cursor(cursor_factory=RealDictCursor)

ruc = '20613386778'
cur.execute("SELECT id, ruc, razon_social, estado_id FROM cliente WHERE ruc = %s", (ruc,))
c = cur.fetchone()
print(c)
cid = c['id']

cur.execute("SELECT * FROM servicio_cliente WHERE cliente_id = %s ORDER BY id DESC LIMIT 3", (cid,))
for sc in cur.fetchall():
    print("SC:", sc)

cur.execute("SELECT * FROM venta WHERE cliente_id = %s ORDER BY id DESC LIMIT 3", (cid,))
for v in cur.fetchall():
    print("Venta:", v)

cur.execute("SELECT * FROM pago p JOIN venta v ON p.venta_id = v.id WHERE v.cliente_id = %s ORDER BY p.id DESC LIMIT 3", (cid,))
for p in cur.fetchall():
    print("Pago:", p)

cur.close()
conn.close()
