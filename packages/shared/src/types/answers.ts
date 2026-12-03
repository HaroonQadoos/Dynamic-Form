/** Answer value per field type: see the field table in README. */
export type GridAnswer = Record<string, string>;
export type CheckboxGridAnswer = Record<string, string[]>;
/** A file upload answer item: id of the stored upload + its original name. */
export interface FileAnswer {
  id: string;
  name: string;
}
export type AnswerValue = string | number | string[] | GridAnswer | CheckboxGridAnswer | FileAnswer[];
export type Answers = Record<string, AnswerValue | undefined>;
