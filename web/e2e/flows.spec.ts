// 주요 흐름 검사. 테스트마다 새 브라우저 맥락 = 새 익명 사용자(내 기준은 모두 꺼진 상태)
import { expect, test, type Page } from "@playwright/test";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screens/${name}.png`, fullPage: true });

const ready = async (page: Page, path = "/") => {
  await page.goto(path);
  await expect(page.locator(".phone")).toHaveAttribute("data-session", "ready");
};

const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "주요 화면" }).getByText(name, { exact: true });

test("1 검색 → 제품 → 담기 → 화장대 → 루틴 아침·저녁", async ({ page }) => {
  await ready(page, "/search");
  await page.getByLabel("검색").fill("나이아신");
  await page.getByRole("button", { name: "찾기" }).click();
  await expect(page.getByText(/^제품 \d+$/)).toBeVisible();
  const first = page.locator(".list .row").first();
  const name = (await first.locator(".nm").innerText()).trim();
  await first.click();
  await expect(page.locator(".pname")).toHaveText(name);
  await shot(page, "1-product");

  await page.getByRole("button", { name: "내 화장대에 담기" }).click();
  await expect(page.getByRole("status")).toContainText("내 화장대에 담았어요");
  await expect(page.getByRole("button", { name: /내 화장대에 있음/ })).toBeVisible();

  await tab(page, "내 화장대").click();
  await expect(page.getByRole("heading", { name: "내 화장대" })).toBeVisible();
  await expect(page.locator('.list[aria-label="담아 둔 제품"]').getByText(name)).toBeVisible();
  await expect(page.getByText(/제품 담기 · 지금 1개/)).toBeVisible();

  const am = page.getByRole("button", { name: "아침", exact: true });
  const pm = page.getByRole("button", { name: "저녁", exact: true });
  // 루틴 칸(ol.rt) 글. 그 시간대에 쓸 제품이 없으면 빈 글
  const routineText = async () => {
    await expect(page.locator("ol.rt li, p.note:has-text('이 시간대에 쓸 제품이 없어요')").first()).toBeVisible();
    return (await page.locator("ol.rt").count()) ? await page.locator("ol.rt").innerText() : "";
  };
  await am.click();
  await expect(am).toHaveAttribute("aria-pressed", "true");
  const amText = await routineText();
  await shot(page, "1-routine-am");
  await pm.click();
  await expect(pm).toHaveAttribute("aria-pressed", "true");
  const pmText = await routineText();
  await shot(page, "1-routine-pm");
  // 담은 제품이 아침이나 저녁 루틴 가운데 한 곳에는 들어간다
  expect(amText + "\n" + pmText).toContain(name);
});

test("2 내 기준에서 향료를 켜면 착향제 제품이 「제외」", async ({ page }) => {
  await ready(page, "/criteria");
  const frag = page.getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ });
  await expect(frag).toHaveAttribute("aria-checked", "false");
  await frag.click();
  await expect(frag).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("status")).toContainText(/판정이 바뀐 제품/);
  await shot(page, "2-criteria");

  // 향이 든 제품을 찾는다: 검색 결과 중 「제외」로 판정된 첫 제품(착향제 문구가 있는 것)
  await tab(page, "검색").click();
  await page.getByLabel("검색").fill("세럼");
  await page.getByRole("button", { name: "찾기" }).click();
  const outRow = page.locator(".list .row.dim").first();
  await expect(outRow).toBeVisible();
  await outRow.click();
  await expect(page.locator(".vbig")).toHaveText("내 기준에서 제외돼요");
  // 걸린 규칙이 향료·착향제다
  await expect(page.locator(".verdict .reason .rule", { hasText: "향료·착향제" }).first()).toBeVisible();
  await shot(page, "2-product-out");
});

test("3 성분 「나이아신아마이드」 가성비 1등 = 더마팩토리", async ({ page }) => {
  await ready(page, "/criteria");
  const frag = page.getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ });
  await frag.click();
  await expect(frag).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("status")).toBeVisible();

  await tab(page, "검색").click();
  await page.getByLabel("검색").fill("나이아신아마이드");
  await page.getByRole("button", { name: "찾기" }).click();
  await page.getByRole("button", { name: /나이아신아마이드/ }).filter({ has: page.locator(".nm") }).first().click();
  await expect(page.getByRole("heading", { name: "나이아신아마이드" })).toBeVisible();

  await page.getByRole("button", { name: "세럼", exact: true }).click();
  await expect(page.locator(".fitline")).toContainText("더마팩토리");
  await expect(page.locator('.list[aria-label="함량 확인됨"] .row').first()).toContainText("더마팩토리");
  await shot(page, "3-topic-nia");
});

test("4 물어보기 「트레티노인 써도 돼?」 → 피부과 안내", async ({ page }) => {
  await ready(page, "/me");
  await tab(page, "물어보기").click();
  const dialog = page.getByRole("dialog", { name: "물어보기" });
  await dialog.getByLabel("질문").fill("트레티노인 써도 돼?");
  await dialog.getByRole("button", { name: "보내기" }).click();
  await expect(dialog.locator(".msg.me")).toHaveText("트레티노인 써도 돼?");
  await expect(dialog.locator(".msg.bot", { hasText: "피부과" }).first()).toBeVisible({ timeout: 30_000 });
  await shot(page, "4-ask-drug");
});

test("5 물어보기 「턱에 뭐가 났어요」 → 선택지 → 처치 카드", async ({ page }) => {
  await ready(page, "/me");
  await tab(page, "물어보기").click();
  const dialog = page.getByRole("dialog", { name: "물어보기" });
  await dialog.getByLabel("질문").fill("턱에 뭐가 났어요");
  await dialog.getByRole("button", { name: "보내기" }).click();
  const pick = dialog.getByRole("button", { name: "빨갛게 올라옴 (고름 없음)" });
  await expect(pick).toBeVisible({ timeout: 30_000 });
  await shot(page, "5-ask-options");
  await pick.click();
  // 처치 카드는 키가 있든 없든 나온다. 키가 없을 때 붙는 「AI 연결 키가 없어」 문장은 검사하지 않는다
  await expect(dialog.locator(".care-card")).toBeVisible({ timeout: 30_000 });
  await shot(page, "5-ask-care");
});

test("6 향료를 켜고 제품을 담은 뒤 새로 고쳐도 그대로", async ({ page }) => {
  await ready(page, "/criteria");
  const frag = () => page.getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ });
  await frag().click();
  await expect(frag()).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("status")).toContainText(/판정이 바뀐 제품/); // 저장이 끝나야 뜬다

  await tab(page, "검색").click();
  await page.getByLabel("검색").fill("세럼");
  await page.getByRole("button", { name: "찾기" }).click();
  const first = page.locator(".list .row").first();
  const name = (await first.locator(".nm").innerText()).trim();
  await first.click();
  await page.getByRole("button", { name: "내 화장대에 담기" }).click();
  await expect(page.getByRole("status")).toContainText("내 화장대에 담았어요"); // 저장이 끝나야 뜬다

  await page.reload();
  await expect(page.locator(".phone")).toHaveAttribute("data-session", "ready");
  await expect(page.getByRole("button", { name: /내 화장대에 있음/ })).toBeVisible();
  await tab(page, "내 기준").click();
  await expect(frag()).toHaveAttribute("aria-checked", "true");
  await tab(page, "내 화장대").click();
  await expect(page.locator('.list[aria-label="담아 둔 제품"]').getByText(name)).toBeVisible();
});

test("7 깊은 링크 /search?q=여드름 자국 은 물어보기를 그 질문으로 연다", async ({ page }) => {
  await ready(page, `/search?q=${encodeURIComponent("여드름 자국")}`);
  const dialog = page.getByRole("dialog", { name: "물어보기" });
  await expect(dialog.locator(".msg.me")).toHaveText("여드름 자국");
});
