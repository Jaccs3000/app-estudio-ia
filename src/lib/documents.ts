import fs from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
import pdfParse from "pdf-parse";

export interface ExtractedDocument {
  text: string;
  pageCount: number | null;
  description: string;
}

export function storagePath() {
  return path.join(process.cwd(), "storage", "documents");
}

export async function ensureStorage() {
  await fs.mkdir(storagePath(), { recursive: true });
}

export function parsePageRanges(input: string, maxPages?: number | null) {
  const pages = new Set<number>();
  const chunks = input.split(",").map((chunk) => chunk.trim()).filter(Boolean);
  for (const chunk of chunks) {
    if (chunk.includes("-")) {
      const [startRaw, endRaw] = chunk.split("-");
      const start = Number(startRaw);
      const end = Number(endRaw);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) {
        throw new Error(`Rango invalido: ${chunk}`);
      }
      for (let page = start; page <= end; page += 1) pages.add(page);
    } else {
      const page = Number(chunk);
      if (!Number.isInteger(page) || page < 1) throw new Error(`Pagina invalida: ${chunk}`);
      pages.add(page);
    }
  }
  const sorted = [...pages].sort((a, b) => a - b);
  if (maxPages && sorted.some((page) => page > maxPages)) {
    throw new Error(`El rango supera las ${maxPages} paginas del documento.`);
  }
  return sorted;
}

export async function saveUploadedFile(file: File) {
  await ensureStorage();
  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = path.extname(file.name).replace(".", "").toLowerCase();
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const fullPath = path.join(storagePath(), safeName);
  await fs.writeFile(fullPath, bytes);
  return { storedPath: fullPath, extension, size: bytes.length, originalName: file.name };
}

export async function extractDocument(filePath: string, extension: string, maxDescriptionChars: number): Promise<ExtractedDocument> {
  const buffer = await fs.readFile(filePath);
  let text = "";
  let pageCount: number | null = null;

  if (extension === "pdf") {
    const parsed = await pdfParse(buffer);
    text = parsed.text;
    pageCount = parsed.numpages ?? null;
  } else if (extension === "docx") {
    const parsed = await mammoth.extractRawText({ buffer });
    text = parsed.value;
  } else if (extension === "txt") {
    text = buffer.toString("utf8");
  } else {
    throw new Error(`Extension no soportada: ${extension}`);
  }

  const clean = text.replace(/\s+/g, " ").trim();
  return {
    text,
    pageCount,
    description: clean.slice(0, maxDescriptionChars)
  };
}

export function selectDocumentContent(text: string, maxChars = 24000) {
  if (text.length <= maxChars) return text;
  const first = text.slice(0, Math.floor(maxChars / 3));
  const middleStart = Math.floor(text.length / 2) - Math.floor(maxChars / 6);
  const middle = text.slice(Math.max(0, middleStart), Math.max(0, middleStart) + Math.floor(maxChars / 3));
  const last = text.slice(-Math.floor(maxChars / 3));
  return [first, middle, last].join("\n\n[...salto distribuido del documento...]\n\n");
}

export function selectDocumentPages(text: string, pages: number[], pageCount?: number | null, maxChars = 24000) {
  if (!text.trim() || pages.length === 0 || !pageCount || pageCount <= 0) return selectDocumentContent(text, maxChars);
  const charsPerPage = Math.max(1, Math.ceil(text.length / pageCount));
  const chunks = pages.map((page) => {
    const start = Math.max(0, (page - 1) * charsPerPage);
    const end = Math.min(text.length, page * charsPerPage);
    return `[Pagina ${page}]\n${text.slice(start, end).trim()}`;
  }).filter((chunk) => chunk.trim().length > 0);
  return selectDocumentContent(chunks.join("\n\n"), maxChars);
}

export function selectDocumentByKeywords(text: string, query: string, maxChars = 24000) {
  const clean = text.replace(/\s+/g, " ").trim();
  const terms = query.split(/[,;]+/).map((term) => normalizeForSearch(term)).filter((term) => term.length >= 3);
  if (!clean || terms.length === 0) return "";
  const normalized = normalizeForSearch(clean);
  const windows: Array<{ index: number; text: string }> = [];
  for (const term of terms) {
    let searchFrom = 0;
    let found = normalized.indexOf(term, searchFrom);
    let matches = 0;
    while (found >= 0 && matches < 6) {
      const start = Math.max(0, found - 900);
      const end = Math.min(clean.length, found + Math.max(term.length, 1200));
      windows.push({ index: found, text: clean.slice(start, end).trim() });
      searchFrom = found + term.length;
      found = normalized.indexOf(term, searchFrom);
      matches += 1;
    }
  }
  const deduped: string[] = [];
  for (const window of windows.sort((a, b) => a.index - b.index)) {
    if (!deduped.some((item) => item.includes(window.text.slice(80, 240)) || window.text.includes(item.slice(80, 240)))) {
      deduped.push(window.text);
    }
  }
  return selectDocumentContent(deduped.join("\n\n[...fragmento relacionado...]\n\n"), maxChars);
}

export function suggestLocalDocumentTopics(text: string, limit = 8) {
  const normalized = normalizeForSearch(text);
  const stopWords = new Set([
    "para", "como", "con", "por", "una", "uno", "unos", "unas", "del", "las", "los", "que", "esta", "este", "estos", "estas", "desde", "sobre", "entre", "tambien", "también", "donde",
    "the", "and", "for", "with", "that", "this", "from", "wikipedia", "enciclopedia", "libre", "https", "http", "www", "wiki", "org", "html"
  ]);
  const words = normalized.match(/[a-z0-9áéíóúñü]{4,}/gi) ?? [];
  const phrases = new Map<string, number>();
  for (let size = 1; size <= 3; size += 1) {
    for (let index = 0; index <= words.length - size; index += 1) {
      const part = words.slice(index, index + size);
      if (part.some((word) => stopWords.has(word) || /^\d+$/.test(word))) continue;
      const phrase = part.join(" ");
      if (/(https?|www|wiki|wikipedia|enciclopedia|libre)/i.test(phrase)) continue;
      phrases.set(phrase, (phrases.get(phrase) ?? 0) + (size === 1 ? 1 : size + 1));
    }
  }
  return [...phrases.entries()]
    .filter(([phrase, score]) => score >= 2 && phrase.length >= 4)
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([phrase]) => titlePhrase(phrase));
}

export function estimatePageNumber(text: string | null | undefined, needle: string | null | undefined, pageCount?: number | null) {
  if (!text?.trim()) return null;
  const normalizedText = normalizeForSearch(text);
  const normalizedNeedle = normalizeForSearch(needle ?? "");
  let index = normalizedNeedle ? normalizedText.indexOf(normalizedNeedle) : -1;

  if (index < 0 && normalizedNeedle) {
    const words = normalizedNeedle.split(" ").filter((word) => word.length > 4).slice(0, 12);
    const matches = words
      .map((word) => normalizedText.indexOf(word))
      .filter((position) => position >= 0)
      .sort((a, b) => a - b);
    index = matches[0] ?? -1;
  }

  if (index < 0) return null;
  const estimatedPageCount = pageCount && pageCount > 0
    ? pageCount
    : Math.max(1, Math.ceil(normalizedText.length / 2500));
  const charsPerPage = Math.max(1, Math.ceil(normalizedText.length / estimatedPageCount));
  return Math.min(estimatedPageCount, Math.max(1, Math.floor(index / charsPerPage) + 1));
}

function normalizeForSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function titlePhrase(value: string) {
  return value.split(" ").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}
