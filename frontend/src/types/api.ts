export type HeritageCategory =
  | "TEMPLE"
  | "FORT"
  | "PALACE"
  | "MONASTERY"
  | "MUSEUM"
  | "MOSQUE"
  | "CHURCH"
  | "MONUMENT"
  | "ART"
  | "DANCE"
  | "MUSIC"
  | "FESTIVAL"
  | "CRAFT"
  | "TRADITION";

export type CostAvailability = "KNOWN" | "ESTIMATED" | "UNAVAILABLE";

export type BudgetTier = "BUDGET" | "MID" | "COMFORT";

export type UserRole = "USER" | "CONTRIBUTOR" | "MODERATOR" | "ADMIN";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ValidationErrorDetail {
  field: string;
  message: string;
  value?: unknown;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  meta?: PaginationMeta;
  errors?: ValidationErrorDetail[];
  timestamp: string;
}

export interface CategoryDto {
  id: string;
  code: HeritageCategory;
  slug: string;
  name: string;
  description: string;
  icon: string | null;
  displayOrder: number;
  itemCount?: number;
}

export type ContentStatus = "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "ARCHIVED";

export interface HeritageItemDto {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  description: string;
  category: HeritageCategory;
  categories?: CategoryDto[];
  city: string | null;
  region: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  historicalEra: string | null;
  timings: string | null;
  avgVisitMins: number;
  bestSeason: string | null;
  entryFeeStatus: CostAvailability;
  entryFeeIndian: number | null;
  entryFeeForeign: number | null;
  entryFeeNotes: string | null;
  highlights: string[];
  tags: string[];
  imageUrls: string[];
  isUnesco: boolean;
  status?: ContentStatus;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserDto {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: UserRole;
  preferredBudgetTier: BudgetTier;
  isVerified: boolean;
  isActive?: boolean;
}

export interface BookmarkDto {
  id: string;
  heritageItemId: string;
  createdAt: string;
  heritageItem?: HeritageItemDto;
}

export interface TripStopDto {
  id: string;
  heritageItemId: string | null;
  customTitle: string | null;
  latitude: number | null;
  longitude: number | null;
  orderIndex: number;
  plannedDurationMins: number;
  travelFromPrevMins: number | null;
  distanceFromPrevKm: number | null;
  notes: string | null;
  heritageItem?: HeritageItemDto | null;
}

export interface TripDayDto {
  id: string;
  dayNumber: number;
  title: string | null;
  summary: string | null;
  stops: TripStopDto[];
}

export interface BudgetAlternativeDto {
  label: string;
  projectedTotalInr: number;
  savingsInr: number;
}

export interface BudgetEstimateDto {
  transportInr: number;
  accommodationInr: number;
  foodInr: number;
  ticketsInr: number;
  localTransitInr: number;
  miscInr: number;
  totalInr: number;
  perPersonInr: number;
  utilizationPct: number | null;
  isOverBudget?: boolean;
  ticketsCostStatus: CostAvailability;
  unknownTicketSitesCount: number;
  isEstimateOnly: boolean;
  assumptions: string[];
  alternatives?: BudgetAlternativeDto[];
  updatedAt?: string;
}

export interface TripDto {
  id: string;
  title: string;
  originCity: string | null;
  destinationRegion: string;
  startDate: string | null;
  daysCount: number;
  travelersCount: number;
  budgetCapInr: number | null;
  budgetTier: BudgetTier;
  notes: string | null;
  days?: TripDayDto[];
  budgetEstimate?: BudgetEstimateDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface HeritageFilterMetadataDto {
  states: string[];
  categories: Array<{
    category: HeritageCategory;
    count: number;
  }>;
  unescoCount: number;
  totalPublished: number;
}

export interface NearbyHeritageItemDto extends HeritageItemDto {
  distanceKm: number;
}

export interface RouteLegDto {
  fromIndex: number;
  toIndex: number;
  distanceKm: number;
  durationMins: number;
}

export interface GeoRouteResponseDto {
  profile: "driving-car" | "foot-walking";
  totalDistanceKm: number;
  totalDurationMins: number;
  legs: RouteLegDto[];
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
  isApproximate: boolean;
  provider: "openrouteservice" | "haversine_fallback";
  cached: boolean;
  notice?: string;
}

export interface AiPlanStopDto {
  heritageItemId?: string | null;
  customTitle: string;
  plannedDurationMins: number;
  notes?: string | null;
}

export interface AiPlanDayDto {
  dayNumber: number;
  title: string;
  summary?: string | null;
  stops: AiPlanStopDto[];
}

export interface AiGroundedPlanSiteDto {
  id: string;
  slug: string;
  title: string;
  region: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  entryFeeStatus: CostAvailability;
  entryFeeIndian: number | null;
  isUnesco: boolean;
  category: HeritageCategory;
}

export interface AiStructuredPlanDto {
  title: string;
  originCity?: string | null;
  destinationRegion: string;
  daysCount: number;
  travelersCount: number;
  budgetCapInr?: number | null;
  budgetTier: BudgetTier;
  days: AiPlanDayDto[];
  disclaimers: string[];
  heritageSites: Record<string, AiGroundedPlanSiteDto>;
  budgetEstimate: BudgetEstimateDto;
}

export interface AiChatResponseDto {
  conversationId: string | null;
  messageId: string | null;
  replyText: string;
  plan: AiStructuredPlanDto | null;
  persisted: boolean;
}

export interface AiConversationMessageDto {
  id: string;
  role: "USER" | "ASSISTANT" | "TOOL";
  content: string;
  structuredPlan?: AiStructuredPlanDto | null;
  createdAt: string;
}

export interface AiConversationSummaryDto {
  id: string;
  title: string;
  tripId: string | null;
  updatedAt: string;
}

export interface AiConversationDetailDto extends AiConversationSummaryDto {
  messages: AiConversationMessageDto[];
}
