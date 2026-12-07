#!/usr/bin/env python3
"""abstracts.json 에 아직 없는 PMID 의 초록을 NCBI E-utilities 로 한 번에 받는다.

    python3 scripts/fetch-abstracts-ncbi.py

fetch-abstracts.ts(Europe PMC, 한 편씩)가 느리거나 시간 초과가 날 때 쓴다. 2026-12-07: Europe PMC 는 50편 중
10편이 20초 시간 초과(5분 넘게 걸림), 이 스크립트는 요청 한 번에 끝난다. 결과 모양은 같다(title·abstract·journal·year).
"""
import csv
import json
import os
import re
import urllib.request
import xml.etree.ElementTree as ET

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
OUT = os.path.join(DATA, "abstracts.json")

pmids = []
with open(os.path.join(DATA, "papers.csv"), encoding="utf-8") as f:
    for row in csv.reader(f):
        for cell in row:
            m = re.fullmatch(r"\s*PMID\s*(\d+)\s*", cell)
            if m and m.group(1) not in pmids:
                pmids.append(m.group(1))
for k in json.load(open(os.path.join(DATA, "extra_pmids.json"), encoding="utf-8")):
    if k not in pmids:
        pmids.append(k)

cache = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
todo = [p for p in pmids if p not in cache]
print(f"전체 {len(pmids)}편 · 받을 것 {len(todo)}편")


def text(el):
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip() if el is not None else ""


for s in range(0, len(todo), 100):
    ids = ",".join(todo[s:s + 100])
    url = f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml&id={ids}"
    req = urllib.request.Request(url, headers={"User-Agent": "seongbun-biseo-ingest"})
    root = ET.fromstring(urllib.request.urlopen(req, timeout=60).read())
    for art in root.iter("PubmedArticle"):
        pmid = text(art.find("./MedlineCitation/PMID"))
        a = art.find("./MedlineCitation/Article")
        parts = []
        for ab in a.findall("./Abstract/AbstractText"):
            label = ab.get("Label")
            parts.append((label + ": " if label else "") + text(ab))
        year = text(a.find("./Journal/JournalIssue/PubDate/Year")) or text(a.find("./Journal/JournalIssue/PubDate/MedlineDate"))[:4]
        cache[pmid] = {"title": text(a.find("./ArticleTitle")), "abstract": " ".join(parts), "journal": text(a.find("./Journal/Title")), "year": year}
    for p in todo[s:s + 100]:
        cache.setdefault(p, None)

out = {p: cache[p] for p in pmids if p in cache}
missing = [p for p in pmids if not out.get(p) or not out[p]["abstract"]]
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"abstracts: {len(out)}편, 초록 없는 것 {len(missing)}편 {missing}")
