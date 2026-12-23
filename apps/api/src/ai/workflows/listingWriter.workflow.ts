/**
 * Listing Writer — LangGraph.js bounded workflow with deterministic fact_audit.
 * Generates editable host listing drafts strictly from provided facts and strips/revises
 * any invented amenities or fabricated Superhost/Verified claims. Has ZERO DB write tools.
 */
import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import type { Amenity, ListingType } from '@stayfinder/shared';
import { redactPii, wrapUntrustedData } from '../llm/pii-redactor.js';
import { ProviderRouter } from '../llm/router.js';

export interface ListingWriterFacts {
  type: ListingType;
  city: string;
  neighborhood?: string;
  guests: number;
  bedrooms: number;
  bathrooms: number;
  pricePerNight: number;
  amenities: Amenity[];
  highlights?: string;
  houseRules?: string;
  tone?: 'warm' | 'modern' | 'minimal';
}

const FORBIDDEN_UNVERIFIED_CLAIMS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bsuperhost\b/i, label: 'Superhost badge claim' },
  { pattern: /\bverified\s+(?:host|property|stay|badge)\b/i, label: 'Unverified verification seal' },
  { pattern: /\bswimming\s*pool\b|\bprivate\s*pool\b/i, label: 'Unprovided swimming pool claim' },
  { pattern: /\bfree\s*breakfast\b|\bcomplimentary\s*breakfast\b/i, label: 'Unprovided breakfast claim' },
  { pattern: /\bgym\b|\bfitness\s*center\b/i, label: 'Unprovided gym claim' },
  { pattern: /\bhot\s*tub\b|\bjacuzzi\b/i, label: 'Unprovided hot tub/jacuzzi claim' },
  { pattern: /\bsea\s*view\b|\bocean\s*view\b/i, label: 'Unprovided sea/ocean view claim' },
];

const AMENITY_CLAIM_CHECKS: Array<{ amenity: Amenity; pattern: RegExp; label: string }> = [
  { amenity: 'wifi', pattern: /\bwi-?fi\b/i, label: 'Wi-Fi' },
  { amenity: 'parking', pattern: /\bfree\s*parking\b|\bprivate\s*parking\b/i, label: 'Parking' },
  { amenity: 'kitchen', pattern: /\bfull\s*kitchen\b/i, label: 'Kitchen' },
  { amenity: 'mountain_view', pattern: /\bmountain\s*view\b/i, label: 'Mountain View' },
  { amenity: 'bbq', pattern: /\bbbq\b|\bbarbecue\b/i, label: 'BBQ Area' },
];

export function auditListingDraftAgainstFacts(
  draft: { title: string; description: string; summaryBullets: string[] },
  facts: ListingWriterFacts
): string[] {
  const combined = `${draft.title} ${draft.description} ${draft.summaryBullets.join(' ')}`;
  const providedText = `${facts.highlights || ''} ${facts.houseRules || ''}`.toLowerCase();
  const warnings: string[] = [];

  for (const check of FORBIDDEN_UNVERIFIED_CLAIMS) {
    if (check.pattern.test(combined) && !check.pattern.test(providedText)) {
      warnings.push(`Removed/flagged unsupported claim: ${check.label}`);
    }
  }

  for (const check of AMENITY_CLAIM_CHECKS) {
    if (
      !facts.amenities.includes(check.amenity) &&
      check.pattern.test(combined) &&
      !check.pattern.test(providedText)
    ) {
      warnings.push(`Flagged amenity not selected by host: ${check.label}`);
    }
  }

  return warnings;
}

function buildStrictDeterministicDraft(facts: ListingWriterFacts) {
  const loc = facts.neighborhood ? `${facts.neighborhood}, ${facts.city}` : facts.city;
  const typeCap = facts.type.charAt(0).toUpperCase() + facts.type.slice(1);
  const title = `${facts.bedrooms}-Bedroom ${typeCap} in ${loc}`.slice(0, 115);
  const amenitySentence =
    facts.amenities.length > 0
      ? `Available amenities: ${facts.amenities.map((a) => a.replaceAll('_', ' ')).join(', ')}.`
      : 'Clean, thoughtfully prepared living spaces ready for your stay.';
  const cleanHighlights = facts.highlights ? ` ${redactPii(facts.highlights)}` : '';
  const description = `Stay in this ${facts.type} in ${loc}, accommodating up to ${facts.guests} guests with ${facts.bedrooms} bedroom(s) and ${facts.bathrooms} bathroom(s) at PKR ${facts.pricePerNight.toLocaleString('en-PK')} per night. ${amenitySentence}${cleanHighlights}`.trim();

  return {
    title,
    description,
    summaryBullets: [
      `Up to ${facts.guests} guests · ${facts.bedrooms} bedroom(s) · ${facts.bathrooms} bathroom(s)`,
      `Location: ${loc}, Pakistan`,
      `Nightly rate: PKR ${facts.pricePerNight.toLocaleString('en-PK')}`,
    ],
  };
}

