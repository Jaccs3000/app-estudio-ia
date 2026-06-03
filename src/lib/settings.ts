import { prisma } from "./db";
import OpenAI from "openai";

export const AI_MODEL_OPTIONS = [
  { id: process.env.OPENAI_MODEL || "gpt-4o-mini", label: process.env.OPENAI_MODEL || "GPT-4o mini", tone: "Predeterminado" },
  { id: "gpt-4o-mini", label: "GPT-4o mini", tone: "Economico confiable" },
  { id: "gpt-4.1-nano", label: "GPT-4.1 nano", tone: "Mas economico" },
  { id: "gpt-5.4", label: "GPT-5.4", tone: "Potente" },
  { id: "gpt-5-mini", label: "GPT-5 mini", tone: "Avanzado eficiente" }
];

export const DEFAULT_AI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";
const MODEL_REFRESH_DAYS = 30;

export async function getSetting(key: string, fallback: string) {
  const setting = await prisma.appSetting.findUnique({ where: { key } });
  return setting?.value ?? fallback;
}

export async function getNumberSetting(key: string, fallback: number) {
  const value = await getSetting(key, String(fallback));
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function getEnabledQuestionTypes() {
  const rows = await prisma.questionTypeSetting.findMany({ where: { enabled: true } });
  return rows.map((row) => row.type);
}

export async function getAIModelSetting() {
  const model = await getSetting("openai_model", process.env.OPENAI_MODEL || DEFAULT_AI_MODEL);
  const options = await getCachedAIModelOptions();
  return options.some((item) => item.id === model) ? model : DEFAULT_AI_MODEL;
}

export async function getCachedAIModelOptions() {
  const raw = await getSetting("available_openai_models", "[]");
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 5) as typeof AI_MODEL_OPTIONS;
  } catch {
    // Ignore invalid cache and use static options.
  }
  return AI_MODEL_OPTIONS;
}

export async function refreshAIModelOptionsIfStale(force = false) {
  const checkedAt = await getSetting("openai_models_checked_at", "");
  const lastCheck = checkedAt ? new Date(checkedAt).getTime() : 0;
  const stale = !lastCheck || Date.now() - lastCheck > MODEL_REFRESH_DAYS * 24 * 60 * 60 * 1000;
  if (!force && !stale) return { refreshed: false, models: await getCachedAIModelOptions() };
  if (!process.env.OPENAI_API_KEY) return { refreshed: false, models: await getCachedAIModelOptions(), error: "OPENAI_API_KEY no configurada." };

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const list = await client.models.list();
    const ids = list.data.map((model) => model.id);
    const preferred = AI_MODEL_OPTIONS.filter((option) => ids.includes(option.id));
    const envModel = process.env.OPENAI_MODEL || DEFAULT_AI_MODEL;
    const models = (preferred.length > 0 ? preferred : [{ id: envModel, label: envModel, tone: "Predeterminado" }]).slice(0, 5);
    await prisma.appSetting.upsert({ where: { key: "available_openai_models" }, update: { value: JSON.stringify(models) }, create: { key: "available_openai_models", value: JSON.stringify(models) } });
    await prisma.appSetting.upsert({ where: { key: "openai_models_checked_at" }, update: { value: new Date().toISOString() }, create: { key: "openai_models_checked_at", value: new Date().toISOString() } });
    return { refreshed: true, models };
  } catch (error) {
    return { refreshed: false, models: await getCachedAIModelOptions(), error: error instanceof Error ? error.message : "No se pudieron validar modelos." };
  }
}
