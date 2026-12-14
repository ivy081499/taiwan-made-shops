import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Button } from "./Button";
import { Input } from "./Input";
import { OriginBadge } from "./OriginBadge";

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
});
