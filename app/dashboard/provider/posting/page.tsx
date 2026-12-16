"use client"

import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/lib/auth-context"
import { usePage } from "@/contexts/page-context"
import ApiClient from "@/lib/api-client"
import { getPostingLimit } from "@/lib/posting-limits"
import AuthGuard from "@/components/auth-guard"
import { cn } from "@/lib/utils"
import { DownloadToggle } from "@/components/resource/download-toggle"
import { toast } from 'sonner'
import { FlyerPicker, uploadFlyer } from '@/components/provider/listing-flyer'

/** The new listing's id from a create response, whatever envelope it came in. */
function findCreatedId(res: unknown): string | null {
  const seen = new Set<unknown>()
  const walk = (o: unknown, depth: number): string | null => {
    if (!o || typeof o !== 'object' || depth > 4 || seen.has(o)) return null
    seen.add(o)
    const id = (o as { _id?: unknown })._id
    if (typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id)) return id
    for (const v of Object.values(o as Record<string, unknown>)) {
      const found = walk(v, depth + 1)
      if (found) return found
    }
    return null
  }
  return walk(res, 0)
}
import { IMAGE_TARGETS, prepareErrorMessage, prepareImageUpload } from '@/lib/images/compress-image'
import PostTypeSelector, { PostTypeOption } from "@/components/posting/PostTypeSelector"
import { AmountCurrencyField, type PayPeriod } from "@/components/posting/AmountCurrencyField"
import {
  ListingLocationFields,
  EMPTY_LISTING_LOCATION,
  isListingLocationComplete,
  extraPlacesPayload,
  type ListingLocationValue,
} from "@/components/posting/ListingLocationFields"
import { TagPicker } from "@/components/tags/tag-picker"
import { missingRequired } from "@/lib/taxonomy"
import { useRates } from "@/lib/currency/use-rates"
import { useAmountEntry } from "@/lib/currency/use-amount-entry"
import { currencyForCountry } from "@/lib/currency/catalog"
import { buildListingPayload, type ListingDraft } from "@/lib/listings/payload"
import { useUserLocation } from "@/hooks/use-user-location"
import { DuplicateTitleWarning, splitDuplicates, useDuplicateTitleCheck } from "@/components/posting/DuplicateTitleWarning"
import { ProviderShell, providerTabForPath, PROVIDER_NAV_ROUTES } from '@/components/provider/provider-shell'
import { Panel, QuotaMeter, OnboardingBanner } from '@/components/provider/provider-ui'
import {
  Target,
  Calendar,
  Briefcase,
  BookOpen,
  MapPin,
  Clock,
  DollarSign,
  Globe,
  CheckCircle,
  AlertCircle,
  Plus,
  Sparkles,
  Send,
  Loader2,
  FileText,
} from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

type PostType = 'opportunity' | 'event' | 'job' | 'resource'

const postTypes: PostTypeOption<PostType>[] = [
  { id: 'opportunity', title: 'Opportunity', icon: Target, color: 'orange', desc: 'Internships, scholarships, grants' },
  { id: 'job', title: 'Job', icon: Briefcase, color: 'primary', desc: 'Full-time, part-time positions' },
  { id: 'event', title: 'Event', icon: Calendar, color: 'emerald', desc: 'Workshops, conferences, meetups' },
  { id: 'resource', title: 'Resource', icon: BookOpen, color: 'violet', desc: 'Courses, guides, tools' },
]

const opportunityTypes = [
  'Internship', 'Scholarship', 'Grant', 'Fellowship', 'Volunteer Work',
  'Mentorship Program', 'Training Program', 'Workshop', 'Competition',
  'Research Opportunity', 'Startup Incubator', 'Accelerator Program',
  'Hackathon', 'Bootcamp', 'Exchange Program', 'Apprenticeship', 'Other',
]

const jobTypes = ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship', 'Remote', 'Other']

const eventTypes = ['Workshop', 'Conference', 'Webinar', 'Meetup', 'Hackathon', 'Networking', 'Bootcamp', 'Career Fair', 'Other']

const resourceCategories = ['Course', 'Tutorial', 'E-book', 'Tool', 'Template', 'Guide', 'Podcast', 'Video Series', 'Product', 'Other']

