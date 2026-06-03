import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { estimatePageNumber, parsePageRanges, selectDocumentByKeywords, selectDocumentContent, selectDocumentPages } from "@/lib/documents";
import { generateQuestionsWithAI, isUsableGeneratedQuestion, reviewQuestionsWithAI } from "@/lib/openai";
import { getAIModelSetting, getEnabledQuestionTypes, getNumberSetting, getSetting } from "@/lib/settings";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const userId = String(body.userId ?? "");
    const topic = String(body.topic ?? "");
    const sourceType = body.sourceType as "topic" | "document";
    const difficulty = body.difficulty as "facil" | "media" | "dificil";
    const documentIds = Array.isArray(body.documentIds) ? body.documentIds as string[] : [];
    const documentSelections = normalizeDocumentSelections(body.documentSelections);

    if (!userId || !topic || !sourceType || !difficulty) {
      return NextResponse.json({ error: "Faltan datos para generar preguntas." }, { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: "Falta configurar OPENAI_API_KEY en el archivo .env." }, { status: 400 });
    }

    const maxQuestions = await getNumberSetting("cant_max_preguntas_bd", 100);
    const model = await getAIModelSetting();
    const enabledTypes = await getEnabledQuestionTypes();
    const enabledWithoutText = enabledTypes.filter((type) => type !== "text");

    let generated;
    let sourceDocuments: Array<{ id: string; originalName: string; extractedText?: string | null; pageCount?: number | null }> = [];
    let selectedDocumentsForGeneration: Array<{ selection: unknown }> = [];
    if (sourceType === "document") {
      const docs = await prisma.document.findMany({ where: { id: { in: documentIds }, userId } });
      if (docs.length === 0) return NextResponse.json({ error: "No hay documentos validos." }, { status: 400 });
      sourceDocuments = docs.map((doc) => ({ id: doc.id, originalName: doc.originalName, extractedText: doc.extractedText, pageCount: doc.pageCount }));
      let selectedDocuments;
      try {
        selectedDocuments = docs.map((doc) => selectDocumentForGeneration(doc, documentSelections[doc.id]));
      } catch (error) {
        return NextResponse.json({ error: error instanceof Error ? error.message : "Seleccion de documento invalida." }, { status: 400 });
      }
      selectedDocumentsForGeneration = selectedDocuments;
      const invalidSelection = selectedDocuments.find((item) => !item.text.trim() || item.text.trim().length < 80);
      if (invalidSelection) {
        return NextResponse.json({ error: `No se encontró contenido suficiente para ${invalidSelection.document.originalName}. Ajusta el rango o tema seleccionado.` }, { status: 400 });
      }
      const combinedText = selectedDocuments.map((item) => `Documento: ${item.document.originalName}\n${item.text}`).join("\n\n---\n\n");
      if (combinedText.replace(/Documento:.*?\n/g, "").trim().length < 80) {
        return NextResponse.json({ error: "No se pudo extraer suficiente texto del documento para generar preguntas confiables." }, { status: 400 });
      }
      const perDocumentMax = Math.max(6, Math.ceil(maxQuestions / docs.length));
      const generations = await Promise.all(selectedDocuments.map((item) => generateQuestionsWithAI({
          topic,
          sourceType,
          difficulty,
          enabledTypes: enabledWithoutText,
          maxQuestions: perDocumentMax,
          model,
          documentName: item.document.originalName,
          documentText: `Documento: ${item.document.originalName}\n${item.text}`
        })));
      const combinedDisplayTopic = buildCombinedDocumentTopic(
        generations.map((item) => item.displayTopic || item.topic),
        docs.map((doc) => doc.topic || doc.originalName)
      );
      generated = {
        ...generations[0],
        topic: combinedDisplayTopic || topic,
        displayTopic: combinedDisplayTopic || topic,
        description: generations.map((item) => item.description).filter(Boolean).join(" "),
        questions: generations.flatMap((item) => item.questions).slice(0, maxQuestions),
        usage: sumUsage(generations.map((item) => item.usage)),
        model: generations.find((item) => item.model)?.model ?? model,
        fallbackUsed: generations.some((item) => item.fallbackUsed)
      };
    } else {
      generated = await generateQuestionsWithAI({ topic, sourceType, difficulty, enabledTypes: enabledWithoutText, maxQuestions, model });
      generated = {
        ...generated,
        displayTopic: buildWrittenTopicDisplayName(topic, generated.displayTopic || generated.topic)
      };
    }

    const reviewEnabled = (await getSetting("habilitar_revision_preguntas", "false")) === "true";
    const reviewed = reviewEnabled ? await reviewQuestionsWithAI(generated.questions, sourceType, model) : generated.questions;
    const displayTopic = normalizeDisplayTopic(generated.displayTopic || generated.topic || topic);
    const normalized = reviewed.map((question) => ({
      ...question,
      topic: question.topic || topic,
      sourceType: question.sourceType || sourceType,
      difficulty: question.difficulty || difficulty
    }));
    const toCreate = normalized.filter((question) => enabledWithoutText.includes(question.type) && isUsableGeneratedQuestion(question as any));
    const questionSet = await prisma.questionSet.create({
      data: {
        userId,
        topic: displayTopic,
        sourceType,
        description: generated.description,
        aiModel: generated.model,
        promptTokens: generated.usage?.promptTokens ?? null,
        completionTokens: generated.usage?.completionTokens ?? null,
        totalTokens: generated.usage?.totalTokens ?? null,
        fallbackUsed: Boolean(generated.fallbackUsed),
        documentSelectionJson: sourceType === "document" ? JSON.stringify(selectedDocumentsForGeneration.map((item) => item.selection)) : null
      }
    });
    const created = [];
    for (const question of toCreate) {
      const citation = question.citation as { documentName?: string; pageNumber?: number | null; text?: string } | null | undefined;
      const inferredDocumentName = question.documentName ?? citation?.documentName ?? (sourceDocuments.length === 1 ? sourceDocuments[0].originalName : null);
      const document = inferredDocumentName
        ? await prisma.document.findFirst({ where: { userId, originalName: inferredDocumentName } })
        : null;
      const sourceDocument = document ?? sourceDocuments.find((doc) => doc.originalName === inferredDocumentName);
      const enhancedCitationText = expandCitationText(
        sourceDocument?.extractedText,
        citation?.text ?? question.content?.text ?? question.explanation
      );
      const estimatedPageNumber = estimatePageNumber(
        sourceDocument?.extractedText,
        enhancedCitationText ?? citation?.text ?? question.content?.text ?? question.explanation,
        sourceDocument?.pageCount
      );
      const finalCitation = sourceType === "document"
        ? {
            ...(citation ?? {}),
            documentName: inferredDocumentName ?? citation?.documentName ?? document?.originalName,
            pageNumber: question.pageNumber ?? citation?.pageNumber ?? estimatedPageNumber,
            text: enhancedCitationText ?? citation?.text ?? question.explanation
          }
        : question.citation;
      created.push(await prisma.question.create({
        data: {
          userId,
          questionSetId: questionSet.id,
          topic: displayTopic,
          sourceType,
          documentId: document?.id,
          documentName: inferredDocumentName ?? document?.originalName,
          pageNumber: question.pageNumber ?? citation?.pageNumber ?? estimatedPageNumber,
          type: question.type,
          difficulty: question.difficulty,
          contentJson: JSON.stringify(question.content),
          optionsJson: question.options ? JSON.stringify(question.options) : null,
          correctAnswersJson: JSON.stringify(question.correctAnswers),
          explanation: question.explanation,
          citationJson: finalCitation ? JSON.stringify(finalCitation) : null
        }
      }));
    }

    return NextResponse.json({ topic: displayTopic, description: generated.description, questionSetId: questionSet.id, createdCount: created.length, questions: created, usage: generated.usage, model: generated.model, fallbackUsed: generated.fallbackUsed });
  } catch (error) {
    console.error("generate error", error);
    const formatted = formatError(error);
    return NextResponse.json({
      error: formatted
    }, { status: 500 });
  }
}

