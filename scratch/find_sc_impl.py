import os

with open(r'backend\WebAppFacturacion\src\main\java\com\facturacion\impl\ServicioClienteServiceImpl.java', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, l in enumerate(lines[:300]):
    if any(w in l for w in ['prorrateo', 'Prorrateo', 'renovar', 'activar', 'capacitacion', 'SECOND_PRORATION']):
        print(f"{i+1}: {l.strip()[:100]}")
