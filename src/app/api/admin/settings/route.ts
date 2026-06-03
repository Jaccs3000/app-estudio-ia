import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCachedAIModelOptions, refreshAIModelOptionsIfStale } from "@/lib/settings";

export async function POST(request: Request) {
  const body = await request.json();
  if (body.refreshModels) {
    const result = await refreshAIModelOptionsIfStale(true);
    return NextResponse.json(result);
  }
  const model = String(body.openaiModel ?? "");
  const options = await getCachedAIModelOptions();
  if (!options.some((item) => item.id === model)) {
    return NextResponse.json({ error: "Modelo de IA no permitido." }, { status: 400 });
  }

  const settings: Record<string, string> = { openai_model: model };
  for (const key of ["cant_max_preguntas_bd", "cant_max_preguntas_cuestionario", "cant_hojas_preguntas_doc", "history_page_size"]) {
    if (body[key] !== undefined) settings[key] = String(body[key]);
  }
  if (body.habilitar_extraccion_temas_documento_ia !== undefined) {
    settings.habilitar_extraccion_temas_documento_ia = String(body.habilitar_extraccion_temas_documento_ia === "true" || body.habilitar_extraccion_temas_documento_ia === true);
  }
  if (body.habilitar_revision_preguntas !== undefined) {
    settings.habilitar_revision_preguntas = String(body.habilitar_revision_preguntas);
  }

  for (const [key, value] of Object.entries(settings)) {
    await prisma.appSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value }
    });
  }

  return NextResponse.json({ ok: true, settings });
}