function sumUsage(usages: Array<{ promptTokens: number; completionTokens: number; totalTokens: number } | undefined>) {
  return usages.reduce<{ promptTokens: number; completionTokens: number; totalTokens: number }>((acc, usage) => ({
    promptTokens: acc.promptTokens + Number(usage?.promptTokens ?? 0),
    completionTokens: acc.completionTokens + Number(usage?.completionTokens ?? 0),
    totalTokens: acc.totalTokens + Number(usage?.totalTokens ?? 0)
  }), { promptTokens: 0, completionTokens: 0, totalTokens: 0 });
}

type DocumentSelectionInput = {
  mode?: "all" | "pages" | "local-topic" | "ai-topic";
  pageRange?: string;
  topic?: string;
};

function normalizeDocumentSelections(value: unknown) {
  if (!Array.isArray(value)) return {} as Record<string, DocumentSelectionInput>;
  return value.reduce<Record<string, DocumentSelectionInput>>((acc, item) => {
    if (!item || typeof item !== "object") return acc;
    const row = item as Record<string, unknown>;
    const documentId = String(row.documentId ?? "");
    if (!documentId) return acc;
    const mode = String(row.mode ?? "all") as DocumentSelectionInput["mode"];
    acc[documentId] = {
      mode: ["all", "pages", "local-topic", "ai-topic"].includes(mode ?? "") ? mode : "all",
      pageRange: typeof row.pageRange === "string" ? row.pageRange : "",
      topic: typeof row.topic === "string" ? row.topic : ""
    };
    return acc;
  }, {});
}

