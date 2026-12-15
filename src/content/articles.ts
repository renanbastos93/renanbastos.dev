import { type Article, type ArticleLang, articles as snapshot } from "./data";

const DEVTO_USERNAME = "renanbastos93";
const DEVTO_API = `https://dev.to/api/articles?username=${DEVTO_USERNAME}&per_page=1000`;

/** How often the server refreshes the list from dev.to, in seconds. */
export const ARTICLES_REVALIDATE = 60 * 60 * 24;

type DevtoArticle = {
  title: string;
  url: string;
  published_at: string;
  language: string | null;
};

/** Ids the page already uses, which an article anchor must not take. */
const RESERVED_IDS = new Set([
  "main", "top", "about", "services", "experience", "projects", "homelab", "open-source", "writing", "contact",
]);

/** Slug for a dev.to post without a hand-picked one: its URL slug minus the trailing id dev.to appends. */
function slugFromUrl(url: string): string {
  const last = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
  return last.replace(/-[a-z0-9]{1,6}$/, "") || last;
}

/** Makes every slug a unique, unreserved element id. Oldest articles keep theirs, so links stay stable. */
function withUniqueSlugs(newestFirst: Article[]): Article[] {
  const taken = new Set(RESERVED_IDS);
  const unique = [...newestFirst].reverse().map((article) => {
    let slug = article.slug;
    for (let n = 2; taken.has(slug) || slug.endsWith("-title"); n++) slug = `${article.slug}-${n}`;
    taken.add(slug);
    return { ...article, slug };
  });
  return unique.reverse();
}

async function fetchDevto(): Promise<Article[]> {
  const response = await fetch(DEVTO_API, {
    headers: { Accept: "application/vnd.forem.api-v1+json" },
    next: { revalidate: ARTICLES_REVALIDATE },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`dev.to API responded ${response.status}`);
  const data: DevtoArticle[] = await response.json();
  const known = new Map(snapshot.map((article) => [article.href, article]));
  return data.map((article) => ({
    slug: known.get(article.url)?.slug ?? slugFromUrl(article.url),
    title: article.title,
    href: article.url,
    date: article.published_at.slice(0, 10),
    lang: article.language === "pt" || article.language === "en"
      ? (article.language as ArticleLang)
      : (known.get(article.url)?.lang ?? "en"),
    source: "dev.to",
  }));
}

/**
 * Articles from the dev.to API merged with the hand-kept list in data.ts
 * (Medium posts, plus a dev.to snapshot used when the API is unreachable).
 * Newest first.
 */
export async function getArticles(): Promise<Article[]> {
  let live: Article[] = [];
  try {
    live = await fetchDevto();
  } catch (error) {
    console.warn("Could not load articles from dev.to, using the saved list:", error);
  }
  const byHref = new Map<string, Article>();
  for (const article of [...snapshot, ...live]) byHref.set(article.href, article);
  return withUniqueSlugs([...byHref.values()].sort((a, b) => b.date.localeCompare(a.date)));
}
