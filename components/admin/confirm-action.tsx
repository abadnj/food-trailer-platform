"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

/**
 * Confirmation gate for destructive or significant admin actions.
 *
 * Wraps a server action so the operator has to acknowledge what will happen
 * before it runs — used for removing photos, archiving customers, changing
 * trailer status and deactivating pricing records.
 */
export function ConfirmAction({
  action,
  title,
  description,
  confirmLabel = "Confirm",
  triggerLabel,
  triggerIcon,
  variant = "outline",
  size = "sm",
  destructive = false,
  className,
  srLabel,
}: {
  action: () => Promise<void>
  title: string
  description: string
  confirmLabel?: string
  triggerLabel?: React.ReactNode
  triggerIcon?: React.ReactNode
  variant?: "default" | "outline" | "ghost" | "destructive" | "secondary"
  size?: "default" | "sm" | "lg" | "icon"
  destructive?: boolean
  className?: string
  /** Accessible name when the trigger is icon-only. */
  srLabel?: string
}) {
  const [pending, startTransition] = React.useTransition()

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant={variant}
          size={size}
          disabled={pending}
          className={className}
          title={srLabel}
        >
          {triggerIcon}
          {triggerLabel}
          {srLabel && !triggerLabel && <span className="sr-only">{srLabel}</span>}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className={
              destructive
                ? "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600"
                : undefined
            }
            onClick={() => startTransition(async () => void (await action()))}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
