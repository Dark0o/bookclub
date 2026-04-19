'use server'

import { randomBytes } from 'crypto'
import { revalidatePath } from 'next/cache'
import { auth } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { createClubSchema, type CreateClubInput } from '@/lib/validations'

type CreateClubResult =
  | { success: true; clubId: string }
  | { error: string }

export const createClub = async (input: CreateClubInput): Promise<CreateClubResult> => {
  const { userId } = await auth()
  if (!userId) return { error: 'You must be signed in to create a club.' }

  const parsed = createClubSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const { name, description, bookTitle, bookAuthor } = parsed.data
  const inviteCode = randomBytes(3).toString('hex').toUpperCase()

  try {
    const club = await db.$transaction(async (tx) => {
      const book = await tx.book.create({
        data: { title: bookTitle, author: bookAuthor },
      })

      const newClub = await tx.club.create({
        data: {
          name,
          description: description ?? null,
          inviteCode,
          ownerId: userId,
          bookId: book.id,
        },
      })

      await tx.clubMembership.create({
        data: {
          userId,
          clubId: newClub.id,
          role: 'MODERATOR',
        },
      })

      return newClub
    })

    revalidatePath('/dashboard')
    return { success: true, clubId: club.id }
  } catch {
    return { error: 'Failed to create club. Please try again.' }
  }
}
