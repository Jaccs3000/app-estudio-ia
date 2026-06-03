import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCachedAIModelOptions, refreshAIModelOptionsIfStale } from "@/lib/settings";

export async function GET() {
  const modelRefresh = await refreshAIModelOptionsIfStale(false);
  const [users, settings, typeSettings] = await Promise.all([
    prisma.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }] }),
    prisma.appSetting.findMany(),
    prisma.questionTypeSetting.findMany()
  ]);

  return NextResponse.json({
    users,
    settings: Object.fromEntries(settings.map((item) => [item.key, item.value])),
    typeSettings,
    aiModelOptions: modelRefresh.models ?? await getCachedAIModelOptions(),
    aiModelRefresh: { refreshed: modelRefresh.refreshed, error: modelRefresh.error }
  });
}
