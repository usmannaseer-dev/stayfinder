/**
 * Provider-neutral LLM adapters (Gemini primary, Groq & OpenRouter :free optional fallbacks,
 * plus deterministic Mock adapter for CI/local dev without paid or missing keys).
 */
import { getEnv } from '../../config/env.js';
import { redactPii } from './pii-redactor.js';
import {
  AiProviderError,
  type LlmGenerateRequest,
  type LlmGenerateResponse,
  type LlmProvider,
  type ProviderCapabilities,
} from './types.js';

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export class GeminiLlmAdapter implements LlmProvider {
  readonly id = 'gemini' as const;
  readonly model: string;
  readonly capabilities: ProviderCapabilities = {
    toolCalling: true,
    structuredJson: true,
    streaming: true,
    maxInputTokensPerCall: 16_000,
    maxOutputTokens: 1024,
  };

  private readonly apiKey: string;

  constructor(apiKey?: string, model?: string) {
    const env = getEnv();
    this.apiKey = apiKey ?? env.GEMINI_API_KEY;
    this.model = model ?? env.LLM_MODEL;
  }

  async generate(
    req: LlmGenerateRequest,
    signal: AbortSignal
  ): Promise<LlmGenerateResponse> {
    if (!this.apiKey) {
      throw new AiProviderError(
        'PROVIDER_UNAVAILABLE',
        'gemini',
        'GEMINI_API_KEY is not configured'
      );
    }

    const cleanSystem = redactPii(req.systemPrompt);
    const cleanUser = redactPii(req.userPrompt);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: cleanSystem }] },
        contents: [{ role: 'user', parts: [{ text: cleanUser }] }],
        generationConfig: {
          temperature: req.temperature ?? 0.2,
          maxOutputTokens: req.maxOutputTokens ?? 700,
          ...(req.expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      }),
      signal,
    });

    if (response.status === 429) {
      throw new AiProviderError(
        'RATE_LIMITED',
        'gemini',
        'Gemini API free-tier quota or rate limit reached',
        false
      );
    }
    if (response.status >= 500) {
      throw new AiProviderError(
        'PROVIDER_UNAVAILABLE',
        'gemini',
        `Gemini API returned HTTP ${response.status}`,
        true
      );
    }
    if (!response.ok) {
      throw new AiProviderError(
        'PROVIDER_UNAVAILABLE',
        'gemini',
        `Gemini API error HTTP ${response.status}`,
        false
      );
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const text =
      payload.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    if (!text) {
      throw new AiProviderError('PROVIDER_UNAVAILABLE', 'gemini', 'Empty response from Gemini');
    }

    const usage = payload.usageMetadata;
    return {
      text,
      provider: 'gemini',
      model: this.model,
      tokenEstimate:
        usage?.promptTokenCount !== undefined && usage?.candidatesTokenCount !== undefined
          ? { input: usage.promptTokenCount, output: usage.candidatesTokenCount }
          : null,
    };
  }
}

export class GroqLlmAdapter implements LlmProvider {
  readonly id = 'groq' as const;
  readonly model: string;
  readonly capabilities: ProviderCapabilities = {
    toolCalling: true,
    structuredJson: true,
    streaming: true,
    // Conservative cap to stay safely under Groq free tier 8,000 TPM limit
    maxInputTokensPerCall: 3_500,
    maxOutputTokens: 800,
  };

  private readonly apiKey: string;

  constructor(apiKey?: string, model?: string) {
    const env = getEnv();
    this.apiKey = apiKey ?? env.GROQ_API_KEY;
    this.model = model ?? env.GROQ_MODEL;
  }

