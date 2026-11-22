#!/usr/bin/env python3
"""시안 HTML의 {{img:상품번호}}를 data URI로, {{tabs:켜진 탭}}을 아래 탭 줄로 바꾼다.
사용: python3 tools/inline.py <원본.src.html> <결과.html>"""
import base64, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
src, out = sys.argv[1], sys.argv[2]
s = pathlib.Path(src).read_text()

def img(m):
    f = ROOT / 'assets/products' / (m.group(1) + '.webp')
    if not f.exists():
        print('이미지 없음:', m.group(1)); return ''
    return 'data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode()

ICON = {
    '홈': '<path d="M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z"/>',
    '검색': '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    '물어보기': '<path d="M4 5h16v11H9l-5 4z"/>',
    '내 화장대': '<rect x="5" y="9" width="5" height="11" rx="1.5"/><rect x="14" y="5" width="5" height="15" rx="1.5"/><path d="M3 20h18"/>',
    '내 기준': '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
}
def tabs(m):
    on = {'shelf': '내 화장대', 'home': '홈'}.get(m.group(1), '')
    return '<div class="tab">' + ''.join(
        f'<span class="{"on" if k == on else ""}"><svg viewBox="0 0 24 24">{v}</svg>{k}</span>' for k, v in ICON.items()) + '</div>'

s = re.sub(r'\{\{img:([A-Z0-9]+)\}\}', img, s)
s = re.sub(r'\{\{tabs:([a-z]*)\}\}', tabs, s)
pathlib.Path(out).write_text(s)
print('wrote', out, f'{len(s)/1024:.0f}KB')
