"use client";

import { useEffect, useRef, type ReactNode } from "react";

// 用原生 <dialog>：開啟時鎖焦點、Esc 可關
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // 點背景關閉
      }}
      aria-labelledby="dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg border border-border bg-surface p-0 text-text shadow-popover backdrop:bg-text/40"
    >
      <div className="flex flex-col gap-4 p-card">
        <h2 id="dialog-title" className="text-lg font-semibold">
          {title}
        </h2>
        <div className="text-base">{children}</div>
        {footer && <div className="flex justify-end gap-3">{footer}</div>}
      </div>
    </dialog>
  );
}
