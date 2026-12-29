'use client';

/**
 * StayFinder Contact Us Page.
 * Connected directly to `POST /api/v1/contact` backed by MongoDB Atlas (`contact_messages`)
 * with Zod validation, server-side TTL rate limiting, and confirmation reference codes.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  contactMessageSchema,
  type ApiResponse,
} from '@stayfinder/shared';
import type { z } from 'zod';
import {
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Mail,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useToast } from '@/components/providers';
import { Badge, Button, Input, Textarea } from '@/components/ui/primitives';
import { useCurrentUser } from '@/features/auth/hooks';
import { apiFetch, ApiClientError } from '@/services/api-client';

type ContactFormValues = z.input<typeof contactMessageSchema>;

const CATEGORY_OPTIONS: Array<{ value: ContactFormValues['category']; label: string }> = [
  { value: 'general', label: 'General Inquiry' },
  { value: 'booking_help', label: 'Booking & Trip Assistance' },
  { value: 'hosting', label: 'Hosting & Listing Support' },
  { value: 'safety_report', label: 'Trust, Safety & Listing Report' },
  { value: 'feedback', label: 'Product Feedback' },
];

export default function ContactPage() {
  const { data: user } = useCurrentUser();
  const { toast } = useToast();
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactMessageSchema),
    defaultValues: {
      name: '',
      email: '',
      category: 'general',
      subject: '',
      message: '',
    },
  });

  useEffect(() => {
    if (user) {
      setValue('name', user.name);
      setValue('email', user.email);
    }
  }, [user, setValue]);

  async function onSubmit(values: ContactFormValues) {
    setServerError(null);
    try {
      const res = await apiFetch<
        ApiResponse<{
          id: string;
          referenceCode: string;
          status: string;
          createdAt: string;
        }>
      >('/api/v1/contact', {
        method: 'POST',
        body: values,
        skipAuthRefresh: !user,
      });

      setSubmittedRef(res.data.referenceCode);
      toast({
        title: 'Message received',
        description: `Reference ${res.data.referenceCode} saved successfully.`,
        variant: 'success',
      });
      reset({
        name: user?.name || '',
        email: user?.email || '',
        category: 'general',
        subject: '',
        message: '',
      });
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Could not send your message right now. Please try again.';
      setServerError(msg);
      toast({ title: 'Could not send message', description: msg, variant: 'error' });
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
      <div className="mx-auto max-w-3xl text-center">
        <Badge tone="primary" className="mb-4">
          <Mail className="h-3.5 w-3.5" />
          Contact StayFinder
        </Badge>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-primary sm:text-5xl">
          How can we <span className="text-brand-primary">help you today?</span>
        </h1>
        <p className="mt-4 text-base text-ink-secondary">
          Questions about discovering stays across Pakistan, managing booking
          requests, hosting a property, or reporting an issue? Send us a message
          below or use our instant AI Concierge.
        </p>
      </div>

      <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-8 lg:grid-cols-[1fr_1.45fr]">
        {/* Helpful Support Channels */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-2.5 text-sm font-bold text-ink-primary">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary-soft text-brand-primary">
                <Sparkles className="h-4 w-4" />
              </span>
              Instant Answers via AI Concierge
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
              Click the floating <strong>StayFinder AI Concierge</strong> button
              in the bottom-right corner to search live stays across Pakistan,
              check your booking status, or ask policy questions with cited
              answers immediately.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-2.5 text-sm font-bold text-ink-primary">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-accent-soft text-brand-accent">
                <HelpCircle className="h-4 w-4" />
              </span>
              Browse Frequently Asked Questions
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
              Find step-by-step answers on request-to-book reservations,
              cancellations, PKR pricing, and listing your property.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/faq">
                <Button variant="secondary" size="sm">
                  View FAQ
                </Button>
              </Link>
              <Link href="/help">
                <Button variant="ghost" size="sm">
                  <BookOpen className="h-3.5 w-3.5" />
                  Help Center
                </Button>
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-muted/60 p-5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-ink-primary uppercase">
              <ShieldCheck className="h-4 w-4 text-brand-primary" />
              Privacy &amp; Safety Notice
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
              Please never include passwords, banking details, or CNIC numbers
              in support inquiries. For stay-specific arrival times or house
              questions, you can also add a note directly when submitting a
              booking request.
            </p>
          </div>
        </div>

        {/* Real MongoDB-Backed Contact Form */}
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
          {submittedRef ? (
            <div className="py-6 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
                <CheckCircle2 className="h-7 w-7" />
              </span>
              <h2 className="mt-4 text-xl font-bold text-ink-primary">
                Your message has been received
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
                Thank you for reaching out to StayFinder. Your inquiry has been
                logged securely under reference code:
              </p>
              <p className="mt-3 inline-block rounded-xl border border-brand-primary/25 bg-brand-primary-soft px-4 py-2 font-mono text-sm font-bold text-brand-primary">
                {submittedRef}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button
                  variant="secondary"
                  onClick={() => setSubmittedRef(null)}
                >
                  Send another message
                </Button>
                <Link href="/stays">
                  <Button variant="primary">Browse Stays</Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-brand-primary" />
                <h2 className="text-lg font-bold text-ink-primary">
                  Send us a message
                </h2>
              </div>

              {serverError && (
                <div
                  role="alert"
                  className="rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-xs font-medium text-danger"
                >
                  {serverError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="mb-1.5 block text-sm font-medium text-ink-primary"
                  >
                    Full name
                  </label>
                  <Input
                    id="contact-name"
                    placeholder="Ayesha Khan"
                    {...register('name')}
                  />
                  {errors.name && (
                    <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="contact-email"
                    className="mb-1.5 block text-sm font-medium text-ink-primary"
                  >
                    Email address
                  </label>
                  <Input
                    id="contact-email"
                    type="email"
                    placeholder="you@example.com"
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-category"
                  className="mb-1.5 block text-sm font-medium text-ink-primary"
                >
                  Topic
                </label>
                <select
                  id="contact-category"
                  {...register('category')}
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15 focus:outline-none"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="mb-1.5 block text-sm font-medium text-ink-primary"
                >
                  Subject
                </label>
                <Input
                  id="contact-subject"
                  placeholder="Question about a stay or hosting"
                  {...register('subject')}
                />
                {errors.subject && (
                  <p className="mt-1 text-xs text-danger">{errors.subject.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="mb-1.5 block text-sm font-medium text-ink-primary"
                >
                  Message
                </label>
                <Textarea
                  id="contact-message"
                  rows={5}
                  placeholder="Share details so we can help you quickly..."
                  {...register('message')}
                />
                {errors.message && (
                  <p className="mt-1 text-xs text-danger">{errors.message.message}</p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={isSubmitting}
                className="w-full"
              >
                <Send className="h-4 w-4" />
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
