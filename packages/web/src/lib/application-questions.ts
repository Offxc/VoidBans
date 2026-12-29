/** Shared by the editor in the browser and the API that saves its changes. */
export const QUESTION_TYPES = ["SHORT", "PARAGRAPH", "YES_NO", "AGREE"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SHORT: "Short answer",
  PARAGRAPH: "Paragraph",
  YES_NO: "Yes or no",
  AGREE: "Must agree",
};

/** Two username fields and ten questions make three pages of a Discord form. */
export const MAX_QUESTIONS = 10;
/** Discord's limits on a form field's label and description. */
export const MAX_LABEL = 45;
export const MAX_DESCRIPTION = 100;
