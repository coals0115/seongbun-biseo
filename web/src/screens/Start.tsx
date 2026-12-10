// 첫 진입 2단계 `/start`(설계서 3절): 피하고 싶은 것을 내 말투 문구로 고른다. 안 골라도 된다.
// 끝나면 고민이 1개면 그 고민 화면, 아니면 홈으로 `replace` 한다(뒤로 가기가 여기로 돌아오지 않게)
import { useNavigate } from "react-router-dom";
import { AvoidList } from "../components/pickers";
import { TopBar } from "../components/layout";
import { useAppData } from "../state";

export default function Start() {
  const navigate = useNavigate();
  const { concerns } = useAppData();
  const done = () => navigate(concerns.length === 1 ? `/concern/${concerns[0]}` : concerns.length ? "/concern" : "/", { replace: true });
  return (
    <>
      <TopBar title="" back action={["건너뛰기", done]} />
      <main className="screen">
        <h1 className="hello">피하고 싶은 게 있나요</h1>
        <p className="note">성분 이름을 몰라도 괜찮아요. 고른 대로 제품을 걸러 줘요.</p>
        <div>
          <AvoidList variant="rows" />
        </div>
        <button type="button" className="btn-line" onClick={done}>맞는 제품 보기</button>
        <button type="button" className="textbtn" onClick={done}>없어요, 그냥 볼게요</button>
      </main>
    </>
  );
}
