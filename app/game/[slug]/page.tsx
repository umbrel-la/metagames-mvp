import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getGameBySlug } from "@/lib/db";
import { formatUserScore } from "@/lib/localization";
import { translateDescription } from "@/lib/openai/translation";
import { getSimilarGames } from "@/lib/similarity";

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
              <a
                className="primary-link"
                href={game.metacritic_url}
                target="_blank"
                rel="noreferrer"
              >
                Открыть на Metacritic ↗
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
                      Критики <b>{platform.metascore ?? "—"}</b>
                    </span>
                    <span>
                      Игроки <b>{formatUserScore(platform.userscore)}</b>
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p>Оценок по платформам пока нет.</p>
            )}
          </div>
        </section>

        <section className="detail-section">
          <div className="section-heading">
            <p className="eyebrow">Сводка отзывов</p>
            <h2>Что говорят об игре</h2>
          </div>
          <div className="summary-grid">
            <SummaryCard
              title="Критики"
              positive={game.critic_summary_positive}
              negative={game.critic_summary_negative}
            />
            <SummaryCard
              title="Игроки"
              positive={game.user_summary_positive}
              negative={game.user_summary_negative}
            />
          </div>
        </section>

        {game.youtube_url &&
          (game.youtube_summary_positive ||
            game.youtube_summary_negative ||
            game.youtube_summary_conclusion) && (
            <section className="detail-section">
              <div className="section-heading">
                <p className="eyebrow">Видео об игре</p>
                <h2>Мнение автора видео</h2>
              </div>
              <div className="summary-card youtube-card">
                <div className="youtube-heading">
                  <div>
                    <h3>{game.youtube_title || "Геймплей на YouTube"}</h3>
                    <p>{game.youtube_channel || "Автор на YouTube"}</p>
                  </div>
                  {game.youtube_view_count !== null && (
                    <span>
                      {new Intl.NumberFormat("ru-RU").format(
                        game.youtube_view_count,
                      )}{" "}
                      просмотров
                    </span>
                  )}
                </div>
                {game.youtube_summary_positive && (
                  <YoutubePoint
                    className="positive"
                    symbol="+"
                    title="Что понравилось автору"
                    text={game.youtube_summary_positive}
                  />
                )}
                {game.youtube_summary_negative && (
                  <YoutubePoint
                    className="negative"
                    symbol="−"
                    title="Что не понравилось автору"
                    text={game.youtube_summary_negative}
                  />
                )}
                {game.youtube_summary_conclusion && (
                  <YoutubePoint
                    className="conclusion"
                    symbol="→"
                    title="Вывод"
                    text={game.youtube_summary_conclusion}
                  />
                )}
                <a
                  className="primary-link youtube-link"
                  href={game.youtube_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Смотреть на YouTube →
                </a>
              </div>
            </section>
          )}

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

function YoutubePoint({
  className,
  symbol,
  title,
  text,
}: {
  className: string;
  symbol: string;
  title: string;
  text: string;
}) {
  return (
    <div className={`summary-point ${className}`}>
      <span>{symbol}</span>
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  positive,
  negative,
}: {
  title: string;
  positive: string | null;
  negative: string | null;
}) {
  return (
    <div className="summary-card">
      <h3>{title}</h3>
      <div className="summary-point positive">
        <span>+</span>
        <div>
          <strong>Что хвалят</strong>
          <p>{positive || "Пока нет данных для сводки."}</p>
        </div>
      </div>
      <div className="summary-point negative">
        <span>−</span>
        <div>
          <strong>Что критикуют</strong>
          <p>{negative || "Пока нет данных для сводки."}</p>
        </div>
      </div>
    </div>
  );
}
