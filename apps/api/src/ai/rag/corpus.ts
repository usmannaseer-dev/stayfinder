/**
 * Approved StayFinder knowledge corpus for the RAG Help Assistant.
 * Includes 6 public policy/how-to documents and 1 admin-only moderation SOP
 * (enabling verified cross-role RAG isolation tests).
 */
import crypto from 'node:crypto';
import type { UserRole } from '@stayfinder/shared';

export interface KnowledgeDocument {
  sourceId: string;
  sourceTitle: string;
  sourcePath: string;
  category: 'policy' | 'how_to' | 'safety' | 'hosting' | 'faq' | 'admin';
  visibility: 'public' | 'admin';
  allowedRoles: UserRole[];
  updatedAt: string;
  body: string;
}

export interface DeterministicChunk {
  sourceId: string;
  chunkId: string;
  sequence: number;
  sourceTitle: string;
  sourcePath: string;
  sectionHeading: string;
  category: KnowledgeDocument['category'];
  visibility: 'public' | 'admin';
  allowedRoles: UserRole[];
  text: string;
  contentHash: string;
  sourceUpdatedAt: Date;
}

export const APPROVED_KNOWLEDGE_CORPUS: readonly KnowledgeDocument[] = [
  {
    sourceId: 'booking-policy',
    sourceTitle: 'StayFinder Booking Request Policy',
    sourcePath: 'docs/knowledge/booking-policy.md',
    category: 'policy',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-23T00:00:00.000Z',
    body: `## How Booking Requests Work
StayFinder operates as a request-to-book property marketplace in Pakistan with prices displayed in Pakistani Rupees (PKR). StayFinder does not collect online payments, credit card details, or security deposits.

## Date Blocking and Host Confirmation
Only confirmed bookings block dates on a listing calendar. Submitting a booking request creates a pending request with status "requested". When the host confirms a request, StayFinder locks those dates inside a database transaction and automatically declines competing overlapping requests for the same dates.

## Booking Limits
Guests must select a check-in date today or later, stay between 1 and 90 consecutive nights, and stay within the listing's maximum guest capacity. Hosts cannot submit booking requests for their own properties.`,
  },
  {
    sourceId: 'cancellation-policy',
    sourceTitle: 'Cancellation and Declined Request Policy',
    sourcePath: 'docs/knowledge/cancellation-policy.md',
    category: 'policy',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-23T00:00:00.000Z',
    body: `## Guest Cancellations
Guests may cancel a booking in "requested" or "confirmed" status from their User Dashboard under My Trips, provided the cancellation occurs before the check-in date. Cancelled confirmed stays immediately release those dates back to the listing calendar.

## Host Declines
Hosts may decline any incoming "requested" booking and optionally provide a note explaining the reason. Once declined or cancelled, a booking enters a terminal state and cannot be reopened.`,
  },
  {
    sourceId: 'hosting-guidelines',
    sourceTitle: 'Hosting and Listing Moderation Guidelines',
    sourcePath: 'docs/knowledge/hosting-guidelines.md',
    category: 'hosting',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-23T00:00:00.000Z',
    body: `## Creating a Stay Listing
Any authenticated StayFinder user can create a property listing from Dashboard -> My Listings -> List a Stay. All new listings start in "pending" status until reviewed and approved by a StayFinder administrator.

## Accuracy and Pricing Rules
Hosts must list accurate nightly rates in whole PKR (between PKR 1,000 and PKR 1,000,000), truthful bedroom and guest counts, and only amenities genuinely available at the stay. Listings with fabricated claims or unverified badges are rejected.

## Editing and Archiving
Hosts can edit their own listings at any time. If a rejected listing is edited by its owner, it returns to "pending" status for re-review. Listings with upcoming confirmed bookings cannot be archived by the host.`,
  },
  {
    sourceId: 'guest-safety-and-trust',
    sourceTitle: 'Guest Safety, Privacy and Trust Standards',
    sourcePath: 'docs/knowledge/guest-safety-and-trust.md',
    category: 'safety',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-23T00:00:00.000Z',
    body: `## Demo Listings and Honest Disclosure
StayFinder includes 50 clearly labeled demo listings across Pakistan (including Lahore, Islamabad, Karachi, Hunza, Murree, Skardu, Swat, Multan, and Rawalpindi). StayFinder never fabricates reviews, star ratings, Superhost badges, or real-world verification seals.

## Account Security
StayFinder protects user sessions with httpOnly rotating refresh cookies and supports authenticated password changes from Dashboard -> Profile. Never share passwords, CNIC numbers, or personal phone numbers in AI assistant chats.`,
  },
  {
    sourceId: 'reviews-and-favorites-faq',
    sourceTitle: 'Reviews and Favorites Guide',
    sourcePath: 'docs/knowledge/reviews-and-favorites-faq.md',
    category: 'how_to',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-23T00:00:00.000Z',
    body: `## Review Eligibility
Only guests who have a completed stay—or a confirmed booking whose check-out date has passed—may submit a review for that listing. Each user may submit at most one review per listing (rated 1 to 5 stars). Hosts cannot review their own properties.

## Favorites Wishlist
Authenticated users can save approved stays to their personal Favorites list by clicking the heart icon on any listing card or detail page. Saved stays appear under Dashboard -> Favorites.`,
  },
  {
    sourceId: 'platform-faq',
    sourceTitle: 'StayFinder Platform and AI Assistants FAQ',
    sourcePath: 'docs/knowledge/platform-faq.md',
    category: 'faq',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-23T00:00:00.000Z',
    body: `## Searching and Interactive Maps
StayFinder lets visitors filter approved stays by city, property type, PKR price range, guests, bedrooms, amenities, dates, and map bounds. On desktop screens, the Stays page displays a split card list and MapLibre vector map powered by OpenFreeMap.

## AI Assistants and Free-Tier Quotas
StayFinder provides authenticated AI tools—Search Concierge, RAG Help Assistant, and Listing Writer—subject to daily per-user request quotas so the platform remains 100% free to operate. If daily AI quota is exhausted, deterministic database search remains fully available.`,
  },
  {
    sourceId: 'admin-moderation-sop',
    sourceTitle: 'Internal Admin Moderation SOP (Restricted)',
    sourcePath: 'docs/knowledge/admin-moderation-sop.md',
    category: 'admin',
    visibility: 'admin',
    allowedRoles: ['admin'],
    updatedAt: '2026-12-23T00:00:00.000Z',
    body: `## Admin Moderation Escalation Protocol
Internal Administrator Procedure: Before approving any pending listing flagged as high risk by the Moderation Assistant, administrators must inspect duplicate similarity scores, verify PKR pricing against city medians, and record a concise rejection reason whenever declining a listing. Every approval, rejection, and user block writes an immutable AuditLog entry. Escalation code: ADMIN-SOP-904.`,
  },
];

