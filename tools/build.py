#!/usr/bin/env python3
"""prototype/v18.html(기능·데이터 원본)에 새 스타일(src/app.css)과 화면 틀 수정을 입혀 prototype/index.html을 만든다.
기능·데이터·판정 규칙은 건드리지 않는다. 바꾸는 것은 스타일, 제품 사진, 데모 장치의 위치, 판정 표시 문구뿐이다.
사용: python3 tools/build.py"""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
s = (ROOT / 'prototype/v18.html').read_text()
css = (ROOT / 'src/app.css').read_text()
img = (ROOT / 'assets/thumbs.json').read_text()

def sub(old, new, count=1):
    """정확히 count번 나와야 한다. 다르면 원본이 바뀐 것이므로 멈춘다(count=None이면 1번 이상)."""
    global s
    n = s.count(old)
    if (count is None and n == 0) or (count is not None and n != count):
        sys.exit(f'패치 실패: {n}번 나옴(기대 {count}) → {old[:70]!r}')
    s = s.replace(old, new)

# 1) 스타일 통째로 교체. 옛 변수 이름은 새 변수로 이어 준다(스크립트 안 인라인 스타일이 쓴다)
legacy = ':root{--ink:var(--t1);--ink2:var(--t2);--ink3:var(--t3);--tint:var(--fill);--sheet:var(--card);--rule:var(--line);--cobalt:var(--accent-text);--paper:var(--card)}\n'
s = re.sub(r'<style>.*?</style>', lambda m: '<style>\n' + css + legacy + '</style>', s, count=1, flags=re.S)
s = re.sub(r'<link rel="preconnect"[^>]*>\n', '', s)
s = re.sub(r'<link rel="stylesheet" href="https://fonts.googleapis.com[^>]*>\n', '', s)
sub('<title>성분 비서 프로토타입</title>', '<title>성분 비서</title>')

# 2) 데모 장치를 화면 밖 메뉴로
sub('<div class="vswitch">\n  <div class="vs" role="group" aria-label="데모 상태">',
    '<button type="button" class="devbtn" id="devbtn" aria-expanded="false" aria-controls="devmenu">데모</button>\n<div class="vswitch" id="devmenu">\n  <b>데모 상태</b>\n  <div class="vs" role="group" aria-label="데모 상태">')
sub('<p id="vdesc"></p>', '<p id="vdesc"></p>\n  <p>제품 283개는 올리브영에서 2026-11-22에 모았어요. 물어보기 답은 미리 써 둔 예시예요.</p>')
sub("  else top_.appendChild(h('div',{class:'logo'},'<span>INCI</span> · 성분 비서'));\n  top_.appendChild(h('span',{class:'example'},'PROTOTYPE · 올리브영 11-22'));}",
    "  else top_.appendChild(h('button',{type:'button',class:'logo','aria-label':'성분 비서',on:devTap},'성분 비서'));}")
sub("document.querySelectorAll('.vswitch [data-ver]').forEach(b=>b.onclick=()=>setVer(+b.dataset.ver));",
    "document.querySelectorAll('.vswitch [data-ver]').forEach(b=>b.onclick=()=>setVer(+b.dataset.ver));\n"
    "// 데모 메뉴: 넓은 화면은 오른쪽 위 버튼, 좁은 화면은 로고를 1초 안에 세 번 누른다\n"
    "const devMenu=document.getElementById('devmenu'),devBtn=document.getElementById('devbtn');\n"
    "function devToggle(open){const o=open??!devMenu.classList.contains('open');devMenu.classList.toggle('open',o);devBtn.setAttribute('aria-expanded',o);}\n"
    "devBtn.onclick=()=>devToggle();let devTaps=[];\n"
    "function devTap(){const t=Date.now();devTaps=[...devTaps.filter(x=>t-x<1000),t];if(devTaps.length>=3){devTaps=[];devToggle(true);}}\n"
    "document.addEventListener('click',e=>{if(devMenu.classList.contains('open')&&!e.target.closest('#devmenu,#devbtn,.logo'))devToggle(false);});")

