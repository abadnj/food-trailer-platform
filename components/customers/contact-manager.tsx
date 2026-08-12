"use client"

import * as React from "react"
import { useActionState } from "react"
import { Pencil, Plus, Trash2, UserRound, X } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { EmptyState } from "@/components/shared/empty-state"
import type { CustomerContact } from "@/types/domain"

import type { CustomerRelatedState } from "@/app/admin/customers/relations-actions"

function ContactFields({ contact }: { contact?: CustomerContact }) {
  const key = contact?.id ?? "new"
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`first_name-${key}`}>First name *</Label>
          <Input
            id={`first_name-${key}`}
            name="first_name"
            defaultValue={contact?.first_name ?? ""}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`last_name-${key}`}>Last name</Label>
          <Input
            id={`last_name-${key}`}
            name="last_name"
            defaultValue={contact?.last_name ?? ""}
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`title-${key}`}>Title / role</Label>
        <Input
          id={`title-${key}`}
          name="title"
          placeholder="e.g. Operations Manager"
          defaultValue={contact?.title ?? ""}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`email-${key}`}>Email</Label>
          <Input
            id={`email-${key}`}
            name="email"
            type="email"
            defaultValue={contact?.email ?? ""}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`phone-${key}`}>Phone</Label>
          <Input
            id={`phone-${key}`}
            name="phone"
            type="tel"
            defaultValue={contact?.phone ?? ""}
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`notes-${key}`}>Notes</Label>
        <Textarea
          id={`notes-${key}`}
          name="notes"
          rows={2}
          defaultValue={contact?.notes ?? ""}
        />
      </div>
      <div className="flex items-center gap-3">
        <Checkbox
          id={`is_primary-${key}`}
          name="is_primary"
          defaultChecked={contact?.is_primary ?? false}
        />
        <Label htmlFor={`is_primary-${key}`} className="font-normal">
          Primary contact
        </Label>
      </div>
    </>
  )
}

function AddForm({
  action,
}: {
  action: (
    prev: CustomerRelatedState,
    formData: FormData
  ) => Promise<CustomerRelatedState>
}) {
  const [open, setOpen] = React.useState(false)
  const [state, formAction, pending] = useActionState<
    CustomerRelatedState,
    FormData
  >(action, {})

  const [seen, setSeen] = React.useState(state)
  const [resetKey, setResetKey] = React.useState(0)
  if (state !== seen) {
    setSeen(state)
    if (state.success) {
      setOpen(false)
      setResetKey((key) => key + 1)
    }
  }

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="justify-self-start"
      >
        <Plus className="mr-1 size-4" aria-hidden />
        Add contact
      </Button>
    )
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">New contact</CardTitle>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
          aria-label="Close contact form"
        >
          <X className="size-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent>
        <form key={resetKey} action={formAction} className="grid gap-4">
          {state.error && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <ContactFields />
          <Button type="submit" disabled={pending} className="justify-self-start">
            {pending ? "Saving…" : "Save contact"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function EditForm({
  contact,
  action,
  onDone,
}: {
  contact: CustomerContact
  action: (
    prev: CustomerRelatedState,
    formData: FormData
  ) => Promise<CustomerRelatedState>
  onDone: () => void
}) {
  const [state, formAction, pending] = useActionState<
    CustomerRelatedState,
    FormData
  >(action, {})

  const [seen, setSeen] = React.useState(state)
  if (state !== seen) {
    setSeen(state)
    if (state.success) onDone()
  }

  return (
    <form action={formAction} className="grid gap-4">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <ContactFields contact={contact} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

export function ContactManager({
  contacts,
  isBusiness,
  addAction,
  updateAction,
  removeAction,
  canEdit,
}: {
  contacts: CustomerContact[]
  isBusiness: boolean
  addAction: (
    prev: CustomerRelatedState,
    formData: FormData
  ) => Promise<CustomerRelatedState>
  updateAction: (
    contactId: string
  ) => (
    prev: CustomerRelatedState,
    formData: FormData
  ) => Promise<CustomerRelatedState>
  removeAction: (contactId: string) => () => Promise<void>
  canEdit: boolean
}) {
  const [editingId, setEditingId] = React.useState<string | null>(null)

  const ordered = [...contacts].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary)
  )

  return (
    <div className="grid gap-6">
      {!isBusiness && (
        <p className="text-sm text-muted-foreground">
          Additional contacts are mainly useful for business customers, but you
          can add them to any record.
        </p>
      )}

      {canEdit && <AddForm action={addAction} />}

      {ordered.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {ordered.map((contact) => {
            const name = [contact.first_name, contact.last_name]
              .filter(Boolean)
              .join(" ")

            return (
              <li key={contact.id}>
                <Card>
                  <CardHeader className="flex-row items-start justify-between space-y-0">
                    <div>
                      <CardTitle className="text-base">
                        {name}
                        {contact.is_primary && (
                          <Badge className="ml-2 align-middle">Primary</Badge>
                        )}
                      </CardTitle>
                      {contact.title && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {contact.title}
                        </p>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    {editingId === contact.id ? (
                      <EditForm
                        contact={contact}
                        action={updateAction(contact.id)}
                        onDone={() => setEditingId(null)}
                      />
                    ) : (
                      <>
                        <div className="space-y-1 text-sm text-muted-foreground">
                          {contact.email && (
                            <p>
                              <a
                                href={`mailto:${contact.email}`}
                                className="hover:underline"
                              >
                                {contact.email}
                              </a>
                            </p>
                          )}
                          {contact.phone && (
                            <p>
                              <a
                                href={`tel:${contact.phone.replace(/[^0-9+]/g, "")}`}
                                className="hover:underline"
                              >
                                {contact.phone}
                              </a>
                            </p>
                          )}
                          {contact.notes && (
                            <p className="pt-1 text-xs">{contact.notes}</p>
                          )}
                        </div>

                        {canEdit && (
                          <div className="mt-4 flex flex-wrap gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingId(contact.id)}
                            >
                              <Pencil className="mr-1 size-3.5" aria-hidden />
                              Edit
                            </Button>
                            <ConfirmAction
                              action={removeAction(contact.id)}
                              title="Remove this contact?"
                              description={`${name} will be removed from this customer record. This is recorded in the audit log.`}
                              confirmLabel="Remove contact"
                              destructive
                              variant="ghost"
                              className="ml-auto text-red-600 hover:text-red-700"
                              triggerIcon={<Trash2 className="size-3.5" aria-hidden />}
                              srLabel="Remove contact"
                            />
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState
          icon={UserRound}
          title="No additional contacts."
          description={
            canEdit
              ? "Add the people you actually deal with day to day — dispatchers, managers, on-site leads."
              : "Contacts added to this customer will appear here."
          }
        />
      )}
    </div>
  )
}
