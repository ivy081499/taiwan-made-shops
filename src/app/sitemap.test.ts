import { expect, it, vi } from "vitest";
import sitemap, { generateSitemaps } from "./sitemap";

const client = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createAnonClient: client }));

function mockPages(...sizes: number[]) {
  let n = 0;
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    range: vi.fn(),
    limit: vi.fn(() => {
      const length = sizes.shift();
      if (length === undefined) throw new Error("多讀一批");
      return { data: Array.from({ length }, () => ({
        id: String(++n), slug: String(n), updated_at: "2026-01-01",
      })) };
    }),
  };
  const from = vi.fn(() => query);
  client.mockReturnValue({ from });
  return { from, ...query };
}

it("固定 17 片，不查筆數", async () => {
  client.mockClear();
  expect(await generateSitemaps()).toEqual(Array.from({ length: 17 }, (_, id) => ({ id })));
  expect(await sitemap({ id: 17 })).toEqual([]);
  expect(client).not.toHaveBeenCalled();
});

it("商品分片下界包含、上界排除，最後一片無上界", async () => {
  const bounds = [..."0123456789abcdef"].map((h) => h + "0000000-0000-0000-0000-000000000000");
  for (const [i, bound] of bounds.entries()) {
    const q = mockPages(0);
    expect(await sitemap({ id: String(i + 1) })).toEqual([]);
    expect(q.from).toHaveBeenCalledWith("products");
    expect(q.gte.mock.calls).toEqual([["id", bound]]);
    expect(q.lt.mock.calls).toEqual(i === 15 ? [] : [["id", bounds[i + 1]]]);
  }
});

it.each([0, 1])("分片 %i 以末筆 id 續讀，不計數或偏移", async (id) => {
  const q = mockPages(1000, 1000, id ? 0 : 431);
  const entries = await sitemap({ id });
  expect(entries).toHaveLength(id ? 2000 : 2436);
  expect(entries.at(-1)?.url).toContain(id ? "/products/2000" : "/shops/2431");
  expect(q.gt.mock.calls).toEqual([["id", "1000"], ["id", "2000"]]);
  expect(q.gte).toHaveBeenCalledTimes(id ? 3 : 0);
  expect(q.lt).toHaveBeenCalledTimes(id ? 3 : 0);
  expect(q.range).not.toHaveBeenCalled();
  for (let i = 0; i < 3; i++) {
    expect(q.from.mock.calls[i]).toEqual([id ? "products" : "shops"]);
    expect(q.select.mock.calls[i]).toEqual(["id, slug, updated_at"]);
    expect(q.eq.mock.calls[i]).toEqual(["status", "published"]);
    expect(q.order.mock.calls[i]).toEqual(["id", { ascending: true }]);
    expect(q.limit.mock.calls[i]).toEqual([1000]);
  }
});
