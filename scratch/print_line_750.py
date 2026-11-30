import json

log_path = r"C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl"

with open(log_path, "r", encoding="utf-8") as f:
    for line_idx, line in enumerate(f):
        if 748 <= line_idx <= 752:
            entry = json.loads(line)
            print(f"=== LINE {line_idx} ===")
            content = entry.get("content", "")
            if isinstance(content, list):
                for item in content:
                    print(item.get("text", ""))
            else:
                print(content)
