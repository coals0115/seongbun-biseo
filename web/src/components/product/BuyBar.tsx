// 아래 고정 담기 막대(설계서 4.3): 담기 버튼은 여기 하나뿐이다. <main> 다음, 탭 위에 놓는다
export function BuyBar(
  { url, inShelf, onAdd, onShelf }: {
    /** 올리브영 주소. https 일 때만 링크를 그린다 */
    url: string;
    inShelf: boolean;
    onAdd: () => void;
    onShelf: () => void;
  },
) {
  return (
    <div className="bar">
      {url.startsWith("https://")
        ? <a href={url} target="_blank" rel="noreferrer noopener">올리브영에서 보기</a>
        : null}
      {inShelf
        ? <button type="button" onClick={onShelf}>담았어요 · 내 루틴 보기</button>
        : <button type="button" className="main" onClick={onAdd}>내 루틴에 담기</button>}
    </div>
  );
}
