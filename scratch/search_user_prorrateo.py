import json

transcript_path = r"C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl"

with open(transcript_path, 'r', encoding='utf-8', errors='ignore') as f:
    for line in f:
        try:
            entry = json.loads(line)
            source = entry.get('source', '')
            content = str(entry.get('content', ''))
            if source == 'USER_EXPLICIT':
                print(f"=== USER_EXPLICIT (step {entry.get('step_index')}) ===")
                print(content)
                print("=" * 60)
        except Exception:
            pass
