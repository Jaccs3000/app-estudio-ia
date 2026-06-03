import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId") ?? "";
  const take = Math.min(Number(searchParams.get("take") ?? 20), 50);

  if (!userId) {
    return NextResponse.json({ error: "Falta usuario." }, { status: 400 });
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });

  const questionSets = await prisma.questionSet.findMany({
    where: user?.role === "admin" ? {} : { userId },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      user: true,
      _count: { select: { questions: true, evaluations: true } },
      questions: {
        select: { difficulty: true },
        where: { active: true, type: { not: "text" } }
      }
    }
  });

  return NextResponse.json({
    questionSets: questionSets.map((set) => {
      const counts = { facil: 0, media: 0, dificil: 0 };
      for (const question of set.questions) {
        if (question.difficulty in counts) counts[question.difficulty as keyof typeof counts] += 1;
      }
      return {
        id: set.id,
        topic: set.topic,
        sourceType: set.sourceType,
        description: set.description,
        aiModel: set.aiModel,
        documentSelection: set.documentSelectionJson ? JSON.parse(set.documentSelectionJson) : null,
        user: { id: set.user.id, name: set.user.name, role: set.user.role, avatarPath: set.user.avatarPath },
        createdAt: set.createdAt,
        totalQuestions: set._count.questions,
        totalEvaluations: set._count.evaluations,
        difficultyCounts: counts
      };
    })
  });
}
