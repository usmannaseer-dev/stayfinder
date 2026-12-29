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
    updatedAt: '2026-12-24T00:00:00.000Z',
    body: `## How Booking Requests Work
StayFinder operates as a request-to-book property marketplace in Pakistan with prices displayed in Pakistani Rupees (PKR). To book a property, open any approved listing detail page, choose your check-in and check-out dates plus guest count, optionally add a note for the host, and click "Submit Booking Request" (you must be signed in). StayFinder does not collect online payments, credit card details, or security deposits, and therefore has no online payment or online refund processing flow.

## Date Blocking and Host Confirmation
Only confirmed bookings block dates on a listing calendar. Submitting a booking request creates a pending request with status "requested". There is no guaranteed automatic confirmation timer—confirmation happens when the property host reviews and approves your request from their Host Dashboard. When the host confirms a request, StayFinder locks those dates inside an ACID database transaction and automatically declines competing overlapping requests for the same dates.

## Checking Status, Modifying Reservations and Booking Limits
You can check the live status of your bookings anytime by signing in and visiting Dashboard -> Bookings & Requests (statuses: requested, confirmed, declined, cancelled, or completed). StayFinder does not currently support editing dates or guest counts in-place on an existing booking; to modify a reservation before check-in, cancel the existing request or booking and submit a new booking request for your updated dates. Guests must select a check-in date today or later, stay between 1 and 90 consecutive nights, and stay within the listing's maximum guest capacity. Hosts cannot submit booking requests for their own properties.`,
  },
  {
    sourceId: 'cancellation-policy',
    sourceTitle: 'Cancellation, Declines and Refund Policy',
    sourcePath: 'docs/knowledge/cancellation-policy.md',
    category: 'policy',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-24T00:00:00.000Z',
    body: `## Guest Cancellations and Refunds
Guests may cancel a booking in "requested" or "confirmed" status from their User Dashboard under Bookings & Requests, provided the cancellation occurs before the check-in date. Cancelled confirmed stays immediately release those dates back to the listing calendar. Because StayFinder does not process online payments or hold deposits, no online refund is needed when cancelling a booking on StayFinder.

## What Happens When a Host Declines a Request
Hosts may decline any incoming "requested" booking and optionally include a note explaining the reason (for example, dates already committed or maintenance). Once declined or cancelled, a booking enters a terminal state and cannot be reopened. Declined requests never block dates and never charge you—you can immediately search and submit a new booking request for another available property.`,
  },
  {
    sourceId: 'property-rules-and-fees',
    sourceTitle: 'Property Amenities, House Rules, Check-In and Fees',
    sourcePath: 'docs/knowledge/property-rules-and-fees.md',
    category: 'policy',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-24T00:00:00.000Z',
    body: `## Nightly Pricing and Cleaning Fees
StayFinder displays each stay's nightly rate transparently in whole Pakistani Rupees (PKR), and the booking summary multiplies the nightly rate by your number of nights. StayFinder does not add platform service fees or separate online cleaning fees; if an individual host mentions optional housekeeping or cleaning arrangements, those appear in the property description or should be confirmed with the host in your booking note.

## Check-In, Check-Out, Pets and Parking
Standard check-in and check-out times are not fixed globally across StayFinder—check each property's description for host instructions or confirm arrival and departure times directly in your booking request note before check-in. Likewise, amenities such as Free Parking, High-speed Wi-Fi, Air Conditioning, Swimming Pool, and Pet Friendly status are listed explicitly on each property's detail page; if pet allowance is not explicitly listed as Pet Friendly on a stay, assume pets require host confirmation first.`,
  },
  {
    sourceId: 'hosting-guidelines',
    sourceTitle: 'Account Management, Hosting and Listing Guidelines',
    sourcePath: 'docs/knowledge/hosting-guidelines.md',
    category: 'hosting',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-24T00:00:00.000Z',
    body: `## Creating an Account and Becoming a Host
To create a StayFinder account, visit the Register page (/register) and sign up with your name, email address, and a password of at least 8 characters. There is no separate host application—every authenticated StayFinder user can immediately become a host and publish properties from Dashboard -> My Listings -> List a Stay (/dashboard/listings/new).

## Creating a Property Listing and Moderation
To create a property listing, sign in and go to Dashboard -> My Listings -> List a Stay. Enter the property title, description (or use the built-in AI Listing Writer), property type, whole PKR nightly rate (PKR 1,000 to PKR 1,000,000), city, address, map location pin, guest/bedroom/bathroom capacity, genuine amenities, and photos. All new listings start in "pending" status until reviewed and approved by a StayFinder administrator.

## Accuracy, Editing and Archiving
Hosts must list accurate nightly rates, truthful bedroom and guest counts, and only amenities genuinely available at the stay. Listings with fabricated claims or unverified badges are rejected. Hosts can edit their own listings at any time; editing a rejected listing returns it to "pending" status for re-review. Listings with upcoming confirmed bookings cannot be archived by the host.`,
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
    sourceTitle: 'StayFinder Platform, Support and AI Assistants FAQ',
    sourcePath: 'docs/knowledge/platform-faq.md',
    category: 'faq',
    visibility: 'public',
    allowedRoles: ['user', 'admin'],
    updatedAt: '2026-12-24T00:00:00.000Z',
    body: `## Searching and Interactive Maps
StayFinder lets visitors filter approved stays by city, property type, PKR price range, guests, bedrooms, amenities, dates, and map bounds. On desktop screens, the Stays page displays a split card list and MapLibre vector map powered by OpenFreeMap.

## Contacting StayFinder Support
For support inquiries, booking questions, hosting help, or safety reports, submit a message anytime on the Contact Us page (/contact) to receive an instant confirmation reference code. You can also browse common answers on the FAQ page (/faq), read about our platform on About Us (/about), review policies in the Help Center (/help), or ask the StayFinder AI Concierge directly. For stay-specific questions (such as arrival times or special requests), include a note for the property host when submitting your booking request.

## AI Assistants and Free-Tier Quotas
StayFinder provides grounded AI assistants—StayFinder AI Concierge, Search Concierge, RAG Help Assistant, and Listing Writer—powered by free-tier Gemini models with daily request quotas so the platform remains 100% free to operate. If daily AI quota is exhausted, deterministic database search and Help Center policies remain fully available.`,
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
