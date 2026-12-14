import { ButtonLink } from "@/components/ui/Button";

export type SuggestBannerProps = { title: string; cta: string; href: string };

export function SuggestBanner({ title, cta, href }: SuggestBannerProps) {
  return (
    <section className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-card sm:flex-row sm:items-center sm:justify-between">
      <p className="text-lg font-medium">{title}</p>
      <ButtonLink href={href} variant="secondary">
        {cta}
      </ButtonLink>
    </section>
  );
}
