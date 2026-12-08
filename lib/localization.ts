const scoreFormat = new Intl.NumberFormat("ru-RU");

export function formatUserScore(score: number | null) {
  return score === null ? "—" : scoreFormat.format(score);
}
