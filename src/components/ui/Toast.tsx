"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type ToastContextValue = { show: (message: string) => void };

const ToastContext = createContext<ToastContextValue>({ show: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

// 提示訊息：畫面下方中間，3 秒後消失
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [key, setKey] = useState(0);

  const show = useCallback((m: string) => {
    setMessage(m);
    setKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 3000);
    return () => clearTimeout(t);
  }, [message, key]);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
      >
        {message && <Toast key={key}>{message}</Toast>}
      </div>
    </ToastContext.Provider>
  );
}

export function Toast({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md bg-text px-4 py-3 text-sm text-bg shadow-popover">{children}</div>
  );
}
