import type { AuthUser, CachedPassInfo } from "@/lib/api";

export type BadgeStatus =
  | "CONFIRMED"
  | "WAITLISTED"
  | "PENDING_PAYMENT"
  | "BOARDED"
  | "COMPLETED"
  | "BOARDING"
  | "IN_TRANSIT"
  | "CANCELLED"
  | "NO_SHOW"
  | "EXPIRED"
  | "OPEN"
  | "DEPARTED"
  | "PAID"
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export interface LocationItem {
  id: string;
  name: string;
  kind?: "PICKUP_POINT" | "CAMPUS" | "METRO_STATION";
  addressNote?: string | null;
  mapsUrl?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export interface RouteCoordinate {
  lat: number;
  lng: number;
}

export interface RoutingLegItem {
  mode: "FBUS" | "METRO" | "WALK" | string;
  serviceType: string;
  routeCode: string;
  routeName: string;
  tripId: string | null;
  vehicleCode: string | null;
  vehicleCapacity: number | null;
  fromLocationId: string | null;
  fromName: string;
  toLocationId: string | null;
  toName: string;
  boardingStopOrder: number | null;
  alightingStopOrder: number | null;
  stopCount: number;
  distanceKm: number;
  durationMins: number;
  fuelCostVnd: number;
  ticketCostVnd: number;
  bookableInApp: boolean;
  departureTime: string | null;
  path: RouteCoordinate[];
  fullRoutePath?: RouteCoordinate[] | null;
  fullRouteStops?: RouteStopPoint[] | null;
}

export interface RouteStopPoint {
  locationId: string;
  name: string;
  stopOrder: number;
  lat: number;
  lng: number;
}

export interface RoutingOptionItem {
  strategy: "FASTEST" | "LOWEST_COST" | "BALANCED_MULTIMODAL" | string;
  label: string;
  badge: string;
  tradeoffSummary: string;
  totalDistanceKm: number;
  totalEtaMins: number;
  totalStops: number;
  totalFuelCostPerPassengerVnd: number;
  totalTicketCostVnd: number;
  includesMetro: boolean;
  legs: RoutingLegItem[];
}

export interface RoutingSuggestResponse {
  outOfServiceArea: boolean;
  message: string;
  originLabel: string;
  destinationLabel: string;
  userHasActivePass: boolean;
  options: RoutingOptionItem[];
  nearestOriginNote?: string | null;
  nearestDestNote?: string | null;
}

export interface LiveFleetStopItem {
  stopOrder: number;
  locationId: string;
  name: string;
  kind: string;
  lat: number | null;
  lng: number | null;
  distanceFromStartKm: number;
}

export interface LiveFleetTripItem {
  tripId: string;
  routeCode: string;
  routeName: string;
  serviceType: string;
  vehicleCode: string;
  capacity: number;
  avgSpeedKmh: number;
  fuelCostPerKm: number;
  lat: number | null;
  lng: number | null;
  speedKmh: number | null;
  fuelLevelPct: number | null;
  currentStopOrder: number | null;
  headingDeg: number | null;
  hasLiveTelemetry: boolean;
  trafficJam: boolean;
  lowFuel: boolean;
  departureTime: string;
  telemetryUpdatedAt: string | null;
  stops: LiveFleetStopItem[];
}

export interface RouteSummaryItem {
  id: string;
  code: string;
  name: string;
  mode: string;
  serviceType: string;
  totalDistanceKm: number;
  baseFareVnd: number;
  headwayMins: number;
  stopNames: string[];
}

export interface VehicleSummaryItem {
  id: string;
  vehicleCode: string;
  licensePlate: string | null;
  capacity: number;
  avgSpeedKmh: number;
  fuelCostPerKm: number;
  fuelLevelPct: number;
}

export interface TripMyReservation {
  id?: string;
  status: BadgeStatus;
  ticketCode: string;
  waitlistPosition?: number | null;
  paymentExpiresAt?: string | null;
}

export interface TripStopScheduleItem {
  stopOrder: number;
  locationId: string;
  name: string;
  estimatedOffsetMins: number;
  departureTime: string;
}

export interface TripItem {
  id: string;
  origin: LocationItem;
  destination: LocationItem;
  departureTime: string;
  capacity: number;
  confirmedCount: number;
  availableSeats: number;
  waitlistCount: number;
  status: BadgeStatus;
  myReservation: TripMyReservation | null;
  tripPhase?: BadgeStatus | string;
  currentBoardingStopOrder?: number;
  stops?: TripStopScheduleItem[];
  backup?: boolean;
  parentTripId?: string | null;
}

export interface TripBrief {
  id: string;
  departureTime: string;
  origin: string;
  destination: string;
  addressNote?: string | null;
  vehicleCode?: string | null;
  licensePlate?: string | null;
  tripPhase?: BadgeStatus | string | null;
  currentBoardingStopOrder?: number | null;
  routeDepartureTime?: string | null;
}

export interface MyTicketItem {
  id: string;
  ticketCode: string;
  status: BadgeStatus;
  waitlistPosition: number | null;
  tripInfo: TripBrief;
  qrData: string;
  canCancel: boolean;
  cancelDeadline: string | null;
  entryType?: "BOOKED" | "WALK_IN";
  bookingType?: "PASS" | "SINGLE_TRIP" | string;
  paidAmount?: number;
  paymentExpiresAt?: string | null;
  boardingStopOrder?: number;
  alightingStopOrder?: number;
  boardingLocationName?: string | null;
  alightingLocationName?: string | null;
}

export interface BookedReservationResult {
  id: string;
  ticketCode: string;
  status: BadgeStatus;
  waitlistPosition: number | null;
  tripInfo?: TripBrief;
  qrData: string;
}

export interface CancelReservationResponse {
  message: string;
  status: string;
  strikeApplied: boolean;
  promotedTicketCode: string | null;
}

export type PassPlan = "WEEKLY" | "MONTHLY";

export type PassMeResponse = CachedPassInfo;

export interface WalletMeResponse {
  walletBalance: number;
}

export interface CheckoutResponse {
  orderCode: number;
  amount: number;
  checkoutUrl: string;
  qrCode: string;
  mockMode: boolean;
}

export interface PassStatusResponse {
  orderCode: number;
  status: "PENDING" | "PAID" | "CANCELLED" | string;
  validUntil: string | null;
}

export type CheckoutPurpose = "pass" | "ticket";

export interface CheckoutSessionRecord {
  orderCode: number;
  purpose: CheckoutPurpose;
  amount: number;
  checkoutUrl: string;
  qrCode: string;
  mockMode: boolean;
  plan?: PassPlan;
  reservationId?: string;
  ticketCode?: string;
  routeLabel?: string;
  departureTime?: string;
  paymentExpiresAt?: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type?: string;
  title: string;
  message: string;
  isRead?: boolean;
  read?: boolean;
  emailSent?: boolean;
  createdAt?: string;
  tripId?: string | null;
}

export interface NotificationPageResponse {
  items: NotificationItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AppealItem {
  id: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  adminNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export function isUserLocked(user: Pick<AuthUser, "lockedUntil">): boolean {
  return Boolean(user.lockedUntil && new Date(user.lockedUntil) > new Date());
}

/**
 * Backend resets `strike_count = 0` when setting `locked_until` on the 3rd strike,
 * so locked users should consistently display 3/3 strikes across all student surfaces.
 */
export function getEffectiveStrikes(
  user: Pick<AuthUser, "strikeCount" | "lockedUntil">,
): number {
  return isUserLocked(user) ? 3 : Math.min(3, Math.max(0, user.strikeCount));
}
