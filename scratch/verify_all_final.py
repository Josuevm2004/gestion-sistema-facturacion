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
    '20613386778'
]

print("="*90)
print(f"{'RUC':<13} | {'CLIENTE':<32} | {'SC INICIO':<10} | {'SC FIN':<10} | {'ESTADO':<8} | {'OBSERVACIONES'}")
print("="*90)

for ruc in rucs:
    cur.execute("SELECT id, ruc, razon_social FROM cliente WHERE ruc = %s", (ruc,))
    c = cur.fetchone()
    cid = c['id']
    cur.execute("SELECT * FROM servicio_cliente WHERE cliente_id = %s ORDER BY id DESC LIMIT 1", (cid,))
    sc = cur.fetchone()
    ini_str = sc['fecha_inicio'].strftime('%Y-%m-%d') if sc['fecha_inicio'] else 'None'
    fin_str = sc['fecha_fin'].strftime('%Y-%m-%d') if sc['fecha_fin'] else 'None'
    print(f"{c['ruc']:<13} | {c['razon_social'][:32]:<32} | {ini_str:<10} | {fin_str:<10} | {sc['estado']:<8} | {sc['observaciones'][:40]}")

cur.close()
conn.close()