function selectDocumentForGeneration(
  document: { id: string; originalName: string; extractedText?: string | null; pageCount?: number | null },
  selection?: DocumentSelectionInput
) {
  const mode = selection?.mode ?? "all";
  const sourceText = document.extractedText ?? "";
  if (mode === "pages" && selection?.pageRange?.trim()) {
    const pages = parsePageRanges(selection.pageRange, document.pageCount);
    return {
      document,
      text: selectDocumentPages(sourceText, pages, document.pageCount),
      selection: {
        documentId: document.id,
        documentName: document.originalName,
        mode,
        pageRange: selection.pageRange,
        pages,
        label: `Paginas ${selection.pageRange}`
      }
    };
  }
  if ((mode === "local-topic" || mode === "ai-topic") && selection?.topic?.trim()) {
    return {
      document,
      text: selectDocumentByKeywords(sourceText, selection.topic),
      selection: {
        documentId: document.id,
        documentName: document.originalName,
        mode,
        topic: selection.topic,
        label: `Tema: ${selection.topic}`
      }
    };
  }
  return {
    document,
    text: selectDocumentContent(sourceText),
    selection: {
      documentId: document.id,
      documentName: document.originalName,
      mode: "all",
      label: "Todo el contenido"
    }
  };
}

function expandCitationText(sourceText: string | null | undefined, needle: string | null | undefined) {
  if (!sourceText?.trim()) return needle?.trim() || null;
  const cleanSource = sourceText.replace(/\s+/g, " ").trim();
  const cleanNeedle = (needle ?? "").replace(/\s+/g, " ").trim();
  const normalizedSource = normalizeSearch(cleanSource);
  const normalizedNeedle = normalizeSearch(cleanNeedle);
  let index = normalizedNeedle ? normalizedSource.indexOf(normalizedNeedle) : -1;
  if (index < 0 && normalizedNeedle) {
    const words = normalizedNeedle.split(" ").filter((word) => word.length > 4).slice(0, 10);
    const matches = words.map((word) => normalizedSource.indexOf(word)).filter((position) => position >= 0).sort((a, b) => a - b);
    index = matches[0] ?? -1;
  }
  if (index < 0) return cleanNeedle || null;
  const start = Math.max(0, index - 180);
  const end = Math.min(cleanSource.length, index + Math.max(cleanNeedle.length, 220));
  const excerpt = cleanSource.slice(start, end).trim();
  return `${start > 0 ? "... " : ""}${excerpt}${end < cleanSource.length ? " ..." : ""}`;
}

function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}

function normalizeDisplayTopic(value: string) {
  const compact = value.replace(/\s+/g, " ").trim();
  return compact.length > 60 ? `${compact.slice(0, 57).trim()}...` : compact;
}

function buildCombinedDocumentTopic(generatedTopics: Array<string | undefined | null>, documentTopics: string[]) {
  const candidates = [...generatedTopics, ...documentTopics]
    .map((value) => cleanDisplayTopicPart(value ?? ""))
    .filter(Boolean);
  return combineTopicParts(candidates);
}

function buildWrittenTopicDisplayName(originalTopic: string, generatedTopic?: string | null) {
  const originalParts = splitDisplayTopicParts(originalTopic).map(cleanDisplayTopicPart).filter(Boolean);
  if (originalParts.length <= 1) return normalizeDisplayTopic(cleanDisplayTopicPart(generatedTopic ?? originalTopic));
  return combineTopicParts(originalParts);
}

function combineTopicParts(candidates: string[]) {
  const unique: string[] = [];
  for (const candidate of candidates) {
    const normalized = normalizeTopicKey(candidate);
    if (!normalized) continue;
    const alreadyCovered = unique.some((item) => {
      const normalizedItem = normalizeTopicKey(item);
      return normalizedItem.includes(normalized) || normalized.includes(normalizedItem);
    });
    if (!alreadyCovered) unique.push(candidate);
  }
  const compact = unique.slice(0, 3).join(" + ");
  return normalizeDisplayTopic(compact);
}

