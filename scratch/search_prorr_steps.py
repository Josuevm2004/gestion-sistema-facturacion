import json

with open(r'C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl', 'r', encoding='utf-8', errors='ignore') as f:
    for line in f:
        try:
            entry = json.loads(line)
            if entry.get('source') == 'USER_EXPLICIT':
                c = entry.get('content', '')
                if any(w in c.lower() for w in ['prorrateo', 'segundo', 'primer', 'capacita', 'corte', 'plazo']):
                    print(f"Step {entry.get('step_index')}:")
                    print(c)
                    print("="*60)
        except Exception:
            pass
