import { z } from "zod";

export const MAX_NAME_LENGTH = 100;
export const MAX_BIOGRAPHY_LENGTH = 10_000;

/** The text about a monster that can be edited by hand. */
export const monsterDetailsSchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
    biography: z.string().trim().min(1).max(MAX_BIOGRAPHY_LENGTH),
  })
  .partial();

export type MonsterDetails = z.infer<typeof monsterDetailsSchema>;
