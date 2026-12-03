"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ClipboardList, Flag, History, MapPin, QrCode, Sparkles } from "lucide-react";
import { OpsNavItem, OpsShell } from "@/components/layout/OpsShell";
import { BoardingInputColumn } from "@/components/boarding/BoardingInputColumn";
import { BoardingStopStepper } from "@/components/boarding/BoardingStopStepper";
import { ConfirmedRosterPanel } from "@/components/boarding/ConfirmedRosterPanel";
import { DepartConfirmModal } from "@/components/boarding/DepartConfirmModal";
import { MobileDepartBar } from "@/components/boarding/MobileDepartBar";
import { ReconciliationBar } from "@/components/boarding/ReconciliationBar";
import { WaitlistPanel } from "@/components/boarding/WaitlistPanel";
import { playScanBeep } from "@/components/boarding/scanFeedbackAudio";
import { ApiError, apiFetch, AuthUser } from "@/lib/api";
import { formatDateTimeVN, formatTimeVN } from "@/lib/format";
import {
  createDemoRoster,
  DEMO_COORDINATOR_USER,
  isBackendOfflineError,
} from "@/lib/opsMockData";
import type {
  MobileTab,
  PassengerFilter,
  RosterPassenger,
  RosterResponse,
  ScanResultBanner,
} from "@/types/coordinator";

