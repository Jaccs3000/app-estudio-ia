import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const settings: Record<string, string> = {
  cant_caracteres_descripcion: "300",
  cant_max_preguntas_cuestionario: "20",
  cant_max_preguntas_bd: "30",
  cant_hojas_preguntas_doc: "10",
  habilitar_extraccion_temas_documento_ia: "false",
  extensiones_documentos: "pdf,docx,txt",
  timeout_generacion_preguntas: "120000",
  timeout_analisis_documento: "120000",
  timeout_calificacion_ia: "45000",
  timeout_operacion_normal: "20000",
  stats_recent_count: "10",
  history_page_size: "10",
  dashboard_recent_count: "5",
  openai_model: "gpt-4o-mini",
  habilitar_revision_preguntas: "false",
  available_openai_models: "[]",
  openai_models_checked_at: ""
};

async function main() {
  await prisma.user.upsert({
    where: { id: "admin-local" },
    update: {},
    create: { id: "admin-local", name: "Administrador", role: "admin" }
  });

  await prisma.user.upsert({
    where: { id: "user-local" },
    update: {},
    create: { id: "user-local", name: "Usuario", role: "standard" }
  });

  for (const [key, value] of Object.entries(settings)) {
    await prisma.appSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value }
    });
  }

  for (const type of ["single", "multi", "boolean", "fill"] as const) {
    await prisma.questionTypeSetting.upsert({
      where: { type },
      update: { enabled: true },
      create: { type, enabled: true }
    });
  }

  await prisma.questionTypeSetting.upsert({
    where: { type: "text" },
    update: { enabled: false },
    create: { type: "text", enabled: false }
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
