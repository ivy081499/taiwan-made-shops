import { ButtonLink } from "@/components/ui/Button";

export type SuggestBannerProps = { title: string; cta: string; href: string };

export function SuggestBanner({ title, cta, href }: SuggestBannerProps) {
  return (
    <section className="flex flex-col items-start gap-4 border-y border-border py-8 sm:flex-row sm:items-center sm:justify-between">
      <p className="font-heading text-xl font-bold">{title}</p>
      <ButtonLink href={href} variant="primary">
        {cta}
      </ButtonLink>
    </section>
  );
}