export default function BoardingPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const tripId = typeof params?.id === "string" ? params.id : "demo-trip-0700";

  const [user, setUser] = useState<AuthUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [roster, setRoster] = useState<RosterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [scanBanner, setScanBanner] = useState<ScanResultBanner | null>(null);
  const [manualIdentifier, setManualIdentifier] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [passengerFilter, setPassengerFilter] = useState<PassengerFilter>("ALL");
  const [stopFilterOrder, setStopFilterOrder] = useState<number | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>("CONFIRMED");
  const [departModalMode, setDepartModalMode] = useState<"cutoff" | "depart" | null>(null);
  const [cutoffDoneLocal, setCutoffDoneLocal] = useState(false);
  const [selectedStopFilter, setSelectedStopFilter] = useState<number>(1);
  const [walkInBoardingStop, setWalkInBoardingStop] = useState<number>(1);
  const [walkInAlightingStop, setWalkInAlightingStop] = useState<number>(2);
  const [walkInPaymentModal, setWalkInPaymentModal] = useState<{
    studentId: string;
    fullName: string;
    amountDue: number;
    paymentMessage: string;
  } | null>(null);

  const loadRoster = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<RosterResponse>(`/api/coordinator/trips/${tripId}/roster`);
      setRoster(res);
      const currStop = res.trip.currentBoardingStopOrder ?? 1;
      const lastStop =
        res.trip.stops && res.trip.stops.length > 0
          ? res.trip.stops[res.trip.stops.length - 1].stopOrder
          : 2;
      setSelectedStopFilter(currStop);
      setWalkInBoardingStop(currStop);
      setWalkInAlightingStop(lastStop);
      setDemoMode(false);
    } catch {
      setDemoMode(true);
      setRoster(createDemoRoster(tripId));
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    apiFetch<AuthUser>("/api/auth/me")
      .then((u) => {
        if (u.role !== "COORDINATOR") {
          router.replace(u.role === "ADMIN" ? "/admin" : "/trips");
          return;
        }
        setUser(u);
      })
      .catch((err) => {
        if (isBackendOfflineError(err)) {
          setDemoMode(true);
          setUser(DEMO_COORDINATOR_USER);
        } else {
          router.replace("/login");
        }
      });
  }, [router]);

  useEffect(() => {
    if (!user) return;
    loadRoster();
  }, [user, loadRoster]);

  const boardingWindowState = useMemo<"OPEN" | "TOO_EARLY" | "EXPIRED">(() => {
    if (!roster || roster.trip.status !== "OPEN") return "EXPIRED";
    const diffMins = (new Date(roster.trip.departureTime).getTime() - Date.now()) / 60000;
    if (diffMins < -60) return "EXPIRED";
    if (!roster.trip.boardingOpenedAt && diffMins > 15) return "TOO_EARLY";
    return "OPEN";
  }, [roster]);

  const isBoardingOpen = boardingWindowState === "OPEN";

  async function handleScanIdentifier(rawIdentifier: string) {
    const identifier = rawIdentifier.trim();
    if (!identifier || !roster || roster.trip.status !== "OPEN") return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        action: string;
        fullName?: string;
        name?: string;
        studentId?: string;
        ticketCode?: string;
        paymentMode?: string;
        amountDue?: number;
        paymentMessage?: string;
      }>(`/api/coordinator/trips/${tripId}/boarding/scan`, {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });
      if (res.action === "PAYMENT_REQUIRED") {
        setWalkInPaymentModal({
          studentId: res.studentId ?? identifier.toUpperCase(),
          fullName: res.fullName ?? res.name ?? `Sinh viên ${identifier}`,
          amountDue: res.amountDue ?? 7000,
          paymentMessage:
            res.paymentMessage ??
            "Vui lòng thu tiền mặt trực tiếp tại bến trước khi cho lên xe.",
        });
        return;
      }
      playScanBeep("success");
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(15);
      }
      const baseDetail = `${res.fullName ?? res.name ?? ""} (${res.studentId ?? identifier}) · ${res.ticketCode ?? identifier}`;
      setScanBanner({
        kind: "success",
        title:
          res.action === "WAITLIST_BOARDED"
            ? "✓ VỚT HÀNG CHỜ LÊN XE"
            : "✓ ĐÃ LÊN XE",
        detail: res.paymentMessage ? `${baseDetail} — ${res.paymentMessage}` : baseDetail,
      });
      setManualIdentifier("");
      await loadRoster();
    } catch (err) {
      if (demoMode) {
        const upper = identifier.toUpperCase();
        const foundConfirmed = roster.confirmed.find(
          (p) => p.ticketCode.toUpperCase() === upper || p.studentId.toUpperCase() === upper,
        );
        if (foundConfirmed) {
          if (foundConfirmed.status === "BOARDED") {
            playScanBeep("error");
            setScanBanner({
              kind: "error",
              title: "✕ Sinh viên đã lên xe",
              detail: `${foundConfirmed.fullName} (${foundConfirmed.studentId}) đã điểm danh trước đó.`,
            });
          } else if (foundConfirmed.status === "NO_SHOW") {
            playScanBeep("error");
            setScanBanner({
              kind: "error",
              title: "✕ Vé đang ở trạng thái NO_SHOW",
              detail: "Hãy bấm 'Hoàn tác No-show' trong danh sách nếu còn ghế trống.",
            });
          } else {
            playScanBeep("success");
            const nextConfirmed = roster.confirmed.map((p) =>
              p.id === foundConfirmed.id
                ? { ...p, status: "BOARDED" as const, boardedAt: new Date().toISOString() }
                : p,
            );
            setRoster({
              ...roster,
              confirmed: nextConfirmed,
              stats: { ...roster.stats, boardedCount: roster.stats.boardedCount + 1 },
            });
            setScanBanner({
              kind: "success",
              title: "✓ ĐÃ LÊN XE (BOARDED)",
              detail: `${foundConfirmed.fullName} (${foundConfirmed.studentId}) · Mã vé ${foundConfirmed.ticketCode}`,
            });
            setManualIdentifier("");
          }
        } else {
          const foundWait = roster.waitlist.find(
            (w) => w.ticketCode.toUpperCase() === upper || w.studentId.toUpperCase() === upper,
          );
          if (foundWait) {
            if (!isBoardingOpen) {
              playScanBeep("error");
              setScanBanner({
                kind: "error",
                title: "✕ Chưa tới giờ vớt chỗ",
                detail: "Hãy bật 'Mở Boarding (Demo)' trước khi vớt hàng chờ.",
              });
            } else if (roster.stats.availableSeats <= 0) {
              playScanBeep("error");
              setScanBanner({
                kind: "error",
                title: "✕ Xe đã đủ chỗ",
                detail: "Không còn ghế trống thực tế để vớt vé hàng chờ.",
              });
            } else {
              playScanBeep("success");
              const nextConfirmed: RosterPassenger[] = [
                {
                  id: foundWait.id,
                  studentId: foundWait.studentId,
                  fullName: foundWait.fullName,
                  ticketCode: foundWait.ticketCode,
                  status: "BOARDED",
                  entryType: "BOOKED",
                  boardedAt: new Date().toISOString(),
                },
                ...roster.confirmed,
              ];
              const nextWaitlist = roster.waitlist
                .filter((w) => w.id !== foundWait.id)
                .map((w, idx) => ({ ...w, position: idx + 1 }));
              setRoster({
                ...roster,
                confirmed: nextConfirmed,
                waitlist: nextWaitlist,
                stats: {
                  ...roster.stats,
                  boardedCount: roster.stats.boardedCount + 1,
                  confirmedCount: roster.stats.confirmedCount + 1,
                  waitlistCount: nextWaitlist.length,
                  availableSeats: Math.max(0, roster.stats.availableSeats - 1),
                },
              });
              setScanBanner({
                kind: "success",
                title: "✓ VỚT HÀNG CHỜ LÊN XE",
                detail: `${foundWait.fullName} (${foundWait.studentId}) · ${foundWait.ticketCode}`,
              });
              setManualIdentifier("");
            }
          } else if (/^[A-Z]{2}\d{6}$/.test(upper)) {
            await submitWalkIn(upper, false);
          } else {
            playScanBeep("error");
            setScanBanner({
              kind: "error",
              title: "✕ Không tìm thấy vé trên chuyến này",
              detail: `Mã '${upper}' không thuộc chuyến hiện tại hoặc thuộc chuyến khác.`,
            });
          }
        }
      } else if (err instanceof ApiError && err.status === 404 && /^[A-Z]{2}\d{6}$/i.test(identifier)) {
        await submitWalkIn(identifier.toUpperCase(), false);
      } else {
        playScanBeep("error");
        setScanBanner({
          kind: "error",
          title: "✕ Quét vé thất bại",
          detail: err instanceof Error ? err.message : "Vé không hợp lệ",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOpenDemoBoarding() {
    if (!roster || roster.trip.status !== "OPEN") return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/coordinator/trips/${tripId}/boarding/open-demo`, { method: "POST" });
      setScanBanner({
        kind: "success",
        title: "✓ Đã mở Boarding sớm (Demo)",
        detail: "Đã mở khóa nút No-show & cho phép vớt khách hàng chờ / Walk-in.",
      });
      await loadRoster();
    } catch (err) {
      if (demoMode) {
        setRoster({
          ...roster,
          trip: { ...roster.trip, boardingOpenedAt: new Date().toISOString() },
        });
        setScanBanner({
          kind: "success",
          title: "✓ Đã mở Boarding (Demo cục bộ)",
          detail: "ĐPV có thể tick No-show và vớt hàng chờ ngay bây giờ.",
        });
      } else {
        setScanBanner({
          kind: "error",
          title: "✕ Không thể mở Boarding",
          detail: err instanceof Error ? err.message : "Lỗi kết nối",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUndoNoShow(passenger: RosterPassenger) {
    if (!roster || roster.trip.status !== "OPEN") return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/coordinator/trips/${tripId}/boarding/undo-no-show`, {
        method: "POST",
        body: JSON.stringify({ reservationId: passenger.id }),
      });
      setScanBanner({
        kind: "success",
        title: "✓ Hoàn tác No-show thành công",
        detail: `${passenger.fullName} (${passenger.studentId}) chuyển sang BOARDED & gỡ 1 Strike.`,
      });
      await loadRoster();
    } catch (err) {
      if (demoMode) {
        if (roster.stats.availableSeats <= 0) {
          setScanBanner({
            kind: "error",
            title: "✕ Không thể hoàn tác",
            detail: "Ghế trống đã bị lấp bởi khách khác.",
          });
        } else {
          const nextConfirmed = roster.confirmed.map((p) =>
            p.id === passenger.id
              ? {
                  ...p,
                  status: "BOARDED" as const,
                  boardedAt: new Date().toISOString(),
                  noShowAt: null,
                }
              : p,
          );
          setRoster({
            ...roster,
            confirmed: nextConfirmed,
            stats: {
              ...roster.stats,
              confirmedCount: roster.stats.confirmedCount + 1,
              boardedCount: roster.stats.boardedCount + 1,
              noShowCount: Math.max(0, roster.stats.noShowCount - 1),
              availableSeats: Math.max(0, roster.stats.availableSeats - 1),
            },
          });
          setScanBanner({
            kind: "success",
            title: "✓ Hoàn tác No-show → BOARDED",
            detail: `${passenger.fullName} (${passenger.studentId}) đã được gỡ Strike.`,
          });
        }
      } else {
        setScanBanner({
          kind: "error",
          title: "✕ Lỗi hoàn tác No-show",
          detail: err instanceof Error ? err.message : "Không thể hoàn tác",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function submitWalkIn(mssv: string, confirmCashPaid: boolean) {
    if (!roster || roster.trip.status !== "OPEN") return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        action: string;
        fullName?: string;
        studentId?: string;
        ticketCode?: string;
        paymentMode?: string;
        amountDue?: number;
        paymentMessage?: string;
      }>(`/api/coordinator/trips/${tripId}/boarding/walk-in`, {
        method: "POST",
        body: JSON.stringify({
          studentId: mssv,
          boardingStopOrder: walkInBoardingStop,
          alightingStopOrder: walkInAlightingStop,
          confirmCashPaid,
        }),
      });

      if (res.action === "PAYMENT_REQUIRED") {
        setWalkInPaymentModal({
          studentId: res.studentId ?? mssv,
          fullName: res.fullName ?? `Sinh viên ${mssv}`,
          amountDue: res.amountDue ?? 7000,
          paymentMessage:
            res.paymentMessage ??
            "Vui lòng thu tiền mặt trực tiếp tại bến trước khi cho lên xe.",
        });
        return;
      }

      playScanBeep("success");
      setWalkInPaymentModal(null);
      setManualIdentifier("");
      const title =
        res.action === "BOARDED"
          ? "✓ ĐÃ CÓ CHỖ — KHÔNG THU TIỀN"
          : res.action === "WAITLIST_BOARDED"
            ? "✓ VỚT HÀNG CHỜ LÊN XE"
            : "✓ ĐÓN KHÁCH VÃNG LAI THÀNH CÔNG";
      const baseDetail = `${res.fullName ?? mssv} (${res.studentId ?? mssv})${res.ticketCode ? ` · ${res.ticketCode}` : ""}`;
      setScanBanner({
        kind: "success",
        title,
        detail: res.paymentMessage ? `${baseDetail} — ${res.paymentMessage}` : baseDetail,
      });
      await loadRoster();
    } catch (err) {
      if (demoMode) {
        if (roster.stats.availableSeats <= 0) {
          playScanBeep("error");
          setScanBanner({
            kind: "error",
            title: "✕ Xe đã đủ chỗ",
            detail: "Không còn ghế trống để đón khách vãng lai.",
          });
        } else {
          playScanBeep("success");
          const newEntry: RosterPassenger = {
            id: `walkin-${Date.now()}`,
            studentId: mssv,
            fullName: `Sinh viên ${mssv}`,
            ticketCode: `FBUS-${Math.floor(1000 + Math.random() * 9000)}`,
            status: "BOARDED",
            entryType: "WALK_IN",
            boardedAt: new Date().toISOString(),
          };
          setRoster({
            ...roster,
            confirmed: [newEntry, ...roster.confirmed],
            stats: {
              ...roster.stats,
              confirmedCount: roster.stats.confirmedCount + 1,
              boardedCount: roster.stats.boardedCount + 1,
              availableSeats: Math.max(0, roster.stats.availableSeats - 1),
            },
          });
          setWalkInPaymentModal(null);
          setManualIdentifier("");
          setScanBanner({
            kind: "success",
            title: "✓ Đón khách vãng lai thành công (Demo)",
            detail: `${mssv} · Mã vé ${newEntry.ticketCode}`,
          });
        }
      } else {
        playScanBeep("error");
        setWalkInPaymentModal(null);
        setScanBanner({
          kind: "error",
          title: "✕ Không thể đón khách vãng lai",
          detail: err instanceof Error ? err.message : "Không thể đón khách vãng lai",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDepartStop(stopOrder: number, stopName: string, unboardedCount: number) {
    if (!roster || roster.trip.status !== "OPEN") return;
    const ok = window.confirm(
      unboardedCount > 0
        ? `Xác nhận rời trạm ${stopName}? (${unboardedCount} khách chưa lên tại trạm này vẫn có thể quét mã ở các trạm kế tiếp; chỉ tính vắng mặt khi chốt vắng mặt hoặc kết thúc chuyến.)`
        : `Xác nhận xe rời trạm ${stopName} và chuyển sang trạm tiếp theo?`,
    );
    if (!ok) return;

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        tripStatus?: string;
        noShowCount?: number;
        nextStopOrder?: number;
      }>(`/api/coordinator/trips/${tripId}/depart-stop`, {
        method: "POST",
        body: JSON.stringify({ stopOrder }),
      });

      setStopFilterOrder(null);
      const isDeparted = res.tripStatus === "DEPARTED";
      setScanBanner({
        kind: "success",
        title: isDeparted
          ? "✓ Đã chốt trạm cuối & Kết thúc chuyến"
          : `✓ Xe đã rời trạm ${stopName}`,
        detail:
          isDeparted && (res.noShowCount ?? 0) > 0
            ? `Đã chuyển ${res.noShowCount} vé chưa lên xe sang Vắng mặt.`
            : isDeparted
              ? "Tất cả hành khách đã hoàn tất điểm danh."
              : "Sẵn sàng đón hành khách ở trạm kế tiếp.",
      });
      await loadRoster();
    } catch (err) {
      playScanBeep("error");
      setScanBanner({
        kind: "error",
        title: "✕ Chốt rời trạm thất bại",
        detail: err instanceof Error ? err.message : "Không thể chốt rời trạm",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCutoffTrip() {
    if (!roster || roster.trip.status !== "OPEN") return;
    setSubmitting(true);
    try {
      const currStop = roster.trip.currentBoardingStopOrder ?? 1;
      const res = await apiFetch<{ noShowCount: number; expiredCount: number }>(
        `/api/coordinator/trips/${tripId}/boarding/cutoff`,
        { method: "POST", body: JSON.stringify({ stopOrder: currStop }) },
      );
      setDepartModalMode(null);
      setCutoffDoneLocal(true);
      setScanBanner({
        kind: "success",
        title: "✓ Đã chốt vắng mặt (Đến giờ chạy)",
        detail: `Chuyển ${res.noShowCount} vé sang Vắng mặt và ${res.expiredCount} vé hàng chờ sang Hết hạn. Xe vẫn mở để đón thêm khách.`,
      });
      await loadRoster();
    } catch (err) {
      if (demoMode) {
        const nextConfirmed = roster.confirmed.map((p) =>
          p.status === "CONFIRMED"
            ? { ...p, status: "NO_SHOW" as const, noShowAt: new Date().toISOString() }
            : p,
        );
        const addedNoShows = nextConfirmed.filter((p) => p.status === "NO_SHOW").length;
        setRoster({
          ...roster,
          confirmed: nextConfirmed,
          waitlist: [],
          stats: {
            ...roster.stats,
            noShowCount: addedNoShows,
            waitlistCount: 0,
            availableSeats: Math.max(0, roster.trip.capacity - roster.stats.boardedCount),
          },
        });
        setDepartModalMode(null);
        setCutoffDoneLocal(true);
        setScanBanner({
          kind: "success",
          title: "✓ Đã chốt vắng mặt (Đến giờ chạy · Demo)",
          detail: "Ghế trống đã được giải phóng — bạn có thể đón thêm khách trước khi rời bến.",
        });
      } else {
        setScanBanner({
          kind: "error",
          title: "✕ Chốt vắng mặt thất bại",
          detail: err instanceof Error ? err.message : "Không thể chốt vắng mặt",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDepartTrip() {
    if (!roster || roster.trip.status !== "OPEN") return;
    setSubmitting(true);
    try {
      const currStop = roster.trip.currentBoardingStopOrder ?? 1;
      const res = await apiFetch<{
        tripStatus: string;
        departedStopOrder: number;
        nextStopOrder: number;
        totalStops: number;
        noShowCount: number;
        expiredCount: number;
      }>(`/api/coordinator/trips/${tripId}/depart-stop`, {
        method: "POST",
        body: JSON.stringify({ stopOrder: currStop }),
      });
      setDepartModalMode(null);
      if (res.tripStatus === "OPEN") {
        setCutoffDoneLocal(false);
        setScanBanner({
          kind: "success",
          title: `✓ Đã rời trạm ${res.departedStopOrder} — Chuyển sang trạm ${res.nextStopOrder}`,
          detail: `Chuyển ${res.noShowCount} vé chưa lên sang NO_SHOW. Xe đang tiếp tục hành trình tới trạm ${res.nextStopOrder}.`,
        });
      } else {
        setScanBanner({
          kind: "success",
          title: "✓ Đã chốt Xe rời bến (DEPARTED)",
          detail: "Đã khóa toàn bộ thao tác Boarding cho chuyến này.",
        });
      }
      await loadRoster();
    } catch (err) {
      if (demoMode) {
        const nextConfirmed = roster.confirmed.map((p) =>
          p.status === "CONFIRMED"
            ? { ...p, status: "NO_SHOW" as const, noShowAt: new Date().toISOString() }
            : p,
        );
        const addedNoShows = nextConfirmed.filter((p) => p.status === "NO_SHOW").length;
        setRoster({
          ...roster,
          trip: { ...roster.trip, status: "DEPARTED" },
          confirmed: nextConfirmed,
          waitlist: [],
          stats: {
            ...roster.stats,
            noShowCount: addedNoShows,
            waitlistCount: 0,
            availableSeats: Math.max(0, roster.trip.capacity - roster.stats.boardedCount),
          },
        });
        setDepartModalMode(null);
        setScanBanner({
          kind: "success",
          title: "✓ Chuyến xe đã xuất bến (DEPARTED · Demo)",
          detail: "Đã chốt sổ điểm danh và xử lý No-show / Expired tự động.",
        });
      } else {
        setScanBanner({
          kind: "error",
          title: "✕ Chốt xuất bến thất bại",
          detail: err instanceof Error ? err.message : "Không thể xuất bến",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  const isDeparted = roster ? roster.trip.status !== "OPEN" : false;

  const stopConfirmed = useMemo(() => {
    if (!roster) return [];
    return roster.confirmed.filter(
      (p) =>
        (p.boardingStopOrder ?? 1) <= selectedStopFilter &&
        (p.alightingStopOrder ?? 99) > selectedStopFilter,
    );
  }, [roster, selectedStopFilter]);

  const filteredConfirmed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stopConfirmed.filter((p) => {
      if (passengerFilter !== "ALL" && p.status !== passengerFilter) return false;
      if (!q) return true;
      return (
        p.studentId.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.ticketCode.toLowerCase().includes(q)
      );
    });
  }, [stopConfirmed, searchQuery, passengerFilter]);

  const filteredWaitlist = useMemo(() => {
    if (!roster) return [];
    return roster.waitlist.filter(
      (w) =>
        (w.boardingStopOrder ?? 1) <= selectedStopFilter &&
        (w.alightingStopOrder ?? 99) > selectedStopFilter,
    );
  }, [roster, selectedStopFilter]);

  if (!user || loading || !roster) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 text-sm text-slate-500">
        Đang tải màn hình Điểm danh Boarding...
      </main>
    );
  }

  const navItems: OpsNavItem[] = [
    { key: "trips", label: "Quản lý chuyến", icon: ClipboardList, href: "/coordinator" },
    {
      key: "live-map",
      label: "Bản đồ Live Fleet",
      icon: MapPin,
      href: "/coordinator?view=live-map",
    },
    {
      key: "boarding",
      label: "Điểm danh",
      icon: QrCode,
      active: true,
      href: "/coordinator?view=boarding",
    },
    { key: "history", label: "Lịch sử vận hành", icon: History, href: "/coordinator?view=history" },
  ];

  const cutoffDone = cutoffDoneLocal || roster.stats.noShowCount > 0;
  const stopBoardedCount = roster.confirmed.filter(
    (p) =>
      p.status === "BOARDED" &&
      (p.boardingStopOrder ?? 1) <= selectedStopFilter &&
      (p.alightingStopOrder ?? 99) > selectedStopFilter,
  ).length;
  const stopPendingCount = roster.confirmed.filter(
    (p) =>
      p.status === "CONFIRMED" &&
      (p.boardingStopOrder ?? 1) <= selectedStopFilter &&
      (p.alightingStopOrder ?? 99) > selectedStopFilter,
  ).length;
  const stopOccupiedSeats = stopBoardedCount + stopPendingCount;
  const stopAvailableSeats = Math.max(0, roster.trip.capacity - stopOccupiedSeats);
  const pendingCount = stopPendingCount;
  const boardedPct = Math.min(
    100,
    Math.round((stopBoardedCount / Math.max(1, roster.trip.capacity)) * 100),
  );
  const pendingPct = Math.min(
    100 - boardedPct,
    Math.round((pendingCount / Math.max(1, roster.trip.capacity)) * 100),
  );

  return (
    <OpsShell
      user={user}
      roleLabel="CAMPUS TRANSIT"
      navItems={navItems}
      breadcrumb={[
        "F-BUS Transit",
        "Điểm danh Boarding",
        `${formatTimeVN(roster.trip.departureTime)} ${roster.trip.origin}`,
      ]}
      title={`${formatTimeVN(roster.trip.departureTime)} · ${roster.trip.origin} → ${roster.trip.destination}`}
      statusWidget={
        <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#EA580C]">
            <QrCode className="h-3.5 w-3.5" />
            <span>
              {isDeparted
                ? "Đã xuất bến"
                : isBoardingOpen
                  ? "Đang mở điểm danh"
                  : "Chờ mở điểm danh"}
            </span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-600">
            {formatDateTimeVN(roster.trip.departureTime)}
          </p>
        </div>
      }
    >
      <div className="space-y-4 pb-24 lg:pb-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={isDeparted ? "/coordinator?view=history" : "/coordinator?view=boarding"}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-[#EA580C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>
              {isDeparted ? "Quay lại lịch sử vận hành" : "Quay lại danh sách điểm danh"}
            </span>
          </Link>

          {!isDeparted && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleOpenDemoBoarding}
                disabled={submitting || isBoardingOpen}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-60 ${
                  isBoardingOpen
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
                <span>
                  {isBoardingOpen
                    ? roster.trip.boardingOpenedAt
                      ? `Đã mở ${formatTimeVN(roster.trip.boardingOpenedAt)}`
                      : "Đã mở Boarding"
                    : "Mở Boarding (Demo)"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDepartModalMode("cutoff")}
                disabled={submitting || cutoffDone}
                className={`hidden items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-60 lg:inline-flex ${
                  cutoffDone
                    ? "border border-amber-200 bg-amber-50 text-amber-800"
                    : "bg-[#EA580C] text-white shadow-sm hover:bg-[#DC5F14]"
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>{cutoffDone ? "Đã chốt vắng mặt" : "Chốt vắng mặt"}</span>
              </button>

              <button
                type="button"
                onClick={() => setDepartModalMode("depart")}
                disabled={submitting}
                className="hidden items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white shadow-md transition hover:bg-slate-800 disabled:opacity-50 lg:inline-flex"
              >
                <Flag className="h-3.5 w-3.5 text-[#EA580C]" />
                <span>Xác nhận rời bến</span>
              </button>
            </div>
          )}
        </div>
        {demoMode && (
          <div className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-4 py-2 text-xs text-amber-800">
            <span className="font-medium">
              Chế độ mô phỏng Frontend (Backend 8080 chưa bật) — mọi thao tác quét QR, No-show, vớt
              Waitlist &amp; Walk-in hoạt động cục bộ.
            </span>
            <div className="flex flex-wrap items-center gap-3 font-bold">
              <Link href="/coordinator" className="text-[#0F172A] underline-offset-2 hover:underline">
                ← Về /coordinator
              </Link>
              <Link href="/admin" className="text-[#F37021] underline-offset-2 hover:underline">
                Xem /admin →
              </Link>
            </div>
          </div>
        )}

        {!isDeparted && !isBoardingOpen && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
            {boardingWindowState === "TOO_EARLY"
              ? `Chưa tới khung giờ điểm danh. Hệ thống tự động mở quét QR lúc ${formatTimeVN(
                  new Date(new Date(roster.trip.departureTime).getTime() - 15 * 60000).toISOString(),
                )} (trước giờ chạy 15 phút).`
              : "Chuyến này đã quá thời gian điểm danh (quá 60 phút sau giờ khởi hành). Mọi thao tác quét QR / chốt trạm đã được khóa."}
          </div>
        )}

        {roster.trip.stops && roster.trip.stops.length > 0 && (
          <BoardingStopStepper
            stops={roster.trip.stops}
            currentStopOrder={roster.trip.currentBoardingStopOrder ?? 1}
            selectedStopFilter={stopFilterOrder}
            onSelectStopFilter={setStopFilterOrder}
            passengers={roster.confirmed}
            isDeparted={isDeparted || !isBoardingOpen}
            submitting={submitting}
            onDepartStop={handleDepartStop}
            onOpenDepartTrip={() => setDepartModalMode("depart")}
          />
        )}

        <ReconciliationBar
          roster={roster}
          isBoardingOpen={isBoardingOpen}
          isDeparted={isDeparted}
          boardedCount={stopBoardedCount}
          pendingCount={stopPendingCount}
          availableSeats={stopAvailableSeats}
          boardedPct={boardedPct}
          pendingPct={pendingPct}
        />

        {roster.trip.stops && roster.trip.stops.length > 0 && (
          <div className="liquid-glass rounded-2xl p-3.5">
            <div className="mb-2">
              <span className="text-xs font-bold text-[#191c1e]">
                Danh sách hành khách theo trạm đón (
                <span className="text-[#F37021]">
                  {isDeparted
                    ? "Đã xuất bến tới trạm cuối"
                    : `Trạm hiện tại: Trạm ${roster.trip.currentBoardingStopOrder ?? 1}`}
                </span>
                )
              </span>
            </div>
            <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1">
              {roster.trip.stops.map((stop, idx) => {
                const isFinalStop = idx === (roster.trip.stops?.length ?? 0) - 1;
                const isCurrent =
                  !isDeparted &&
                  !isFinalStop &&
                  (roster.trip.currentBoardingStopOrder ?? 1) === stop.stopOrder;
                const isSelected = isDeparted
                  ? isFinalStop
                  : !isFinalStop && selectedStopFilter === stop.stopOrder;
                return (
                  <button
                    key={stop.stopOrder}
                    type="button"
                    disabled={isFinalStop}
                    onClick={() => {
                      if (!isFinalStop) setSelectedStopFilter(stop.stopOrder);
                    }}
                    className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-2 text-left text-xs transition ${
                      isFinalStop
                        ? "cursor-default border-slate-200/80 bg-slate-50/80 text-[#565E74]"
                        : isSelected
                          ? "border-[#F37021] bg-orange-50 text-[#0F172A]"
                          : "border-white/80 bg-white/70 text-[#565E74] hover:bg-white"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        isCurrent
                          ? "bg-[#F37021] text-white"
                          : isFinalStop
                            ? "bg-slate-300 text-slate-700"
                            : "bg-slate-200 text-[#0F172A]"
                      }`}
                    >
                      {stop.stopOrder}
                    </span>
                    <div className="flex items-center gap-1.5 font-bold text-[#191c1e]">
                      <span>{stop.locationName}</span>
                      <span className="font-mono text-[11px] text-[#565E74]">
                        {formatTimeVN(stop.scheduledTime)}
                      </span>
                      {isCurrent && (
                        <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-[#F37021]">
                          Đang dừng
                        </span>
                      )}
                      {isFinalStop && (
                        <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          Điểm đến cuối
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {!isDeparted && (
            <BoardingInputColumn
              canScan={!isDeparted && isBoardingOpen}
              submitting={submitting}
              availableSeats={stopAvailableSeats}
              confirmedCountTotal={stopConfirmed.length}
              waitlistCountTotal={filteredWaitlist.length}
              scanBanner={scanBanner}
              manualIdentifier={manualIdentifier}
              onManualIdentifierChange={setManualIdentifier}
              stops={roster.trip.stops}
              walkInBoardingStop={walkInBoardingStop}
              walkInAlightingStop={walkInAlightingStop}
              onWalkInBoardingStopChange={setWalkInBoardingStop}
              onWalkInAlightingStopChange={setWalkInAlightingStop}
              mobileTab={mobileTab}
              onMobileTabChange={setMobileTab}
              onScanIdentifier={handleScanIdentifier}
            />
          )}

          <div className={`space-y-4 ${isDeparted ? "lg:col-span-12" : "lg:col-span-7"}`}>
            <ConfirmedRosterPanel
              mobileTab={mobileTab}
              totalConfirmed={stopConfirmed.length}
              filteredConfirmed={filteredConfirmed}
              waitlist={filteredWaitlist}
              availableSeats={stopAvailableSeats}
              isBoardingOpen={isBoardingOpen}
              isDeparted={isDeparted}
              submitting={submitting}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              passengerFilter={passengerFilter}
              onFilterChange={setPassengerFilter}
              onScanIdentifier={handleScanIdentifier}
            />

            <WaitlistPanel
              mobileTab={mobileTab}
              waitlist={filteredWaitlist}
              availableSeats={stopAvailableSeats}
              isBoardingOpen={isBoardingOpen}
              isDeparted={isDeparted}
              submitting={submitting}
              onScanIdentifier={handleScanIdentifier}
            />
          </div>
        </div>
      </div>

      <MobileDepartBar
        visible={!isDeparted}
        cutoffDone={cutoffDone}
        boardedPct={boardedPct}
        boardedCount={stopBoardedCount}
        capacity={roster.trip.capacity}
        availableSeats={stopAvailableSeats}
        submitting={submitting}
        onOpenCutoffModal={() => setDepartModalMode("cutoff")}
        onOpenDepartModal={() => setDepartModalMode("depart")}
      />

      <DepartConfirmModal
        mode={departModalMode}
        roster={roster}
        pendingCount={pendingCount}
        submitting={submitting}
        onClose={() => setDepartModalMode(null)}
        onConfirm={departModalMode === "cutoff" ? handleCutoffTrip : handleDepartTrip}
      />

      {walkInPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-200 bg-white p-6 shadow-2xl">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">
              Thu tiền mặt trực tiếp tại bến
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Sinh viên <strong>{walkInPaymentModal.fullName}</strong> (
              <span className="font-mono font-bold text-[#0F172A]">
                {walkInPaymentModal.studentId}
              </span>
              )
            </p>
            <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-900">
              <p className="font-bold">
                Số tiền cần thu: {walkInPaymentModal.amountDue.toLocaleString("vi-VN")}đ
              </p>
              <p className="mt-1 opacity-90">{walkInPaymentModal.paymentMessage}</p>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setWalkInPaymentModal(null)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitWalkIn(walkInPaymentModal.studentId, true)}
                className="rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-bold text-white hover:bg-[#DC5F14] disabled:opacity-50"
              >
                {submitting ? "Đang xác nhận..." : "Đã thu tiền & Cho lên xe"}
              </button>
            </div>
          </div>
        </div>
      )}

      {scanBanner?.kind === "error" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl">
            <h2 className="font-display text-lg font-bold text-rose-700">
              {scanBanner.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#0F172A]">
              {scanBanner.detail}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setScanBanner(null)}
                className="rounded-xl bg-[#0F172A] px-5 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </OpsShell>
  );
}
