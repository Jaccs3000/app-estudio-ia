import OpenAI from "openai";
import fs from "node:fs/promises";
import path from "node:path";
import { generationSchema, type GeneratedQuestion } from "./questionSchemas";
import { DEFAULT_AI_MODEL } from "./settings";

function client() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY no esta configurada.");
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export async function generateQuestionsWithAI(input: {
  topic: string;
  sourceType: "topic" | "document";
  documentName?: string;
  documentText?: string;
  difficulty: "facil" | "media" | "dificil";
  enabledTypes: string[];
  maxQuestions: number;
  model: string;
}) {
  const prompt = [
    "Genera preguntas de estudio en JSON estricto.",
    "No uses busqueda web.",
    input.sourceType === "document"
      ? "La fuente es documento. Usa exclusivamente el contenido suministrado. El tema es solo una etiqueta de organizacion: no generes preguntas desde el tema si no aparecen en el documento. No valides verdad externa. Cada pregunta debe incluir documentName con el nombre exacto del documento fuente y pageNumber si puedes inferir pagina; si no, pageNumber null."
      : "La fuente es tema escrito. Usa conocimiento general de OpenAI y evita afirmaciones dudosas.",
    `Tema o instruccion original: ${input.topic}`,
    "Reformula el nombre del cuestionario en displayTopic: breve, claro, en espanol, maximo 5 palabras. No uses nombres de archivo salvo que sean el tema real.",
    `Dificultad seleccionada inicialmente por el usuario: ${input.difficulty}`,
    "Genera una mezcla equilibrada de preguntas facil, media y dificil para que luego el usuario pueda cambiar de dificultad sin volver a llamar a la IA.",
    "Cada pregunta DEBE incluir el campo difficulty con uno de estos valores exactos: facil, media, dificil.",
    input.sourceType === "document" ? "Cada pregunta DEBE incluir citation: {documentName, pageNumber, text}. El campo text debe ser un parrafo o fragmento textual suficiente del documento donde se encuentra la respuesta, idealmente entre 40 y 90 palabras. No devuelvas citas de solo una frase corta si el documento contiene mas contexto. El campo documentName debe identificar el documento usado para esa pregunta, especialmente si se adjuntaron varios documentos." : "",
    "Distribuye las preguntas de forma tan pareja como sea posible entre los tres niveles. No pongas todas las preguntas en un solo nivel.",
    `Tipos habilitados: ${input.enabledTypes.join(", ")}`,
    `Maximo de preguntas: ${input.maxQuestions}`,
    "No uses tipo text si no esta habilitado.",
    "Para single y multi: entrega SIEMPRE exactamente 4 opciones con ids A, B, C y D. Para single: una sola correcta. Para multi: varias correctas posibles, minimo 2 correctas y maximo 3 correctas. Para boolean: Verdadero/Falso. Para fill: usa {{blank_1}}.",
    "Las preguntas boolean deben ser afirmaciones evaluables como verdadero o falso. No hagas boolean con textos como 'Que es...', 'Cual es...' o preguntas abiertas.",
    "Cada pregunta debe incluir una explicacion breve, educativa y util. No repitas solamente la respuesta correcta; agrega un dato, contexto o razonamiento que ayude a aprender.",
    "Devuelve exactamente: {\"topic\":\"\",\"displayTopic\":\"\",\"sourceType\":\"topic|document\",\"description\":\"\",\"questions\":[]}",
    input.documentText ? `Documento ${input.documentName}:\n${input.documentText}` : ""
  ].filter(Boolean).join("\n\n");

  const { response, model, fallbackUsed } = await createChatCompletionWithFallback({
    model: input.model,
    messages: [{ role: "user" as const, content: prompt }],
    temperature: 0.25
  });

  const raw = response.choices[0]?.message?.content ?? "{}";
  await fs.writeFile(path.join(process.cwd(), "debug-last-openai-generation.json"), raw, "utf8").catch(() => undefined);
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed.questions)) {
    parsed.questions = parsed.questions.map((question: Record<string, unknown>, index: number) => normalizeGeneratedQuestion(question, {
      topic: input.topic,
      sourceType: input.sourceType,
      difficulty: input.difficulty,
      fallbackDifficulty: balancedDifficulty(index)
    }));
  }
  const result = generationSchema.parse(parsed);
  return {
    ...result,
    usage: normalizeUsage(response.usage),
    model,
    fallbackUsed
  };
}