function cleanTopicPart(value: string) {
  return value
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/\b(estudio|cuestionario|preguntas|documento|archivo)\s+(de|del|sobre)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitTopicParts(value: string) {
  const compact = value.replace(/\s+/g, " ").trim();
  if (!compact) return [];
  const strongParts = compact
    .split(/\s*(?:\+|;|\/|\n|,)\s*/i)
    .map((part) => part.trim())
    .filter((part) => part.length >= 4);
  if (strongParts.length > 1) return strongParts;
  const softParts = compact
    .split(/\s+(?:y|e)\s+/i)
    .map((part) => part.trim())
    .filter((part) => part.length >= 4);
  const genericFragments = ["causas", "consecuencias", "ventajas", "desventajas", "diferencias", "similitudes", "caracteristicas", "características", "partes", "elementos"];
  const hasGenericFragment = softParts.some((part) => genericFragments.some((fragment) => normalizeSearch(part).startsWith(fragment)));
  return softParts.length > 1 && !hasGenericFragment ? softParts : [compact];
}

function normalizeTopicKey(value: string) {
  return normalizeSearch(value)
    .split(" ")
    .filter((word) => word && !["de", "del", "la", "las", "el", "los", "un", "una", "sobre", "estudio"].includes(word))
    .join(" ");
}

function splitDisplayTopicParts(value: string) {
  const compact = value.replace(/\s+/g, " ").trim();
  if (!compact) return [];
  const rawStrongParts = compact
    .split(/\s*(?:\+|;|\/|\n|,)\s*/i)
    .map((part) => part.trim())
    .filter((part) => part.length >= 4);
  const strongParts = rawStrongParts
    .flatMap((part) => splitDisplaySoftParts(part))
    .map((part) => part.trim())
    .filter((part) => part.length >= 4);
  if (rawStrongParts.length > 1 && strongParts.length > 1) return strongParts;
  const softParts = splitDisplaySoftParts(compact).map((part) => part.trim()).filter((part) => part.length >= 4);
  const genericFragments = ["causas", "consecuencias", "ventajas", "desventajas", "diferencias", "similitudes", "caracteristicas", "características", "partes"];
  const hasGenericFragment = softParts.some((part) => genericFragments.some((fragment) => normalizeSearch(part).startsWith(fragment)));
  return softParts.length > 1 && !hasGenericFragment ? softParts : [compact];
}

function splitDisplaySoftParts(value: string) {
  return value.split(/\s+(?:y|e)\s+/i);
}

function cleanDisplayTopicPart(value: string) {
  let cleaned = value
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/\b(estudio|cuestionario|preguntas|documento|archivo)\s+(de|del|sobre)\b/gi, "")
    .replace(/^(quiero|quisiera|necesito|deseo|debo|vamos a|voy a)\s+(estudiar|repasar|aprender|evaluar|practicar|ver)\s+/i, "")
    .replace(/^(estudiar|repasar|aprender|evaluar|practicar|ver)\s+/i, "")
    .replace(/^(sobre|acerca de)\s+/i, "")
    .replace(/^(los|las|el|la|un|una)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  cleaned = cleaned
    .replace(/^elementos\s+de\s+(la\s+)?tabla\s+periodica$/i, "Tabla periodica")
    .replace(/^elementos\s+de\s+(la\s+)?tabla\s+periódica$/i, "Tabla periodica")
    .replace(/^tipos\s+de\s+triangulos$/i, "Tipos de triangulos")
    .replace(/^tipos\s+de\s+triángulos$/i, "Tipos de triangulos")
    .replace(/^capitales\s+de\s+colombia$/i, "Capitales Colombia");
  return titleDisplayTopicPart(cleaned);
}

function titleDisplayTopicPart(value: string) {
  const lowerWords = new Set(["de", "del", "la", "las", "el", "los", "y", "e", "en"]);
  return value
    .split(" ")
    .filter(Boolean)
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && lowerWords.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

function formatError(error: unknown) {
  if (error && typeof error === "object" && "issues" in error && Array.isArray((error as any).issues)) {
    return (error as any).issues.map((issue: any) => `${issue.path?.join(".") || "root"}: ${issue.message}`).join("\n");
  }
  if (error instanceof Error) return error.message;
  return "Error inesperado generando preguntas.";
}
