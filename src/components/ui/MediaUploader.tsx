"use client";

import { useEffect, useId, useState } from "react";
import { buttonClass } from "./Button";

const isVideo = (f: File) => f.type.startsWith("video/");

function videoSeconds(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(v.duration);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(Number.POSITIVE_INFINITY);
    };
    v.src = url;
  });
}

// 照片與影片選擇器：可直接開相機，顯示預覽、可移除。
// 規則（spec/04-media.md）：合計最多 max 個，影片最多 maxVideos 支、每支 maxVideoSeconds 秒內。
// 壓縮成 WebP、去 EXIF、上傳 R2 在 M8 加上。
export function MediaUploader({
  label,
  max = 5,
  maxVideos = 1,
  maxVideoSeconds = 60,
  disabled,
  onChange,
}: {
  label: string;
  max?: number;
  maxVideos?: number;
  maxVideoSeconds?: number;
  disabled?: boolean;
  onChange?: (files: File[]) => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const errorId = useId();

  useEffect(() => {
    const next = files.map((f) => URL.createObjectURL(f));
    setUrls(next);
    return () => next.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  function update(next: File[]) {
    setFiles(next);
    onChange?.(next);
  }

  async function add(picked: File[]) {
    setError(null);
    const next = [...files];
    for (const f of picked) {
      if (next.length >= max) {
        setError(`最多 ${max} 個檔案`);
        break;
      }
      if (!f.type.startsWith("image/") && !isVideo(f)) {
        setError("只能選照片或影片");
        continue;
      }
      if (isVideo(f)) {
        if (next.filter(isVideo).length >= maxVideos) {
          setError(`影片最多 ${maxVideos} 支`);
          continue;
        }
        if ((await videoSeconds(f)) > maxVideoSeconds) {
          setError(`影片要在 ${maxVideoSeconds} 秒內`);
          continue;
        }
      }
      next.push(f);
    }
    update(next);
  }

  const full = files.length >= max;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-text">
        {label}（{files.length}/{max}）
      </span>
      <div className="flex flex-wrap gap-3">
        {urls.map((u, i) => (
          <div key={u} className="relative size-24 overflow-hidden rounded-sm border border-border bg-surface-muted">
            {isVideo(files[i]) ? (
              <video src={u} muted playsInline aria-label={`已選影片 ${i + 1}`} className="size-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={u} alt={`已選照片 ${i + 1}`} width={96} height={96} className="size-full object-cover" />
            )}
            <button
              type="button"
              onClick={() => update(files.filter((_, j) => j !== i))}
              className="absolute top-1 right-1 inline-flex size-8 items-center justify-center rounded-pill bg-text text-bg"
              aria-label={`移除第 ${i + 1} 個檔案`}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <div>
        <input
          type="file"
          accept="image/*,video/*"
          multiple
          className="peer sr-only"
          id={inputId}
          disabled={disabled || full}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []);
            e.target.value = "";
            void add(picked);
          }}
        />
        <label
          htmlFor={inputId}
          aria-disabled={disabled || full || undefined}
          className={buttonClass("secondary", "sm", "cursor-pointer peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary")}
        >
          {full ? `最多 ${max} 個` : "選擇照片、影片或拍照"}
        </label>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