  async generate(
    req: LlmGenerateRequest,
    signal: AbortSignal
  ): Promise<LlmGenerateResponse> {
    if (!this.apiKey) {
      throw new AiProviderError('PROVIDER_UNAVAILABLE', 'groq', 'GROQ_API_KEY not configured');
    }

    const cleanSystem = redactPii(req.systemPrompt);
    const cleanUser = redactPii(req.userPrompt);
    if (estimateTokens(cleanSystem + cleanUser) > this.capabilities.maxInputTokensPerCall) {
      throw new AiProviderError(
        'CAPABILITY_UNSUPPORTED',
        'groq',
        'Prompt exceeds Groq free-tier token ceiling'
      );
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: req.temperature ?? 0.2,
        max_tokens: req.maxOutputTokens ?? 700,
        ...(req.expectJson ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: cleanSystem },
          { role: 'user', content: cleanUser },
        ],
      }),
      signal,
    });

    if (response.status === 429) {
      throw new AiProviderError('RATE_LIMITED', 'groq', 'Groq free-tier rate limit reached');
    }
    if (response.status >= 500) {
      throw new AiProviderError('PROVIDER_UNAVAILABLE', 'groq', `Groq HTTP ${response.status}`, true);
    }
    if (!response.ok) {
      throw new AiProviderError('PROVIDER_UNAVAILABLE', 'groq', `Groq HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const text = payload.choices?.[0]?.message?.content?.trim() || '';
    if (!text) {
      throw new AiProviderError('PROVIDER_UNAVAILABLE', 'groq', 'Empty Groq response');
    }

    return {
      text,
      provider: 'groq',
      model: this.model,
      tokenEstimate:
        payload.usage?.prompt_tokens !== undefined &&
        payload.usage?.completion_tokens !== undefined
          ? {
              input: payload.usage.prompt_tokens,
              output: payload.usage.completion_tokens,
            }
          : null,
    };
  }
}

export class OpenRouterLlmAdapter implements LlmProvider {
  readonly id = 'openrouter' as const;
  readonly model: string;
  readonly capabilities: ProviderCapabilities = {
    toolCalling: false,
    structuredJson: true,
    streaming: true,
    maxInputTokensPerCall: 6_000,
    maxOutputTokens: 700,
  };

  private readonly apiKey: string;

  constructor(apiKey?: string, model?: string) {
    const env = getEnv();
    this.apiKey = apiKey ?? env.OPENROUTER_API_KEY;
    this.model = model ?? env.OPENROUTER_MODEL;
  }

  async generate(
    req: LlmGenerateRequest,
    signal: AbortSignal
  ): Promise<LlmGenerateResponse> {
    if (!this.model.endsWith(':free')) {
      throw new AiProviderError(
        'CAPABILITY_UNSUPPORTED',
        'openrouter',
        'OpenRouter model must use the :free suffix under $0 policy'
      );
    }
    if (!this.apiKey) {
      throw new AiProviderError(
        'PROVIDER_UNAVAILABLE',
        'openrouter',
        'OPENROUTER_API_KEY not configured'
      );
    }

    const cleanSystem = redactPii(req.systemPrompt);
    const cleanUser = redactPii(req.userPrompt);

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
        'HTTP-Referer': getEnv().CLIENT_URL,
        'X-Title': 'StayFinder',
      },
      body: JSON.stringify({
        model: this.model,
        temperature: req.temperature ?? 0.2,
        max_tokens: req.maxOutputTokens ?? 700,
        messages: [
          { role: 'system', content: cleanSystem },
          { role: 'user', content: cleanUser },
        ],
      }),
      signal,
    });

    if (response.status === 429) {
      throw new AiProviderError(
        'RATE_LIMITED',
        'openrouter',
        'OpenRouter free daily limit reached'
      );
    }
    if (response.status >= 500) {
      throw new AiProviderError(
        'PROVIDER_UNAVAILABLE',
        'openrouter',
        `OpenRouter HTTP ${response.status}`,
        true
      );
    }
    if (!response.ok) {
      throw new AiProviderError(
        'PROVIDER_UNAVAILABLE',
        'openrouter',
        `OpenRouter HTTP ${response.status}`
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const text = payload.choices?.[0]?.message?.content?.trim() || '';
    if (!text) {
      throw new AiProviderError('PROVIDER_UNAVAILABLE', 'openrouter', 'Empty OpenRouter response');
    }

    return {
      text,
      provider: 'openrouter',
      model: this.model,
      tokenEstimate:
        payload.usage?.prompt_tokens !== undefined &&
        payload.usage?.completion_tokens !== undefined
          ? {
              input: payload.usage.prompt_tokens,
              output: payload.usage.completion_tokens,
            }
          : null,
    };
  }
}

/**
 * Deterministic mock LLM adapter used when LLM_PROVIDER=mock (local dev without API keys & CI).
 * Never pretends to be a cloud model; responses are strictly grounded in provided structured inputs.
 */
export class MockLlmAdapter implements LlmProvider {
  readonly id = 'mock' as const;
  readonly model = 'stayfinder-deterministic-mock-v1';
  readonly capabilities: ProviderCapabilities = {
    toolCalling: true,
    structuredJson: true,
    streaming: false,
    maxInputTokensPerCall: 16_000,
    maxOutputTokens: 1024,
  };

  async generate(req: LlmGenerateRequest): Promise<LlmGenerateResponse> {
    const task = String(req.metadata?.task || 'generic');

    if (task === 'search_parse') {
      const q = String(req.metadata?.rawQuery || '');
      const parsed = parseSearchIntentDeterministic(q);
      return {
        text: JSON.stringify(parsed),
        provider: 'mock',
        model: this.model,
        tokenEstimate: null,
      };
    }

    if (task === 'search_summarize') {
      const count = Number(req.metadata?.resultCount ?? 0);
      const city = String(req.metadata?.city || 'Pakistan');
      const answer =
        count > 0
          ? `I found ${count} approved stay${count === 1 ? '' : 's'} matching your criteria in ${city}. Review the verified property cards below and open any listing to check dates or submit a booking request.`
          : `I could not find any approved stays matching those exact criteria right now. Try broadening your PKR budget, guest count, or city filter.`;
      return { text: answer, provider: 'mock', model: this.model, tokenEstimate: null };
    }

    if (task === 'rag_answer') {
      const chunks = (req.metadata?.chunks as Array<{
        chunkId: string;
        sourceTitle: string;
        text: string;
      }>) || [];
      if (chunks.length === 0) {
        return {
          text: JSON.stringify({
            sufficientEvidence: false,
            answer:
              "I don't have enough information in StayFinder's approved help documentation to answer that question accurately.",
            citedChunkIds: [],
          }),
          provider: 'mock',
          model: this.model,
          tokenEstimate: null,
        };
      }
      const primary = chunks[0]!;
      const summary = primary.text
        .split(/(?<=[.!?])\s+/)
        .slice(0, 3)
        .join(' ');
      const cited = chunks.slice(0, 2).map((c) => c.chunkId);
      return {
        text: JSON.stringify({
          sufficientEvidence: true,
          answer: `${summary} [${cited.join('] [')}]`,
          citedChunkIds: cited,
        }),
        provider: 'mock',
        model: this.model,
        tokenEstimate: null,
      };
    }

    if (task === 'listing_writer') {
      const facts = (req.metadata?.facts || {}) as {
        type?: string;
        city?: string;
        neighborhood?: string;
        guests?: number;
        bedrooms?: number;
        bathrooms?: number;
        pricePerNight?: number;
        amenities?: string[];
        highlights?: string;
      };
      const loc = facts.neighborhood ? `${facts.neighborhood}, ${facts.city}` : facts.city || 'Pakistan';
      const typeLabel = facts.type || 'stay';
      const title = `Bright ${facts.bedrooms ?? 1}-Bedroom ${capitalize(typeLabel)} in ${loc}`.slice(
        0,
        115
      );
      const amenityText =
        facts.amenities && facts.amenities.length > 0
          ? `Provided amenities include ${facts.amenities.map((a) => a.replaceAll('_', ' ')).join(', ')}.`
          : 'Clean, well-maintained living spaces prepared for your stay.';
      const highlightText = facts.highlights ? ` ${redactPii(facts.highlights)}` : '';
      const description = `Welcome to this ${typeLabel} located in ${loc}, accommodating up to ${facts.guests ?? 2} guests across ${facts.bedrooms ?? 1} bedroom(s) and ${facts.bathrooms ?? 1} bathroom(s) at PKR ${(facts.pricePerNight ?? 10000).toLocaleString('en-PK')} per night. ${amenityText}${highlightText}`.trim();
      const bullets = [
        `Accommodates up to ${facts.guests ?? 2} guests`,
        `${facts.bedrooms ?? 1} bedroom(s) · ${facts.bathrooms ?? 1} bathroom(s)`,
        `Located in ${loc}`,
      ];
      return {
        text: JSON.stringify({ title, description, summaryBullets: bullets }),
        provider: 'mock',
        model: this.model,
        tokenEstimate: null,
      };
    }

    if (task === 'moderation') {
      const flags = (req.metadata?.heuristicFlags as string[]) || [];
      const dupCount = Number(req.metadata?.duplicateCount ?? 0);
      const riskLevel =
        flags.length >= 2 || dupCount > 0
          ? 'high'
          : flags.length === 1
            ? 'medium'
            : 'low';
      const suggestedAction =
        riskLevel === 'high'
          ? 'reject_candidate'
          : riskLevel === 'medium'
            ? 'manual_review'
            : 'approve_candidate';
      return {
        text: JSON.stringify({
          riskLevel,
          suggestedAction,
          reasons:
            flags.length > 0
              ? flags
              : ['No automated red flags detected; verify photos and address manually before approving.'],
        }),
        provider: 'mock',
        model: this.model,
        tokenEstimate: null,
      };
    }

    if (task === 'concierge_intent') {
      const q = String(req.metadata?.rawQuery || '');
      const hasListingCtx = Boolean(req.metadata?.hasListingContext);
      const lower = q.toLowerCase();
      const parsed = parseSearchIntentDeterministic(q);
      const isAccountQ =
        /\b(my booking|my bookings|my trip|my trips|my reservation|my favorites|my saved|my listings|booking status|check my booking)\b/i.test(
          lower
        );
      const isPropertyInfoQ =
        /\b(this property|this stay|allow pets|pet|check-?in|check-?out|cleaning fee|is parking available|what amenities are available at)\b/i.test(
          lower
        ) || (hasListingCtx && /\b(amenities|parking|pets|price|bedrooms|guests)\b/i.test(lower));
      const isSearchQ =
        /\b(find|show me|search|stays? in|properties|available for this weekend|affordable|luxury|couples|mountain-?view|swimming pool|near murree|northern pakistan|two-bedroom|six guests)\b/i.test(
          lower
        ) ||
        Boolean(parsed.city || parsed.type || parsed.maxPrice || parsed.minPrice || parsed.guests || parsed.bedrooms);

      const intent = isAccountQ
        ? 'booking_account'
        : isPropertyInfoQ && !isSearchQ
          ? 'property_info'
          : isSearchQ
            ? 'property_search'
            : 'faq_help';

      return {
        text: JSON.stringify({ intent, filters: parsed }),
        provider: 'mock',
        model: this.model,
        tokenEstimate: null,
      };
    }

    if (task === 'concierge_answer') {
      const listings = (req.metadata?.listings as Array<{ title: string; city: string; pricePerNight: number }>) || [];
      const chunks = (req.metadata?.chunks as Array<{ chunkId: string; sourceTitle: string; text: string }>) || [];
      const accountSummary = String(req.metadata?.accountSummary || '');
      const propertySummary = String(req.metadata?.propertySummary || '');
      const requiresAuthPrompt = Boolean(req.metadata?.requiresAuthPrompt);

      if (requiresAuthPrompt) {
        const cited = chunks.slice(0, 1).map((c) => c.chunkId);
        const policyNote = chunks[0] ? ` ${chunks[0].text.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ')}` : '';
        return {
          text: JSON.stringify({
            sufficientEvidence: true,
            answer: `To view your personal bookings, favorites, or hosted listings, please sign in to your StayFinder account first.${policyNote}`.trim(),
            citedChunkIds: cited,
          }),
          provider: 'mock',
          model: this.model,
          tokenEstimate: null,
        };
      }

      if (accountSummary) {
        const cited = chunks.slice(0, 1).map((c) => c.chunkId);
        return {
          text: JSON.stringify({
            sufficientEvidence: true,
            answer: accountSummary,
            citedChunkIds: cited,
          }),
          provider: 'mock',
          model: this.model,
          tokenEstimate: null,
        };
      }

      if (propertySummary) {
        const cited = chunks.slice(0, 1).map((c) => c.chunkId);
        return {
          text: JSON.stringify({
            sufficientEvidence: true,
            answer: propertySummary,
            citedChunkIds: cited,
          }),
          provider: 'mock',
          model: this.model,
          tokenEstimate: null,
        };
      }

      if (listings.length > 0) {
        const preview = listings
          .slice(0, 3)
          .map((l) => `${l.title} in ${l.city} (PKR ${l.pricePerNight.toLocaleString('en-PK')}/night)`)
          .join(', ');
        return {
          text: JSON.stringify({
            sufficientEvidence: true,
            answer: `I found ${listings.length} verified StayFinder stay${listings.length === 1 ? '' : 's'} matching your criteria, including ${preview}. Open any property card below to inspect full amenities, check availability, or submit a booking request.`,
            citedChunkIds: [],
          }),
          provider: 'mock',
          model: this.model,
          tokenEstimate: null,
        };
      }

      if (chunks.length > 0) {
        const primary = chunks[0]!;
        const summary = primary.text
          .split(/(?<=[.!?])\s+/)
          .slice(0, 3)
          .join(' ');
        const cited = chunks.slice(0, 2).map((c) => c.chunkId);
        return {
          text: JSON.stringify({
            sufficientEvidence: true,
            answer: summary,
            citedChunkIds: cited,
          }),
          provider: 'mock',
          model: this.model,
          tokenEstimate: null,
        };
      }

      return {
        text: JSON.stringify({
          sufficientEvidence: false,
          answer:
            "I couldn't find verified StayFinder listings or policy details matching that exact request right now. Try broadening your search filters or ask about stays in Pakistan, booking requests, cancellations, or hosting.",
          citedChunkIds: [],
        }),
        provider: 'mock',
        model: this.model,
        tokenEstimate: null,
      };
    }

    return {
      text: 'Deterministic mock response completed.',
      provider: 'mock',
      model: this.model,
      tokenEstimate: null,
    };
  }
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Computes upcoming Friday -> Sunday UTC ISO dates when a user asks about "this weekend".
 */
