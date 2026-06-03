import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import { prisma } from "@/lib/db";
import { extractDocument, saveUploadedFile } from "@/lib/documents";
import { getNumberSetting, getSetting } from "@/lib/settings";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId") ?? "";
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const documents = await prisma.document.findMany({
    where: user?.role === "admin" ? {} : { userId },
    orderBy: { createdAt: "desc" }
  });
  return NextResponse.json({
    documents: documents.map(serializeDocument)
  });
}

export async function POST(request: Request) {
  const form = await request.formData();
  const userId = String(form.get("userId") ?? "");
  const topic = String(form.get("topic") ?? "");
  const file = form.get("file");
  if (!userId || !(file instanceof File)) {
    return NextResponse.json({ error: "Usuario y archivo son obligatorios." }, { status: 400 });
  }

  const allowed = (await getSetting("extensiones_documentos", "pdf,docx,txt")).split(",").map((x) => x.trim().toLowerCase());
  const saved = await saveUploadedFile(file);
  if (!allowed.includes(saved.extension)) {
    return NextResponse.json({ error: `Extension no permitida: ${saved.extension}` }, { status: 400 });
  }
  const descChars = await getNumberSetting("cant_caracteres_descripcion", 300);
  const extracted = await extractDocument(saved.storedPath, saved.extension, descChars);
  const document = await prisma.document.create({
    data: {
      userId,
      topic: topic || saved.originalName.replace(/\.[^.]+$/, ""),
      originalName: saved.originalName,
      storedPath: saved.storedPath,
      extension: saved.extension,
      size: saved.size,
      pageCount: extracted.pageCount,
      description: extracted.description,
      extractedText: extracted.text
    }
  });
  return NextResponse.json({ document: serializeDocument(document) });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  const document = await prisma.document.findUnique({ where: { id } });
  if (!document) return NextResponse.json({ ok: true });
  await prisma.question.deleteMany({ where: { documentId: id } });
  await prisma.document.delete({ where: { id } });
  await fs.unlink(document.storedPath).catch(() => undefined);
  return NextResponse.json({ ok: true });
}

function serializeDocument(document: {
  id: string;
  userId: string;
  originalName: string;
  extension: string;
  size: number;
  topic: string;
  description: string | null;
  pageCount: number | null;
  status: string;
  extractedText: string | null;
  createdAt: Date;
}) {
  return {
    id: document.id,
    userId: document.userId,
    originalName: document.originalName,
    extension: document.extension,
    size: document.size,
    topic: document.topic,
    description: document.description,
    pageCount: document.pageCount,
    status: document.status,
    textLength: document.extractedText?.length ?? 0,
    createdAt: document.createdAt
  };
}
