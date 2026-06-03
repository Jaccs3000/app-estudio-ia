import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId") ?? "";
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const take = Number(searchParams.get("take") ?? 10);
  const skip = Number(searchParams.get("skip") ?? 0);
  const where = {
    isRetry: false,
    ...(user?.role === "admin" ? {} : { userId }),
  };
  const [evaluations, total] = await Promise.all([
    prisma.evaluation.findMany({
      where,
      include: { user: true, questionSet: true },
      orderBy: { createdAt: "desc" },
      skip,
      take
    }),
    prisma.evaluation.count({ where })
  ]);
  return NextResponse.json({ evaluations, total, skip, take, hasMore: skip + evaluations.length < total });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const answers = Array.isArray(body.answers) ? body.answers : [];
    if (!body.userId || !body.topic || !body.sourceType || !body.difficulty || answers.length === 0) {
      return NextResponse.json({ error: "Faltan datos para guardar la evaluacion." }, { status: 400 });
    }

    const totalScore = answers.reduce((sum: number, answer: any) => sum + Number(answer.score ?? 0), 0);
    const total = Math.max(answers.length, 1);
    const grade = Number(((totalScore / total) * 5).toFixed(2));
    const evaluation = await prisma.evaluation.create({
      data: {
        userId: body.userId,
        questionSetId: body.questionSetId || null,
        topic: body.topic,
        sourceType: body.sourceType,
        difficulty: body.difficulty,
        totalQuestions: answers.length,
        correctScore: totalScore,
        grade,
        isRetry: Boolean(body.isRetry),
        answers: {
          create: answers.map((answer: any) => ({
            questionId: answer.questionId,
            userAnswerJson: JSON.stringify(answer.userAnswer),
            correctAnswerJson: JSON.stringify(answer.correctAnswer),
            score: answer.score,
            isCorrect: answer.score >= 0.999,
            explanation: answer.explanation
          }))
        }
      },
      include: { answers: { include: { question: true } }, user: true }
    });
    console.info("[evaluations:create]", {
      evaluationId: evaluation.id,
      userId: body.userId,
      questionSetId: body.questionSetId || null,
      topic: body.topic,
      isRetry: Boolean(body.isRetry),
      totalQuestions: answers.length,
      grade,
    });
    return NextResponse.json({ evaluation });
  } catch (error) {
    console.error("[evaluations:create:error]", error);
    return NextResponse.json({ error: "No se pudo guardar la evaluacion. Revisa que la base de datos este actualizada." }, { status: 500 });
  }
}