export function getUpcomingWeekendRange(): { checkIn: string; checkOut: string } {
  const now = new Date();
  const utcDay = now.getUTCDay(); // 0=Sun..5=Fri..6=Sat
  const daysUntilFri = utcDay <= 5 ? 5 - utcDay : 6;
  const fri = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + Math.max(1, daysUntilFri)));
  const sun = new Date(fri.getTime() + 2 * 24 * 60 * 60 * 1000);
  return {
    checkIn: fri.toISOString().slice(0, 10),
    checkOut: sun.toISOString().slice(0, 10),
  };
}

/**
 * Deterministic natural-language parser used both by MockLlmAdapter and by Concierge's
 * zero-cost quota-exhausted fallback so users can always find real approved listings.
 */
export function parseSearchIntentDeterministic(query: string): {
  city?: string;
  type?: string;
  maxPrice?: number;
  minPrice?: number;
  guests?: number;
  bedrooms?: number;
  amenities?: string[];
  checkIn?: string;
  checkOut?: string;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'rating_desc';
  keywords?: string;
} {
  const lower = query.toLowerCase();
  const cities = [
    'lahore',
    'islamabad',
    'karachi',
    'hunza',
    'murree',
    'skardu',
    'swat',
    'multan',
    'rawalpindi',
    'nathia gali',
  ];
  const city = cities.find((c) => lower.includes(c));

  const typeMap: Array<[string, string]> = [
    ['villa', 'villa'],
    ['apartment', 'apartment'],
    ['flat', 'apartment'],
    ['cabin', 'cabin'],
    ['chalet', 'cabin'],
    ['guesthouse', 'guesthouse'],
    ['guest house', 'guesthouse'],
    ['farmhouse', 'farmhouse'],
    ['studio', 'studio'],
    ['house', 'house'],
    ['home', 'house'],
    ['room', 'room'],
  ];
  const type = typeMap.find(([kw]) => lower.includes(kw))?.[1];

  let maxPrice: number | undefined;
  let minPrice: number | undefined;
  let sort: 'newest' | 'price_asc' | 'price_desc' | 'rating_desc' | undefined;

  const maxMatch = /(?:under|below|max|less than|<=?)\s*(?:pkr|rs\.?)?\s*(\d{1,3}(?:,\d{3})+|\d+)(k)?/i.exec(
    lower
  );
  if (maxMatch) {
    const rawNum = Number(maxMatch[1]!.replaceAll(',', ''));
    maxPrice = maxMatch[2] ? rawNum * 1000 : rawNum;
  }

  if (/\b(affordable|budget|cheap|low price|economical)\b/i.test(lower)) {
    sort = 'price_asc';
    if (!maxPrice) maxPrice = 18000;
  }
  if (/\b(luxury|premium|upscale|high-?end|five-?star)\b/i.test(lower)) {
    sort = 'price_desc';
    minPrice = 22000;
  }

  const wordNumMap: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
  };

  let guests: number | undefined;
  const guestMatch = /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:guests?|people|persons?|adults?)/i.exec(
    lower
  );
  if (guestMatch) {
    const raw = guestMatch[1]!.toLowerCase();
    const num = wordNumMap[raw] ?? Number(raw);
    if (Number.isFinite(num)) guests = Math.min(20, Math.max(1, num));
  } else if (/\bcouples?\b/i.test(lower)) {
    guests = 2;
  }

  let bedrooms: number | undefined;
  const bedMatch = /(\d+|one|two|three|four|five|six)\s*-?\s*(?:bedrooms?|beds?|bhk)/i.exec(lower);
  if (bedMatch) {
    const raw = bedMatch[1]!.toLowerCase();
    const num = wordNumMap[raw] ?? Number(raw);
    if (Number.isFinite(num)) bedrooms = Math.min(15, Math.max(0, num));
  }

  const amenities: string[] = [];
  if (lower.includes('wifi') || lower.includes('wi-fi')) amenities.push('wifi');
  if (lower.includes('parking')) amenities.push('parking');
  if (lower.includes('kitchen')) amenities.push('kitchen');
  if (lower.includes('mountain') || lower.includes('northern pakistan')) amenities.push('mountain_view');
  if (lower.includes('workspace') || lower.includes('work')) amenities.push('workspace');
  if (lower.includes('family')) amenities.push('family_friendly');
  if (lower.includes('garden')) amenities.push('garden');
  if (/\b(ac|air conditioning)\b/i.test(lower)) amenities.push('ac');
  if (/\b(pool|swimming pool|swimming pools)\b/i.test(lower)) amenities.push('swimming_pool');
  if (/\b(pet-?friendly|pets? allowed|with pets?)\b/i.test(lower)) amenities.push('pet_friendly');

  let checkIn: string | undefined;
  let checkOut: string | undefined;
  if (/\b(this weekend|upcoming weekend)\b/i.test(lower)) {
    const wk = getUpcomingWeekendRange();
    checkIn = wk.checkIn;
    checkOut = wk.checkOut;
  }

  return {
    ...(city ? { city: city.replace(/\b\w/g, (l) => l.toUpperCase()) } : {}),
    ...(type ? { type } : {}),
    ...(maxPrice ? { maxPrice } : {}),
    ...(minPrice ? { minPrice } : {}),
    ...(guests ? { guests } : {}),
    ...(bedrooms !== undefined ? { bedrooms } : {}),
    ...(amenities.length > 0 ? { amenities } : {}),
    ...(checkIn ? { checkIn } : {}),
    ...(checkOut ? { checkOut } : {}),
    ...(sort ? { sort } : {}),
  };
}
