/**
 * Shared API DTOs and envelope types consumed by both apps/api and apps/web.
 */
import type {
  AiAgentType,
  Amenity,
  BookingStatus,
  ListingStatus,
  ListingType,
  UserRole,
} from '../constants/index.js';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiResponse<T> {
  data: T;
  requestId: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
  requestId: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    requestId: string;
  };
}

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar: string | null;
  isBlocked: boolean;
  createdAt: string;
}

export interface ListingImageDto {
  url: string;
  alt: string;
  storageProvider: 'local' | 'cloudinary';
  publicId?: string;
  isPrimary: boolean;
}

export interface ListingCardDto {
  id: string;
  slug: string;
  title: string;
  type: ListingType;
  pricePerNight: number;
  currency: 'PKR';
  city: string;
  neighborhood: string;
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
  coverImage: ListingImageDto;
  guests: number;
  bedrooms: number;
  bathrooms: number;
  status: ListingStatus;
  ratingAvg: number;
  ratingCount: number;
  isSeed: boolean;
  amenities: Amenity[];
}

export interface ListingDetailDto extends Omit<ListingCardDto, 'coverImage'> {
  description: string;
  address: string;
  images: ListingImageDto[];
  rejectionReason?: string;
  owner: {
    id: string;
    name: string;
    avatar: string | null;
    memberSince: string;
  };
  bookedRanges: Array<{
    checkIn: string;
    checkOut: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface BookingDto {
  id: string;
  listing: {
    id: string;
    slug: string;
    title: string;
    city: string;
    coverImageUrl: string;
    pricePerNight: number;
  };
  guest: {
    id: string;
    name: string;
    email?: string;
  };
  host: {
    id: string;
    name: string;
  };
  checkIn: string;
  checkOut: string;
  nights: number;
  guestCount: number;
  pricePerNightSnapshot: number;
  total: number;
  currency: 'PKR';
  status: BookingStatus;
  guestNote: string;
  hostDecisionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewDto {
  id: string;
  listingId: string;
  user: {
    id: string;
    name: string;
    avatar: string | null;
  };
  rating: number;
  comment: string;
  createdAt: string;
}

export interface AuditLogDto {
  id: string;
  actor: {
    id: string;
    name: string;
    role: UserRole;
  };
  action: string;
  targetType: string;
  targetId: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AiToolCallTraceDto {
  name: string;
  durationMs: number;
  resultCount: number;
  status: 'ok' | 'denied' | 'error';
}

export interface AiTraceDto {
  runId: string;
  provider: string;
  model: string;
  stepCount: number;
  toolsCalled: AiToolCallTraceDto[];
  totalLatencyMs: number;
  tokenEstimate: { input: number; output: number } | null;
  degradedMode: boolean;
}

export interface AiCitationDto {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  sectionHeading: string;
  excerpt: string;
  score: number;
}

export interface AiQuotaSnapshotDto {
  usedToday: number;
  dailyLimit: number;
  remainingToday: number;
  resetsAtUtc: string;
  activeProvider: string;
  activeModel: string;
}

export type AiConciergeIntent =
  | 'property_search'
  | 'property_info'
  | 'booking_account'
  | 'faq_help'
  | 'hybrid';

export interface AiChatResponseDto {
  sessionId: string;
  runId: string;
  agent: 'concierge' | 'search_concierge' | 'help_assistant';
  intent?: AiConciergeIntent;
  answer: string;
  listings?: ListingCardDto[];
  citations?: AiCitationDto[];
  insufficientEvidence?: boolean;
  requiresAuthPrompt?: boolean;
  trace: AiTraceDto;
  quota: AiQuotaSnapshotDto;
}

export interface AiChatMessageDto {
  role: 'user' | 'assistant';
  content: string;
  citations?: Array<{
    chunkId: string;
    sourceTitle: string;
    sectionHeading: string;
  }>;
  listings?: ListingCardDto[];
  createdAt: string;
}

export interface AiSessionSummaryDto {
  id: string;
  agent: 'concierge' | 'search_concierge' | 'help_assistant';
  title: string;
  messageCount: number;
  updatedAt: string;
}

export interface AiSessionDetailDto extends AiSessionSummaryDto {
  messages: AiChatMessageDto[];
}

export interface AiRagDiagnosticsDto {
  knowledgeChunkCount: number;
  publicChunkCount: number;
  adminChunkCount: number;
  approvedListingsCount: number;
  embeddedListingsCount: number;
  embeddingProvider: string;
  embeddingModel: string;
  embeddingDimensions: number;
  llmProvider: string;
  llmModel: string;
  atlasVectorSearchEnabled: boolean;
  vectorIndexes: Array<{
    collection: string;
    name: string;
    status: string;
    queryable: boolean;
  }>;
  runsLast24h: {
    total: number;
    byAgent: Record<string, number>;
    byProvider: Record<string, number>;
    degradedCount: number;
  };
}

export interface AiListingDraftResponseDto {
  runId: string;
  draft: {
    title: string;
    description: string;
    summaryBullets: string[];
  };
  auditWarnings: string[];
  trace: AiTraceDto;
  quota: AiQuotaSnapshotDto;
}

export interface AiModerationResponseDto {
  runId: string;
  listingId: string;
  recommendation: {
    riskLevel: 'low' | 'medium' | 'high';
    suggestedAction: 'approve_candidate' | 'manual_review' | 'reject_candidate';
    reasons: string[];
    heuristicFlags: string[];
    duplicateSuspects: Array<{
      listingId: string;
      title: string;
      city: string;
      similarity: number;
    }>;
  };
  requiresHumanApproval: true;
  trace: AiTraceDto;
  quota: AiQuotaSnapshotDto;
}

export interface AiUsageResponseDto {
  quota: AiQuotaSnapshotDto;
  recentRuns: Array<{
    id: string;
    agent: AiAgentType;
    provider: string;
    model: string;
    toolNames: string[];
    stepCount: number;
    latencyMs: number;
    outcome: string;
    degradedMode: boolean;
    createdAt: string;
  }>;
  globalSummary?: {
    totalRunsToday: number;
    byProvider: Record<string, number>;
    errorCountToday: number;
  };
}
