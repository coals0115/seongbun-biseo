#!/usr/bin/env python3
"""클라우드 Supabase 키를 환경변수에 실어 명령 하나를 돌린다. 키는 화면에 찍지 않는다.

    python3 scripts/withkeys.py deno run -A scripts/ingest-products.ts data.json
    python3 scripts/withkeys.py supabase db push --workdir . --linked
    python3 scripts/withkeys.py --sql "select count(*) from products"
    python3 scripts/withkeys.py --sql-file q.sql

- SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY: Management API 에서 받는다
- SUPABASE_DB_PASSWORD: 키체인 `supabase-db-password`(있을 때만)
- Management API 토큰: 키체인 「Supabase CLI」(`supabase login` 이 넣어 둔 것)
"""
import base64
import json
import os
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def keychain(service, account=None):
    cmd = ["security", "find-generic-password", "-s", service, "-w"]
    if account:
        cmd[3:3] = ["-a", account]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        return None
    v = r.stdout.strip()
    if v.startswith("go-keyring-base64:"):
        v = base64.b64decode(v.split(":", 1)[1]).decode()
    return v


def api(token, path, body=None):
    req = urllib.request.Request(
        "https://api.supabase.com" + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json", "User-Agent": "seongbun-biseo-scripts"},
        method="POST" if body is not None else "GET",
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode() or "null")


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    ref = open(os.path.join(ROOT, "supabase/.temp/project-ref")).read().strip()
    token = os.environ.get("SUPABASE_ACCESS_TOKEN") or keychain("Supabase CLI")
    if not token:
        sys.exit("키체인에 「Supabase CLI」 토큰이 없다. `supabase login` 을 먼저 한다.")

    if args[0] in ("--sql", "--sql-file"):
        q = args[1] if args[0] == "--sql" else open(args[1], encoding="utf-8").read()
        try:
            out = api(token, f"/v1/projects/{ref}/database/query", {"query": q})
        except urllib.error.HTTPError as e:
            sys.exit(f"SQL 실패 HTTP {e.code}: {e.read().decode()[:2000]}")
        print(json.dumps(out, ensure_ascii=False, indent=1)[:20000])
        return

    keys = api(token, f"/v1/projects/{ref}/api-keys?reveal=true")
    by = {k.get("name"): k.get("api_key") for k in keys}
    env = dict(os.environ)
    env["SUPABASE_URL"] = f"https://{ref}.supabase.co"
    if by.get("service_role"):
        env["SUPABASE_SERVICE_ROLE_KEY"] = by["service_role"]
    if by.get("anon"):
        env["SUPABASE_ANON_KEY"] = by["anon"]
    env["SUPABASE_ACCESS_TOKEN"] = token
    pw = keychain("supabase-db-password")
    if pw:
        env["SUPABASE_DB_PASSWORD"] = pw
    sys.exit(subprocess.run(args, env=env, cwd=ROOT).returncode)


if __name__ == "__main__":
    main()
