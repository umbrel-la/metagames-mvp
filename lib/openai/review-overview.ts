import "server-only";

import { unstable_cache } from "next/cache";
import { collectReviews } from "@/lib/scraper/reviews";
import { analyzeGameReviews, type GameReviewAnalysis, type ReviewSummary } from "./summaries";

export function hasReviewSummary(summary: ReviewSummary) {
  return Boolean(summary.positive || summary.negative);
}

const loadMissingSummaries = unstable_cache(
  async (slug: string, title: string, critics: string[], users: string[]) => {
    const signal = AbortSignal.timeout(8_000);
    const [criticReviews, userReviews] = await Promise.all([
      collectReviews(slug, critics, "critic", signal),
      collectReviews(slug, users, "user", signal),
    ]);
    return analyzeGameReviews(title, criticReviews, userReviews);
  },
  ["missing-review-summaries-v1"],
  { revalidate: 60 * 60 },
);

export async function completeReviewOverview(
  slug: string,
  title: string,
  saved: GameReviewAnalysis,
  platforms: { critics: string[]; users: string[] },
): Promise<GameReviewAnalysis> {
  const critics = hasReviewSummary(saved.critics) ? [] : platforms.critics;
  const users = hasReviewSummary(saved.users) ? [] : platforms.users;
  if (!process.env.OPENAI_API_KEY || (!critics.length && !users.length)) return saved;

  try {
    const fresh = await loadMissingSummaries(slug, title, critics, users);
    return {
      critics: hasReviewSummary(saved.critics) ? saved.critics : fresh.critics,
      users: hasReviewSummary(saved.users) ? saved.users : fresh.users,
    };
  } catch (error) {
    console.warn(`Could not complete the review overview for ${slug}`, error);
    return saved;
  }
}
