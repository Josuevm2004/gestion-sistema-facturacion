import json

with open(r'C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl', 'r', encoding='utf-8', errors='ignore') as f:
    for line in f:
        try:
            entry = json.loads(line)
            if entry.get('source') == 'USER_EXPLICIT':
                idx = entry.get('step_index', 0)
                if idx < 550:
                    c = entry.get('content', '')
                    if any(w in c.lower() for w in ['prorrateo', 'segundo', 'primer', 'corte', 'plazo', 'logica']):
                        print(f"Step {idx}: {c}\n" + "-"*40)
        except Exception:
            pass
