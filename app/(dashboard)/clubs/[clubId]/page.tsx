import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { EditClubDialog } from '@/components/clubs/edit-club-dialog'
import { InviteCopyButton } from '@/components/clubs/invite-copy-button'
import { LaunchClubDialog } from '@/components/clubs/launch-club-dialog'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default async function ClubPage({
  params,
}: {
  params: Promise<{ clubId: string }>
}) {
  const { clubId } = await params
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null

  const club = await db.club.findUnique({
    where: { id: clubId },
    include: {
      readingPhases: { orderBy: { weekIndex: 'asc' } },
      memberships: {
        include: { user: { select: { id: true, name: true, image: true } } },
      },
    },
  })

  if (!club) redirect('/dashboard')

  const currentMembership = club.memberships.find((m) => m.userId === session.user.id)
  if (!currentMembership) redirect('/dashboard')

  const isAdmin = currentMembership.role === 'MODERATOR'
  const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/join/${club.inviteCode}`

  return (
    <div className="px-8 py-10 flex flex-col gap-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl font-bold text-foreground">{club.name}</h1>
            <span className="font-mono text-xs border border-border px-1.5 py-0.5 text-muted-foreground">
              {club.status}
            </span>
          </div>
          {club.description && (
            <p className="text-sm text-muted-foreground">{club.description}</p>
          )}
        </div>
        <EditClubDialog club={club} />
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-[2fr_1fr] gap-8 items-start">
        {/* Left — Club info + Reading Phases */}
        <div className="flex flex-col gap-6">
          {/* Book details */}
          <Card>
            <CardHeader>
              <CardTitle className="font-mono text-xs text-muted-foreground tracking-[0.15em] uppercase">
                The Book
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div>
                <p className="font-serif text-base font-semibold">{club.bookTitle}</p>
                <p className="text-sm text-muted-foreground">{club.bookAuthor}</p>
              </div>
              <div className="flex gap-6">
                <div>
                  <p className="font-mono text-xs text-muted-foreground">Total Pages</p>
                  <p className="text-sm">{club.totalPages}</p>
                </div>
                <div>
                  <p className="font-mono text-xs text-muted-foreground">Duration</p>
                  <p className="text-sm">
                    {club.numberOfWeeks} {club.numberOfWeeks === 1 ? 'week' : 'weeks'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Reading Phases */}
          <Card>
            <CardHeader>
              <CardTitle className="font-mono text-xs text-muted-foreground tracking-[0.15em] uppercase">
                Reading Phases
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="flex flex-col gap-2">
                {club.readingPhases.map((phase) => (
                  <li key={phase.id} className="flex items-center gap-3">
                    <span className="font-mono text-xs text-muted-foreground w-16 shrink-0">
                      Phase {phase.weekIndex + 1}
                    </span>
                    <span className="text-sm">
                      pages {phase.startUnit}–{phase.endUnit}
                    </span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        {/* Right — Members + Invite */}
        <div className="flex flex-col gap-6">
          {/* Members */}
          <Card>
            <CardHeader>
              <CardTitle className="font-mono text-xs text-muted-foreground tracking-[0.15em] uppercase">
                Members
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-3">
                {club.memberships.map(({ user, role }) => {
                  const initial = user.name?.charAt(0).toUpperCase() ?? '?'
                  return (
                    <li key={user.id} className="flex items-center gap-2.5">
                      {user.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={user.image}
                          alt={user.name ?? ''}
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center font-mono text-xs shrink-0">
                          {initial}
                        </div>
                      )}
                      <span className="text-sm truncate">{user.name ?? 'Unknown'}</span>
                      {role === 'MODERATOR' && (
                        <span className="font-mono text-[10px] border border-border px-1 py-0.5 ml-auto shrink-0">
                          Admin
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </CardContent>
          </Card>

          {/* Invite */}
          <Card>
            <CardHeader>
              <CardTitle className="font-mono text-xs text-muted-foreground tracking-[0.15em] uppercase">
                Invite
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="font-mono text-xs text-muted-foreground break-all">{inviteUrl}</p>
              <InviteCopyButton inviteUrl={inviteUrl} />
            </CardContent>
          </Card>

          {/* Launch Club — admin only, DRAFT only */}
          {isAdmin && club.status === 'DRAFT' && (
            <LaunchClubDialog club={club} />
          )}

          {club.status === 'ACTIVE' && (
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground text-center">Club is now active.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
