'use client';

/**
 * StayFinder AI Concierge — Global Floating LLM + RAG Chatbot Panel.
 * - Accessible across all pages via a floating Indus Teal launcher button.
 * - Desktop: 420px bottom-right panel (expandable to 580px); Mobile: full-screen responsive drawer.
 * - Organizes all 25 suggested questions across 4 categories; clicking submits to real Gemini + RAG backend.
 * - Renders verified StayFinder property result cards, expandable RAG source citations,
 *   persistent conversation history, typing/skeleton states, and error retry.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  CONCIERGE_SUGGESTED_QUESTIONS,
  type AiChatResponseDto,
  type AiSessionDetailDto,
  type AiSessionSummaryDto,
  type ApiResponse,
  type ListingCardDto,
  type SuggestedQuestionCategory,
} from '@stayfinder/shared';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Building2,
  History,
  LogIn,
  MapPin,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useCurrentUser } from '@/features/auth/hooks';
import { formatPkr } from '@/lib/format';
import { cn } from '@/lib/utils';
import { apiFetch, ApiClientError } from '@/services/api-client';

interface UiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  listings?: ListingCardDto[];
  citations?: Array<{
    chunkId: string;
    sourceTitle: string;
    sectionHeading: string;
    excerpt?: string;
  }>;
  requiresAuthPrompt?: boolean;
  provider?: string;
  model?: string;
  degradedMode?: boolean;
  createdAt: string;
}

export function ConciergeWidget() {
  const pathname = usePathname();
  const { data: user } = useCurrentUser();

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSuggestionsDrawer, setShowSuggestionsDrawer] = useState(false);
  const [activeCategoryId, setActiveCategoryId] =
    useState<SuggestedQuestionCategory['id']>('discover_stays');

  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<UiChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    retryText: string;
  } | null>(null);
  const [quotaRemaining, setQuotaRemaining] = useState<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Detect if the user is viewing a property detail page (`/stays/[slug]`)
  const listingContext = useMemo(() => {
    if (!pathname) return undefined;
    const match = /^\/stays\/([^/]+)$/.exec(pathname);
    if (!match || !match[1]) return undefined;
    return { slug: decodeURIComponent(match[1]) };
  }, [pathname]);

  const isOnStayDetail = Boolean(listingContext);
  const hasBottomMobileBar = isOnStayDetail || pathname === '/stays';

  // Fetch suggested questions from API (with instant fallback from shared constants)
  const { data: suggestedCategories } = useQuery({
    queryKey: ['ai', 'suggested-questions'],
    queryFn: async () => {
      const res = await apiFetch<
        ApiResponse<{ categories: SuggestedQuestionCategory[] }>
      >('/api/v1/ai/suggested-questions', { skipAuthRefresh: true });
      return res.data.categories;
    },
    initialData: [...CONCIERGE_SUGGESTED_QUESTIONS],
    staleTime: 30 * 60_000,
    enabled: isOpen,
  });

  // Fetch user's / anonymous visitor's conversation history when panel or history drawer opens
  const {
    data: sessions = [],
    refetch: refetchSessions,
    isFetching: isLoadingSessions,
  } = useQuery({
    queryKey: ['ai', 'concierge-sessions', user?.id ?? 'anon'],
    queryFn: async () => {
      const res = await apiFetch<ApiResponse<AiSessionSummaryDto[]>>(
        '/api/v1/ai/sessions',
        { skipAuthRefresh: !user }
      );
      return res.data.filter((s) => s.agent === 'concierge');
    },
    enabled: isOpen,
    staleTime: 15_000,
  });

  // Switch active category to Property Information automatically when opening on a PDP
  useEffect(() => {
    if (isOpen && isOnStayDetail && messages.length === 0) {
      setActiveCategoryId('property_info');
    }
  }, [isOpen, isOnStayDetail, messages.length]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending, isOpen]);

  // Focus input when opened & support Escape key to close
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 140);
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isSending) return;

      setErrorState(null);
      setShowHistory(false);
      setShowSuggestionsDrawer(false);
      setInputValue('');

      const optimisticUserMsg: UiChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUserMsg]);
      setIsSending(true);

      try {
        const res = await apiFetch<ApiResponse<AiChatResponseDto>>(
          '/api/v1/ai/chat',
          {
            method: 'POST',
            body: {
              agent: 'concierge',
              message: trimmed,
              ...(sessionId ? { sessionId } : {}),
              ...(listingContext ? { listingContext } : {}),
            },
            skipAuthRefresh: !user,
          }
        );

        const data = res.data;
        setSessionId(data.sessionId);
        setQuotaRemaining(data.quota.remainingToday);

        const assistantMsg: UiChatMessage = {
          id: data.runId || `a-${Date.now()}`,
          role: 'assistant',
          content: data.answer,
          listings: data.listings,
          citations: data.citations,
          requiresAuthPrompt: data.requiresAuthPrompt,
          provider: data.trace.provider,
          model: data.trace.model,
          degradedMode: data.trace.degradedMode,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
        void refetchSessions();
      } catch (err) {
        const msg =
          err instanceof ApiClientError
            ? err.status === 429
              ? 'You have reached the rate limit. Please wait a moment and try again.'
              : err.message
            : 'Unable to reach StayFinder AI Concierge right now. Please try again.';
        setErrorState({ message: msg, retryText: trimmed });
      } finally {
        setIsSending(false);
      }
    },
    [isSending, sessionId, listingContext, user, refetchSessions]
  );

  const handleLoadSession = useCallback(
    async (id: string) => {
      setIsLoadingSession(true);
      setErrorState(null);
      try {
        const res = await apiFetch<ApiResponse<AiSessionDetailDto>>(
          `/api/v1/ai/sessions/${id}`,
          { skipAuthRefresh: !user }
        );
        setSessionId(res.data.id);
        setMessages(
          res.data.messages.map((m, idx) => ({
            id: `${res.data.id}-${idx}`,
            role: m.role,
            content: m.content,
            listings: m.listings,
            citations: m.citations,
            createdAt: m.createdAt,
          }))
        );
        setShowHistory(false);
      } catch {
        setErrorState({
          message: 'Could not load that conversation.',
          retryText: '',
        });
      } finally {
        setIsLoadingSession(false);
      }
    },
    [user]
  );

  const handleNewChat = useCallback(() => {
    setSessionId(undefined);
    setMessages([]);
    setErrorState(null);
    setShowHistory(false);
    setShowSuggestionsDrawer(false);
    inputRef.current?.focus();
  }, []);

  const handleClearOrDeleteSession = useCallback(
    async (targetId?: string) => {
      const idToDelete = targetId ?? sessionId;
      if (idToDelete) {
        try {
          await apiFetch<void>(`/api/v1/ai/sessions/${idToDelete}`, {
            method: 'DELETE',
            skipAuthRefresh: !user,
          });
          void refetchSessions();
        } catch {
          // Ignore delete errors on already-expired sessions
        }
      }
      if (!targetId || targetId === sessionId) {
        handleNewChat();
      }
    },
    [sessionId, user, refetchSessions, handleNewChat]
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(inputValue);
    }
  };

  const activeCategory = useMemo(
    () =>
      suggestedCategories.find((c) => c.id === activeCategoryId) ??
      suggestedCategories[0],
    [suggestedCategories, activeCategoryId]
  );

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open StayFinder AI Concierge"
          aria-expanded={false}
          data-testid="concierge-launcher"
          className={cn(
            'group fixed right-4 z-40 inline-flex items-center gap-2.5 rounded-full bg-brand-primary px-3.5 py-3 text-sm font-semibold text-white shadow-[0_12px_32px_rgba(15,110,110,0.34)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary sm:right-6 sm:px-5 sm:py-3.5',
            hasBottomMobileBar ? 'bottom-20 sm:bottom-6' : 'bottom-5 sm:bottom-6'
          )}
        >
          <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
            <Sparkles className="h-3.5 w-3.5 text-amber-200" />
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-brand-accent ring-2 ring-brand-primary" />
          </span>
          <span className="hidden sm:inline">StayFinder AI Concierge</span>
          <span className="sm:hidden">AI Concierge</span>
        </button>
      )}

      {/* Floating Chat Panel (Desktop bottom-right card; Mobile full-screen sheet) */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="StayFinder AI Concierge"
          data-testid="concierge-panel"
          className={cn(
            'fixed z-50 flex flex-col overflow-hidden border border-border bg-surface shadow-[0_24px_64px_rgba(15,23,42,0.22)] transition-all duration-200',
            'inset-0 rounded-none sm:inset-auto sm:right-6 sm:bottom-6 sm:rounded-2xl',
            isExpanded
              ? 'sm:h-[min(760px,88vh)] sm:w-[560px]'
              : 'sm:h-[min(640px,82vh)] sm:w-[420px]'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#0b4f4f] via-[#0f6e6e] to-[#137b7b] px-4 py-3.5 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                <Sparkles className="h-4 w-4 text-amber-200" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold tracking-tight">
                  StayFinder AI Concierge
                </h2>
                <p className="truncate text-[11px] text-white/80">
                  {listingContext
                    ? 'Viewing stay · Ask about amenities & policies'
                    : user
                      ? `Signed in as ${user.name.split(' ')[0]} · Live Gemini + RAG`
                      : 'Live Gemini + RAG · Pakistan Stays'}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                aria-label="Conversation history"
                title="Conversation history"
                className={cn(
                  'rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white',
                  showHistory && 'bg-white/20 text-white'
                )}
              >
                <History className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNewChat}
                aria-label="New conversation"
                title="New conversation"
                className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              >
                <MessageSquarePlus className="h-4 w-4" />
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleClearOrDeleteSession()}
                  aria-label="Clear conversation"
                  title="Clear conversation"
                  className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                aria-label={isExpanded ? 'Compact panel' : 'Expand panel'}
                title={isExpanded ? 'Compact view' : 'Expand view'}
                className="hidden rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white sm:inline-flex"
              >
                {isExpanded ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close StayFinder AI Concierge"
                className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* History Drawer Overlay */}
          {showHistory ? (
            <div className="flex-1 overflow-y-auto bg-canvas p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                  Recent Conversations
                </h3>
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="text-xs font-semibold text-brand-primary hover:underline"
                >
                  + New chat
                </button>
              </div>
              {isLoadingSessions ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-12 animate-pulse rounded-xl bg-muted"
                    />
                  ))}
                </div>
              ) : sessions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center">
                  <p className="text-sm font-medium text-ink-primary">
                    No saved conversations yet
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Ask a question or tap any suggested prompt to start chatting.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border bg-surface px-3 py-2.5 transition-colors',
                        sessionId === s.id
                          ? 'border-brand-primary bg-brand-primary-soft/40'
                          : 'border-border hover:border-brand-primary/50'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => void handleLoadSession(s.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-medium text-ink-primary">
                          {s.title}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {s.messageCount} messages
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleClearOrDeleteSession(s.id)}
                        aria-label={`Delete conversation ${s.title}`}
                        className="rounded-lg p-1.5 text-ink-muted hover:bg-muted hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Main Chat Body */
            <div className="flex-1 overflow-y-auto bg-canvas px-4 py-4">
              {isLoadingSession ? (
                <div className="space-y-3">
                  <div className="ml-auto h-10 w-2/3 animate-pulse rounded-2xl bg-brand-primary/15" />
                  <div className="h-24 w-4/5 animate-pulse rounded-2xl bg-muted" />
                </div>
              ) : messages.length === 0 ? (
                /* Welcome Screen + 4 Categorized Suggested Questions (25 total) */
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                    <p className="text-sm font-semibold text-ink-primary">
                      Assalam-o-Alaikum! How can I help you plan your stay?
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      I search real approved StayFinder properties in PKR, answer
                      booking &amp; hosting policies with citations
                      {user
                        ? ', and check your personal bookings & favorites.'
                        : '. Sign in anytime to check your personal bookings.'}
                    </p>
                  </div>

                  {/* Category Tabs */}
                  <div>
                    <div
                      role="tablist"
                      aria-label="Suggested question categories"
                      className="flex gap-1.5 overflow-x-auto pb-2"
                    >
                      {suggestedCategories.map((cat) => {
                        const active = cat.id === activeCategory?.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setActiveCategoryId(cat.id)}
                            className={cn(
                              'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                              active
                                ? 'bg-brand-primary text-white shadow-xs'
                                : 'border border-border bg-surface text-ink-secondary hover:border-brand-primary/40 hover:text-ink-primary'
                            )}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Clickable Question Chips */}
                    {activeCategory && (
                      <div className="mt-1.5 grid grid-cols-1 gap-1.5">
                        {activeCategory.questions.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => void sendMessage(q)}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-left text-xs font-medium text-ink-primary transition-all hover:border-brand-primary hover:bg-brand-primary-soft/40"
                          >
                            <span>{q}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Conversation Thread */
                <div className="space-y-3.5">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        'flex flex-col gap-2',
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      )}
                    >
                      <div
                        className={cn(
                          'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs',
                          msg.role === 'user'
                            ? 'rounded-br-md bg-brand-primary text-white'
                            : 'rounded-bl-md border border-border bg-surface text-ink-primary'
                        )}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>

                        {/* Sign-In Prompt for Anonymous Account Queries */}
                        {msg.requiresAuthPrompt && !user && (
                          <div className="mt-2.5">
                            <Link
                              href={`/login?next=${encodeURIComponent(pathname || '/')}`}
                              onClick={() => setIsOpen(false)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-primary-hover"
                            >
                              <LogIn className="h-3.5 w-3.5" />
                              Sign in to view your bookings
                            </Link>
                          </div>
                        )}

                        {/* Source Citations */}
                        {msg.citations && msg.citations.length > 0 && (
                          <div className="mt-2.5 border-t border-border/70 pt-2">
                            <p className="mb-1 flex items-center gap-1 text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                              <BookOpen className="h-3 w-3 text-brand-primary" />
                              Sources
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.citations.map((c) => (
                                <span
                                  key={c.chunkId}
                                  title={c.excerpt || c.sourceTitle}
                                  className="inline-flex items-center rounded-md bg-brand-primary-soft px-2 py-0.5 text-[11px] font-medium text-brand-primary"
                                >
                                  {c.sourceTitle}
                                  {c.sectionHeading ? ` · ${c.sectionHeading}` : ''}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Provider / Fallback Badge */}
                        {msg.role === 'assistant' && msg.provider && (
                          <div className="mt-2 flex items-center gap-2 text-[10px] text-ink-muted">
                            <span>
                              {msg.degradedMode
                                ? 'Fallback mode (free AI quota limit)'
                                : `Powered by ${msg.provider}${msg.model ? ` · ${msg.model}` : ''}`}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Real Verified Property Result Cards */}
                      {msg.listings && msg.listings.length > 0 && (
                        <div className="w-full space-y-2 pl-0.5">
                          {msg.listings.slice(0, 4).map((stay) => (
                            <Link
                              key={stay.id}
                              href={`/stays/${stay.slug}`}
                              onClick={() => setIsOpen(false)}
                              className="group flex items-center gap-3 rounded-xl border border-border bg-surface p-2 transition-all hover:border-brand-primary hover:shadow-sm"
                            >
                              <img
                                src={stay.coverImage.url}
                                alt={stay.coverImage.alt || stay.title}
                                className="h-16 w-20 shrink-0 rounded-lg object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold text-ink-primary group-hover:text-brand-primary">
                                  {stay.title}
                                </p>
                                <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-ink-secondary">
                                  <MapPin className="h-3 w-3 shrink-0 text-brand-accent" />
                                  {stay.neighborhood
                                    ? `${stay.neighborhood}, ${stay.city}`
                                    : stay.city}
                                </p>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-brand-primary">
                                    {formatPkr(stay.pricePerNight)}
                                    <span className="font-normal text-ink-muted">
                                      {' '}
                                      / night
                                    </span>
                                  </span>
                                  {stay.ratingCount > 0 ? (
                                    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-ink-primary">
                                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                      {stay.ratingAvg.toFixed(1)}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-0.5 text-[11px] text-ink-muted">
                                      <Building2 className="h-3 w-3" />
                                      {stay.guests} guests
                                    </span>
                                  )}
                                </div>
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Typing Indicator + Loading Skeleton */}
                  {isSending && (
                    <div className="flex flex-col items-start gap-2">
                      <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-border bg-surface px-3.5 py-2.5 shadow-xs">
                        <span className="flex gap-1">
                          <span className="h-2 w-2 animate-bounce rounded-full bg-brand-primary [animation-delay:-0.3s]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-brand-primary [animation-delay:-0.15s]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-brand-primary" />
                        </span>
                        <span className="text-xs text-ink-muted">
                          Searching StayFinder &amp; generating answer...
                        </span>
                      </div>
                      <div className="h-14 w-3/4 animate-pulse rounded-xl bg-muted/70" />
                    </div>
                  )}

                  {/* Error State with Retry */}
                  {errorState && (
                    <div
                      role="alert"
                      className="flex items-start justify-between gap-2 rounded-xl border border-danger/25 bg-danger-soft/50 p-3 text-xs text-danger"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{errorState.message}</span>
                      </div>
                      {errorState.retryText && (
                        <button
                          type="button"
                          onClick={() => void sendMessage(errorState.retryText)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-surface px-2.5 py-1 font-semibold text-ink-primary shadow-xs hover:bg-muted"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Retry
                        </button>
                      )}
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>
          )}

          {/* Optional Quick Suggested Prompts Popover Mid-Conversation */}
          {showSuggestionsDrawer && !showHistory && messages.length > 0 && (
            <div className="max-h-48 overflow-y-auto border-t border-border bg-surface px-3 py-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex gap-1 overflow-x-auto">
                  {suggestedCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategoryId(cat.id)}
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                        cat.id === activeCategory?.id
                          ? 'bg-brand-primary text-white'
                          : 'bg-muted text-ink-secondary hover:text-ink-primary'
                      )}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowSuggestionsDrawer(false)}
                  aria-label="Hide suggested prompts"
                  className="p-1 text-ink-muted hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeCategory?.questions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="rounded-full border border-border bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-primary hover:border-brand-primary hover:bg-brand-primary-soft/40"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input Area */}
          <div className="border-t border-border bg-surface p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(inputValue);
              }}
              className="flex items-end gap-2"
            >
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSuggestionsDrawer((v) => !v)}
                  aria-label="Toggle suggested questions"
                  title="Suggested questions"
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-ink-secondary transition-colors hover:border-brand-primary hover:text-brand-primary',
                    showSuggestionsDrawer &&
                      'border-brand-primary bg-brand-primary-soft text-brand-primary'
                  )}
                >
                  <Sparkles className="h-4 w-4" />
                </button>
              )}
              <textarea
                ref={inputRef}
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value.slice(0, 500))}
                onKeyDown={handleKeyDown}
                placeholder="Ask about stays in Pakistan, policies, or bookings..."
                aria-label="Message StayFinder AI Concierge"
                disabled={isSending}
                className="max-h-24 min-h-10 flex-1 resize-none rounded-xl border border-border bg-canvas px-3 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15 focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isSending || inputValue.trim().length < 2}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-primary text-white transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
            <div className="mt-1.5 flex items-center justify-between text-[10px] text-ink-muted">
              <span>Grounded in live StayFinder listings &amp; policies · Free tier</span>
              {quotaRemaining !== null && (
                <span>{quotaRemaining} requests left today</span>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