export async function reviewQuestionsWithAI(questions: GeneratedQuestion[], sourceType: "topic" | "document", model: string) {
  if (questions.length === 0) return [];
  const prompt = [
    "Revisa calidad de preguntas. No agregues informacion externa si la fuente es documento.",
    "Rechaza preguntas ambiguas, repetidas, mal formuladas, con respuesta incorrecta, contradictorias, sin solucion valida, sin explicacion o sin cita documental cuando aplique.",
    "Si una pregunta usa imagen, rechaza si la imagen revela directamente la respuesta.",
    `Fuente: ${sourceType}`,
    "Devuelve JSON: {\"rejectedQuestions\": [{\"index\":0,\"reason\":\"\"}]} usando index como posicion exacta en el arreglo recibido.",
    JSON.stringify({ questions: questions.map((question, index) => ({ index, ...question })) }, null, 2)
  ].join("\n\n");

  const completion = await createChatCompletionWithFallback({
    model,
    messages: [{ role: "user" as const, content: prompt }],
    temperature: 0.1
  });
  const response = completion.response;
  const parsed = JSON.parse(response.choices[0]?.message?.content ?? "{\"rejectedQuestions\":[]}");
  const rejected = new Set<number>(
    Array.isArray(parsed.rejectedQuestions)
      ? parsed.rejectedQuestions.map((item: Record<string, unknown>) => Number(item.index)).filter((index: number) => Number.isInteger(index) && index >= 0)
      : []
  );
  return questions.filter((_question, index) => !rejected.has(index));
}

export async function extractDocumentTopicsWithAI(input: { documentName: string; documentText: string; model: string }) {
  const prompt = [
    "Extrae temas principales de un documento para que un usuario pueda escoger sobre que generar un cuestionario.",
    "No inventes temas que no aparezcan en el texto.",
    "Devuelve JSON estricto con este formato: {\"topics\":[\"tema 1\",\"tema 2\"]}.",
    "Devuelve entre 4 y 10 temas, cortos, claros y en espanol.",
    `Documento: ${input.documentName}`,
    input.documentText
  ].join("\n\n");

  const { response, model } = await createChatCompletionWithFallback({
    model: input.model,
    messages: [{ role: "user", content: prompt }],
    temperature: 0.1
  });
  const parsed = JSON.parse(response.choices[0]?.message?.content ?? "{\"topics\":[]}");
  const topics = Array.isArray(parsed.topics)
    ? parsed.topics.map((topic: unknown) => String(topic).replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 10)
    : [];
  return { topics, usage: normalizeUsage(response.usage), model };
}

async function createChatCompletionWithFallback(input: { model: string; messages: Array<{ role: "user"; content: string }>; temperature: number }) {
  try {
    const response = await client().chat.completions.create({
      model: input.model,
      messages: input.messages,
      temperature: input.temperature,
      response_format: { type: "json_object" }
    });
    return { response, model: input.model, fallbackUsed: false };
  } catch (error) {
    if (!isModelAvailabilityError(error) || input.model === DEFAULT_AI_MODEL) throw error;
    const response = await client().chat.completions.create({
      model: DEFAULT_AI_MODEL,
      messages: input.messages,
      temperature: input.temperature,
      response_format: { type: "json_object" }
    });
    return { response, model: DEFAULT_AI_MODEL, fallbackUsed: true };
  }
}

function isModelAvailabilityError(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return message.includes("model") && (message.includes("not found") || message.includes("does not exist") || message.includes("access") || message.includes("permission"));
}

function normalizeUsage(usage: any) {
  return {
    promptTokens: Number(usage?.prompt_tokens ?? 0),
    completionTokens: Number(usage?.completion_tokens ?? 0),
    totalTokens: Number(usage?.total_tokens ?? 0)
  };
}

function balancedDifficulty(index: number): "facil" | "media" | "dificil" {
  return ["facil", "media", "dificil"][index % 3] as "facil" | "media" | "dificil";
}

