import os

exclude = {'.venv', 'node_modules', '.pnpm-store', 'target', '.git'}
matches = []

for root, dirs, files in os.walk('.'):
    dirs[:] = [d for d in dirs if d not in exclude]
    for f in files:
        if f.endswith(('.java', '.tsx', '.ts')):
            fp = os.path.join(root, f)
            with open(fp, 'r', encoding='utf-8', errors='ignore') as fh:
                content = fh.read()
                if 'SEGUNDO_PRORRATEO' in content or 'Segundo prorrateo' in content or 'segundoProrrateo' in content or 'prorrateo' in content.lower():
                    matches.append(fp)

for m in sorted(matches):
    print(m)
