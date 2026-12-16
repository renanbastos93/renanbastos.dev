import { notFound, redirect } from "next/navigation";
import { getArticles } from "@/content/articles";

// Refresh the dev.to article list once a day (keep in sync with ARTICLES_REVALIDATE).
export const revalidate = 86400;

export async function generateStaticParams() {
  const articles = await getArticles();
  return articles.map((article) => ({ slug: article.slug }));
}

/**
 * Short link to an article: renanbastos.dev/<slug> opens the article itself.
 * (renanbastos.dev/#<slug> scrolls to it in the list instead.)
 * The redirect is temporary so a slug's destination can still be corrected.
 */
export default async function ArticleShortLink({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const articles = await getArticles();
  const article = articles.find((candidate) => candidate.slug === slug);
  if (!article) notFound();
  redirect(article.href);
}
