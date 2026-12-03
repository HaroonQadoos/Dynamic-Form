import { z } from 'zod';

export const formSettingsSchema = z.object({
  acceptingResponses: z.boolean().default(true),
  limitOneResponsePerUser: z.boolean().optional(),
  closeAt: z.iso.datetime({ offset: true }).optional(),
  confirmationMessage: z.string().trim().min(1).max(2000).default('Thanks! Your response has been recorded.'),
});
export type FormSettings = z.infer<typeof formSettingsSchema>;
