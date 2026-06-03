import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { selectDocumentContent, suggestLocalDocumentTopics } from "@/lib/documents";
import { extractDocumentTopicsWithAI } from "@/lib/openai";
import { getAIModelSetting, getSetting } from "@/lib/settings";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const userId = String(body.userId ?? "");
    const documentId = String(body.documentId ?? "");
    if (!userId || !documentId) {
      return NextResponse.json({ error: "Faltan datos para extraer temas." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    const document = await prisma.document.findFirst({
      where: user?.role === "admin" ? { id: documentId } : { id: documentId, userId }
    });
    if (!document) return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    const text = document.extractedText ?? "";
    if (text.trim().length < 80) return NextResponse.json({ topics: [], mode: "none" });

    const aiEnabled = (await getSetting("habilitar_extraccion_temas_documento_ia", "false")) === "true";
    if (aiEnabled) {
      const model = await getAIModelSetting();
      const result = await extractDocumentTopicsWithAI({
        documentName: document.originalName,
        documentText: selectDocumentContent(text, 16000),
        model
      });
      return NextResponse.json({ topics: result.topics, mode: "ai", usage: result.usage, model: result.model });
    }

    return NextResponse.json({ topics: suggestLocalDocumentTopics(text), mode: "local" });
  } catch (error) {
    console.error("[documents:topics]", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudieron extraer temas." }, { status: 500 });
  }
}
