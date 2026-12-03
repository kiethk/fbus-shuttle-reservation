export interface LocationItem {
  id: string;
  name: string;
  kind: "PICKUP_POINT" | "CAMPUS" | "METRO_STATION";
  addressNote?: string | null;
  mapsUrl?: string | null;
  active: boolean;
}

export type CoordinatorView = "manage" | "live-map" | "history";
export type StatusFilter = "ALL" | "OPEN" | "BOARDING" | "DEPARTED" | "CANCELLED";
export type HistoryStatusFilter = "ALL" | "DEPARTED" | "CANCELLED";

export interface CoordinatorTrip {
  id: string;
  origin: {
    id: string;
    name: string;
    addressNote?: string | null;
    mapsUrl?: string | null;
  };
  destination: {
    id: string;
    name: string;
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
  vehicleCode?: string;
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

export interface RosterPassenger {
  id: string;
  studentId: string;
  fullName: string;
  ticketCode: string;
  status: "CONFIRMED" | "BOARDED" | "NO_SHOW";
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
