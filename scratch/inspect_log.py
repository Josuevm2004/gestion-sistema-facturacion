import json

with open(r'C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl', 'r', encoding='utf-8', errors='ignore') as f:
    for i in range(10):
        line = f.readline()
        if not line: break
        data = json.loads(line)
        print('Keys:', list(data.keys()))
