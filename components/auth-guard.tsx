"use client"

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import ApiClient from '@/lib/api-client'
import { AuthRequiredCard } from '@/components/auth-required-card'

interface AuthGuardProps {
  children: React.ReactNode
  fallback?: React.ReactNode
  /**
   * Draw the page while the sign-in check runs, when a session is stored. For
   * pages that need nothing from the check to show their first screen.
   */
  showWhileChecking?: boolean
}

export default function AuthGuard({ children, fallback, showWhileChecking = false }: AuthGuardProps) {
  const { isAuthenticated, isLoading } = useAuth()
  // Read after mount: the server render has no storage, and must match the first client render.
  const [hasToken, setHasToken] = useState(false)
  useEffect(() => {
    if (showWhileChecking) setHasToken(ApiClient.isAuthenticated())
  }, [showWhileChecking])

  if (isLoading && showWhileChecking && hasToken) return <>{children}</>

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page px-4 py-10" role="status" aria-label="Checking access">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-up-orange border-t-transparent" />
      </div>
    )
  }

  if (!isAuthenticated) {
    if (fallback) return <>{fallback}</>
    return (
      <AuthRequiredCard
        title="Sign in to continue"
        description="This part of UP lives in your account."
        showSignUp
      />
    )
  }

  return <>{children}</>
}
