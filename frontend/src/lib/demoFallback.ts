// shortcut: demo preview fallback until BE T-08/T-13 merge on dev, remove once live
import { BadgeStatus } from "@/components/StatusBadge";
import { todayIsoVN } from "@/lib/format";

export interface LocationItem {
  id: string;
  name: string;
  kind?: "PICKUP_POINT" | "CAMPUS";
  addressNote?: string | null;
  mapsUrl?: string | null;
}

export interface TripMyReservation {
  id?: string;
  status: BadgeStatus;
  ticketCode: string;
  waitlistPosition?: number | null;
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
}

export interface MyTicketItem {
  id: string;
  ticketCode: string;
  status: BadgeStatus;
  waitlistPosition: number | null;
  tripInfo: {
    id: string;
    departureTime: string;
    origin: string;
    destination: string;
    addressNote?: string | null;
  };
  qrData: string;
  canCancel: boolean;
  cancelDeadline: string | null;
  entryType?: "BOOKED" | "WALK_IN";
}

export const DEMO_LOCATIONS: LocationItem[] = [
  {
    id: "loc-ktx-a",
    name: "KTX Khu A",
    kind: "PICKUP_POINT",
    addressNote: "Cổng chính đối diện nhà bảo vệ",
    mapsUrl: "https://maps.google.com/?q=KTX+Khu+A+DHQG+TP.HCM",
  },
  {
    id: "loc-thu-duc",
    name: "Ngã tư Thủ Đức",
    kind: "PICKUP_POINT",
    addressNote: "Trạm chờ xe buýt hướng Khu Công Nghệ Cao",
    mapsUrl: "https://maps.google.com/?q=Nga+tu+Thu+Duc,+TP.+Ho+Chi+Minh",
  },
  {
    id: "loc-vinhomes",
    name: "Vinhomes Grand Park",
    kind: "PICKUP_POINT",
    addressNote: "Sảnh S1.01 Rainbow",
    mapsUrl: "https://maps.google.com/?q=Vinhomes+Grand+Park,+Thu+Duc,+TP.+Ho+Chi+Minh",
  },
];

function demoIsoAt(hour: number, minute: number): string {
  const dateStr = todayIsoVN();
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${dateStr}T${hh}:${mm}:00+07:00`;
}

export function getDemoTrips(): TripItem[] {
  const campus: LocationItem = { id: "loc-fptu", name: "FPTU Campus", kind: "CAMPUS" };
  return [
    {
      id: "demo-trip-1",
      origin: DEMO_LOCATIONS[0],
      destination: campus,
      departureTime: demoIsoAt(7, 0),
      capacity: 30,
      confirmedCount: 29,
      availableSeats: 1,
      waitlistCount: 0,
      status: "OPEN",
      myReservation: null,
    },
    {
      id: "demo-trip-2",
      origin: DEMO_LOCATIONS[0],
      destination: campus,
      departureTime: demoIsoAt(7, 30),
      capacity: 30,
      confirmedCount: 30,
      availableSeats: 0,
      waitlistCount: 3,
      status: "OPEN",
      myReservation: null,
    },
    {
      id: "demo-trip-3",
      origin: DEMO_LOCATIONS[1],
      destination: campus,
      departureTime: demoIsoAt(8, 30),
      capacity: 30,
      confirmedCount: 18,
      availableSeats: 12,
      waitlistCount: 0,
      status: "OPEN",
      myReservation: {
        id: "demo-res-1",
        status: "CONFIRMED",
        ticketCode: "FBUS-8421",
      },
    },
  ];
}

export function getDemoTicketsActive(): MyTicketItem[] {
  return [
    {
      id: "demo-res-1",
      ticketCode: "FBUS-8421",
      status: "CONFIRMED",
      waitlistPosition: null,
      tripInfo: {
        id: "demo-trip-3",
        departureTime: demoIsoAt(20, 30),
        origin: "Ngã tư Thủ Đức",
        destination: "FPTU Campus",
        addressNote: "Trạm chờ xe buýt hướng Khu Công Nghệ Cao",
      },
      qrData: "FBUS-8421",
      canCancel: true,
      cancelDeadline: demoIsoAt(20, 0),
      entryType: "BOOKED",
    },
    {
      id: "demo-res-2",
      ticketCode: "FBUS-9104",
      status: "WAITLISTED",
      waitlistPosition: 2,
      tripInfo: {
        id: "demo-trip-2",
        departureTime: demoIsoAt(21, 30),
        origin: "KTX Khu A",
        destination: "FPTU Campus",
        addressNote: "Cổng chính đối diện nhà bảo vệ",
      },
      qrData: "FBUS-9104",
      canCancel: true,
      cancelDeadline: demoIsoAt(21, 0),
      entryType: "BOOKED",
    },
    {
      id: "demo-res-3",
      ticketCode: "FBUS-7210",
      status: "BOARDED",
      waitlistPosition: null,
      tripInfo: {
        id: "demo-trip-0",
        departureTime: demoIsoAt(6, 30),
        origin: "Vinhomes Grand Park",
        destination: "FPTU Campus",
        addressNote: "Sảnh S1.01 Rainbow",
      },
      qrData: "FBUS-7210",
      canCancel: false,
      cancelDeadline: null,
      entryType: "BOOKED",
    },
  ];
}

export function getDemoTicketsHistory(): MyTicketItem[] {
  return [
    {
      id: "demo-res-old-1",
      ticketCode: "FBUS-4410",
      status: "CANCELLED",
      waitlistPosition: null,
      tripInfo: {
        id: "demo-trip-old-1",
        departureTime: "2026-11-30T07:00:00+07:00",
        origin: "KTX Khu A",
        destination: "FPTU Campus",
      },
      qrData: "FBUS-4410",
      canCancel: false,
      cancelDeadline: null,
      entryType: "BOOKED",
    },
    {
      id: "demo-res-old-2",
      ticketCode: "FBUS-3198",
      status: "EXPIRED",
      waitlistPosition: 4,
      tripInfo: {
        id: "demo-trip-old-2",
        departureTime: "2026-11-29T13:00:00+07:00",
        origin: "Ngã tư Thủ Đức",
        destination: "FPTU Campus",
      },
      qrData: "FBUS-3198",
      canCancel: false,
      cancelDeadline: null,
      entryType: "BOOKED",
    },
  ];
}

export const DEMO_NOTIFICATIONS = [
  {
    id: "demo-notif-1",
    type: "PROMOTED",
    title: "Bạn đã được đôn lên Có chỗ!",
    message: "Vé FBUS-8421 chuyến 08:30 Ngã tư Thủ Đức → FPTU Campus đã được xác nhận.",
    isRead: false,
    createdAt: demoIsoAt(6, 45),
  },
  {
    id: "demo-notif-2",
    type: "REMINDER_30",
    title: "Nhắc giờ đón T-30 phút",
    message: "Chuẩn bị ra điểm đón KTX Khu A — Cổng chính đối diện nhà bảo vệ.",
    isRead: false,
    createdAt: demoIsoAt(6, 30),
  },
];
