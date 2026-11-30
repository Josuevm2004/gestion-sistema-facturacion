import psycopg2
from psycopg2.extras import RealDictCursor

conn = psycopg2.connect('postgresql://josuevm18:yK9b7gYvRHi6oZMYCKQllw@brass-ogress-19371.jxf.gcp-us-east1.cockroachlabs.cloud:26257/defaultdb?sslmode=require')
cur = conn.cursor(cursor_factory=RealDictCursor)

rucs = ['10449275051', '20615368041', '10463190751', '20611528745', '10725517632', '10704658503', '10723219839']

for ruc in rucs:
    print('='*75)
    cur.execute('SELECT id, ruc, razon_social, fecha_registro FROM cliente WHERE ruc = %s', (ruc,))
    c = cur.fetchone()
    cid = c['id']
    print(f"RUC: {ruc} | CLIENTE: {c['razon_social']} (id={cid})")
    
    cur.execute('''
        SELECT p.id as p_id, p.fecha_pago, p.monto, p.observaciones, v.id as v_id, v.tipo_venta, v.tipo_prorrateo, v.monto_total, v.estado_venta
        FROM pago p
        JOIN venta v ON p.venta_id = v.id
        WHERE v.cliente_id = %s AND p.fecha_pago >= '2026-10-01'
        ORDER BY p.fecha_pago
    ''', (cid,))
    pagos = cur.fetchall()
    print("  PAGOS REALIZADOS (desde Oct):")
    for p in pagos:
        print(f"    Pago {p['p_id']}: fecha={p['fecha_pago']}, monto={p['monto']}, obs={p['observaciones']}")
        print(f"      Venta {p['v_id']}: tipo={p['tipo_venta']}, prorr={p['tipo_prorrateo']}, total={p['monto_total']}, estado={p['estado_venta']}")
        
    cur.execute('''
        SELECT id, fecha_venta, tipo_venta, tipo_prorrateo, monto_total, dias_prorrateo_adicional, monto_prorrateo_adicional, fecha_inicio_prorrateo_adicional, fecha_fin_prorrateo_adicional, estado_venta, observaciones
        FROM venta
        WHERE cliente_id = %s AND estado_venta = 'PENDIENTE_PAGO'
        ORDER BY id
    ''', (cid,))
    pendientes = cur.fetchall()
    print("  VENTAS PENDIENTES:")
    for v in pendientes:
        print(f"    Venta {v['id']}: fecha={v['fecha_venta']}, tipo={v['tipo_venta']}, prorr={v['tipo_prorrateo']}, total={v['monto_total']}, dias_adic={v['dias_prorrateo_adicional']}, monto_adic={v['monto_prorrateo_adicional']}, obs={v['observaciones']}")

    cur.execute('''
        SELECT id, fecha_inicio, fecha_fin, fecha_capacitacion, estado, monto_prorrateo, dias_prorrateados, observaciones
        FROM servicio_cliente
        WHERE cliente_id = %s
        ORDER BY id DESC LIMIT 3
    ''', (cid,))
    scs = cur.fetchall()
    print("  ULTIMOS SERVICIOS:")
    for sc in scs:
        print(f"    SC {sc['id']}: inicio={sc['fecha_inicio']}, fin={sc['fecha_fin']}, cap={sc['fecha_capacitacion']}, estado={sc['estado']}, prorr={sc['monto_prorrateo']}, obs={sc['observaciones']}")

conn.close()
