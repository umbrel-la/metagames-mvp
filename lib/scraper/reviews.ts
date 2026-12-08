import "server-only";

type ReviewKind = "critic" | "user";

type ReviewItem = {
  id?: string;
  quote?: string;
};

type ReviewPage = {
  data?: {
    items?: ReviewItem[];
  };
  links?: {
    next?: {
      href?: string | null;
    };
  };
};

const API_ORIGIN = "https://backend.metacritic.com";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36";

function firstPageUrl(
  slug: string,
  platformSlug: string,
  kind: ReviewKind,
) {
  const url = new URL(
    `/reviews/metacritic/${kind}/games/${encodeURIComponent(slug)}/platform/${encodeURIComponent(platformSlug)}/web`,
    API_ORIGIN,
  );
  url.searchParams.set("offset", "0");
  url.searchParams.set("limit", "50");
  url.searchParams.set("filterBySentiment", "all");
  url.searchParams.set("sort", kind === "critic" ? "score" : "date");
  url.searchParams.set("componentName", `${kind}-reviews`);
  url.searchParams.set("componentDisplayName", `${kind} Reviews`);
  url.searchParams.set("componentType", "ReviewList");
  return url.toString();
}

async function fetchReviewPage(url: string, signal?: AbortSignal): Promise<ReviewPage> {
  const requestTimeout = AbortSignal.timeout(20_000);
  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: signal ? AbortSignal.any([signal, requestTimeout]) : requestTimeout,
  });
  if (!response.ok) {
    throw new Error(`Metacritic reviews API returned HTTP ${response.status}`);
  }
  return response.json() as Promise<ReviewPage>;
}

export async function collectReviews(
  slug: string,
  platformSlugs: string[],
  kind: ReviewKind,
  signal?: AbortSignal,
) {
  const reviews = new Map<string, string>();

  for (const platformSlug of new Set(platformSlugs.filter(Boolean))) {
    let nextUrl: string | null = firstPageUrl(slug, platformSlug, kind);
    const visited = new Set<string>();

    while (nextUrl && !visited.has(nextUrl)) {
      visited.add(nextUrl);
      try {
        const page = await fetchReviewPage(nextUrl, signal);
        for (const item of page.data?.items ?? []) {
          const quote = item.quote?.replace(/\s+/g, " ").trim();
          if (!quote || quote.length < 30) continue;
          reviews.set(item.id || quote, quote);
        }
        const href = page.links?.next?.href;
        const nextPage: URL | null = href ? new URL(href, nextUrl) : null;
        nextUrl = nextPage?.origin === API_ORIGIN ? nextPage.href : null;
        if (nextUrl) {
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      } catch (error) {
        if (signal) throw error;
        console.warn(
          `Could not collect ${kind} reviews for ${slug}/${platformSlug}`,
          error,
        );
        break;
      }
    }
  }

  return [...reviews.values()];
}

export async function collectAllReviews(
  slug: string,
  platformSlugs: string[],
) {
  const [criticReviews, userReviews] = await Promise.all([
    collectReviews(slug, platformSlugs, "critic"),
    collectReviews(slug, platformSlugs, "user"),
  ]);
  return { criticReviews, userReviews };
}
