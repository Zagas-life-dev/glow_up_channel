"use client"

import { useEffect } from 'react';
import { captureIntentFromSearch } from '@/lib/pending-intent';
import Link from 'next/link';
import { RiFocus3Line, RiLockLine, RiSparkling2Line } from 'react-icons/ri';
import { UppieCheer } from '@/components/uppie-cheer'
import { AuthShell, AuthHeading } from '@/components/up/auth-shell';
import { PasswordlessAuth } from '@/components/up/passwordless-auth';

export default function LoginPage() {
  // Remember ?callbackUrl= / ?intent= so the user lands back where they were.
  // Stored in localStorage, so switching to /signup keeps it too.
  useEffect(() => { captureIntentFromSearch(window.location.search) }, [])

  return (
    <AuthShell
      badge="Secure UP login"
      headline={<>Welcome back to <em>UP</em></>}
      subtitle="Sign in to pick up where you left off, track your opportunities, and stay locked in on your goals."
      points={[
        { icon: RiSparkling2Line, title: "Personalized feed", text: "See opportunities, jobs, and events tuned to your profile." },
        { icon: RiLockLine, title: "Your choice of sign-in", text: "Use a one-time code sent to your email, or your password." },
        { icon: RiFocus3Line, title: "Stay locked in", text: "Keep your progress, playlists, and saved items in one place." },
      ]}
    >
      <UppieCheer mode="login" className="mb-5" />
      <AuthHeading title="Sign in">Get a one-time code by email, or use your password.</AuthHeading>

      <PasswordlessAuth mode="signin" />

      <p className="mt-5 text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href="/signup" className="font-bold text-foreground hover:underline">
          Create account
        </Link>
      </p>

      <p className="mt-6 text-xs text-muted-foreground">
        By signing in, you agree to our{" "}
        <Link href="/privacy-policy" className="font-semibold text-foreground underline-offset-2 hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </AuthShell>
  )
}
