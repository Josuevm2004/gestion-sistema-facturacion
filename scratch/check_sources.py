import json

sources = set()
with open(r'C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl', 'r', encoding='utf-8', errors='ignore') as f:
    for line in f:
        try:
            entry = json.loads(line)
            sources.add(entry.get('source'))
            content = str(entry.get('content', ''))
            if 'prorrateo' in content.lower():
                print(entry.get('source'), entry.get('type'), content[:100])
                break
        except Exception:
            pass
print('Sources:', sources)
