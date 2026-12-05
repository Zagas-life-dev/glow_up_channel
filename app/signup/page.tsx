"use client"

import { useEffect } from 'react'
import { captureIntentFromSearch } from '@/lib/pending-intent'
import Link from 'next/link'
import { RiFlashlightLine, RiPlayList2Line, RiUserLine } from 'react-icons/ri'
import { UppieCheer } from '@/components/uppie-cheer'
import { AuthShell, AuthHeading } from '@/components/up/auth-shell'
import { PasswordlessAuth } from '@/components/up/passwordless-auth'

export default function SignupPage() {
  // Keep ?callbackUrl= / ?intent= so the new account lands back on the listing.
  useEffect(() => { captureIntentFromSearch(window.location.search) }, [])

  return (
    <AuthShell
      badge="Join 10,000+ members"
      headline={<>Your glow-up starts <em>here</em></>}
      mobileHeadline={<>Get access. Get <em>UP</em>.</>}
      subtitle="Real opportunities, resources and support for young Africans preparing to lead the future of global work."
      points={[
        { icon: RiUserLine, title: 'For seekers', text: 'Discover roles, programs, and events that match your goals.' },
        { icon: RiFlashlightLine, title: 'Founder Batch', text: 'Upgrade after joining to publish your own opportunities and events.' },
        { icon: RiPlayList2Line, title: 'Built for growth', text: 'Use playlists, sessions, and tracking to stay consistent.' },
      ]}
    >
      <UppieCheer mode="signup" className="mb-5" />
      <AuthHeading title="Create your account">Free for seekers. Use an emailed code or set a password.</AuthHeading>

      <PasswordlessAuth mode="signup" />

      <p className="mt-5 text-center text-sm text-muted-foreground">
        Already on UP?{' '}
        <Link href="/login" className="font-bold text-foreground hover:underline">
          Sign in
        </Link>
      </p>

      <p className="mt-6 text-xs text-muted-foreground">
        By creating an account, you agree to our{' '}
        <Link href="/privacy-policy" className="font-semibold text-foreground underline-offset-2 hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </AuthShell>
  )
}
