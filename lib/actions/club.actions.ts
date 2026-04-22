'use server'

import { randomBytes } from 'crypto'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { createClubSchema, type CreateClubInput } from '@/lib/validations'

type CreateClubResult =
  | { success: true; data: { clubId: string } }
  | { error: string }

export const createClub = async (input: CreateClubInput): Promise<CreateClubResult> => {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return { error: 'Unauthorized' }

  const parsed = createClubSchema.safeParse(input)
  if (!parsed.success) return { error: 'Invalid input' }

  const { name, description, bookTitle, bookAuthor, totalPages, numberOfWeeks } = parsed.data
  const inviteCode = randomBytes(3).toString('hex').toUpperCase()

  const pagesPerPhase = Math.floor(totalPages / numberOfWeeks)
  const phases = Array.from({ length: numberOfWeeks }, (_, i) => ({
    weekIndex: i,
    startUnit: i * pagesPerPhase + 1,
    endUnit: i === numberOfWeeks - 1 ? totalPages : (i + 1) * pagesPerPhase,
  }))

  try {
    const club = await db.$transaction(async (tx) => {
      const newClub = await tx.club.create({
        data: {
          name,
          description: description ?? null,
          bookTitle,
          bookAuthor,
          totalPages,
          numberOfWeeks,
          inviteCode,
          ownerId: session.user.id,
        },
      })

      await tx.readingPhase.createMany({
        data: phases.map((p) => ({ ...p, clubId: newClub.id })),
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
    return { success: true, data: { clubId: club.id } }
  } catch {
    return { error: 'Failed to create club. Please try again.' }
  }
}
