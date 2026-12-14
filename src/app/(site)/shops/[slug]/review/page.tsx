import { redirect } from "next/navigation";

type Props = { params: Promise<{ slug: string }> };

// 舊網址：12/15 起寫評論不用登入，統一到 /reviews/new
export default async function OldReviewPage({ params }: Props) {
  const { slug } = await params;
  redirect(`/reviews/new?shop=${encodeURIComponent(slug)}`);
}
