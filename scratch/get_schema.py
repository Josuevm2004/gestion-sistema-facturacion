import psycopg2

DB_URL = "postgresql://josuevm18:yK9b7gYvRHi6oZMYCKQllw@brass-ogress-19371.jxf.gcp-us-east1.cockroachlabs.cloud:26257/defaultdb?sslmode=require"
conn = psycopg2.connect(DB_URL)
cur = conn.cursor()

for table in ['cliente', 'suscripcion', 'servicio_cliente', 'venta', 'pago']:
    cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name = %s", (table,))
    cols = [r[0] for r in cur.fetchall()]
    print(f"Table {table}: {cols}\n")

cur.close()
conn.close()
