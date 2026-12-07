#!/usr/bin/env python3
"""측정용 Edge Function 을 부른다(withkeys.py 아래에서 돌린다). 키·토큰은 찍지 않는다.

    python3 scripts/withkeys.py python3 scripts/call-fn.py --setup          # BENCH_TOKEN 비밀값을 새로 만들어 넣는다
    python3 scripts/withkeys.py python3 scripts/call-fn.py bench '{"op":"models"}'
"""
import json
import os
import secrets
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOKEN_FILE = os.path.join(ROOT, "supabase/.temp/bench-token")
ref = open(os.path.join(ROOT, "supabase/.temp/project-ref")).read().strip()

if sys.argv[1] == "--setup":
    token = secrets.token_hex(24)
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{ref}/secrets",
        data=json.dumps([{"name": "BENCH_TOKEN", "value": token}]).encode(),
        headers={"Authorization": f"Bearer {os.environ['SUPABASE_ACCESS_TOKEN']}", "Content-Type": "application/json", "User-Agent": "seongbun-biseo-scripts"},
        method="POST",
    )
    urllib.request.urlopen(req, timeout=60).read()
    with open(os.open(TOKEN_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
        f.write(token)
    print("BENCH_TOKEN 을 넣었다")
    sys.exit(0)

name, body = sys.argv[1], sys.argv[2]
req = urllib.request.Request(
    f"https://{ref}.supabase.co/functions/v1/{name}",
    data=body.encode(),
    headers={"x-bench-token": open(TOKEN_FILE).read().strip(), "Content-Type": "application/json"},
    method="POST",
)
try:
    with urllib.request.urlopen(req, timeout=400) as r:
        out = r.read().decode()
except urllib.error.HTTPError as e:
    sys.exit(f"HTTP {e.code}: {e.read().decode()[:1000]}")
try:
    print(json.dumps(json.loads(out), ensure_ascii=False, indent=1))
except json.JSONDecodeError:
    print(out[:5000])
