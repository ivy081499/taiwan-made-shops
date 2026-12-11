"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { MediaUploader } from "@/components/ui/MediaUploader";
import { Tabs } from "@/components/ui/Tabs";
import { Toast, useToast } from "@/components/ui/Toast";

export function DialogDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        開啟對話框
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="確定要刪除？"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button variant="danger" onClick={() => setOpen(false)}>
              刪除
            </Button>
          </>
        }
      >
        刪除後無法復原。按 Esc 或點背景也可以關閉。
      </Dialog>
    </>
  );
}

export function ToastDemo() {
  const { show } = useToast();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button variant="secondary" onClick={() => show("已複製網址")}>
        顯示提示
      </Button>
      <Toast>靜態樣式：已複製網址</Toast>
    </div>
  );
}

export function TabsDemo() {
  return (
    <Tabs
      label="評論"
      tabs={[
        { id: "good", label: "好評", content: <p>好評內容</p> },
        { id: "bad", label: "負評", content: <p>負評內容</p> },
      ]}
    />
  );
}

export function MediaUploaderDemo() {
  return (
    <div className="flex flex-wrap gap-8">
      <MediaUploader label="證據照片或影片" max={5} />
      <MediaUploader label="停用" disabled />
    </div>
  );
}
