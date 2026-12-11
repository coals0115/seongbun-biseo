-- 서비스가 작성한 근거 자료의 이름만 갱신한다. 문서 ID와 출처 주소는 그대로 쓴다.
update public.documents
set title = replace(title, '성분 비서', '스킨디깅'),
    content = replace(content, '성분 비서', '스킨디깅')
where kind = 'service'
  and (title like '%성분 비서%' or content like '%성분 비서%');
