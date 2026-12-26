/** What the API checks. On its own (`@spinema/shared/schemas`): the app does without zod. */
import { z } from 'zod';
import { ageOn, isUsername, MAXIMUM_AGE, parseDate } from './account';
import { CERTIFICATIONS } from './draw';

export const healthSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  version: z.string(),
  database: z.enum(['up', 'down']),
});
export type Health = z.infer<typeof healthSchema>;

export const drawOptionsSchema = z.object({
  certifications: z.array(z.enum(CERTIFICATIONS)),
  maxRuntime: z.number().int().positive().nullable(),
  genres: z.array(z.number().int()),
  includeSeenBy: z.array(z.string()),
  excluded: z.array(z.number().int()),
});

export const sessionSettingsSchema = z.object({
  vetosPerMember: z.number().int().min(1).max(3),
  /** Seconds to vote, `null` = wait for everyone. */
  voteTimeout: z.union([z.literal(10), z.literal(20), z.literal(60)]).nullable(),
  draw: drawOptionsSchema,
});
export type SessionSettings = z.infer<typeof sessionSettingsSchema>;

export const usernameSchema = z
  .string()
  .refine(isUsername, 'Le pseudo fait 3 à 20 caractères : lettres, chiffres, _ . ou -.');

/** Birth date `YYYY-MM-DD`: a real date, not in the future nor more than 120 years ago. */
export const birthDateSchema = z
  .string()
  .refine((value) => parseDate(value) !== undefined, 'Date de naissance invalide.')
  .refine(
    (value) => parseDate(value) === undefined || ageOn(value, new Date()) >= 0,
    'La date de naissance est dans le futur.',
  )
  .refine(
    (value) => parseDate(value) === undefined || ageOn(value, new Date()) <= MAXIMUM_AGE,
    'Vérifie l’année de naissance.',
  );
