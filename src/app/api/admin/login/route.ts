import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();
  if (body.password !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "Contraseña de administrador inválida." }, { status: 401 });
  }
  return NextResponse.json({ ok: true });
}
