#!/usr/bin/env python3
"""assets/products/*.webp(320px)를 200px webp로 줄여 assets/thumbs.json(상품번호 → data URI)으로 묶는다."""
import base64, json, pathlib, subprocess, tempfile, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
t0 = time.time()
out = {}
with tempfile.TemporaryDirectory() as tmp:
    for f in sorted((ROOT / 'assets/products').glob('*.webp')):
        png = pathlib.Path(tmp) / (f.stem + '.png')
        small = pathlib.Path(tmp) / f.name
        # cwebp는 webp 입력을 못 읽어서 dwebp로 풀었다가 다시 줄인다
        subprocess.run(['dwebp', '-quiet', str(f), '-o', str(png)], check=True)
        subprocess.run(['cwebp', '-quiet', '-resize', '200', '200', '-q', '72', str(png), '-o', str(small)], check=True)
        out[f.stem] = 'data:image/webp;base64,' + base64.b64encode(small.read_bytes()).decode()
(ROOT / 'assets/thumbs.json').write_text(json.dumps(out))
size = (ROOT / 'assets/thumbs.json').stat().st_size
print(f'{len(out)}장, {size/1024/1024:.1f}MB, {time.time()-t0:.0f}s')
