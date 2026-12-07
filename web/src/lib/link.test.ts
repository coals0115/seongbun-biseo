import { describe, expect, it, vi } from "vitest";
import {
  accountState,
  ALREADY_LINKED,
  clearCarry,
  displayName,
  readCarry,
  startGoogle,
  stashCarry,
  isOAuthReturn,
  LINK_FAIL,
  linkGoogle,
  linkReturnError,
  SIGNIN_FAIL,
  signInGoogle,
  type LinkClient,
} from "./link";

vi.mock("./supabase", () => ({ supabase: {} }));

const loc = { origin: "https://app.example", pathname: "/shelf" };

function fake(over: { linkError?: { code?: string; message?: string } | null; anonymous?: boolean } = {}) {
  const linkIdentity = vi.fn().mockResolvedValue({ error: over.linkError ?? null });
  const client: LinkClient = {
    auth: {
      linkIdentity,
      getUser: vi.fn().mockResolvedValue({ data: { user: { is_anonymous: over.anonymous ?? true } } }),
    },
  };
  return { client, linkIdentity };
}

describe("linkGoogle", () => {
  it("linkIdentity 를 구글로 한 번 부르고, 지금 화면으로 돌아오게 한다", async () => {
    const { client, linkIdentity } = fake();
    expect(await linkGoogle(client, loc)).toEqual({ ok: true });
    expect(linkIdentity).toHaveBeenCalledTimes(1);
    expect(linkIdentity).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "https://app.example/shelf" },
    });
  });

  it("이미 다른 사용자에 연결된 계정이면 그 문장을 돌려준다", async () => {
    const { client } = fake({ linkError: { code: "identity_already_exists", message: "Identity is already linked to another user" } });
    expect(await linkGoogle(client, loc)).toEqual({ ok: false, message: ALREADY_LINKED });
  });

  it("다른 오류는 일반 문장을 돌려준다", async () => {
    const { client } = fake({ linkError: { message: "boom" } });
    expect(await linkGoogle(client, loc)).toEqual({ ok: false, message: LINK_FAIL });
  });

  it("호출이 던져도 오류 문장으로 바꾼다", async () => {
    const { client, linkIdentity } = fake();
    linkIdentity.mockRejectedValue(new Error("network"));
    expect(await linkGoogle(client, loc)).toEqual({ ok: false, message: LINK_FAIL });
  });
});

describe("accountState", () => {
  it("익명이면 anonymous, 계정이 연결돼 있으면 linked(버튼을 보이지 않는다)", async () => {
    expect(await accountState(fake({ anonymous: true }).client)).toBe("anonymous");
    expect(await accountState(fake({ anonymous: false }).client)).toBe("linked");
  });
  it("사용자를 못 읽으면 null", async () => {
    const { client } = fake();
    (client.auth.getUser as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { user: null } });
    expect(await accountState(client)).toBeNull();
  });
});

describe("구글 로그인에서 돌아온 주소", () => {
  it("이미 연결된 계정 오류는 해시에 실려 와도 문장으로 바꾼다", () => {
    const l = {
      search: "",
      hash: "#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user",
    };
    expect(isOAuthReturn(l)).toBe(true);
    expect(linkReturnError(l)).toBe(ALREADY_LINKED);
  });
  it("쿼리로 와도 같다", () => {
    expect(linkReturnError({ search: "?error_code=identity_already_exists", hash: "" })).toBe(ALREADY_LINKED);
  });
  it("성공으로 돌아오면(토큰·코드) 오류는 없다", () => {
    expect(isOAuthReturn({ search: "?code=abc", hash: "" })).toBe(true);
    expect(linkReturnError({ search: "?code=abc", hash: "" })).toBeNull();
    expect(isOAuthReturn({ search: "", hash: "" })).toBe(false);
  });
});

