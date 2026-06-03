import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(request: Request) {
  const body = await request.json();
  for (const item of body.types ?? []) {
    await prisma.questionTypeSetting.update({ where: { type: item.type }, data: { enabled: Boolean(item.enabled) } });
  }
  return NextResponse.json({ ok: true, types: await prisma.questionTypeSetting.findMany() });
}
