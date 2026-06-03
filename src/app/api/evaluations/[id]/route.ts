import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const evaluation = await prisma.evaluation.findUnique({
    where: { id },
    include: { user: true, questionSet: true, answers: { include: { question: true } } }
  });
  return NextResponse.json({ evaluation });
}
