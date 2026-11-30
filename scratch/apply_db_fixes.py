import psycopg2
from psycopg2.extras import RealDictCursor

DB_URL = "postgresql://josuevm18:yK9b7gYvRHi6oZMYCKQllw@brass-ogress-19371.jxf.gcp-us-east1.cockroachlabs.cloud:26257/defaultdb?sslmode=require"
conn = psycopg2.connect(DB_URL)
cur = conn.cursor(cursor_factory=RealDictCursor)

clients_to_fix = [
    {
        'ruc': '20615368041',
        'sc_id': 1227474053625970689,
        'fecha_inicio': '2026-11-14 09:15:52',
        'fecha_fin': '2027-01-01 00:00:00',
        'dias': 48,
        'monto': 29.00,
        'sc_obs': 'Servicio renovado con segundo prorrateo del 14/11/2026 al 01/01/2027',
        'venta_pagada_id': 1207415636853260289,
        'pago_id': 1227474050372632577,
        'pago_obs': 'Renovación con segundo prorrateo período 14/11/2026 al 01/01/2027',
        'venta_pendiente_id': 1227474054675759105,
        'siguiente_fecha': '2027-01-01 00:00:00'
    },
    {
        'ruc': '10463190751',
        'sc_id': 1226912163349790721,
        'fecha_inicio': '2026-11-12 09:37:57',
        'fecha_fin': '2027-01-01 00:00:00',
        'dias': 50,
        'monto': 19.00,
        'sc_obs': 'Servicio renovado con segundo prorrateo del 12/11/2026 al 01/01/2027',
        'venta_pagada_id': 1215033436735045633,
        'pago_id': 1226912160791494657,
        'pago_obs': 'Renovación con segundo prorrateo período 12/11/2026 al 01/01/2027',
        'venta_pendiente_id': 1226912164393091073,
        'siguiente_fecha': '2027-01-01 00:00:00'
    },
    {
        'ruc': '20611528745',
        'sc_id': 1227216711310573569,
        'fecha_inicio': '2026-11-13 11:26:57',
        'fecha_fin': '2027-01-01 00:00:00',
        'dias': 49,
        'monto': 19.00,
        'sc_obs': 'Servicio renovado con segundo prorrateo del 13/11/2026 al 01/01/2027',
        'venta_pagada_id': 1215161587148718081,
        'pago_id': 1227216708716265473,
        'pago_obs': 'Renovación con segundo prorrateo período 13/11/2026 al 01/01/2027',
        'venta_pendiente_id': 1227216712417017857,
        'siguiente_fecha': '2027-01-01 00:00:00'
    },
    {
        'ruc': '10704658503',
        'sc_id': 1226632477541924865,
        'fecha_inicio': '2026-11-11 09:55:23',
        'fecha_fin': '2027-01-01 00:00:00',
        'dias': 51,
        'monto': 29.00,
        'sc_obs': 'Servicio renovado con segundo prorrateo del 11/11/2026 al 01/01/2027',
        'venta_pagada_id': 1215303208678490113,
        'pago_id': 1226632474861043713,
        'pago_obs': 'Renovación con segundo prorrateo período 11/11/2026 al 01/01/2027',
        'venta_pendiente_id': 1226632478585225217,
        'siguiente_fecha': '2027-01-01 00:00:00'
    },
    {
        'ruc': '20613386778',
        'sc_id': 1226913057534771201,
        'fecha_inicio': '2026-11-12 09:42:29',
        'fecha_fin': '2027-01-01 00:00:00',
        'dias': 50,
        'monto': 59.00,
        'sc_obs': 'Servicio renovado con segundo prorrateo del 12/11/2026 al 01/01/2027',
        'venta_pagada_id': 1214477426037686273,
        'pago_id': 1214477426037686273,
        'pago_obs': 'Renovación con segundo prorrateo período 12/11/2026 al 01/01/2027',
        'venta_pendiente_id': 1226913058552348673,
        'siguiente_fecha': '2027-01-01 00:00:00'
    }
]

for item in clients_to_fix:
    print(f"Actualizando RUC {item['ruc']}...")
    # 1. Update servicio_cliente
    cur.execute("""
        UPDATE servicio_cliente
        SET fecha_inicio = %s,
            fecha_fin = %s,
            dias_prorrateados = %s,
            monto_prorrateo = %s,
            estado = 'ACTIVO',
            observaciones = %s,
            fecha_actualizacion = NOW()
        WHERE id = %s
    """, (item['fecha_inicio'], item['fecha_fin'], item['dias'], item['monto'], item['sc_obs'], item['sc_id']))

    # 2. Update venta pagada
    cur.execute("""
        UPDATE venta
        SET tipo_prorrateo = 'SEGUNDO_PRORRATEO',
            observaciones = %s,
            fecha_actualizacion = NOW()
        WHERE id = %s
    """, (item['pago_obs'], item['venta_pagada_id']))

    # 3. Update pago
    cur.execute("""
        UPDATE pago
        SET observaciones = %s
        WHERE id = %s
    """, (item['pago_obs'], item['pago_id']))

    # 4. Update venta pendiente siguiente
    cur.execute("""
        UPDATE venta
        SET fecha_venta = %s,
            monto_total = %s,
            tipo_prorrateo = 'NINGUNO',
            observaciones = %s,
            fecha_actualizacion = NOW()
        WHERE id = %s
    """, (item['siguiente_fecha'], item['monto'], f"Renovacion mensual regular para {item['siguiente_fecha'].split(' ')[0]}", item['venta_pendiente_id']))

conn.commit()
print("¡Actualizaciones completadas con éxito!")

cur.close()
conn.close()
