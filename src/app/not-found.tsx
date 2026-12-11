import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export default function NotFound() {
  return (
    <EmptyState
      title={<span className="text-2xl font-bold">找不到這個頁面</span>}
      description="店家可能已下架，或網址有誤。"
      actions={
        <>
          <ButtonLink href="/">回首頁</ButtonLink>
          <ButtonLink href="/search" variant="secondary">
            搜尋店家
          </ButtonLink>
        </>
      }
    />
  );
}
