"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatUserScore } from "@/lib/localization";
import type { GameRecord } from "@/lib/types";

type SortOrder = "desc" | "asc";

const compareText = (a: string, b: string) =>
  a.localeCompare(b, "ru-RU", { sensitivity: "base", numeric: true });

const Score = ({ value }: { value: number | null }) => (
  <span className={value === null ? "score score-empty" : "score"}>
    {value ?? "—"}
  </span>
);

export function GameBrowser({
  games,
  configured,
}: {
  games: GameRecord[];
  configured: boolean;
}) {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("");
  const [sort, setSort] = useState<SortOrder>("desc");

  const platforms = useMemo(
    () =>
      [
        ...new Set(
          games.flatMap((game) =>
            game.platforms.map((item) => item.platform),
          ),
        ),
      ].sort(compareText),
    [games],
  );

  const visibleGames = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return games
      .filter(
        (game) =>
          (!normalizedQuery ||
            game.title.toLowerCase().includes(normalizedQuery)) &&
          (platform === "" ||
            game.platforms.some((item) => item.platform === platform)),
      )
      .sort((a, b) => {
        const aScore = a.maxMetascore;
        const bScore = b.maxMetascore;
        if (aScore === null && bScore === null) {
          return compareText(a.title, b.title);
        }
        if (aScore === null) return 1;
        if (bScore === null) return -1;
        return sort === "desc" ? bScore - aScore : aScore - bScore;
      });
  }, [games, platform, query, sort]);

  return (
    <>
      <section className="controls" aria-label="Фильтры каталога">
        <label className="search-field">
          <span>Поиск игр</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Например, ReStory"
          />
        </label>
        <label>
          <span>Платформа</span>
          <select
            value={platform}
            onChange={(event) => setPlatform(event.target.value)}
          >
            <option value="">Все платформы</option>
            {platforms.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Сортировка</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortOrder)}
          >
            <option value="desc">Сначала с высокой оценкой</option>
            <option value="asc">Сначала с низкой оценкой</option>
          </select>
        </label>
      </section>

      {!configured ? (
        <div className="empty-state">
          <strong>Каталог недоступен</strong>
          <p>Попробуйте зайти позже.</p>
        </div>
      ) : games.length === 0 ? (
        <div className="empty-state">
          <strong>В каталоге пока нет игр</strong>
          <p>Игры появятся после обновления каталога.</p>
        </div>
      ) : visibleGames.length === 0 ? (
        <div className="empty-state">
          <strong>Игры не найдены</strong>
          <p>Попробуйте изменить запрос или выбрать другую платформу.</p>
        </div>
      ) : (
        <section className="game-grid" aria-live="polite">
          {visibleGames.map((game) => (
            <Link className="game-card" href={`/game/${game.slug}`} key={game.id}>
              <div className="cover">
                {game.cover_url ? (
                  <Image
                    src={game.cover_url}
                    alt=""
                    fill
                    sizes="(max-width: 520px) 45vw, (max-width: 760px) 30vw, (max-width: 980px) 22vw, 170px"
                  />
                ) : (
                  <span>Нет обложки</span>
                )}
              </div>
              <div className="card-copy">
                <h2 title={game.title}>{game.title}</h2>
                <div className="card-score-row">
                  <Score value={game.maxMetascore} />
                </div>
                <div className="platform-list">
                  {game.platforms.map((item) => (
                    <span key={item.platform}>{item.platform}</span>
                  ))}
                </div>
                <div className="card-ratings">
                  {game.platforms.slice(0, 3).map((item) => (
                    <span key={item.platform}>
                      {item.platform}: {item.metascore ?? "—"} /{" "}
                      {formatUserScore(item.userscore)}
                    </span>
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
