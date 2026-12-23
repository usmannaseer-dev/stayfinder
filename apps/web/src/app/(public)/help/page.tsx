'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { BookOpen, FileText, Send, Sparkles } from 'lucide-react';
import type { AiChatResponseDto, ApiResponse } from '@stayfinder/shared';
import { AiChatSkeleton } from '@/components/skeletons';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { useCurrentUser } from '@/features/auth/hooks';
import { apiFetch } from '@/services/api-client';

const QUICK_TOPICS = [
  'Do pending booking requests block dates?',
  'How do cancellations work on StayFinder?',
  'Who is eligible to leave a review?',
  'How are new host listings approved?',
];

export default function HelpPage() {
  const { data: user } = useCurrentUser();
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<AiChatResponseDto | null>(null);

  const askMutation = useMutation({
    mutationFn: (message: string) =>
      apiFetch<ApiResponse<AiChatResponseDto>>('/api/v1/ai/chat', {
        method: 'POST',
        body: { agent: 'help_assistant', message },
      }),
    onSuccess: (res) => setResult(res.data),
  });

  function submitQuestion(text: string) {
    if (!text.trim() || !user) return;
    setQuestion(text);
    askMutation.mutate(text.trim());
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:px-10">
      <div>
        <Badge tone="primary" className="mb-3">
          <BookOpen className="h-3.5 w-3.5" />
          StayFinder Help Center &amp; RAG Policies
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight text-ink-primary">
          How StayFinder Works
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Clear policies for booking requests, cancellations, hosting moderation, and verified
          reviews — backed by our citation-grounded RAG Help Assistant.
        </p>
      </div>

      {/* Embedded RAG Help Assistant */}
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-brand-primary" />
            <h2 className="text-lg font-bold text-ink-primary">Ask the RAG Help Assistant</h2>
          </div>
          <Link href="/ai-lab" className="text-xs font-semibold text-brand-primary hover:underline">
            Inspect full pipeline in AI Lab →
          </Link>
        </div>

        {!user ? (
          <div className="mt-4 rounded-2xl bg-canvas p-5 text-sm text-ink-secondary">
            <p>
              Sign in to ask StayFinder’s RAG Help Assistant live questions (authentication
              protects free-tier daily quotas).
            </p>
            <Link href="/login?next=/help" className="mt-3 inline-block">
              <Button variant="primary" size="sm">
                Sign in to use Help Assistant
              </Button>
            </Link>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => submitQuestion(topic)}
                  className="cursor-pointer rounded-full border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-brand-primary hover:text-brand-primary"
                >
                  {topic}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitQuestion(question);
              }}
              className="flex gap-2"
            >
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about bookings, cancellations, hosting, or reviews…"
              />
              <Button type="submit" disabled={askMutation.isPending}>
                <Send className="h-4 w-4" />
                Ask
              </Button>
            </form>

            {askMutation.isPending && <AiChatSkeleton />}

            {askMutation.isError && (
              <p className="text-sm text-danger">
                {askMutation.error instanceof Error
                  ? askMutation.error.message
                  : 'Unable to reach Help Assistant.'}
              </p>
            )}

            {result && !askMutation.isPending && (
              <div className="space-y-3 rounded-2xl border border-brand-primary/20 bg-brand-primary-soft/30 p-4">
                <p className="text-sm leading-relaxed text-ink-primary">{result.answer}</p>
                {result.citations && result.citations.length > 0 && (
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-xs font-semibold text-ink-secondary uppercase">
                      Retrieved Sources
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {result.citations.map((c) => (
                        <Badge key={c.chunkId} tone="info">
                          <FileText className="h-3 w-3" />
                          {c.sourceTitle} ({c.chunkId})
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Static Policy Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {[
          {
            title: 'Booking Requests (No Payments)',
            body: 'StayFinder collects zero card details or deposits. Submitting a request creates a pending request; only host-confirmed bookings lock calendar dates inside an atomic MongoDB transaction.',
          },
          {
            title: 'Cancellations & Declines',
            body: 'Guests may cancel requested or confirmed bookings from Dashboard -> Bookings prior to check-in. Cancelling a confirmed stay immediately reopens those dates.',
          },
          {
            title: 'Listing Moderation',
            body: 'Every newly created host stay begins in pending status until an administrator approves or rejects it with a documented reason.',
          },
          {
            title: 'Verified Guest Reviews',
            body: 'Only guests with a completed or past confirmed booking may post 1 review per listing. StayFinder never generates synthetic seed reviews or fake Superhost badges.',
          },
        ].map((card) => (
          <div key={card.title} className="rounded-2xl border border-border bg-surface p-5">
            <h3 className="text-base font-bold text-ink-primary">{card.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{card.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
