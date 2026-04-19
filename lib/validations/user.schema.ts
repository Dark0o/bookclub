import { z } from 'zod'

export const syncUserSchema = z.object({
  id:        z.string().min(1),
  email:     z.email(),
  name:      z.string().nullable(),
  avatarUrl: z.url().nullable(),
})

export type SyncUserInput = z.infer<typeof syncUserSchema>
