'use server'

import { randomBytes } from 'crypto'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { createClubSchema, type CreateClubInput } from '@/lib/validations'

type CreateClubResult =
  | { success: true; clubId: string }
  | { error: string }

export const createClub = async (input: CreateClubInput): Promise<CreateClubResult> => {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return { error: 'You must be signed in to create a club.' }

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
          ownerId: session.user.id,
          bookId: book.id,
        },
      })

      await tx.clubMembership.create({
        data: {
          userId: session.user.id,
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
