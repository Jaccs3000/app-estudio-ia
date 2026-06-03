import { z } from "zod";

export const questionSchema = z.object({
  id: z.string().optional(),
  type: z.enum(["single", "multi", "boolean", "fill", "text"]),
  topic: z.string().min(1).optional(),
  difficulty: z.enum(["facil", "media", "dificil"]).optional(),
  sourceType: z.enum(["topic", "document"]).optional(),
  documentName: z.string().nullable().optional(),
  pageNumber: z.number().int().positive().nullable().optional(),
  content: z.object({
    text: z.string().min(1),
    media: z.array(z.object({
      type: z.enum(["image", "color"]),
      url: z.string().optional(),
      value: z.string().optional(),
      alt: z.string().optional()
    })).optional()
  }),
  options: z.array(z.object({ id: z.string(), text: z.string() })).optional(),
  correctAnswers: z.array(z.string()).min(1),
  explanation: z.string().min(1),
  citation: z.object({
    documentName: z.string(),
    pageNumber: z.number().int().positive().nullable().optional(),
    text: z.string().optional()
  }).nullable().optional()
});

export const generationSchema = z.object({
  topic: z.string().min(1),
  displayTopic: z.string().min(1).optional(),
  sourceType: z.enum(["topic", "document"]),
  description: z.string(),
  questions: z.array(questionSchema)
});

export type GeneratedQuestion = z.infer<typeof questionSchema>;