const ListingWriterState = Annotation.Root({
  facts: Annotation<ListingWriterFacts>(),
  draft: Annotation<{ title: string; description: string; summaryBullets: string[] }>(),
  auditWarnings: Annotation<string[]>(),
  provider: Annotation<string>(),
  model: Annotation<string>(),
  tokenEstimate: Annotation<{ input: number; output: number } | null>(),
  stepCount: Annotation<number>(),
  degradedMode: Annotation<boolean>(),
});

export async function runListingWriterWorkflow(
  facts: ListingWriterFacts,
  router: ProviderRouter = new ProviderRouter()
) {
  const sanitizedFacts: ListingWriterFacts = {
    ...facts,
    highlights: facts.highlights ? redactPii(facts.highlights) : '',
    houseRules: facts.houseRules ? redactPii(facts.houseRules) : '',
  };

  const workflow = new StateGraph(ListingWriterState)
    .addNode('generate_draft', async (state) => {
      try {
        const res = await router.generate({
          systemPrompt: [
            'You are StayFinder Listing Writer.',
            'Draft an original, welcoming property title, description, and 3 summaryBullets using ONLY the facts provided in <HOST_FACTS>.',
            'STRICT RULES: Never invent amenities, swimming pools, breakfast, gyms, sea views, Superhost badges, or Verified seals.',
            'Never include phone numbers, email addresses, or external links.',
            'Return ONLY valid JSON: { "title": string, "description": string, "summaryBullets": string[] }.',
          ].join('\n'),
          userPrompt: wrapUntrustedData(
            'HOST_FACTS',
            JSON.stringify(state.facts, null, 2),
            1600
          ),
          expectJson: true,
          temperature: 0.3,
          maxOutputTokens: 450,
          metadata: { task: 'listing_writer', facts: state.facts },
        });

        const start = res.text.indexOf('{');
        const end = res.text.lastIndexOf('}');
        const parsed =
          start >= 0 && end > start
            ? (JSON.parse(res.text.slice(start, end + 1)) as {
                title?: string;
                description?: string;
                summaryBullets?: string[];
              })
            : null;

        const fallback = buildStrictDeterministicDraft(state.facts);
        const draft = {
          title: redactPii(parsed?.title?.trim() || fallback.title).slice(0, 120),
          description: redactPii(parsed?.description?.trim() || fallback.description).slice(
            0,
            2500
          ),
          summaryBullets:
            Array.isArray(parsed?.summaryBullets) && parsed.summaryBullets.length > 0
              ? parsed.summaryBullets.slice(0, 5).map((b) => redactPii(String(b)))
              : fallback.summaryBullets,
        };

        return {
          draft,
          provider: res.provider,
          model: res.model,
          tokenEstimate: res.tokenEstimate,
          stepCount: state.stepCount + 1,
        };
      } catch {
        return {
          draft: buildStrictDeterministicDraft(state.facts),
          provider: 'deterministic',
          model: 'deterministic-template-v1',
          tokenEstimate: null,
          degradedMode: true,
          stepCount: state.stepCount + 1,
        };
      }
    })
    .addNode('fact_audit', async (state) => {
      const warnings = auditListingDraftAgainstFacts(state.draft, state.facts);
      if (warnings.length === 0) {
        return { auditWarnings: [], stepCount: state.stepCount + 1 };
      }
      // Replace unverified draft with strictly fact-grounded template if violations remain
      return {
        draft: buildStrictDeterministicDraft(state.facts),
        auditWarnings: warnings,
        stepCount: state.stepCount + 1,
      };
    })
    .addEdge(START, 'generate_draft')
    .addEdge('generate_draft', 'fact_audit')
    .addEdge('fact_audit', END)
    .compile();

  return workflow.invoke(
    {
      facts: sanitizedFacts,
      draft: buildStrictDeterministicDraft(sanitizedFacts),
      auditWarnings: [],
      provider: 'mock',
      model: '',
      tokenEstimate: null,
      stepCount: 0,
      degradedMode: false,
    },
    { recursionLimit: 5 }
  );
}