describe("signInGoogle", () => {
  const client = (signInWithOAuth: LinkClient["auth"]["signInWithOAuth"]): LinkClient => ({
    auth: { linkIdentity: vi.fn(), getUser: vi.fn(), signInWithOAuth },
  });

  it("signInWithOAuth 를 구글로 한 번 부르고(linkIdentity 는 부르지 않는다), 지금 화면으로 돌아오게 한다", async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({ error: null });
    const c = client(signInWithOAuth);
    expect(await signInGoogle(c, loc)).toEqual({ ok: true });
    expect(signInWithOAuth).toHaveBeenCalledTimes(1);
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "https://app.example/shelf" },
    });
    expect(c.auth.linkIdentity).not.toHaveBeenCalled();
  });

  it("오류를 돌려주거나 던지면 사용자 문장으로 바꾼다", async () => {
    expect(await signInGoogle(client(vi.fn().mockResolvedValue({ error: { message: "x" } })), loc))
      .toEqual({ ok: false, message: SIGNIN_FAIL });
    expect(await signInGoogle(client(vi.fn().mockRejectedValue(new Error("net"))), loc))
      .toEqual({ ok: false, message: SIGNIN_FAIL });
  });
});

describe("startGoogle: 기록을 잃지 않는 길을 고른다", () => {
  const client = (session: { user: { is_anonymous: boolean } } | null) => {
    const linkIdentity = vi.fn().mockResolvedValue({ error: null });
    const signInWithOAuth = vi.fn().mockResolvedValue({ error: null });
    const c = {
      auth: {
        linkIdentity,
        signInWithOAuth,
        getUser: vi.fn(),
        getSession: vi.fn().mockResolvedValue({ data: { session } }),
      },
    };
    return { c, linkIdentity, signInWithOAuth };
  };
  const home = { origin: "https://app.example" };

  it("세션이 없으면(처음 온 사람·로그아웃한 사람) 구글 로그인, 홈으로 돌아온다", async () => {
    const { c, linkIdentity, signInWithOAuth } = client(null);
    expect(await startGoogle(false, c, home)).toEqual({ ok: true });
    expect(linkIdentity).not.toHaveBeenCalled();
    expect(signInWithOAuth).toHaveBeenCalledWith({ provider: "google", options: { redirectTo: "https://app.example/" } });
  });

  it("익명이고 이 기기에 기록이 있으면 그 사용자에 구글을 붙인다(linkIdentity)", async () => {
    const { c, linkIdentity, signInWithOAuth } = client({ user: { is_anonymous: true } });
    await startGoogle(true, c, home);
    expect(linkIdentity).toHaveBeenCalledWith({ provider: "google", options: { redirectTo: "https://app.example/" } });
    expect(signInWithOAuth).not.toHaveBeenCalled();
  });

  it("익명이지만 기록이 없으면 붙일 것이 없으니 구글 로그인", async () => {
    const { c, linkIdentity, signInWithOAuth } = client({ user: { is_anonymous: true } });
    await startGoogle(false, c, home);
    expect(linkIdentity).not.toHaveBeenCalled();
    expect(signInWithOAuth).toHaveBeenCalledTimes(1);
  });
});

describe("displayName", () => {
  it("구글 이름 → 메일 앞부분", () => {
    expect(displayName({ email: "a@b.c", user_metadata: { full_name: "김민지" } })).toBe("김민지");
    expect(displayName({ email: "minji@gmail.com", user_metadata: {} })).toBe("minji");
    expect(displayName(null)).toBeNull();
  });
});

describe("들고 가기(carry)", () => {
  it("적어 둔 것을 읽고 지운다", () => {
    stashCarry({ from: "u1", concerns: ["acne"], rules: ["frag"], refs: {}, shelf: ["A1"] });
    expect(readCarry()).toEqual({ from: "u1", concerns: ["acne"], rules: ["frag"], refs: {}, shelf: ["A1"] });
    clearCarry();
    expect(readCarry()).toBeNull();
  });
});
