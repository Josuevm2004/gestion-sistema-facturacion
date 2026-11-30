import json

log_path = r"C:\Users\Usuario\.gemini\antigravity\brain\ab3625cc-6ad1-4e3f-a62f-f90df90e42d9\.system_generated\logs\transcript.jsonl"

with open(log_path, "r", encoding="utf-8") as f:
    for line_idx, line in enumerate(f):
        entry = json.loads(line)
        text = json.dumps(entry, ensure_ascii=False)
        if "segundo prorrateo" in text.lower() and ("plazo" in text.lower() or "vigencia" in text.lower() or "días" in text.lower() or "dias" in text.lower() or "aniversario" in text.lower()):
            # check if it is a user input or assistant explanation
            t = entry.get("type", "")
            print(f"Line {line_idx} ({t}):")
            idx = 0
            while True:
                p1 = text.lower().find("segundo prorrateo", idx)
                if p1 == -1: break
                s = max(0, p1 - 100)
                e = min(len(text), p1 + 250)
                print("  ...", text[s:e], "...\n")
                idx = p1 + 250
