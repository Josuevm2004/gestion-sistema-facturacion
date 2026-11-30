import os

keywords = ["primer prorrateo", "segundo prorrateo", "transition_day", "1er prorrateo", "2do prorrateo"]

for root, dirs, files in os.walk("."):
    if any(p in root for p in [".git", "node_modules", ".venv", "target", ".pnpm-store"]):
        continue
    for file in files:
        if file.endswith((".java", ".ts", ".tsx", ".py", ".md", ".txt")):
            path = os.path.join(root, file)
            try:
                with open(path, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()
                    for kw in keywords:
                        if kw in content.lower():
                            print(f"Found '{kw}' in {path}")
                            # print context
                            lines = content.split("\n")
                            for idx, line in enumerate(lines):
                                if kw in line.lower():
                                    for c in lines[max(0, idx-3):min(len(lines), idx+4)]:
                                        print("   ", c)
                                    print("-" * 40)
            except Exception as e:
                pass
