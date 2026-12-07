#!/usr/bin/env python3
"""조사한 성분 근거 정리(scripts/data/topics_extra_*.json)를 앱이 읽는 파일 하나로 합친다.

    python3 scripts/merge-topics.py

- 주제: supabase/functions/_shared/data/topics_extra.json (앱·물어보기 함수가 읽는다)
- 논문: scripts/data/topics_extra_papers.json (출처 목록. 근거 DB 에 넣을 때도 이 파일을 쓴다)
주제마다 필수 칸이 있는지, rows 의 등급이 1-3 인지 확인하고, 문제가 있으면 멈춘다.
"""
import glob
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP = ["id", "name", "alias", "line", "home", "q", "rows", "sum", "inci", "range", "caution"]
LABELS = {1: "근거 거의 없음", 2: "근거 약함", 3: "근거 있음"}

topics, papers, seen = [], [], set()
for path in sorted(glob.glob(os.path.join(ROOT, "scripts/data/topics_extra_[a-z].json"))):
    for t in json.load(open(path, encoding="utf-8")):
        missing = [k for k in ["id", "name", "alias", "line", "home", "q", "rows", "sum", "inci"] if not t.get(k)]
        if missing:
            sys.exit(f"{path}: {t.get('id')} 에 빈 칸: {missing}")
        if t["id"] in seen:
            sys.exit(f"주제 id 가 겹친다: {t['id']}")
        seen.add(t["id"])
        g = t["home"][0]
        if g not in LABELS or t["home"][1] != LABELS[g]:
            sys.exit(f"{t['id']}: home 등급과 글이 안 맞는다: {t['home']}")
        for r in t["rows"]:
            if len(r) != 4 or r[1] not in LABELS:
                sys.exit(f"{t['id']}: rows 모양이 다르다: {r}")
        topics.append({k: t.get(k) for k in KEEP})
    pp = path.replace(".json", "_papers.json")
    if os.path.exists(pp):
        papers.extend(json.load(open(pp, encoding="utf-8")))

with open(os.path.join(ROOT, "supabase/functions/_shared/data/topics_extra.json"), "w", encoding="utf-8") as f:
    json.dump(topics, f, ensure_ascii=False, indent=1)
    f.write("\n")
with open(os.path.join(ROOT, "scripts/data/topics_extra_papers.json"), "w", encoding="utf-8") as f:
    json.dump(papers, f, ensure_ascii=False, indent=1)
    f.write("\n")
print(f"주제 {len(topics)}개({', '.join(t['id'] for t in topics)}) · 논문 {len(papers)}편")
