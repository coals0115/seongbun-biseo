// 주요 흐름 검사. 테스트마다 새 브라우저 맥락 = 새 익명 사용자(내 기준은 모두 꺼진 상태)
import { expect, test, type Page } from "@playwright/test";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screens/${name}.png`, fullPage: true });

const ready = async (page: Page, path = "/") => {
  await page.goto(path);
  await expect(page.locator(".phone")).toHaveAttribute("data-session", "ready");
};

const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "주요 화면" }).getByText(name, { exact: true });

async function search(page: Page, query: string) {
  const input = page.getByRole("textbox", { name: "검색", exact: true });
  await input.fill(query);
  await input.press("Enter");
}

test("검색한 제품을 내 루틴에 담고 아침·저녁 순서를 확인한다", async ({ page }) => {
  await ready(page, "/search");
  await search(page, "나이아신");
  await expect(page.getByText(/^제품 \d+$/)).toBeVisible();
  const first = page.locator(".list .row").first();
  const name = (await first.locator(".nm").innerText()).trim();
  await first.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await shot(page, "1-product");

  await page.getByRole("button", { name: "내 루틴에 담기" }).click();
  await expect(page.getByRole("status")).toContainText("내 루틴에 담았어요");
  await expect(page.getByRole("button", { name: /담았어요 · 내 루틴 보기/ })).toBeVisible();

  await tab(page, "내 루틴").click();
  await expect(page.getByRole("heading", { name: "내 루틴" })).toBeVisible();
  await expect(page.locator('.list[aria-label="담은 제품"]').getByText(name)).toBeVisible();
  await expect(page.getByRole("button", { name: "제품 담기 (지금 1개)" })).toBeVisible();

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

test("내 피부에서 향료를 켜면 착향제 제품이 「제외」", async ({ page }) => {
  await ready(page, "/criteria");
  const frag = page.getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ });
  await expect(frag).toHaveAttribute("aria-checked", "false");
  await frag.click();
  await expect(frag).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("status")).toContainText(/판정이 바뀐 제품/);
  await shot(page, "2-criteria");

  // 향료를 검색한 뒤 제외 판정과 제품 상세의 이유를 대조한다.
  await tab(page, "검색").click();
  await search(page, "향료");
  const outRow = page.locator(".list .row.dim").first();
  await expect(outRow).toBeVisible();
  await outRow.click();
  await expect(page.locator(".fit-h.out")).toHaveText("피하기로 한 성분이 들어 있어요");
  // 걸린 규칙이 향료·착향제다
  await expect(page.locator(".fit").first()).toContainText("향료");
  await shot(page, "2-product-out");
});

test("성분 「나이아신아마이드」 가성비 1등 = 더마팩토리", async ({ page }) => {
  await ready(page, "/criteria");
  const frag = page.getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ });
  await frag.click();
  await expect(frag).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("status")).toBeVisible();

  await tab(page, "검색").click();
  await search(page, "나이아신아마이드");
  await page.getByRole("group", { name: "바로 가기" }).getByRole("button", { name: /나이아신아마이드/ }).first().click();
  await expect(page.getByRole("heading", { name: "나이아신아마이드" })).toBeVisible();

  await page.getByRole("button", { name: "세럼", exact: true }).click();
  await expect(page.locator(".fitline")).toContainText("더마팩토리");
  await expect(page.locator('.list[aria-label="함량 확인됨"] .row').first()).toContainText("더마팩토리");
  await shot(page, "3-topic-nia");
});

test("물어보기 「트레티노인 써도 돼?」 → 피부과 안내", async ({ page }) => {
  await ready(page, "/me");
  await tab(page, "채팅").click();
  await expect(page).toHaveURL(/\/chat$/);
  await page.getByLabel("질문").fill("트레티노인 써도 돼?");
  await page.getByRole("button", { name: "보내기" }).click();
  await expect(page.locator(".msg.me")).toHaveText("트레티노인 써도 돼?");
  await expect(page.locator(".msg.bot", { hasText: "피부과" }).first()).toBeVisible({ timeout: 30_000 });
  await shot(page, "4-ask-drug");
});

test("향료를 켜고 제품을 담은 뒤 새로 고쳐도 그대로", async ({ page }) => {
  await ready(page, "/criteria");
  const frag = () => page.getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ });
  await frag().click();
  await expect(frag()).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("status")).toContainText(/판정이 바뀐 제품/); // 저장이 끝나야 뜬다

  await tab(page, "검색").click();
  await search(page, "세럼");
  const first = page.locator(".list .row").first();
  const name = (await first.locator(".nm").innerText()).trim();
  await first.click();
  await page.getByRole("button", { name: "내 루틴에 담기" }).click();
  await expect(page.getByRole("status")).toContainText("내 루틴에 담았어요"); // 저장이 끝나야 뜬다

  await page.reload();
  await expect(page.locator(".phone")).toHaveAttribute("data-session", "ready");
  await expect(page.getByRole("button", { name: /담았어요 · 내 루틴 보기/ })).toBeVisible();
  await tab(page, "내 피부").click();
  await expect(frag()).toHaveAttribute("aria-checked", "true");
  await tab(page, "내 루틴").click();
  await expect(page.locator('.list[aria-label="담은 제품"]').getByText(name)).toBeVisible();
});

test("여드름 자국을 검색한 링크는 자국·톤 고민 화면을 연다", async ({ page }) => {
  await ready(page, `/search?q=${encodeURIComponent("여드름 자국")}`);
  await expect(page).toHaveURL(/\/concern\/tone\?/);
  await expect(page.getByRole("heading", { name: /자국·톤/ }).first()).toBeVisible();
});
