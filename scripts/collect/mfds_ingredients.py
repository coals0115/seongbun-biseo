"""식의약 데이터 포털(data.mfds.go.kr) 「공공데이터 조회」 공개 화면으로 화장품 원료 데이터 받기. 키·로그인 없음.
서버가 한 번에 10행만 준다(numOfRows 무시). 순차 요청, 중간 저장(JSONL), 이어받기 가능.
사용: python3 -u scripts/collect/mfds_ingredients.py CsmtcsIngdCpntInfoService01 [oprtinNm]
전량 21,998건에 약 2시간 걸린다(요청당 3-4초, 2026-12-07 실측). 공공데이터포털 키가 있으면 OpenAPI 가 훨씬 빠르다.
"""
import csv, json, os, re, subprocess, sys, time

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126 Safari/537.36"
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data-raw/ingdict/")


def run(args, cap=40):
    r = subprocess.run(["curl", "-sS", "-L", "-m", str(cap), "-A", UA] + args, capture_output=True)
    return r.stdout.decode("utf-8", "replace")


def search(svc, op, page):
    for attempt in range(4):
        r = run(["-X", "POST", "-H", "X-Requested-With: XMLHttpRequest",
                 "--data-urlencode", "dataSetCd=" + op["dataSetCd"], "--data-urlencode", "srvcNm=" + svc,
                 "--data-urlencode", "divsCd=02", "--data-urlencode", "pageNo=%d" % page, "--data-urlencode", "numOfRows=10",
                 "--data-urlencode", "startIdx=", "--data-urlencode", "endIdx=", "--data-urlencode", "oprtinNm=" + op["oprtinNm"],
                 "https://data.mfds.go.kr/OPCAA01P01/search"])
        # 가끔 응답에 청크 길이 줄(「23e6\r\n」)이 그대로 섞여 온다. 그 줄을 걷어 내고 한 번 더 읽는다
        cleaned = re.sub(r"(^|\r\n)[0-9a-fA-F]{1,6}\r\n", "", r).strip()
        for text in (r, cleaned, cleaned[cleaned.find("{"):cleaned.rfind("}") + 1]):
            try:
                d = json.loads(text, strict=False)
                if d.get("rsltCd") == "00":
                    return d
            except Exception:
                pass
        time.sleep(3 * (attempt + 1))
    raise SystemExit("page %d failed: %s" % (page, r[:200]))


T0 = time.time()
svc = sys.argv[1]
only = sys.argv[2] if len(sys.argv) > 2 else None
p = run(["https://data.mfds.go.kr/OPCAA01P01?srvcNm=" + svc])
ops = json.loads(re.search(r"oprtinList\s*=\s*(\[.*?\]);", p, flags=re.S).group(1), strict=False)
cols = json.loads(re.search(r"dataSetColList\s*=\s*(\[.*?\]);", p, flags=re.S).group(1), strict=False)
for op in ops:
    if only and op["oprtinNm"] != only:
        continue
    c = sorted([x for x in cols if x["oprtinNm"] == op["oprtinNm"]], key=lambda x: x["ord"])
    names = [x["dataNm"] for x in c]
    print("OP", op["oprtinNm"], op["oprtinKrNm"], [(x["dataNm"], x["dataExplain"]) for x in c], flush=True)
    jl = OUT + "mfds_%s.jsonl" % op["oprtinNm"]
    done = 0
    if os.path.exists(jl):
        done = sum(1 for _ in open(jl, encoding="utf-8"))
    page = done // 10 + 1
    if done % 10:
        raise SystemExit("partial page in jsonl; delete it and rerun")
    reqs, total = 0, None
    with open(jl, "a", encoding="utf-8") as f:
        while True:
            d = search(svc, op, page)
            reqs += 1
            total = d["dataCnt"]
            got = d["openDataList"]
            for r in got:
                f.write(json.dumps([r.get("COL_%03d" % (i + 1)) for i in range(len(names))], ensure_ascii=False) + "\n")
            f.flush()
            done += len(got)
            if reqs % 100 == 0:
                print("  page %d done %d/%d %.0fs" % (page, done, total, time.time() - T0), flush=True)
            if not got or done >= total:
                break
            page += 1
            time.sleep(0.2)
    path = OUT + "mfds_%s.csv" % op["oprtinNm"]
    n = 0
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(names)
        for line in open(jl, encoding="utf-8"):
            w.writerow([(v or "") for v in json.loads(line)])
            n += 1
    print("  total %s saved %d requests %d -> %s  (%.0fs)" % (total, n, reqs, path, time.time() - T0), flush=True)
print("ELAPSED %.1fs" % (time.time() - T0), flush=True)
