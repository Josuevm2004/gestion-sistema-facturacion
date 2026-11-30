import json

log_path = r"C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl"

with open(log_path, "r", encoding="utf-8") as f:
    for line_idx, line in enumerate(f):
        try:
            entry = json.loads(line)
            # check entry text
            text = json.dumps(entry, ensure_ascii=False)
            if "segundo prorrateo" in text.lower() or "primer prorrateo" in text.lower() or "2do prorrateo" in text.lower() or "1er prorrateo" in text.lower():
                # print summary
                role = entry.get("role", "")
                print(f"Line {line_idx} ({role}):")
                # find snippets
                idx = 0
                while True:
                    p1 = text.lower().find("prorrateo", idx)
                    if p1 == -1:
                        break
                    start = max(0, p1 - 100)
                    end = min(len(text), p1 + 200)
                    print("  ...", text[start:end], "...")
                    idx = p1 + 200
        except Exception as e:
            pass
