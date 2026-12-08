import { GameBrowser } from "@/components/game-browser";
import { isDatabaseConfigured, listGames } from "@/lib/db";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Home() {
  const games = await listGames();

  return (
    <main className="shell">
      <header className="site-header">
        <Link className="brand" href="/">
          Meta<span>Games</span>
        </Link>
        <div className="header-meta">
          <Link className="back-link" href="/dashboard">
            Обновление каталога
          </Link>
          <div className="library-count">
            Игр в каталоге <span>{new Intl.NumberFormat("ru-RU").format(games.length)}</span>
          </div>
        </div>
      </header>
      <section className="hero">
        <p className="eyebrow">Каталог Metacritic</p>
        <h1>Во что поиграть дальше?</h1>
        <p>
          Новые релизы, оценки по платформам и главное из отзывов.
        </p>
      </section>
      <GameBrowser games={games} configured={isDatabaseConfigured()} />
    </main>
  );
}
