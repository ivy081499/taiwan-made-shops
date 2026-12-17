import { beforeEach, expect, it, vi } from "vitest";
import { linkProvider, unlinkProvider } from "./identity";

const auth = vi.hoisted(() => ({
  getUserIdentities: vi.fn(), linkIdentity: vi.fn(), unlinkIdentity: vi.fn(),
}));
const session = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/server", () => ({ getSessionUser: session }));
vi.mock("@/lib/auth/origin", () => ({ siteOrigin: () => "https://site.test" }));
vi.mock("@/lib/supabase/env", () => ({ hasSupabase: true }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(path); } }));

function form(provider = "line") {
  const data = new FormData();
  data.set("provider", provider);
  data.set("next", "//external.test");
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AUTH_PROVIDERS", "google,line");
  session.mockResolvedValue({ supabase: { auth } });
});

for (const action of [linkProvider, unlinkProvider]) {
  it(`${action.name} requires login`, async () => {
    session.mockResolvedValue(null);
    await expect(action(form())).rejects.toThrow("/login");
  });
  it(`${action.name} rejects raw provider IDs`, async () => {
    await expect(action(form("custom:line"))).rejects.toThrow("/me?link_error");
    expect(auth.linkIdentity).not.toHaveBeenCalled();
    expect(auth.getUserIdentities).not.toHaveBeenCalled();
  });
}

it("redirects to LINE with a fixed local return path", async () => {
  auth.linkIdentity.mockResolvedValue({ data: { url: "https://provider.test" } });
  await expect(linkProvider(form())).rejects.toThrow("https://provider.test");
  expect(auth.linkIdentity).toHaveBeenCalledWith({
    provider: "custom:line",
    options: { skipBrowserRedirect: true, redirectTo: "https://site.test/auth/callback?link=line&next=%2Fme" },
  });
});

it("reports an identity already in use", async () => {
  auth.linkIdentity.mockResolvedValue({ error: { code: "identity_already_exists" } });
  await expect(linkProvider(form("google"))).rejects.toThrow("/me?conflict=google");
});

const line = { provider: "custom:line", identity_id: "test" };
it("keeps the last login", async () => {
  auth.getUserIdentities.mockResolvedValue({ data: { identities: [line] } });
  await expect(unlinkProvider(form())).rejects.toThrow("/me?link_error");
  expect(auth.unlinkIdentity).not.toHaveBeenCalled();
});

it("removes only the verified identity", async () => {
  auth.getUserIdentities.mockResolvedValue({ data: { identities: [line, { provider: "google" }] } });
  auth.unlinkIdentity.mockResolvedValue({ error: null });
  await expect(unlinkProvider(form())).rejects.toThrow("/me?unlinked=line");
  expect(auth.unlinkIdentity).toHaveBeenCalledWith(line);
});
