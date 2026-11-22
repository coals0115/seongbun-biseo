import json
import subprocess
import sys

html = open(sys.argv[1], encoding="utf-8").read()
names = ["RULES", "SAFETY", "GOOD", "FORM", "GOSI", "RANGE", "ACT", "ACTN", "EV", "COMBO", "SOLO", "CONCERN", "AVOID", "ORD", "DAYS"]


def literal(name):
    i = html.index(f"const {name}=") + len(f"const {name}=")
    open_ch = html[i]
    close_ch = {"[": "]", "{": "}"}[open_ch]
    depth, j, q = 0, i, None
    while True:
        c = html[j]
        if q:
            if c == "\\":
                j += 2
                continue
            if c == q:
                q = None
        elif c in "'\"`":
            q = c
        elif c == "/" and html[j - 1] in ":,[(" :
            k = j + 1
            while html[k] != "/" or html[k - 1] == "\\":
                k += 1
            j = k
        elif c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return html[i:j + 1]
        j += 1


js = "const o={};" + "".join(f"o.{n}=({literal(n)});" for n in names)
js += "for(const k in o.CONCERN){delete o.CONCERN[k].kw;}console.log(JSON.stringify(o));"
out = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout
open(sys.argv[2], "w", encoding="utf-8").write(out)
print({k: len(v) for k, v in json.loads(out).items()})
