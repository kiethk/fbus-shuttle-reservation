export interface LocationItem {
  id: string;
  name: string;
  kind: "PICKUP_POINT" | "CAMPUS" | "METRO_STATION";
  addressNote?: string | null;
  mapsUrl?: string | null;
  active: boolean;
}

export interface CoordinatorCatalogRoute {
  id: string;
  code: string;
  name: string;
  originId: string | null;
  destinationId: string | null;
  originName: string;
  destinationName: string;
  stopCount: number;
  durationMins?: number;
}

export interface CoordinatorCatalogVehicle {
  id: string;
  vehicleCode: string;
  licensePlate: string;
  capacity: number;
}

export interface CoordinatorCatalogResponse {
  routes: CoordinatorCatalogRoute[];
  vehicles: CoordinatorCatalogVehicle[];
  assignedVehicleIds: string[];
  assignedVehicles?: CoordinatorCatalogVehicle[];
}

export type CoordinatorView = "manage" | "boarding" | "live-map" | "history";
export type StatusFilter = "ALL" | "OPEN" | "BOARDING" | "DEPARTED" | "CANCELLED";
export type HistoryStatusFilter = "ALL" | "DEPARTED" | "CANCELLED";
export type CoordinatorDirectionFilter = "ALL" | "TO_CAMPUS" | "FROM_CAMPUS";
export type CoordinatorScopeFilter = "MINE" | "ALL";

export interface CoordinatorTrip {
  id: string;
  origin: {
    id: string;
    name: string;
    kind?: "PICKUP_POINT" | "CAMPUS" | "METRO_STATION";
    addressNote?: string | null;
    mapsUrl?: string | null;
  };
  destination: {
    id: string;
    name: string;
    kind?: "PICKUP_POINT" | "CAMPUS" | "METRO_STATION";
  };
  departureTime: string;
  estimatedArrivalTime?: string | null;
  capacity: number;
  confirmedCount: number;
  boardedCount?: number;
  availableSeats: number;
  waitlistCount: number;
  status: "OPEN" | "DEPARTED" | "CANCELLED";
  boardingOpenedAt?: string | null;
  routeId?: string | null;
  routeCode?: string | null;
  routeName?: string | null;
  routeDurationMins?: number;
  vehicleId?: string | null;
  vehicleCode?: string | null;
  licensePlate?: string | null;
  currentBoardingStopOrder?: number;
  backup?: boolean;
  parentTripId?: string | null;
}

export interface CoordinatorKpis {
  totalTrips: number;
  confirmedSum: number;
  capacitySum: number;
  waitlistSum: number;
  departedCount: number;
  openCount: number;
  boardingCount: number;
  cancelledCount: number;
}

export interface RosterStopItem {
  stopOrder: number;
  locationId: string;
  name: string;
  estimatedOffsetMins: number;
}

export interface RosterPassenger {
  id: string;
  studentId: string;
  fullName: string;
  ticketCode: string;
  status: "CONFIRMED" | "BOARDED" | "NO_SHOW" | "PENDING_PAYMENT";
  entryType?: "BOOKED" | "WALK_IN";
  boardedAt?: string | null;
  noShowAt?: string | null;
  boardingStopOrder?: number;
  alightingStopOrder?: number;
  boardingStopName?: string | null;
  alightingStopName?: string | null;
}

export interface WaitlistPassenger {
  id: string;
  studentId: string;
  fullName: string;
  ticketCode: string;
  status: "WAITLISTED";
  position: number;
  boardingStopOrder?: number;
  alightingStopOrder?: number;
  boardingStopName?: string | null;
  alightingStopName?: string | null;
}

export interface RosterStopItem {
  stopOrder: number;
  locationName: string;
  scheduledTime: string;
}

export interface RosterResponse {
  trip: {
    id: string;
    departureTime: string;
    origin: string;
    destination: string;
    capacity: number;
    status: "OPEN" | "DEPARTED" | "CANCELLED";
    boardingOpenedAt: string | null;
    backup?: boolean;
    vehicleCode?: string | null;
    licensePlate?: string | null;
    currentBoardingStopOrder?: number;
    stops?: RosterStopItem[];
  };
  stats: {
    confirmedCount: number;
    boardedCount: number;
    noShowCount: number;
    waitlistCount: number;
    availableSeats: number;
  };
  confirmed: RosterPassenger[];
  waitlist: WaitlistPassenger[];
}

export type PassengerFilter = "ALL" | "CONFIRMED" | "BOARDED" | "NO_SHOW";
export type MobileTab = "CONFIRMED" | "WAITLIST";

export interface ScanResultBanner {
  kind: "success" | "error";
  title: string;
  detail: string;
}
