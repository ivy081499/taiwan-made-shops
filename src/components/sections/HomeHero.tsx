import { SearchForm } from "@/components/SearchForm";
import { Card } from "@/components/ui/Card";

export type HomeHeroProps = { title: string; lead: string };

export function HomeHero({ title, lead }: HomeHeroProps) {
  return (
    <Card className="px-6 py-10 sm:px-10">
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-text-muted">{lead}</p>
      <div className="mt-6 max-w-2xl">
        <SearchForm />
      </div>
    </Card>
  );
}