const QUICK_START_STEPS = [
  'Choose a post type',
  'Fill in the details',
  'Add tags for discovery',
  'Submit for review',
]

/** Shared field styling so every control in the sheet matches. */
const FIELD_CLASS = "h-11 text-foreground placeholder:text-muted-foreground"
const FIELD_SM_CLASS = "h-10 text-sm text-foreground placeholder:text-muted-foreground"

/** A bordered group inside the form (Location, Compensation, Dates). */
function FormSection({
  icon: Icon,
  title,
  toggle,
  children,
}: {
  icon: any
  title: string
  toggle?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="rounded-up-xl border border-border bg-card px-4 py-4 sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-up-sm bg-up-fill text-foreground">
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <span className="text-base font-bold text-foreground">{title}</span>
        </div>
        {toggle}
      </div>
      {children ? <div className="mt-3">{children}</div> : null}
    </div>
  )
}

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <Label className="text-[13px] font-bold text-foreground">
      {children}
      {required ? <span className="ml-0.5 text-up-orange-ink">*</span> : null}
    </Label>
  )
}

function PostingContent() {
  const router = useRouter()
  const pathname = usePathname()
  const { setHideNavbar, setHideFooter } = usePage()
  const { user, profile, isAuthenticated } = useAuth()
  const [selectedType, setSelectedType] = useState<PostType | null>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  // The organiser nudge: an optional flyer, uploaded once the listing is created.
  const [flyerFile, setFlyerFile] = useState<File | null>(null)
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const errorRef = useRef<HTMLDivElement | null>(null)

  // Permission state
  const [canPost, setCanPost] = useState(false)
  const [postingCount, setPostingCount] = useState<number | null>(null)
  const [onboardingStatus, setOnboardingStatus] = useState<{
    completionPercentage: number
    isCompleted: boolean
    reason: string
  } | null>(null)

  // Form states
  const [isPaid, setIsPaid] = useState(false)
  // Official tag ids from the picker; replaces the free-text tags, industries
  // and audience fields, whose values never lined up with anything.
  const [canonicalTags, setCanonicalTags] = useState<string[]>([])
  const [place, setPlace] = useState<ListingLocationValue>(EMPTY_LISTING_LOCATION)
  // Title and description as typed, for the tag picker's suggestions and the duplicate check.
  const [draftText, setDraftText] = useState<{ title: string; description: string }>({ title: '', description: '' })
  const [period, setPeriod] = useState<PayPeriod>('monthly')
  const country = place.country

  // Same type and country, similar title, description or tags — checked from the
  // first words of the title on. A warning, not a block: the second submit after
  // seeing it posts anyway, and admins sort it on the Duplicates page.
  const duplicates = useDuplicateTitleCheck({
    type: selectedType,
    title: draftText.title,
    description: draftText.description,
    canonicalTags,
    country: country?.name,
    countryCode: country?.code,
    isRemote: place.isRemote,
  })
  const { byTitle: titleDuplicates, byContent: contentDuplicates } = splitDuplicates(duplicates)
  const [duplicateConfirmedFor, setDuplicateConfirmedFor] = useState<string | null>(null)

  // Rates load once per page and are shared with every other money field.
  const { rates, stale: ratesStale } = useRates()
  const { location } = useUserLocation()

  /**
   * The currency to open the form with: the poster's own, from the country they
   * are in or the one on their profile. Someone in Accra posting a Ghanaian
   * salary should not have to change a dropdown that says USD — and before
   * this, all three forms hardcoded NGN regardless of who was posting.
   */
  const defaultCurrency = currencyForCountry(
    country?.code || location.countryCode || profile?.onboarding?.countryCode,
  )
  const amount = useAmountEntry(rates, { currency: defaultCurrency })
  // Resource source: external link vs uploaded file (only one allowed per resource)
  const [resourceSource, setResourceSource] = useState<'link' | 'file'>('link')
  const [resourceFile, setResourceFile] = useState<File | null>(null)
  const [allowDownload, setAllowDownload] = useState(false)

  // Hide navbar when this page is active
  useEffect(() => {
    setHideNavbar(true)
    setHideFooter(true)
    return () => {
      setHideNavbar(false)
      setHideFooter(false)
    }
  }, [setHideNavbar, setHideFooter])

  /** Single source of truth for posting permission + current post count. */
  const checkPermission = useCallback(async () => {
    if (!isAuthenticated || !user) return
    setLoading(true)
    try {
      const [response, countResult] = await Promise.all([
        ApiClient.checkPostingPermission().catch(() => ({
          canPost: false,
          completionPercentage: 0,
          isCompleted: false,
          reason: 'Could not verify posting permission'
        })),
        ApiClient.getMyPostingCount().catch(() => ({ total: 0, opportunities: 0, events: 0, jobs: 0, resources: 0 }))
      ])
      setCanPost(response.canPost)
      setOnboardingStatus({
        completionPercentage: response.completionPercentage,
        isCompleted: response.isCompleted,
        reason: response.reason
      })
      setPostingCount(countResult.total)
    } catch (error) {
      setCanPost(false)
      setPostingCount(null)
      setOnboardingStatus({
        completionPercentage: 0,
        isCompleted: false,
        reason: 'Failed to verify onboarding status'
      })
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated, user])

  useEffect(() => {
    checkPermission()
  }, [checkPermission])

  /**
   * Bring the error into view when a submit fails.
   *
   * The banner renders at the top of the scrolling column while the submit
   * button is pinned to the footer, so submitting from the bottom of a long
   * form showed the spinner stop and nothing else. That reads as a silent
   * failure — and the form does keep every value, so the fix is to show the
   * reason rather than to preserve anything.
   */
  useEffect(() => {
    if (submitStatus !== 'error') return
    errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [submitStatus, errorMessage])

  const handleSelectType = (type: PostType) => {
    const limit = getPostingLimit(user?.role)
    // If limit is finite, enforce it; admins/super_admins get Infinity and bypass this check
    if (Number.isFinite(limit) && postingCount !== null && postingCount >= limit) {
      toast.error(
        `You have reached your maximum of ${limit} posts. Remove an existing post to add more.`,
        { duration: 5000 }
      )
      return
    }
    setSelectedType(type)
    setIsSheetOpen(true)
    setSubmitStatus('idle')
    setErrorMessage('')
    setCanonicalTags([])
    setIsPaid(false)
    setPlace(EMPTY_LISTING_LOCATION)
    setDraftText({ title: '', description: '' })
    setDuplicateConfirmedFor(null)
    setPeriod('monthly')
    amount.reset(null, defaultCurrency)
    setResourceSource('link')
    setResourceFile(null)
    setAllowDownload(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedType || !canPost) return

    const limit = getPostingLimit(user?.role)
    let currentTotal = postingCount ?? 0
    if (Number.isFinite(limit) && currentTotal >= limit) {
      try {
        const count = await ApiClient.getMyPostingCount()
        currentTotal = count.total
        setPostingCount(currentTotal)
      } catch (_) {}
      if (Number.isFinite(limit) && currentTotal >= limit) {
        toast.error(
          `You have reached your maximum of ${limit} posts. Remove an existing post to add more.`,
          { duration: 5000 }
        )
        return
      }
    }

    // The backend refuses both of these; saying so here keeps the form open with
    // everything the provider typed, instead of a round trip to a 400.
    if (selectedType !== 'resource' && !isListingLocationComplete(place)) {
      setSubmitStatus('error')
      setErrorMessage('Choose the country this listing is in, or mark it as remote.')
      return
    }
    const missingGroups = missingRequired(canonicalTags, selectedType)
    if (missingGroups.length > 0) {
      setSubmitStatus('error')
      setErrorMessage(
        missingGroups.includes('industry')
          ? 'Pick at least one industry in Tags.'
          : missingGroups.includes('level')
            ? 'Pick the career level this is for in Tags.'
            : 'Pick the event format in Tags.',
      )
      return
    }

    if (duplicates.total > 0 && duplicateConfirmedFor !== draftText.title) {
      setDuplicateConfirmedFor(draftText.title)
      setSubmitStatus('error')
      setErrorMessage(
        `A similar listing already exists in this country (see under ${titleDuplicates.total > 0 ? 'Title' : 'Description'}). If yours is a different one, press Submit again to post it anyway.`,
      )
      return
    }

    setIsSubmitting(true)
    setSubmitStatus('idle')

    try {
      const formData = new FormData(e.currentTarget as HTMLFormElement)
      const data = Object.fromEntries(formData.entries())

      const str = (value: FormDataEntryValue | undefined) =>
        typeof value === 'string' && value.trim() ? value.trim() : undefined

      /**
       * One draft, shaped by `buildListingPayload` into whatever the model for
       * this type actually reads.
       *
       * The four hand-rolled payloads this replaces each had at least one key
       * the model ignored — jobs sent `type` where the model reads `jobType`,
       * opportunities sent `company` where it reads `provider` — and because the
       * controllers accept unknown keys silently, all of it returned 201 and
       * published with the field empty.
       */
      const draft: ListingDraft = {
        kind: selectedType,
        title: String(data.title ?? ''),
        description: String(data.description ?? ''),
        url: str(data.url),
        organizationName: str(data.organizer) ?? str(data.company) ?? str(data.author),
        type: str(data.type),
        canonicalTags,
        location: selectedType === 'resource'
          ? undefined
          : {
              country: place.country?.name,
              countryCode: place.country?.code,
              province: place.province.trim() || undefined,
              city: place.city.trim() || undefined,
              isRemote: place.isRemote,
              remoteCountries: place.remoteCountries,
              places: extraPlacesPayload(place.places),
            },
        money: isPaid ? amount.payload : null,
        isPaid,
        period: selectedType === 'job' ? period : undefined,
        dates: {
          applicationDeadline: str(data.deadline),
          startDate: str(data.startDate),
          endDate: str(data.endDate),
          registrationDeadline: str(data.registrationDeadline),
        },
        requirements: str(data.requirements),
        benefits: String(data.benefits ?? '')
          .split(/\r?\n/)
          .map((line) => line.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '').trim())
          .filter(Boolean),
        capacity: data.capacity ? parseInt(String(data.capacity), 10) : null,
        // A resource with a price is a premium one; the flag and the figure were
        // previously unrelated, so a paid resource could publish with no price.
        isPremium: selectedType === 'resource' && isPaid,
      }

      let submissionData: any = {}

      if (selectedType !== 'resource') {
        submissionData = buildListingPayload(draft)
      } else {

        const resourceUrl = str(data.url) ?? ''
        // The uploaded-file path posts multipart, so it takes the payload minus
        // the link — a resource is a file or a link, never both, and the
        // controller rejects one carrying each.
        const { paymentLink: _link, ...baseResource } = buildListingPayload(draft) as Record<string, unknown>

        // A resource is either an uploaded file OR an external link — never both.
        if (resourceSource === 'file') {
          if (!resourceFile) {
            setIsSubmitting(false)
            setSubmitStatus('error')
            setErrorMessage('Please select a file to upload.')
            return
          }
          await ApiClient.createResourceWithFile(resourceFile, { ...baseResource, allowDownload })
          setSubmitStatus('success')
          const c = await ApiClient.getMyPostingCount()
          setPostingCount(c.total)
          setTimeout(() => { setIsSheetOpen(false); setSelectedType(null) }, 2000)
          setIsSubmitting(false)
          return
        }

        if (!resourceUrl) {
          setIsSubmitting(false)
          setSubmitStatus('error')
          setErrorMessage('Please provide an external link.')
          return
        }
        submissionData = { ...baseResource, paymentLink: resourceUrl }
      }

      let created: unknown = null
      switch (selectedType) {
        case 'opportunity':
          created = await ApiClient.createOpportunity(submissionData)
          break
        case 'job':
          created = await ApiClient.createJob(submissionData)
          break
        case 'event':
          created = await ApiClient.createEvent(submissionData)
          break
        case 'resource':
          await ApiClient.createResource(submissionData)
          break
      }

      // The organiser's flyer goes up once the listing exists. A failed upload never
      // undoes the post: they can add it from the dashboard ("No flyer yet").
      if (flyerFile && selectedType !== 'resource') {
        const newId = findCreatedId(created)
        if (newId) {
          try {
            await uploadFlyer(selectedType, newId, flyerFile)
          } catch (err) {
            toast.error(`Posted, but the flyer didn't upload: ${err instanceof Error ? err.message : 'try again from your dashboard'}`)
          }
        }
        setFlyerFile(null)
      }

      setSubmitStatus('success')
      const count = await ApiClient.getMyPostingCount()
      setPostingCount(count.total)
      setTimeout(() => {
        setIsSheetOpen(false)
        setSelectedType(null)
      }, 2000)

    } catch (error: any) {
      setSubmitStatus('error')
      setErrorMessage(error.message || 'Failed to post. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const getTypeConfig = (type: PostType) => postTypes.find(t => t.id === type)!

  const postingLimit = getPostingLimit(user?.role)
  const typeOptions = selectedType === 'opportunity' ? opportunityTypes
    : selectedType === 'job' ? jobTypes
    : selectedType === 'event' ? eventTypes
    : resourceCategories

  return (
    <ProviderShell
      user={user}
      profile={profile}
      activeTab={providerTabForPath(pathname)}
      onTabChange={(tab) => router.push(PROVIDER_NAV_ROUTES[tab])}
      title="Create content"
      totalPostings={postingCount ?? 0}
      postingLimit={postingLimit}
      onRefresh={() => checkPermission()}
      refreshing={loading}
      showNewPost={false}
    >
      {/* Blocked until onboarding is complete */}
      {!canPost && onboardingStatus && (
        <OnboardingBanner
          percentage={onboardingStatus.completionPercentage}
          title="Complete onboarding to publish"
          description={onboardingStatus.reason}
        />
      )}

      {postingCount !== null && <QuotaMeter used={postingCount} limit={postingLimit} />}

      <Panel
        icon={Plus}
        title="What would you like to post?"
        subtitle={canPost ? "Pick a type to open the form" : "Available once onboarding is complete"}
      >
        <PostTypeSelector<PostType>
          types={postTypes}
          selectedType={selectedType}
          onSelect={handleSelectType}
          disabled={!canPost}
        />
      </Panel>

      {/* Quick start — one compact row instead of a four-row card */}
      <div className="rounded-up-xl border border-border bg-card px-3.5 py-3">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-up-orange-ink" />
          Quick start
        </div>
        <ol className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2">
          {QUICK_START_STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-up-orange-tint text-[10px] font-bold text-up-orange-ink">
                  {index + 1}
                </span>
                <span className="text-[11px] text-muted-foreground">{step}</span>
              </span>
              {index < QUICK_START_STEPS.length - 1 ? (
                <span className="text-muted-foreground/40" aria-hidden>→</span>
              ) : null}
            </li>
          ))}
        </ol>
      </div>

      {/* Bottom Sheet Form */}
      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent side="bottom" className="flex h-[92vh] flex-col overflow-hidden rounded-t-3xl border-border bg-page p-0">
          {selectedType && (
            <>
              <SheetHeader className="shrink-0 space-y-0 border-b border-border px-4 py-3.5 text-left sm:px-6">
                <div className="flex items-center gap-3 pr-8">
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-up-md border",
                      getTypeConfig(selectedType).color === 'orange' && "border-transparent bg-up-orange-tint",
                      getTypeConfig(selectedType).color === 'primary' && "border-up-orange bg-up-orange-tint",
                      getTypeConfig(selectedType).color === 'emerald' && "border-transparent bg-up-lime-tint",
                      getTypeConfig(selectedType).color === 'violet' && "border-transparent bg-up-fill",
                    )}
                  >
                    {(() => {
                      const Icon = getTypeConfig(selectedType).icon
                      return (
                        <Icon
                          className={cn(
                            "h-5 w-5",
                            getTypeConfig(selectedType).color === 'orange' && "text-up-orange-ink",
                            getTypeConfig(selectedType).color === 'primary' && "text-up-orange-ink",
                            getTypeConfig(selectedType).color === 'emerald' && "text-foreground",
                            getTypeConfig(selectedType).color === 'violet' && "text-foreground",
                          )}
                        />
                      )
                    })()}
                  </span>
                  <div className="min-w-0">
                    <SheetTitle className="text-body font-semibold text-foreground">
                      New {getTypeConfig(selectedType).title}
                    </SheetTitle>
                    <SheetDescription className="text-[11px] text-muted-foreground">
                      Fill in the details below — it goes live after review.
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              {submitStatus === 'success' ? (
                <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-transparent bg-up-lime-tint">
                    <CheckCircle className="h-8 w-8 text-foreground" />
                  </div>
                  <h3 className="text-xl font-semibold text-foreground">Posted successfully</h3>
                  <p className="mt-1 text-body-sm text-muted-foreground">
                    Your {selectedType} has been submitted for review.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                  <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                    <div className="mx-auto max-w-2xl space-y-4">
                      {submitStatus === 'error' && (
                        <div ref={errorRef} className="flex items-start gap-3 rounded-up-md border border-destructive/30 bg-destructive/10 p-3">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                          <div className="min-w-0 flex-1">
                            <p className="break-words text-body-sm text-destructive">{errorMessage}</p>
                            <button
                              type="button"
                              onClick={() => setSubmitStatus('idle')}
                              className="mt-1 text-xs text-destructive hover:underline"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Title + owner */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <FieldLabel required>Title</FieldLabel>
                          <Input
                            name="title"
                            placeholder={`${getTypeConfig(selectedType).title} title`}
                            required
                            onChange={(event) => {
                              const title = event.target.value
                              setDraftText((current) => ({ ...current, title }))
                            }}
                            className={FIELD_CLASS}
                          />
                        </div>
                        <DuplicateTitleWarning
                          matches={titleDuplicates.matches}
                          total={titleDuplicates.total}
                          className="sm:col-span-2 sm:order-last"
                        />
                        <div className="space-y-1.5">
                          <FieldLabel>
                            {selectedType === 'event' ? 'Organizer' : selectedType === 'resource' ? 'Creator' : 'Company'}
                          </FieldLabel>
                          <Input
                            name={selectedType === 'event' ? 'organizer' : selectedType === 'resource' ? 'author' : 'company'}
                            placeholder={selectedType === 'event' ? 'Organizer name' : selectedType === 'resource' ? 'Creator name' : 'Company name'}
                            className={FIELD_CLASS}
                          />
                        </div>
                      </div>

                      {/* Type */}
                      <div className="space-y-1.5">
                        <FieldLabel required>Type</FieldLabel>
                        <Select name="type" required>
                          <SelectTrigger className={FIELD_CLASS}>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent className="border-border bg-popover">
                            {typeOptions.map((t) => (
                              <SelectItem key={t} value={t} className="text-foreground">{t}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Description */}
                      <div className="space-y-1.5">
                        <FieldLabel required>Description</FieldLabel>
                        <Textarea
                          name="description"
                          placeholder="Describe in detail..."
                          required
                          rows={4}
                          onChange={(event) => {
                            const description = event.target.value
                            setDraftText((current) => ({ ...current, description }))
                          }}
                          className="resize-none text-foreground placeholder:text-muted-foreground"
                        />
                        <DuplicateTitleWarning
                          matches={contentDuplicates.matches}
                          total={contentDuplicates.total}
                          field="content"
                        />
                      </div>

                      {/* Resource source: external link OR file upload (mutually exclusive) */}
                      {selectedType === 'resource' ? (
                        <div className="space-y-2">
                          <FieldLabel required>Resource source</FieldLabel>
                          <div className="grid grid-cols-2 gap-1 rounded-up-md bg-muted p-1">
                            <button
                              type="button"
                              onClick={() => { setResourceSource('link'); setResourceFile(null) }}
                              className={cn(
                                "flex h-9 items-center justify-center gap-2 rounded-lg text-body-sm font-medium transition-colors",
                                resourceSource === 'link' ? "bg-violet-500 text-white" : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <Globe className="h-4 w-4" /> External link
                            </button>
                            <button
                              type="button"
                              onClick={() => setResourceSource('file')}
                              className={cn(
                                "flex h-9 items-center justify-center gap-2 rounded-lg text-body-sm font-medium transition-colors",
                                resourceSource === 'file' ? "bg-violet-500 text-white" : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <FileText className="h-4 w-4" /> File upload
                            </button>
                          </div>

                          {resourceSource === 'link' ? (
                            <div className="relative">
                              <Globe className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                              <Input name="url" type="url" placeholder="https://..." className={cn(FIELD_CLASS, "pl-10")} />
                            </div>
                          ) : (
                            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-up-md border-2 border-dashed border-border bg-up-fill p-6 text-center transition-colors hover:border-up-border-hover">
                              <FileText className="h-8 w-8 text-foreground" />
                              {resourceFile ? (
                                <>
                                  <span className="break-all text-body-sm font-medium text-foreground">{resourceFile.name}</span>
                                  <span className="text-xs text-muted-foreground">
                                    {(resourceFile.size / (1024 * 1024)).toFixed(2)} MB · Click to change
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="text-body-sm font-medium text-foreground">Click to upload a file</span>
                                  <span className="text-xs text-muted-foreground">
                                    PDF, Word, PowerPoint, Excel (.xlsx), CSV or image · max 25MB
                                  </span>
                                </>
                              )}
                              <input
                                type="file"
                                accept=".pdf,.doc,.docx,.ppt,.pptx,.xlsx,.csv,.jpg,.jpeg,.png,.gif,.webp,.avif,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/jpeg,image/png,image/gif,image/webp,image/avif"
                                className="hidden"
                                onChange={async (e) => {
                                  const picked = e.target.files?.[0] ?? null
                                  if (!picked) {
                                    setResourceFile(null)
                                    return
                                  }
                                  // An image resource is brought to a readable 2560px before
                                  // upload; documents pass through untouched.
                                  const prepared = await prepareImageUpload(picked, IMAGE_TARGETS.resourceImage)
                                  if (!prepared.ok) {
                                    toast.error(prepareErrorMessage(prepared, picked, IMAGE_TARGETS.resourceImage))
                                    return
                                  }
                                  if (prepared.file.size > IMAGE_TARGETS.resourceImage.maxBytes) {
                                    toast.error('File is too large. Maximum size is 25MB.')
                                    return
                                  }
                                  setResourceFile(prepared.file)
                                }}
                              />
                            </label>
                          )}
                          {resourceSource === 'file' && (
                            <div className="mt-3">
                              <DownloadToggle checked={allowDownload} onCheckedChange={setAllowDownload} />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <FieldLabel required>External link</FieldLabel>
                          <div className="relative">
                            <Globe className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input name="url" type="url" placeholder="https://..." required className={cn(FIELD_CLASS, "pl-10")} />
                          </div>
                        </div>
                      )}

                      {/* Location (not for resource) */}
                      {selectedType !== 'resource' && (
                        <FormSection icon={MapPin} title="Location">
                          {/* Picked, not typed: country, then the state or region
                              from the places table, then optionally the city — so
                              a reader's GPS position can be matched against it.
                              Choosing the country also sets the currency. */}
                          <ListingLocationFields value={place} onChange={setPlace} />
                        </FormSection>
                      )}

                      {/* Financial (opportunity, job) or ticket price (event) */}
                      {/* Resources are included now: a premium resource used to be a
                          bare flag plus an off-platform link, so its price was the one
                          figure on the platform nothing could state. */}
                      <FormSection
                          icon={DollarSign}
                          title={
                            selectedType === 'event' ? 'Ticket price'
                              : selectedType === 'resource' ? 'Price'
                                : 'Compensation'
                          }
                          toggle={
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">
                                {selectedType === 'event' ? 'Paid event' : selectedType === 'resource' ? 'Premium' : 'Paid'}
                              </span>
                              <Switch checked={isPaid} onCheckedChange={setIsPaid} />
                            </div>
                          }
                        >
                          {isPaid && (
                            <AmountCurrencyField
                              entry={amount}
                              placeholder="Amount"
                              period={selectedType === 'job' ? period : undefined}
                              onPeriodChange={selectedType === 'job' ? setPeriod : undefined}
                              ratesStale={ratesStale}
                              inputClassName={FIELD_SM_CLASS}
                            />
                          )}
                      </FormSection>

                      {/* Flyer: the organiser nudge */}
                      {selectedType && selectedType !== 'resource' ? (
                        <FlyerPicker file={flyerFile} onChange={setFlyerFile} disabled={isSubmitting} />
                      ) : null}

                      {/* Dates */}
                      {selectedType !== 'resource' && (
                        <FormSection icon={Clock} title="Dates">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {selectedType === 'event' ? (
                              <>
                                <div className="space-y-1.5">
                                  <FieldLabel required>Start date</FieldLabel>
                                  <Input name="startDate" type="date" required className={FIELD_SM_CLASS} />
                                </div>
                                <div className="space-y-1.5">
                                  <FieldLabel>End date</FieldLabel>
                                  <Input name="endDate" type="date" className={FIELD_SM_CLASS} />
                                </div>
                                {/* The submit handler has always read this field; the
                                    input was simply never rendered, so every event
                                    published with no registration deadline — and
                                    Event.isValid is computed from exactly that. */}
                                <div className="space-y-1.5">
                                  <FieldLabel>Registration deadline</FieldLabel>
                                  <Input name="registrationDeadline" type="date" className={FIELD_SM_CLASS} />
                                </div>
                              </>
                            ) : (
                              <div className="space-y-1.5">
                                <FieldLabel>Application deadline</FieldLabel>
                                <Input name="deadline" type="date" className={FIELD_SM_CLASS} />
                              </div>
                            )}
                          </div>
                        </FormSection>
                      )}

                      {/* Tags come from the official list only, suggested from the
                          title and description. The backend fills anything left
                          empty with its own tagger, and the AI after that. */}
                      <TagPicker
                        kind={selectedType}
                        value={canonicalTags}
                        onChange={setCanonicalTags}
                        draft={draftText}
                        className="rounded-up-xl border border-border bg-card px-4 py-4 sm:px-5"
                      />

                      {/* Requirements / eligibility. Resources have nowhere to keep them. */}
                      {selectedType !== 'resource' && (
                        <div className="space-y-1.5">
                          <FieldLabel>
                            {selectedType === 'opportunity' ? 'Eligibility / requirements' : 'Requirements'}
                          </FieldLabel>
                          <Textarea
                            name="requirements"
                            placeholder={
                              selectedType === 'opportunity'
                                ? 'Who can apply, e.g.\nFinal-year students or recent graduates\nAged 18–30\nNigerian citizens'
                                : selectedType === 'job'
                                  ? 'One per line, e.g.\nBSc in Accounting or related field\n2+ years of experience\nExcel and QuickBooks'
                                  : 'One per line, e.g.\nBring a laptop\nBasic knowledge of Python'
                            }
                            rows={4}
                            className="resize-none text-foreground placeholder:text-muted-foreground"
                          />
                          {selectedType !== 'opportunity' ? (
                            <p className="text-xs text-muted-foreground">Each line shows as its own point.</p>
                          ) : null}
                        </div>
                      )}

                      {/* Benefits / rewards. Only opportunities and jobs keep them. */}
                      {(selectedType === 'opportunity' || selectedType === 'job') && (
                        <div className="space-y-1.5">
                          <FieldLabel>{selectedType === 'job' ? 'Benefits' : 'Benefits / rewards'}</FieldLabel>
                          <Textarea
                            name="benefits"
                            placeholder={
                              selectedType === 'job'
                                ? 'One per line, e.g.\nHealth insurance\nHybrid work\nTraining budget'
                                : 'One per line, e.g.\nFully funded tuition\nMonthly stipend\nCertificate and mentorship'
                            }
                            rows={3}
                            className="resize-none text-foreground placeholder:text-muted-foreground"
                          />
                          <p className="text-xs text-muted-foreground">Each line shows as its own point.</p>
                        </div>
                      )}

                      {/* Capacity (event only) */}
                      {selectedType === 'event' && (
                        <div className="space-y-1.5">
                          <FieldLabel>Capacity</FieldLabel>
                          <Input
                            name="capacity"
                            type="number"
                            placeholder="Maximum attendees (optional)"
                            className={FIELD_CLASS}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Submit stays in reach instead of scrolling away at the bottom */}
                  <div className="shrink-0 border-t border-border bg-page px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
                    <div className="mx-auto max-w-2xl">
                      <Button
                        type="submit"
                        disabled={isSubmitting}
                        className="h-[52px] w-full text-base"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Submitting...
                          </>
                        ) : (
                          <>
                            <Send className="mr-2 h-4 w-4" />
                            Submit {getTypeConfig(selectedType).title}
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </form>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </ProviderShell>
  )
}

export default function PostingDashboard() {
  return (
    <AuthGuard>
      <PostingContent />
    </AuthGuard>
  )
}