# 3) 판정 표시는 한국어로(PRODUCT.md: 통과·감점·제외)
sub("const LV={pass:['PASS','내 기준 통과'],cut:['CUT','감점 있음'],out:['OUT','내 기준에서 제외']};",
    "const LV={pass:['통과','내 기준을 통과했어요'],cut:['감점','감점 기준에 걸렸어요'],out:['제외','내 기준에서 제외돼요']};")

# 4) 제품 사진: 있으면 사진, 없으면(예시 제품·못 받은 3개) 기존 병 그림
sub("  Object.assign(P,byNo);})();",
    "  Object.assign(P,byNo);})();\nconst IMG=" + img + ";\nObject.values(P).forEach(p=>{if(p.no&&IMG[p.no])p.img=IMG[p.no];});")
sub("function art(p,cls=''){return `<span class=\"art ${cls}\" style=\"background:${p.c}33\">${bottle(p.shape,p.c)}</span>`;}",
    "function art(p,cls=''){return p.img?`<span class=\"art ${cls}\"><img src=\"${p.img}\" alt=\"\" loading=\"lazy\" decoding=\"async\"></span>`:`<span class=\"art ${cls}\" style=\"background:${p.c}33\">${bottle(p.shape,p.c)}</span>`;}")

# 5) 제품 한 줄: 사진 | 이름 + (판정 · 이유) | 가격. 종류 꼬리표는 화장품이 아닐 때만
sub("    `${art(p)}<span class=\"nm\">${p.name}</span><span class=\"pr\">${won(p.price)}</span><span class=\"meta\">${st}<span class=\"ktag\">${p.kind}</span><span>${why}</span></span>`);}",
    "    `${art(p)}<span class=\"tx\"><span class=\"nm\">${p.name}</span><span class=\"meta\">${st}${/화장품$/.test(p.kind)?'':`<span class=\"ktag\">${p.kind}</span>`}<span>${why}</span></span></span><span class=\"pr\">${won(p.price)}</span>`);}")

# 6) 자잘한 문구·간격
sub("lb.innerHTML=`<div class=\"lh\"><b>INGREDIENTS · 전성분</b><span>누르면 설명</span></div>`;",
    "lb.innerHTML=`<div class=\"lh\"><b>전성분 ${p.inci.length}개</b><span>누르면 설명이 나와요</span></div>`;")
sub('<span><i style="color:var(--ink);text-decoration:underline;text-underline-offset:3px">밑줄</i> 좋은 성분</span>',
    '<span><i style="color:var(--t1)">굵게</i> 좋은 성분</span>')
sub('<span class="n">0${i+1}</span>', '<span class="n">${i+1}</span>')
sub("<p class=\"psub\">${p.sub} · <span class=\"ktag\">", "<p class=\"psub\">${p.sub} <span class=\"ktag\">")
sub("style:'margin-top:-12px'", "", None)
sub(",style:'margin-top:-10px'", "", None)
sub("{class:'note',}", "{class:'note'}", None)

# 7) 점검에서 나온 것: 홈 밖 탭은 로고 줄 숨김, 전성분 쉼표, 제목 옆 숫자, 빈 화장대의 닫기 버튼
sub("function setTop(title){top_.innerHTML='';", "function setTop(title){top_.innerHTML='';top_.hidden=!title&&route.v!=='home';")
sub("if(ix<p.inci.length-1)ic.appendChild(document.createTextNode(', '));", "ic.appendChild(document.createTextNode(' '));")
sub("function sec(label,btn){const e=h('div',{class:'eyebrow'},`<span>${label}</span>`);", "function sec(label,btn){const e=h('div',{class:'eyebrow'},`<span>${label.replace(/ (\\d+)$/,' <em>$1</em>')}</span>`);")
sub("const label=()=>{done.textContent=shelf.length?`완료 · 화장대 ${shelf.length}개`:'닫기';};", "const label=()=>{done.textContent=shelf.length?`완료 · 화장대 ${shelf.length}개`:'닫기';done.classList.toggle('ghost',!shelf.length);};")

out = ROOT / 'prototype/index.html'
out.write_text(s)
print(f'wrote {out} {len(s)/1024/1024:.2f}MB')
