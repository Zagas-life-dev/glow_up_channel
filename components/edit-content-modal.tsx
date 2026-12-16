"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { ConfirmDialog } from '@/components/up/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import ApiClient from '@/lib/api-client'
import { toast } from 'sonner'
import { IMAGE_TARGETS, prepareErrorMessage, prepareImageUpload } from '@/lib/images/compress-image'
import { Loader2, MapPin, DollarSign, Clock, Globe, X, FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DownloadToggle } from '@/components/resource/download-toggle'

const opportunityTypes = [
  'Internship', 'Scholarship', 'Grant', 'Fellowship', 'Volunteer Work',
  'Mentorship Program', 'Training Program', 'Workshop', 'Competition',
  'Research Opportunity', 'Startup Incubator', 'Accelerator Program',
  'Hackathon', 'Bootcamp', 'Exchange Program', 'Apprenticeship', 'Other',
]
const jobTypeOptions = [
  { value: 'full-time', label: 'Full-time' },
  { value: 'part-time', label: 'Part-time' },
  { value: 'contract', label: 'Contract' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'internship', label: 'Internship' },
  { value: 'remote', label: 'Remote' },
  { value: 'graduate-trainee', label: 'Graduate Trainee' },
  { value: 'other', label: 'Other' },
]
const eventTypes = ['Workshop', 'Conference', 'Webinar', 'Meetup', 'Hackathon', 'Networking', 'Bootcamp', 'Career Fair', 'Other']
const resourceCategories = ['Course', 'Tutorial', 'E-book', 'Tool', 'Template', 'Guide', 'Podcast', 'Video Series', 'Product', 'Other']

export interface PostedItemForEdit {
  _id: string
  title: string
  type: 'opportunity' | 'job' | 'event' | 'resource'
  company?: string
  organizer?: string
  status?: string
  isApproved?: boolean
  tags?: string[]
  location?: { country?: string; province?: string; city?: string; isRemote?: boolean }
  [key: string]: any
}

interface EditContentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: PostedItemForEdit | null
  onSaved: () => void
}

function getFullItem(res: any, type: string): any {
  if (!res) return null
  const map: Record<string, string> = {
    opportunity: 'opportunity',
    job: 'job',
    event: 'event',
    resource: 'resource',
  }
  const key = map[type]
  return (key && res[key]) || res
}

