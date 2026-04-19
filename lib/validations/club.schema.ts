import { z } from 'zod'

export const createClubSchema = z.object({
  name: z.string().min(2, 'Club name must be at least 2 characters').max(80),
  description: z.string().max(300, 'Description must be under 300 characters').optional(),
  bookTitle: z.string().min(1, 'Book title is required').max(200),
  bookAuthor: z.string().min(1, 'Book author is required').max(200),
})

export type CreateClubInput = z.infer<typeof createClubSchema>
