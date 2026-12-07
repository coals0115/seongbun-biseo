#!/usr/bin/env python3
"""web/.env.local 에 클라우드 Supabase 주소와 공개(anon) 키를 적는다. 로컬 개발 서버가 클라우드 DB 를 보게 할 때 쓴다.

    python3 scripts/withkeys.py python3 scripts/write-web-env.py

anon 키는 브라우저에 내려가는 공개 키다. 그래도 화면에는 찍지 않는다. web/.env.local 은 git 에 올리지 않는다.
"""
import os

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path = os.path.join(root, "web/.env.local")
with open(path, "w") as f:
    f.write(f"VITE_SUPABASE_URL={os.environ['SUPABASE_URL']}\nVITE_SUPABASE_ANON_KEY={os.environ['SUPABASE_ANON_KEY']}\n")
print("web/.env.local 을 썼다")
