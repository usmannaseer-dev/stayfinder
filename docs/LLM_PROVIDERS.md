# StayFinder — LLM Providers & Free-Tier Quotas

- **Gemini API (Google AI Studio Free):** Primary provider. No credit card required. Active Flash models (`LLM_MODEL` configurable via env; avoid retired `gemini-2.5-flash`) + `gemini-embedding-001` (~100 RPM, ~30k TPM, ~1,000 RPD). Inputs may be reviewed on free tier → mandatory `redactPii()` enforced in `apps/api/src/ai/llm/pii-redactor.ts`.
- **Groq Free Tier (Opt-in Fallback):** No credit card. ~10–30 RPM, 100–1,000 RPD, 8,000 TPM, 200,000 TPD. Adapter enforces `maxInputTokensPerCall <= 3,500`.
- **OpenRouter `:free` (Opt-in Fallback):** No credit card. 20 RPM, 50 RPD without \$10 credit purchase. Startup Zod validator rejects any OpenRouter model lacking `:free`.
- **Mock Provider:** `LLM_PROVIDER=mock` enables deterministic offline development and CI tests with zero external spend.
