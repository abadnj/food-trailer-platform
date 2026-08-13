import type { Metadata } from "next"
import Link from "next/link"

import { createClient } from "@/lib/supabase/server"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

import { UpdatePasswordForm } from "./update-password-form"

export const metadata: Metadata = {
  title: "Choose a New Password",
}

/**
 * Landing page for the password-recovery link. The recovery code is exchanged
 * for a session by /auth/callback before the browser arrives here, so a valid
 * session is what proves the visitor opened a genuine reset email.
 */
export default async function UpdatePasswordPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>This link has expired</CardTitle>
          <CardDescription>
            Password reset links can only be used once, and expire after a short
            time.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Alert variant="destructive">
            <AlertDescription>
              We couldn&apos;t verify this reset link. Request a new one to
              continue.
            </AlertDescription>
          </Alert>
          <Link
            href="/auth/forgot-password"
            className="text-sm font-medium underline underline-offset-4"
          >
            Request a new reset link
          </Link>
        </CardContent>
      </Card>
    )
  }

  return <UpdatePasswordForm email={user.email ?? ""} />
}
