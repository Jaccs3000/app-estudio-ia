import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const second = parts[1]?.[0] ?? parts[0]?.[1] ?? "";
  return `${first}${second}`.toUpperCase();
}

export function normalizeAnswer(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function gradeColor(grade: number) {
  if (grade >= 4.5) return "text-emerald-300 bg-emerald-500/12 border-emerald-500/25";
  if (grade >= 3.5) return "text-orange-300 bg-orange-500/12 border-orange-500/25";
  if (grade >= 3) return "text-yellow-300 bg-yellow-500/12 border-yellow-500/25";
  return "text-rose-300 bg-rose-500/12 border-rose-500/25";
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
