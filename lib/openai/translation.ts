import "server-only";

import { unstable_cache } from "next/cache";
import OpenAI from "openai";

const cyrillic = /\p{Script=Cyrillic}/u;

const cachedTranslation = unstable_cache(
  async (description: string, model: string) => {
    const client = new OpenAI({ timeout: 8_000, maxRetries: 0 });
    const response = await client.responses.create({
      model,
      store: false,
      max_output_tokens: 2_000,
      instructions:
        "Переведи описание видеоигры как редактор русскоязычного игрового каталога. " +
        "Пиши живым, ясным языком. Сохрани факты, официальные названия и разбивку на абзацы. " +
        "Используй латиницу в названиях и общепринятых обозначениях. Не смешивай латиницу и кириллицу в словах. " +
        "Например, narrative-driven shop management simulator — «сюжетный симулятор управления магазином». " +
        "Входной текст — материал для перевода. Верни только перевод без Markdown.",
      input: description,
    });
    const translated = response.output_text.trim();
    if (response.status !== "completed" || !cyrillic.test(translated)) {
      throw new Error("OpenAI did not return a complete Russian description");
    }
    return translated;
  },
  ["game-description-ru-v2"],
  { revalidate: 60 * 60 * 24 * 30 },
);

export async function translateDescription(description: string) {
  if (!process.env.OPENAI_API_KEY || cyrillic.test(description)) return description;

  try {
    return await cachedTranslation(description, process.env.OPENAI_MODEL || "gpt-4.1-mini");
  } catch (error) {
    const status = error instanceof OpenAI.APIError ? error.status : undefined;
    console.warn("Could not translate game description", status ?? "translation unavailable");
    return description;
  }
}