export function chunkKnowledgeDocuments(
  docs: readonly KnowledgeDocument[],
  embeddingModel: string,
  embeddingDimensions: number,
  chunkSize = 800,
  chunkOverlap = 120
): DeterministicChunk[] {
  const chunks: DeterministicChunk[] = [];

  for (const doc of docs) {
    const sections = doc.body.split(/\n(?=##\s+)/);
    let seq = 0;

    for (const rawSection of sections) {
      const trimmed = rawSection.trim();
      if (!trimmed) continue;

      const lines = trimmed.split('\n');
      let sectionHeading = doc.sourceTitle;
      let content = trimmed;

      if (lines[0]?.startsWith('## ')) {
        sectionHeading = lines[0].replace(/^##\s+/, '').trim();
        content = lines.slice(1).join('\n').trim();
      }

      const normalized = content.replace(/\s+/g, ' ').trim();
      if (!normalized) continue;

      if (normalized.length <= chunkSize) {
        const chunkId = `${doc.sourceId}#${String(seq).padStart(3, '0')}`;
        const contentHash = crypto
          .createHash('sha256')
          .update(`${normalized}|${embeddingModel}|${embeddingDimensions}`)
          .digest('hex');
        chunks.push({
          sourceId: doc.sourceId,
          chunkId,
          sequence: seq++,
          sourceTitle: doc.sourceTitle,
          sourcePath: doc.sourcePath,
          sectionHeading,
          category: doc.category,
          visibility: doc.visibility,
          allowedRoles: [...doc.allowedRoles],
          text: normalized,
          contentHash,
          sourceUpdatedAt: new Date(doc.updatedAt),
        });
      } else {
        let start = 0;
        while (start < normalized.length) {
          const end = Math.min(normalized.length, start + chunkSize);
          const slice = normalized.slice(start, end).trim();
          if (slice.length >= 60) {
            const chunkId = `${doc.sourceId}#${String(seq).padStart(3, '0')}`;
            const contentHash = crypto
              .createHash('sha256')
              .update(`${slice}|${embeddingModel}|${embeddingDimensions}`)
              .digest('hex');
            chunks.push({
              sourceId: doc.sourceId,
              chunkId,
              sequence: seq++,
              sourceTitle: doc.sourceTitle,
              sourcePath: doc.sourcePath,
              sectionHeading,
              category: doc.category,
              visibility: doc.visibility,
              allowedRoles: [...doc.allowedRoles],
              text: slice,
              contentHash,
              sourceUpdatedAt: new Date(doc.updatedAt),
            });
          }
          if (end >= normalized.length) break;
          start = end - chunkOverlap;
        }
      }
    }
  }

  return chunks;
}
