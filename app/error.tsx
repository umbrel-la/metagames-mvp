"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="shell error-page">
      <p className="eyebrow">Ошибка загрузки</p>
      <h1>Не удалось загрузить каталог</h1>
      <p>Попробуйте обновить данные ещё раз.</p>
      <button onClick={reset}>Попробовать снова</button>
    </main>
  );
}
