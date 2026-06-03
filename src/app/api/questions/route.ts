import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getNumberSetting } from "@/lib/settings";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId") ?? "";
  const topic = searchParams.get("topic") ?? "";
  const difficulty = searchParams.get("difficulty") ?? "";
  const sourceType = searchParams.get("sourceType") ?? "";
  const questionSetId = searchParams.get("questionSetId") ?? "";
  const includeAll = searchParams.get("all") === "true";
  const max = await getNumberSetting("cant_max_preguntas_cuestionario", 20);
  const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;

  const questions = await prisma.question.findMany({
    where: {
      ...(questionSetId
        ? {
            questionSetId,
            ...(user?.role === "admin" ? {} : { userId })
          }
        : { userId, topic, sourceType }),
      ...(difficulty && difficulty !== "aleatoria" ? { difficulty } : {}),
      active: true,
      ...(includeAll ? {} : { type: { not: "text" } })
    }
  });
  const shuffled = includeAll ? questions : questions.sort(() => Math.random() - 0.5).slice(0, max);
  return NextResponse.json({ questions: shuffled, maxAvailable: questions.length, suggestedMax: Math.min(max, questions.length) });
}
