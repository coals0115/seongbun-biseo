#!/usr/bin/env python3
"""전성분 사진 읽기 함수(read-label)를 실제로 불러 본다. 글자를 그린 시험 사진을 만들거나, 사진 파일을 준다.

    python3 scripts/withkeys.py python3 scripts/test-read-label.py            # 시험 사진을 만들어 보낸다
    python3 scripts/withkeys.py python3 scripts/test-read-label.py label.jpg  # 내 사진

익명 사용자 1명이 생긴다. 키는 찍지 않는다.
"""
import base64
import io
import json
import os
import sys
import time
import urllib.request

URL = os.environ["SUPABASE_URL"]
ANON = os.environ["SUPABASE_ANON_KEY"]
SAMPLE = "전성분: 정제수, 글리세린, 부틸렌글라이콜, 나이아신아마이드(2%), 1,2-헥산다이올, 판테놀, 소듐하이알루로네이트, 병풀추출물, 알란토인, 카보머, 트로메타민, 에틸헥실글리세린, 다이소듐이디티에이, 향료, 리모넨"


def post(url, body, headers):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", **headers}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def sample_image():
    from PIL import Image, ImageDraw, ImageFont
    font = ImageFont.truetype("/System/Library/Fonts/AppleSDGothicNeo.ttc", 30)
    img = Image.new("RGB", (1100, 420), "#f7f5f0")
    d = ImageDraw.Draw(img)
    line, y = "", 30
    for word in SAMPLE.split(" "):
        if d.textlength(line + word + " ", font=font) > 1030:
            d.text((30, y), line, fill="#222", font=font)
            line, y = "", y + 46
        line += word + " "
    d.text((30, y), line, fill="#222", font=font)
    d.text((30, y + 70), "사용할 때의 주의사항: 상처가 있는 부위에는 사용을 자제할 것", fill="#555", font=font)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=85)
    return buf.getvalue()


data = open(sys.argv[1], "rb").read() if len(sys.argv) > 1 else sample_image()
_, sess = post(f"{URL}/auth/v1/signup", {}, {"apikey": ANON})
jwt = sess["access_token"]
t0 = time.time()
status, out = post(f"{URL}/functions/v1/read-label", {"image": "data:image/jpeg;base64," + base64.b64encode(data).decode()}, {"Authorization": f"Bearer {jwt}"})
print(f"HTTP {status} · {time.time() - t0:.1f}초 · 사진 {len(data) // 1024}KB")
print(json.dumps(out, ensure_ascii=False, indent=1))
if len(sys.argv) == 1 and status == 200:
    want = [x.strip() for x in SAMPLE.replace("전성분: ", "").split(", ")]
    got = out["text"]
    missing = [w for w in want if w.split("(")[0] not in got]
    print("시험 사진 성분", len(want), "개 중 못 읽은 것:", missing)
