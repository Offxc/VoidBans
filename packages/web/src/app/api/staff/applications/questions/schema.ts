import { z } from "zod";
import { MAX_DESCRIPTION, MAX_LABEL, QUESTION_TYPES } from "@/lib/application-questions";

export const questionSchema = z.object({
  label: z.string().trim().min(1).max(MAX_LABEL),
  description: z
    .string()
    .trim()
    .max(MAX_DESCRIPTION)
    .transform((value) => value || null),
  type: z.enum(QUESTION_TYPES),
  required: z.boolean(),
});
