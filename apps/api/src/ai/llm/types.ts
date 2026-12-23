export type AiProviderId = 'gemini' | 'groq' | 'openrouter' | 'mock' | 'deterministic';

export type AiErrorCode =
  | 'QUOTA_EXHAUSTED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'PROVIDER_UNAVAILABLE'
  | 'CAPABILITY_UNSUPPORTED'
  | 'VALIDATION_ERROR';

export class AiProviderError extends Error {
  public readonly code: AiErrorCode;
  public readonly provider: AiProviderId;
  public readonly retryable: boolean;

  constructor(
    code: AiErrorCode,
    provider: AiProviderId,
    message: string,
    retryable = false
  ) {
    super(message);
    this.code = code;
    this.provider = provider;
    this.retryable = retryable;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export interface ProviderCapabilities {
  toolCalling: boolean;
  structuredJson: boolean;
  streaming: boolean;
  maxInputTokensPerCall: number;
  maxOutputTokens: number;
}

export interface LlmGenerateRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  expectJson?: boolean;
  metadata?: Record<string, unknown>;
}

export interface LlmGenerateResponse {
  text: string;
  provider: AiProviderId;
  model: string;
  tokenEstimate: { input: number; output: number } | null;
}

export interface LlmProvider {
  readonly id: AiProviderId;
  readonly model: string;
  readonly capabilities: ProviderCapabilities;
  generate(req: LlmGenerateRequest, signal: AbortSignal): Promise<LlmGenerateResponse>;
}
