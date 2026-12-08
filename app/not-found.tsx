import Link from "next/link";

export default function NotFound() {
  return (
    <main className="shell error-page">
      <h1>Страница не найдена</h1>
      <p>Проверьте адрес или вернитесь к списку игр.</p>
      <Link className="primary-link" href="/">Вернуться в каталог</Link>
    </main>
  );
}
