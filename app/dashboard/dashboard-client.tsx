"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import type { ScrapeStatusResponse } from "@/lib/types";
import {
  startScrapeAction,
  type RunActionState,
} from "./actions";

const initialActionState: RunActionState = {
  started: false,
  message: null,
  requestId: 0,
};

function sourceLabel(
  source: ScrapeStatusResponse["source"],
  page: number | null,
) {
  if (source === "NEW_RELEASES") return "Новые релизы";
  if (source === "BROWSE_NEW") {
    return page === null ? "Каталог новинок" : `Каталог новинок · стр. ${page}`;
  }
  return "—";
}

const statusLabels = {
  IDLE: "Ожидание",
  RUNNING: "В процессе",
  SUCCESS: "Завершено",
  ERROR: "Ошибка",
};

const dateTime = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Moscow",
});

function timeLabel(value: string | null) {
  if (!value) return "—";
  const iso = value.replace(" ", "T");
  const date = new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : `${iso}Z`);
  return Number.isNaN(date.getTime()) ? "—" : `${dateTime.format(date)} МСК`;
}

export function DashboardClient({
  initialStatus,
}: {
  initialStatus: ScrapeStatusResponse;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [pollError, setPollError] = useState<string | null>(null);
  const [actionState, formAction, isPending] = useActionState(
    startScrapeAction,
    initialActionState,
  );

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;

    const poll = async () => {
      if (controller) return;
      controller = new AbortController();
      try {
        const response = await fetch("/api/status", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Status request failed");
        const next = (await response.json()) as ScrapeStatusResponse;
        if (active) {
          setStatus(next);
          setPollError(null);
        }
      } catch (error) {
        if (
          active &&
          !(error instanceof DOMException && error.name === "AbortError")
        ) {
          setPollError("Статус временно недоступен");
        }
      } finally {
        controller = null;
      }
    };

    void poll();
    const interval = window.setInterval(poll, 2_000);
    return () => {
      active = false;
      window.clearInterval(interval);
      controller?.abort();
    };
  }, [actionState.requestId]);

  const running = status.status === "RUNNING";
  const progress =
    status.totalCount > 0
      ? Math.min(100, (status.processedCount / status.totalCount) * 100)
      : 0;
  const visibleMessage =
    pollError ||
    (actionState.message && (!actionState.started || running)
      ? actionState.message
      : null);

  return (
    <main className="shell dashboard-shell">
      <header className="site-header">
        <Link className="brand" href="/">
          Meta<span>Games</span>
        </Link>
        <Link className="back-link" href="/">
          ← Каталог
        </Link>
      </header>

      <section className="dashboard-hero">
        <div>
          <p className="eyebrow">Обновление каталога</p>
          <div className="dashboard-title-row">
            <h1>{running ? status.currentGame || "Подготовка к обновлению…" : "Статус обновления"}</h1>
            <span className={`status-badge status-${status.status.toLowerCase()}`}>
              {statusLabels[status.status]}
            </span>
          </div>
          <p className="dashboard-subtitle">
            {running
              ? `Обработано ${status.processedCount} из ${status.totalCount}`
              : status.finishedAt
                ? `Последнее обновление завершилось ${timeLabel(status.finishedAt)}`
                : "Обновлений пока не было"}
          </p>
        </div>

        <form action={formAction}>
          <button
            className="run-button"
            type="submit"
            disabled={running || isPending}
          >
            {isPending ? "Запускаю…" : running ? "Обновляется" : "Обновить сейчас"}
          </button>
        </form>
      </section>

      {visibleMessage && (
        <p
          className={`dashboard-message ${
            actionState.started ? "message-success" : ""
          }`}
        >
          {visibleMessage}
        </p>
      )}

      <section className="monitor-panel">
        <div className="progress-copy">
          <span>Ход обновления</span>
          <strong>
            {status.processedCount} / {status.totalCount}
          </strong>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Ход обновления"
          aria-valuemin={0}
          aria-valuemax={status.totalCount}
          aria-valuenow={status.processedCount}
        >
          <span style={{ width: `${progress}%` }} />
        </div>

        <div className="dashboard-stats">
          <Stat label="Успешно" value={status.successCount} tone="success" />
          <Stat label="С ошибкой" value={status.failedCount} tone="failed" />
          <Stat
            label="Источник"
            value={sourceLabel(status.source, status.page)}
          />
          <Stat label="Страница" value={status.page ?? "—"} />
          <Stat label="Запуск" value={timeLabel(status.startedAt)} />
          <Stat label="Завершение" value={timeLabel(status.finishedAt)} />
        </div>

        {status.errorMessage && (
          <div className="last-error">
            <span>Последняя ошибка</span>
            <p>{status.errorMessage}</p>
          </div>
        )}
      </section>

      {status.history.length > 0 && (
        <section className="run-history">
          <div className="section-heading">
            <p className="eyebrow">История обновлений</p>
            <h2>Последние пять запусков</h2>
          </div>
          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Источник</th>
                  <th>Результат</th>
                  <th>Успешно</th>
                  <th>С ошибкой</th>
                </tr>
              </thead>
              <tbody>
                {status.history.map((run) => (
                  <tr key={run.id}>
                    <td>{timeLabel(run.startedAt)}</td>
                    <td>{sourceLabel(run.source, run.page)}</td>
                    <td>
                      <span
                        className={`history-result status-${run.status.toLowerCase()}`}
                      >
                        {statusLabels[run.status]}
                      </span>
                    </td>
                    <td>{run.successCount}</td>
                    <td>{run.failedCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "success" | "failed";
}) {
  return (
    <div className={`dashboard-stat ${tone ? `stat-${tone}` : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
