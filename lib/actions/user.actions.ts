'use server'

import { auth, currentUser } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { syncUserSchema } from '@/lib/validations'

export const syncUserWithDatabase = async () => {
  const { userId } = await auth()
  if (!userId) return null

  const clerkUser = await currentUser()
  if (!clerkUser) return null

  const data = syncUserSchema.parse({
    id:        clerkUser.id,
    email:     clerkUser.emailAddresses[0].emailAddress,
    name:      `${clerkUser.firstName ?? ''} ${clerkUser.lastName ?? ''}`.trim() || null,
    avatarUrl: clerkUser.imageUrl,
  })

  return db.user.upsert({
    where:  { id: data.id },
    create: data,
    update: { email: data.email, name: data.name, avatarUrl: data.avatarUrl },
  })
}
