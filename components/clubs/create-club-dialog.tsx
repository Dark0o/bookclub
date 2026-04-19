'use client'

import { useState, useTransition } from 'react'
import { createClub } from '@/lib/actions/club.actions'
import { createClubSchema } from '@/lib/validations'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

type Fields = {
  name: string
  description: string
  bookTitle: string
  bookAuthor: string
}

type FieldErrors = Partial<Record<keyof Fields, string>>

const empty: Fields = {
  name: '',
  description: '',
  bookTitle: '',
  bookAuthor: '',
}

export const CreateClubDialog = ({
  triggerLabel = 'New Club',
}: {
  triggerLabel?: string
}) => {
  const [open, setOpen] = useState(false)
  const [fields, setFields] = useState<Fields>(empty)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const update = (key: keyof Fields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }))
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }))
    setServerError(null)
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setFields(empty)
      setFieldErrors({})
      setServerError(null)
    }
    setOpen(next)
  }

  const handleSubmit = () => {
    setServerError(null)

    const result = createClubSchema.safeParse({
      ...fields,
      description: fields.description || undefined,
    })

    if (!result.success) {
      const errs: FieldErrors = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof Fields
        if (!errs[key]) errs[key] = issue.message
      }
      setFieldErrors(errs)
      return
    }

    startTransition(async () => {
      const res = await createClub(result.data)
      if ('error' in res) {
        setServerError(res.error)
      } else {
        handleOpenChange(false)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">{triggerLabel}</Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif text-base font-semibold">
            New Reading Club
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {/* Club Name */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="club-name">Club Name *</Label>
            <Input
              id="club-name"
              placeholder="e.g. The Midnight Readers"
              value={fields.name}
              onChange={(e) => update('name', e.target.value)}
              aria-invalid={!!fieldErrors.name}
              disabled={isPending}
            />
            {fieldErrors.name && (
              <p className="text-xs text-destructive">{fieldErrors.name}</p>
            )}
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="club-description">
              Description{' '}
              <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <Textarea
              id="club-description"
              placeholder="What will you read and discuss?"
              value={fields.description}
              onChange={(e) => update('description', e.target.value)}
              aria-invalid={!!fieldErrors.description}
              disabled={isPending}
            />
            {fieldErrors.description && (
              <p className="text-xs text-destructive">
                {fieldErrors.description}
              </p>
            )}
          </div>

          {/* Book section */}
          <div className="border-t border-border pt-4 flex flex-col gap-4">
            <p className="font-mono text-xs text-muted-foreground tracking-[0.15em] uppercase">
              The Book
            </p>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="book-title">Title *</Label>
              <Input
                id="book-title"
                placeholder="e.g. The Shadow of the Wind"
                value={fields.bookTitle}
                onChange={(e) => update('bookTitle', e.target.value)}
                aria-invalid={!!fieldErrors.bookTitle}
                disabled={isPending}
              />
              {fieldErrors.bookTitle && (
                <p className="text-xs text-destructive">
                  {fieldErrors.bookTitle}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="book-author">Author *</Label>
              <Input
                id="book-author"
                placeholder="e.g. Carlos Ruiz Zafón"
                value={fields.bookAuthor}
                onChange={(e) => update('bookAuthor', e.target.value)}
                aria-invalid={!!fieldErrors.bookAuthor}
                disabled={isPending}
              />
              {fieldErrors.bookAuthor && (
                <p className="text-xs text-destructive">
                  {fieldErrors.bookAuthor}
                </p>
              )}
            </div>
          </div>

          {/* Server error */}
          {serverError && (
            <p className="text-xs text-destructive border border-destructive/20 bg-destructive/5 px-3 py-2">
              {serverError}
            </p>
          )}
        </div>

        <DialogFooter showCloseButton>
          <Button size="sm" onClick={handleSubmit} disabled={isPending}>
            {isPending ? 'Creating…' : 'Create Club'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
