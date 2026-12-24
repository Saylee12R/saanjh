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
  ticketsCostStatus: CostAvailability;
  unknownTicketSitesCount: number;
  isEstimateOnly: boolean;
  assumptions: string[];
  updatedAt: string;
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
