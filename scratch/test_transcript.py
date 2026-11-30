import json

log_path = r"C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl"

with open(log_path, "r", encoding="utf-8") as f:
    for i in range(10):
        line = f.readline()
        if not line: break
        entry = json.loads(line)
        print(f"Line {i} keys:", list(entry.keys()))
        if "role" in entry:
            print("  role:", entry.get("role"))
        if "type" in entry:
            print("  type:", entry.get("type"))
