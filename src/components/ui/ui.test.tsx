import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Button } from "./Button";
import { Input } from "./Input";
import { OriginBadge } from "./OriginBadge";
import { StarBreakdown } from "./StarBreakdown";
import { StarRating } from "./StarRating";

afterEach(cleanup);

describe("ui 元件", () => {
  it("Button 送出中會停用並顯示「送出中…」", () => {
    render(<Button loading>送出</Button>);
    const b = screen.getByRole("button");
    expect(b).toHaveProperty("disabled", true);
    expect(b.textContent).toBe("送出中…");
  });

  it("Input 的錯誤訊息用 aria-describedby 綁定", () => {
    render(<Input name="email" label="Email" error="請填寫 Email" />);
    const input = screen.getByLabelText("Email");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("f-email-error");
    expect(document.getElementById("f-email-error")?.textContent).toBe("請填寫 Email");
  });

  it("OriginBadge 四類都有文字，不只靠顏色", () => {
    render(
      <>
        <OriginBadge level="made_in_taiwan" />
        <OriginBadge level="processed_in_taiwan" />
        <OriginBadge level="taiwan_brand" />
        <OriginBadge level="not_taiwan" />
      </>,
    );
    for (const t of ["台灣製造", "台灣加工", "台灣品牌、國外製造", "非台灣製造"]) {
      expect(screen.getByText(t)).toBeTruthy();
    }
  });

  it("StarBreakdown 列出 5～1 星各幾則", () => {
    render(<StarBreakdown counts={{ 5: 3, 4: 2, 3: 0, 2: 1, 1: 4 }} />);
    expect(screen.getByRole("list", { name: "星等分布，共 10 則" })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
  });

  it("StarRating 有文字版", () => {
    render(<StarRating label="品質" value={4} />);
    expect(screen.getByRole("img", { name: "品質 4 星，滿分 5 星" })).toBeTruthy();
  });
});