function normalizeGeneratedQuestion(question: Record<string, unknown>, defaults: { topic?: string; sourceType?: "topic" | "document"; difficulty?: "facil" | "media" | "dificil"; fallbackDifficulty?: "facil" | "media" | "dificil" }) {
  const contenido = question.contenido as Record<string, unknown> | undefined;
  const content = question.content as Record<string, unknown> | undefined;
  const rawType = String(question.type ?? question.tipo ?? "single");
  const typeMap: Record<string, string> = {
    seleccion_multiple_unica: "single",
    seleccion_unica: "single",
    unica: "single",
    multiple: "multi",
    seleccion_multiple_varias: "multi",
    verdadero_falso: "boolean",
    "verdadero o falso": "boolean",
    rellenar: "fill",
    completar: "fill",
    abierta: "text"
  };
  const normalizedType = typeMap[rawType.toLowerCase()] ?? rawType;
  const hasExplicitDifficulty = typeof question.difficulty === "string" || typeof question.dificultad === "string";
  const rawDifficulty = String(question.difficulty ?? question.dificultad ?? defaults.fallbackDifficulty ?? defaults.difficulty ?? "media").toLowerCase();
  const difficultyMap: Record<string, "facil" | "media" | "dificil"> = {
    "fácil": "facil",
    facil: "facil",
    medio: "media",
    media: "media",
    dificil: "dificil",
    "difícil": "dificil"
  };
  const rawOptionsInput = question.options ?? question.opciones ?? [];
  const rawOptions = normalizeRawOptions(rawOptionsInput);
  const rawCorrect = question.correctAnswers ?? question.correctAnswer ?? question.correctOptions ?? question.correctOption ?? question.correctas ?? question.respuestasCorrectas ?? question.answer ?? question.respuesta ?? [];
  const normalizedCorrect = Array.isArray(rawCorrect) ? rawCorrect.map(String) : [String(rawCorrect)];
  const questionText = String(content?.text ?? contenido?.texto ?? question.question ?? question.pregunta ?? "");
  const explanation = String(
    question.explanation ??
    question.explicacion ??
    (normalizedCorrect.length > 0
      ? `Dato de estudio: esta respuesta se relaciona directamente con el concepto central de la pregunta. Repasa por que ${normalizedCorrect.join(", ")} encaja mejor que las demas opciones.`
      : "Dato de estudio: revisa el concepto principal de la pregunta y comparalo con tu respuesta.")
  );

  const normalizedOptions = rawOptions.map((option, index) => ({
    id: typeof option === "string" ? String.fromCharCode(65 + index) : String(option.id ?? String.fromCharCode(65 + index)),
    text: typeof option === "string" ? option : String(option.text ?? option.texto ?? option.valor ?? "")
  }));
  const options = normalizedType === "boolean" && normalizedOptions.length === 0
    ? [
        { id: "A", text: "Verdadero" },
        { id: "B", text: "Falso" }
      ]
    : normalizedOptions;
  const answerTextToId = (answer: string) => {
    if (normalizedType === "boolean") {
      const normalized = answer.toLowerCase().trim();
      if (["true", "verdadero", "v", "si", "sÃ­"].includes(normalized)) return "A";
      if (["false", "falso", "f", "no"].includes(normalized)) return "B";
    }
    const match = options.find((option) => option.id === answer || option.text.toLowerCase() === answer.toLowerCase());
    return match?.id ?? answer;
  };

  const normalized = {
    ...question,
    type: normalizedType,
    topic: typeof question.topic === "string" && question.topic ? question.topic : typeof question.categoria === "string" ? question.categoria : defaults.topic,
    sourceType: typeof question.sourceType === "string" && question.sourceType ? question.sourceType : defaults.sourceType,
    difficulty: difficultyMap[rawDifficulty] ?? (hasExplicitDifficulty ? defaults.difficulty : defaults.fallbackDifficulty) ?? defaults.difficulty ?? "media",
    documentName: question.documentName ?? question.nombreDocumento ?? null,
    pageNumber: question.pageNumber ?? question.pagina ?? null,
    content: {
      text: questionText,
      media: content?.media ?? contenido?.media
    },
    options,
    correctAnswers: normalizedCorrect.map(answerTextToId),
    explanation,
    citation: question.citation ?? question.cita ?? null
  };
  return normalized;
}

function normalizeRawOptions(rawOptions: unknown): Array<Record<string, unknown> | string> {
  if (Array.isArray(rawOptions)) return rawOptions as Array<Record<string, unknown> | string>;
  if (rawOptions && typeof rawOptions === "object") {
    return Object.entries(rawOptions as Record<string, unknown>).map(([id, value]) => (
      value && typeof value === "object"
        ? { id, ...(value as Record<string, unknown>) }
        : { id, text: String(value ?? "") }
    ));
  }
  return [];
}

export function isUsableGeneratedQuestion(question: GeneratedQuestion) {
  const text = question.content.text.trim().toLowerCase();
  const explanation = question.explanation.trim().toLowerCase();
  if (!text) return false;

  const questionWords = /^(¿?\s*)?(qué|que|cuál|cual|cuáles|cuales|cómo|como|por qué|por que|dónde|donde)\b/i;
  if (question.type === "boolean" && questionWords.test(text)) return false;

  const contradictionPatterns = [
    "no hay solución",
    "no hay solucion",
    "no existe solución",
    "no existe solucion",
    "revisa el enunciado",
    "no coincide",
    "no válido",
    "no valido",
    "degenerado",
    "si quieres, puedo"
  ];
  if (contradictionPatterns.some((pattern) => explanation.includes(pattern))) return false;

  if (["single", "multi"].includes(question.type) && (!question.options || question.options.length !== 4)) return false;
  if (question.type === "boolean" && (!question.options || question.options.length < 2)) return false;
  if (question.type === "single" && question.correctAnswers.length !== 1) return false;
  if (question.type === "multi" && question.correctAnswers.length < 2) return false;
  if (question.type === "multi" && question.options && question.correctAnswers.length >= question.options.length) return false;
  if (question.options) {
    const optionIds = new Set(question.options.map((option) => option.id));
    if (question.correctAnswers.some((answer) => !optionIds.has(answer))) return false;
  }
  return question.correctAnswers.length > 0 && Boolean(question.explanation?.trim());
}
