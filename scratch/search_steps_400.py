import json

log_path = r"C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl"

with open(log_path, "r", encoding="utf-8") as f:
    for line_idx, line in enumerate(f):
        entry = json.loads(line)
        if entry.get("type") == "USER_INPUT":
            step = entry.get("step_index", 0)
            if 350 <= step <= 650:
                print(f"=== USER_INPUT step {step} ===")
                print(entry.get("content", ""))
                print("-"*50)
