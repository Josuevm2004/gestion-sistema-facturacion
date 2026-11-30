import os

exclude = {'.venv', 'node_modules', '.pnpm-store', 'target', '.git'}

for root, dirs, files in os.walk('.'):
    dirs[:] = [d for d in dirs if d not in exclude]
    for f in files:
        if 'motor' in f.lower() or 'prorrateo' in f.lower():
            print(os.path.join(root, f))
