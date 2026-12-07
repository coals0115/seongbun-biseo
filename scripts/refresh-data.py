"""수집한 전성분을 앱에 반영한다: 제품 넣기 → 제품 색인 → 「전성분 준비 중」 목록. 수집 도중에도 돌릴 수 있다.
사용: python3 scripts/refresh-data.py [수집 폴더=data-raw/oy]
"""
import os, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "data-raw/oy")
t0 = time.time()
for args in (
    ["scripts/build-products.ts", src, "--ingest"],
    ["scripts/build-index.ts"],
    ["scripts/build-pending.ts", src],
):
    r = subprocess.run(["python3", os.path.join(ROOT, "scripts/withkeys.py"), "deno", "run", "-A", os.path.join(ROOT, args[0])] + args[1:], cwd=ROOT)
    if r.returncode:
        sys.exit(r.returncode)
print("끝 · %.0f초" % (time.time() - t0))
