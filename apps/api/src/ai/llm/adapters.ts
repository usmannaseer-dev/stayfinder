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
 * Deterministic natural-language parser used both by MockLlmAdapter and by Search Concierge's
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
  const maxMatch = /(?:under|below|max|less than|<=?)\s*(?:pkr|rs\.?)?\s*(\d{1,3}(?:,\d{3})+|\d+)(k)?/i.exec(
    lower
  );
  if (maxMatch) {
    const rawNum = Number(maxMatch[1]!.replaceAll(',', ''));
    maxPrice = maxMatch[2] ? rawNum * 1000 : rawNum;
  }

  let guests: number | undefined;
  const guestMatch = /(\d+)\s*(?:guests?|people|persons?|adults?)/i.exec(lower);
  if (guestMatch) guests = Math.min(20, Math.max(1, Number(guestMatch[1])));

  let bedrooms: number | undefined;
  const bedMatch = /(\d+)\s*(?:bedrooms?|beds?|bhk)/i.exec(lower);
  if (bedMatch) bedrooms = Math.min(15, Math.max(0, Number(bedMatch[1])));

  const amenities: string[] = [];
  if (lower.includes('wifi') || lower.includes('wi-fi')) amenities.push('wifi');
  if (lower.includes('parking')) amenities.push('parking');
  if (lower.includes('kitchen')) amenities.push('kitchen');
  if (lower.includes('mountain')) amenities.push('mountain_view');
  if (lower.includes('workspace') || lower.includes('work')) amenities.push('workspace');
  if (lower.includes('family')) amenities.push('family_friendly');
  if (lower.includes('garden')) amenities.push('garden');
  if (lower.includes('ac') || lower.includes('air conditioning')) amenities.push('ac');

  return {
    ...(city ? { city: city.replace(/\b\w/g, (l) => l.toUpperCase()) } : {}),
    ...(type ? { type } : {}),
    ...(maxPrice ? { maxPrice } : {}),
    ...(guests ? { guests } : {}),
    ...(bedrooms !== undefined ? { bedrooms } : {}),
    ...(amenities.length > 0 ? { amenities } : {}),
  };
}
