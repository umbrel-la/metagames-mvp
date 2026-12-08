import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getGameBySlug } from "@/lib/db";
import { formatUserScore } from "@/lib/localization";
import { completeReviewOverview, hasReviewSummary } from "@/lib/openai/review-overview";
import type { GameReviewAnalysis, ReviewSummary } from "@/lib/openai/summaries";
import { translateDescription } from "@/lib/openai/translation";
import { getSimilarGames } from "@/lib/similarity";
import type { GameRecord } from "@/lib/types";

export default async function GamePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const game = await getGameBySlug(slug);
  if (!game) notFound();
  const similar = await getSimilarGames(game);

  return (
    <main className="shell detail-shell">
      <header className="site-header">
        <Link className="brand" href="/">
          Meta<span>Games</span>
        </Link>
        <Link className="back-link" href="/">
          ← Все игры
        </Link>
      </header>

      <article>
        <section className="game-hero">
          <div className="detail-cover">
            {game.cover_url ? (
              <Image
                src={game.cover_url}
                alt={`Обложка игры ${game.title}`}
                fill
                priority
                sizes="(max-width: 700px) 70vw, 320px"
              />
            ) : (
              <span>Нет обложки</span>
            )}
          </div>
          <div className="detail-intro">
            <p className="eyebrow">
              {game.developer || "Разработчик не указан"}
            </p>
            <h1>{game.title}</h1>
            <Suspense fallback={<p className="description">Загружаем описание…</p>}>
              <GameDescription description={game.description} />
            </Suspense>
            <div className="detail-actions">
              <a className="primary-link" href="#reviews">
                К сводке отзывов ↓
              </a>
              {game.video_url && (
                <a href={game.video_url} target="_blank" rel="noreferrer">
                  Смотреть видео ↗
                </a>
              )}
            </div>
          </div>
        </section>

        <section className="detail-section">
          <div className="section-heading">
            <p className="eyebrow">Рейтинг</p>
            <h2>Оценки по платформам</h2>
          </div>
          <div className="platform-scores">
            {game.platforms.length ? (
              game.platforms.map((platform) => (
                <div className="platform-score" key={platform.platform}>
                  <strong>{platform.platform}</strong>
                  <div>
                    <span>
                      Критики
                      <b>
                        {platform.metascore ?? "—"}
                        {platform.metascore !== null && <small> / 100</small>}
                      </b>
                    </span>
                    <span>
                      Игроки
                      <b>
                        {formatUserScore(platform.userscore)}
                        {platform.userscore !== null && <small> / 10</small>}
                      </b>
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p>Оценок по платформам пока нет.</p>
            )}
          </div>
        </section>

        <GameReviewSection game={game} />

        {similar.length > 0 && (
          <section className="detail-section">
            <div className="section-heading">
              <p className="eyebrow">Из каталога</p>
              <h2>Похожие игры</h2>
            </div>
            <div className="similar-grid">
              {similar.map((item) => (
                <Link href={`/game/${item.slug}`} key={item.id}>
                  <div className="similar-cover">
                    {item.cover_url ? (
                      <Image
                        src={item.cover_url}
                        alt=""
                        fill
                        sizes="160px"
                      />
                    ) : (
                      <span>Нет обложки</span>
                    )}
                  </div>
                  <strong>{item.title}</strong>
                  <span>Оценка критиков {item.maxMetascore ?? "—"}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </main>
  );
}

async function GameDescription({ description }: { description: string | null }) {
  const original = description?.trim();
  if (!original) return <p className="description">Описания пока нет.</p>;

  const text = await translateDescription(original);
  const lang = /\p{Script=Cyrillic}/u.test(text) ? undefined : "en";
  return (
    <p className="description" lang={lang}>
      {text}
    </p>
  );
}

function GameReviewSection({ game }: { game: GameRecord }) {
  const saved = {
    critics: {
      positive: game.critic_summary_positive,
      negative: game.critic_summary_negative,
    },
    users: {
      positive: game.user_summary_positive,
      negative: game.user_summary_negative,
    },
  };
  const platforms = {
    critics: game.platforms.flatMap(({ platformSlug, metascore }) =>
      platformSlug && metascore !== null ? [platformSlug] : [],
    ),
    users: game.platforms.flatMap(({ platformSlug, userscore }) =>
      platformSlug && userscore !== null ? [platformSlug] : [],
    ),
  };
  const canLoadMissing = process.env.OPENAI_API_KEY && (
    (!hasReviewSummary(saved.critics) && platforms.critics.length > 0) ||
    (!hasReviewSummary(saved.users) && platforms.users.length > 0)
  );

  return (
    <section className="detail-section" id="reviews" aria-labelledby="reviews-heading">
      <div className="section-heading">
        <h2 id="reviews-heading">Что говорят об игре</h2>
      </div>
      {canLoadMissing ? (
        <Suspense fallback={<ReviewCards analysis={saved} loading />}>
          <UpdatedReviewCards game={game} saved={saved} platforms={platforms} />
        </Suspense>
      ) : (
        <ReviewCards analysis={saved} />
      )}
      <div className="review-source">
        <span>Сводка составлена по отзывам Metacritic с помощью ИИ.</span>
        <a href={game.metacritic_url} target="_blank" rel="noreferrer">
          Открыть страницу на Metacritic ↗
        </a>
      </div>
    </section>
  );
}

async function UpdatedReviewCards({ game, saved, platforms }: {
  game: GameRecord;
  saved: GameReviewAnalysis;
  platforms: { critics: string[]; users: string[] };
}) {
  const analysis = await completeReviewOverview(game.slug, game.title, saved, platforms);
  return <ReviewCards analysis={analysis} />;
}

function ReviewCards({ analysis, loading = false }: { analysis: GameReviewAnalysis; loading?: boolean }) {
  return (
    <div className="summary-grid" aria-busy={loading || undefined}>
      <SummaryCard title="Критики" summary={analysis.critics} loading={loading} />
      <SummaryCard title="Игроки" summary={analysis.users} loading={loading} />
    </div>
  );
}

function SummaryCard({ title, summary, loading }: {
  title: string;
  summary: ReviewSummary;
  loading: boolean;
}) {
  return (
    <div className="summary-card">
      <h3>{title}</h3>
      {summary.positive && <ReviewPoint positive text={summary.positive} />}
      {summary.negative && <ReviewPoint text={summary.negative} />}
      {!hasReviewSummary(summary) && (
        <p className="review-empty">{loading ? "Проверяем свежие отзывы…" : "Сводка пока недоступна."}</p>
      )}
    </div>
  );
}
function ReviewPoint({ positive = false, text }: { positive?: boolean; text: string }) {
  return (
    <div className={`summary-point ${positive ? "positive" : "negative"}`}>
      <span aria-hidden="true">{positive ? "+" : "−"}</span>
      <div>
        <strong>{positive ? "Что хвалят" : "Что критикуют"}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}
