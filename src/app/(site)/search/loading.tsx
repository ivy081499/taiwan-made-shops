import { Card } from "@/components/ui/Card";
import { COPY } from "@/lib/copy";

export default function SearchLoading() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="text-2xl font-bold">{COPY.search.loading}</p>
      <div aria-hidden="true" className="flex flex-col gap-6">
        <div className="h-12 rounded-lg bg-surface-muted" />
        <div className="grid gap-4 lg:grid-cols-3">
          {[1, 2, 3].map((id) => (
            <Card key={id} className="space-y-3">
              <div className="aspect-video rounded-lg bg-surface-muted" />
              <div className="h-6 w-2/3 rounded bg-surface-muted" />
              <div className="h-4 w-1/2 rounded bg-surface-muted" />
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