export function EditContentModal({ open, onOpenChange, item, onSaved }: EditContentModalProps) {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [isRemote, setIsRemote] = useState(false)
  const [isPaid, setIsPaid] = useState(false)
  // Resource-specific state
  const [resourceSource, setResourceSource] = useState<'link' | 'file'>('link')
  const [resourceFile, setResourceFile] = useState<File | null>(null)

  const fetchFullItem = useCallback(async () => {
    if (!item?._id || !item?.type) return
    setLoading(true)
    setError('')
    try {
      let res: any
      switch (item.type) {
        case 'opportunity':
          res = await ApiClient.getOpportunityById(item._id)
          break
        case 'job':
          res = await ApiClient.getJobById(item._id)
          break
        case 'event':
          res = await ApiClient.getEventById(item._id)
          break
        case 'resource':
          res = await ApiClient.getResourceById(item._id)
          break
        default:
          throw new Error(`Unknown type: ${item.type}`)
      }
      const full = getFullItem(res, item.type)
      if (!full) throw new Error('Failed to load content')
      setFormData(full)
      setTags(Array.isArray(full.tags) ? [...full.tags] : [])
      setTagInput('')
      setIsRemote(!!full.location?.isRemote)
      setIsPaid(
        full.isPaid !== undefined
          ? full.isPaid
          : !!(full.pay?.isPaid || full.financial?.isPaid)
      )
      setResourceSource(full.resourceType === 'file' || full.hasFile ? 'file' : 'link')
      setResourceFile(null)
    } catch (e: any) {
      setError(e?.message || 'Failed to load')
      toast.error(e?.message || 'Failed to load content')
    } finally {
      setLoading(false)
    }
  }, [item?._id, item?.type])

  useEffect(() => {
    if (open && item) fetchFullItem()
    else {
      setFormData({})
      setTags([])
      setError('')
      setResourceSource('link')
      setResourceFile(null)
    }
  }, [open, item, fetchFullItem])

  const updateField = (key: string, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
  }

  const updateNested = (parent: string, key: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [parent]: { ...(prev[parent] || {}), [key]: value },
    }))
  }

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const t = tagInput.trim()
      if (t && !tags.includes(t) && tags.length < 10) {
        setTags([...tags, t])
        setTagInput('')
      }
    }
  }

  const removeTag = (t: string) => setTags(tags.filter((x) => x !== t))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!item?._id || !item?.type) return
    setSaving(true)
    setError('')
    try {
      const id = item._id
      const type = item.type

      if (type === 'opportunity') {
        const payload = {
          title: formData.title,
          type: formData.type,
          description: formData.description,
          url: formData.url,
          requirements: formData.requirements,
          tags,
          location: {
            country: formData.location?.country,
            province: formData.location?.province,
            city: formData.location?.city,
            isRemote,
          },
          financial: {
            isPaid,
            amount: formData.financial?.amount,
            currency: formData.financial?.currency || 'NGN',
          },
          dates: formData.dates ? { applicationDeadline: formData.dates.applicationDeadline } : undefined,
        }
        await ApiClient.updateOpportunity(id, payload)
      } else if (type === 'job') {
        const payload = {
          title: formData.title,
          company: formData.company,
          jobType: formData.jobType || (formData.type && String(formData.type).toLowerCase().replace(/\s+/g, '-')) || undefined,
          description: formData.description,
          url: formData.url,
          tags,
          location: {
            country: formData.location?.country,
            province: formData.location?.province,
            city: formData.location?.city,
            isRemote,
          },
          pay: {
            isPaid,
            amount: formData.pay?.amount,
            period: formData.pay?.period,
            currency: formData.pay?.currency || 'NGN',
          },
          dates: formData.dates ? { applicationDeadline: formData.dates.applicationDeadline } : undefined,
        }
        await ApiClient.updateJob(id, payload)
      } else if (type === 'event') {
        const eventPrice = formData.price != null ? Number(formData.price) : undefined
        const capacityNum = formData.capacity != null ? parseInt(String(formData.capacity), 10) : undefined
        const payload = {
          title: formData.title,
          organizer: formData.organizer,
          eventType: formData.eventType || formData.type,
          description: formData.description,
          url: formData.url,
          tags,
          isPaid,
          price: isPaid && eventPrice != null && !Number.isNaN(eventPrice) ? eventPrice : null,
          currency: formData.currency || 'NGN',
          location: {
            ...(formData.location?.country && { country: formData.location.country }),
            ...(formData.location?.province && { province: formData.location.province }),
            ...(formData.location?.city && { city: formData.location.city }),
            isRemote,
          },
          dates: {
            ...(formData.dates?.startDate && { startDate: formData.dates.startDate }),
            ...(formData.dates?.endDate && { endDate: formData.dates.endDate }),
            ...(formData.dates?.registrationDeadline && { registrationDeadline: formData.dates.registrationDeadline }),
          },
          ...(capacityNum != null && !Number.isNaN(capacityNum) && capacityNum >= 1 && { capacity: { maxAttendees: capacityNum } }),
        }
        await ApiClient.updateEvent(id, payload)
      } else if (type === 'resource') {
        const resourceCategory = (formData.category || formData.type || '').trim()
        const wasFile = formData.resourceType === 'file' || formData.hasFile === true
        const base = {
          title: formData.title,
          description: formData.description,
          category: resourceCategory,
          tags,
          // Only an uploaded file can be downloadable; a link resource never is.
          allowDownload: resourceSource === 'file' && formData.allowDownload === true,
        }

        if (resourceSource === 'file') {
          if (resourceFile) {
            // Replace (or set) the uploaded file via multipart.
            await ApiClient.updateResourceWithFile(id, resourceFile, base)
          } else if (wasFile) {
            // Keep the existing file; only update metadata.
            await ApiClient.updateResource(id, base)
          } else {
            setError('Please select a file to upload.')
            setSaving(false)
            return
          }
        } else {
          const link = (formData.paymentLink || '').trim()
          if (!link) {
            setError('Please provide an external link.')
            setSaving(false)
            return
          }
          await ApiClient.updateResource(id, {
            ...base,
            paymentLink: link,
            // Switching a file resource to a link clears the uploaded-file refs.
            ...(wasFile && {
              resourceType: 'link',
              cloudinaryUrl: null,
              cloudinaryPublicId: null,
              pdfUrl: null,
              pdfPublicId: null,
              fileType: null,
              fileSize: null,
              pageCount: null,
            }),
          })
        }
      }

      toast.success('Content updated successfully')
      onOpenChange(false)
      onSaved()
    } catch (err: any) {
      const msg = err?.message || 'Failed to update'
      setError(msg)
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  const typeLabel = item?.type ? item.type.charAt(0).toUpperCase() + item.type.slice(1) : ''

  // Unsaved-changes guard: a snapshot taken when the listing finishes loading,
  // compared on close. Closing a changed form asks first.
  const snapshot = JSON.stringify({ formData, tags, isRemote, isPaid, resourceSource, file: resourceFile?.name ?? null })
  const baseline = useRef<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  useEffect(() => {
    if (!open) baseline.current = null
    else if (!loading && baseline.current === null && Object.keys(formData).length) baseline.current = snapshot
  }, [open, loading, formData, snapshot])
  const dirty = baseline.current !== null && baseline.current !== snapshot

  const requestClose = (next: boolean) => {
    if (next) return onOpenChange(true)
    if (saving) return
    if (dirty) setConfirmDiscard(true)
    else onOpenChange(false)
  }

  return (
    <>
    {/* A right-hand drawer on desktop, full screen on phones: the long form scrolls
        naturally and the list stays visible behind it. */}
    <Sheet open={open} onOpenChange={requestClose}>
      <SheetContent side="right" className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-[560px]">
        <SheetHeader className="border-b border-up-hairline px-5 pb-4 pt-5 sm:px-6">
          <SheetTitle>Edit {typeLabel.toLowerCase()}</SheetTitle>
          <SheetDescription className="pr-10">Update the details below. Changes may require re-approval.</SheetDescription>
        </SheetHeader>

        {loading ? (
          <div className="flex flex-1 items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            {error && (
              <p role="alert" className="rounded-up-md bg-destructive/10 px-3.5 py-2.5 text-sm font-semibold text-destructive">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input
                  value={formData.title ?? ''}
                  onChange={(e) => updateField('title', e.target.value)}
                  required
                 
                />
              </div>
              {(item?.type === 'opportunity' || item?.type === 'job') && (
                <div className="space-y-2">
                  <Label>Company</Label>
                  <Input
                    value={formData.company ?? formData.provider ?? ''}
                    onChange={(e) => updateField('company', e.target.value)}
                   
                  />
                </div>
              )}
              {item?.type === 'event' && (
                <div className="space-y-2">
                  <Label>Organizer</Label>
                  <Input
                    value={formData.organizer ?? ''}
                    onChange={(e) => updateField('organizer', e.target.value)}
                   
                  />
                </div>
              )}
            </div>

            {(item?.type === 'opportunity' || item?.type === 'job' || item?.type === 'event') && (
              <div className="space-y-2">
                <Label>Type *</Label>
                <Select
                  value={formData.eventType || formData.jobType || formData.type || ''}
                  onValueChange={(v) => {
                    if (item?.type === 'event') updateField('eventType', v)
                    else if (item?.type === 'job') updateField('jobType', v)
                    else updateField('type', v)
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {item?.type === 'opportunity' && opportunityTypes.map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                    {item?.type === 'job' && jobTypeOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                    {item?.type === 'event' && eventTypes.map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {item?.type === 'resource' && (
              <div className="space-y-2">
                <Label>Category *</Label>
                <Select
                  value={formData.category || formData.type || ''}
                  onValueChange={(v) => { updateField('category', v); updateField('type', v) }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {resourceCategories.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Description *</Label>
              <Textarea
                value={formData.description ?? ''}
                onChange={(e) => updateField('description', e.target.value)}
                required
                rows={4}
                className="resize-none"
              />
            </div>

            {(item?.type !== 'resource') && (
              <div className="space-y-2">
                <Label>External Link *</Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={formData.url ?? ''}
                    onChange={(e) => updateField('url', e.target.value)}
                    type="url"
                    required
                    className="pl-10"
                  />
                </div>
              </div>
            )}

            {item?.type === 'resource' && (
              <>
                {/* Resource source: external link OR uploaded file (mutually exclusive) */}
                <div className="space-y-3">
                  <Label>Resource Source *</Label>
                  <div className="grid grid-cols-2 gap-1 rounded-full bg-up-fill p-1">
                    <button
                      type="button"
                      onClick={() => { setResourceSource('link'); setResourceFile(null) }}
                      className={cn(
                        "flex h-[34px] items-center justify-center gap-2 rounded-full text-[13px] font-semibold transition-colors",
                        resourceSource === 'link' ? "bg-up-solid text-up-on-solid" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Globe className="w-4 h-4" /> External Link
                    </button>
                    <button
                      type="button"
                      onClick={() => setResourceSource('file')}
                      className={cn(
                        "flex h-[34px] items-center justify-center gap-2 rounded-full text-[13px] font-semibold transition-colors",
                        resourceSource === 'file' ? "bg-up-solid text-up-on-solid" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <FileText className="w-4 h-4" /> File Upload
                    </button>
                  </div>

                  {resourceSource === 'link' ? (
                    <div className="relative">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        value={formData.paymentLink ?? ''}
                        onChange={(e) => updateField('paymentLink', e.target.value)}
                        placeholder="https://..."
                        type="url"
                        className="pl-10"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(formData.resourceType === 'file' || formData.hasFile) && !resourceFile && (
                        <div className="flex items-center gap-2 rounded-up-md bg-up-fill px-3.5 py-2.5 text-sm text-muted-foreground">
                          <FileText className="w-4 h-4 text-muted-foreground" />
                          <span className="uppercase">{formData.fileType || 'file'}</span>
                          {formData.fileSize ? <span>· {(formData.fileSize / (1024 * 1024)).toFixed(2)} MB</span> : null}
                          <span className="ml-auto text-xs">Current file</span>
                        </div>
                      )}
                      <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-up-lg border-[1.5px] border-dashed border-up-border-hover bg-up-fill cursor-pointer hover:border-up-orange transition-colors text-center">
                        <FileText className="w-7 h-7 text-muted-foreground" />
                        {resourceFile ? (
                          <>
                            <span className="text-sm font-medium text-foreground break-all">{resourceFile.name}</span>
                            <span className="text-xs text-muted-foreground">{(resourceFile.size / (1024 * 1024)).toFixed(2)} MB · Click to change</span>
                          </>
                        ) : (
                          <>
                            <span className="text-sm font-medium text-foreground">
                              {(formData.resourceType === 'file' || formData.hasFile) ? 'Click to replace the file' : 'Click to upload a file'}
                            </span>
                            <span className="text-xs text-muted-foreground">PDF, Word, PowerPoint, Excel (.xlsx), CSV or image · max 25MB</span>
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
                      <DownloadToggle
                        checked={formData.allowDownload === true}
                        onCheckedChange={(next) => updateField('allowDownload', next)}
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {item?.type !== 'resource' && (
              <div className="rounded-up-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium flex items-center gap-2">
                    <MapPin className="w-4 h-4" /> Location
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Virtual</span>
                    <Switch checked={isRemote} onCheckedChange={setIsRemote} />
                  </div>
                </div>
                {!isRemote && (
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      placeholder="Country"
                      value={formData.location?.country ?? ''}
                      onChange={(e) => updateNested('location', 'country', e.target.value)}
                      className="text-sm"
                    />
                    <Input
                      placeholder="State/Province"
                      value={formData.location?.province ?? ''}
                      onChange={(e) => updateNested('location', 'province', e.target.value)}
                      className="text-sm"
                    />
                    <Input
                      placeholder="City"
                      value={formData.location?.city ?? ''}
                      onChange={(e) => updateNested('location', 'city', e.target.value)}
                      className="text-sm"
                    />
                  </div>
                )}
              </div>
            )}

            {(item?.type === 'opportunity' || item?.type === 'job' || item?.type === 'event') && (
              <div className="rounded-up-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium flex items-center gap-2">
                    <DollarSign className="w-4 h-4" />
                    {item.type === 'event' ? 'Paid event' : 'Paid'}
                  </span>
                  <Switch checked={isPaid} onCheckedChange={setIsPaid} />
                </div>
                {isPaid && (
                  <Input
                    placeholder={item.type === 'event' ? 'Price' : 'Amount'}
                    value={
                      item.type === 'event'
                        ? formData.price ?? ''
                        : formData.pay?.amount ?? formData.financial?.amount ?? ''
                    }
                    onChange={(e) => {
                      if (item.type === 'event') updateField('price', e.target.value)
                      else updateNested('pay', 'amount', e.target.value)
                    }
                    }
                   
                  />
                )}
              </div>
            )}

            {item?.type !== 'resource' && (
              <div className="rounded-up-xl border border-border bg-card p-4 space-y-2">
                <span className="text-sm font-medium flex items-center gap-2">
                  <Clock className="w-4 h-4" /> Dates
                </span>
                {item?.type === 'event' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Start</Label>
                      <Input
                        type="date"
                        value={formData.dates?.startDate?.slice?.(0, 10) ?? ''}
                        onChange={(e) => updateNested('dates', 'startDate', e.target.value)}
                        className="text-sm"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">End</Label>
                      <Input
                        type="date"
                        value={formData.dates?.endDate?.slice?.(0, 10) ?? ''}
                        onChange={(e) => updateNested('dates', 'endDate', e.target.value)}
                        className="text-sm"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <Label className="text-xs">Application deadline</Label>
                    <Input
                      type="date"
                      value={formData.dates?.applicationDeadline?.slice?.(0, 10) ?? ''}
                      onChange={(e) => updateNested('dates', 'applicationDeadline', e.target.value)}
                      className="text-sm"
                    />
                  </div>
                )}
              </div>
            )}

            {item?.type === 'event' && (
              <div className="space-y-2">
                <Label>Capacity</Label>
                <Input
                  type="number"
                  placeholder="Max attendees"
                  value={formData.capacity?.maxAttendees ?? formData.capacity ?? ''}
                  onChange={(e) => updateField('capacity', e.target.value)}
                 
                />
              </div>
            )}

            {item?.type === 'opportunity' && (
              <div className="space-y-2">
                <Label>Requirements</Label>
                <Textarea
                  value={formData.requirements ?? ''}
                  onChange={(e) => updateField('requirements', e.target.value)}
                  rows={3}
                  className="resize-none"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Tags</Label>
              <div className="flex flex-wrap gap-2 mb-1">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 rounded-full bg-up-fill px-2.5 py-1 text-[13px] font-semibold"
                  >
                    {t}
                    <button type="button" onClick={() => removeTag(t)} className="hover:text-foreground">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                placeholder="Type and Enter to add (max 10)"
               
              />
            </div>

          </div>

            {/* Sticky footer: Cancel and one orange Save. */}
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-up-hairline bg-card px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">
              <Button type="button" variant="ghost" onClick={() => requestClose(false)} className="h-11">
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="h-11 px-6">
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  'Save changes'
                )}
              </Button>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>

    <ConfirmDialog
      open={confirmDiscard}
      onOpenChange={setConfirmDiscard}
      title="Discard your changes?"
      description="You've edited this listing. Closing now loses those edits."
      confirmLabel="Discard"
      onConfirm={() => {
        setConfirmDiscard(false)
        onOpenChange(false)
      }}
    />
    </>
  )
}
