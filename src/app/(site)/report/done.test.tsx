import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// 送出完成卡片（檢舉、評論共用 SubmitDone）：伺服器動作換成直接回成功，只測完成後的按鈕
vi.mock("@/lib/actions/report", () => ({ submitReport: async () => ({ ok: true }) }));
vi.mock("@/lib/actions/community-reviews", () => ({
  submitCommunityReview: async () => ({ ok: true, shopSlug: "sample-towel" }),
}));
vi.mock("@/components/ui/Turnstile", () => ({ Turnstile: () => null }));

const { ReportForm } = await import("./ReportForm");
const { CommunityReviewForm } = await import("../reviews/new/CommunityReviewForm");

afterEach(cleanup);

const REVIEW_ID = "00000000-0000-4000-8000-0000000000aa";

async function submitAndGetDone(ui: React.ReactElement) {
  const { container } = render(ui);
  fireEvent.submit(container.querySelector("form")!);
  return screen.findByRole("status");
}

const links = (el: HTMLElement) => [...el.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href"), a.className]);

describe("送出完成：回到店家", () => {
  it("檢舉評論完成：回到該店評論處＋回首頁", async () => {
    const done = await submitAndGetDone(
      <ReportForm target={{ type: "review", reviewId: REVIEW_ID, shopSlug: "sample-towel", label: "x" }} signedIn />,
    );
    expect(done.textContent).toContain("檢舉已送出");
    expect(links(done).map(([t, h]) => [t, h])).toEqual([
      ["回到店家頁", `/shops/sample-towel#review-${REVIEW_ID}`],
      ["回首頁", "/"],
    ]);
  });

  it("評論沒掛店家：只有回首頁", async () => {
    const done = await submitAndGetDone(<ReportForm target={{ type: "review", reviewId: REVIEW_ID, shopSlug: null, label: "x" }} signedIn />);
    expect(links(done).map(([t]) => t)).toEqual(["回首頁"]);
  });

  it("檢舉店家完成：回到店家頁＋回首頁", async () => {
    const done = await submitAndGetDone(<ReportForm target={{ type: "shop", shopSlug: "sample-soap", label: "x" }} signedIn />);
    expect(links(done).map(([t, h]) => [t, h])).toEqual([
      ["回到店家頁", "/shops/sample-soap"],
      ["回首頁", "/"],
    ]);
  });

  it("檢舉和評論完成卡片長相一致（同樣的外框與按鈕樣式）", async () => {
    const report = await submitAndGetDone(<ReportForm target={{ type: "review", reviewId: REVIEW_ID, shopSlug: "s", label: "x" }} signedIn />);
    const reportClass = report.className;
    const reportBtns = links(report).map(([, , c]) => c);
    cleanup();
    const review = await submitAndGetDone(<CommunityReviewForm shop={null} categories={[]} />);
    expect(review.className).toBe(reportClass);
    expect(links(review).map(([, , c]) => c)).toEqual(reportBtns);
    expect(links(review)[0][0]).toBe("回到店家頁");
  });
});
