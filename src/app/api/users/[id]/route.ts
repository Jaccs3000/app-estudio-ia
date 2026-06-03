import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const allowedImageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"]
]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const form = await request.formData();
  const name = String(form.get("name") ?? "").trim();
  const adminPassword = String(form.get("adminPassword") ?? "");
  const avatar = form.get("avatar");

  if (!name) {
    return NextResponse.json({ error: "El nombre del usuario es obligatorio." }, { status: 400 });
  }

  const existingUser = await prisma.user.findUnique({ where: { id } });
  if (!existingUser) {
    return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
  }
  if (existingUser.role === "admin" && !adminPassword.trim()) {
    return NextResponse.json({ error: "Debes escribir la contraseña de administrador para modificar este perfil." }, { status: 400 });
  }
  if (existingUser.role === "admin" && adminPassword !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "Contraseña de administrador inválida." }, { status: 401 });
  }

  let avatarPath: string | undefined;
  if (avatar instanceof File && avatar.size > 0) {
    const extension = allowedImageTypes.get(avatar.type);
    if (!extension) {
      return NextResponse.json({ error: "Formato de imagen no permitido. Usa JPG, PNG o WEBP." }, { status: 400 });
    }
    const uploadDir = path.join(process.cwd(), "public", "uploads", "avatars");
    await fs.mkdir(uploadDir, { recursive: true });
    const fileName = `${id}-${Date.now()}.${extension}`;
    const fullPath = path.join(uploadDir, fileName);
    await fs.writeFile(fullPath, Buffer.from(await avatar.arrayBuffer()));
    avatarPath = `/uploads/avatars/${fileName}`;
  }

  const user = await prisma.user.update({
    where: { id },
    data: {
      name,
      ...(avatarPath ? { avatarPath } : {})
    }
  });

  return NextResponse.json({ user });
}
