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
import {
  WalkInPaymentModal,
  type WalkInPaymentPrompt,
} from "@/components/boarding/WalkInPaymentModal";
import { playScanBeep } from "@/components/boarding/scanFeedbackAudio";
import { apiFetch, AuthUser } from "@/lib/api";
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
  const [walkInPrompt, setWalkInPrompt] = useState<WalkInPaymentPrompt | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [passengerFilter, setPassengerFilter] = useState<PassengerFilter>("ALL");
  const [stopFilterOrder, setStopFilterOrder] = useState<number | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>("CONFIRMED");
  const [departModalOpen, setDepartModalOpen] = useState(false);

  const loadRoster = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<RosterResponse>(`/api/coordinator/trips/${tripId}/roster`);
      setRoster(res);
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
        walletBalance?: number | null;
        amountDue?: number | null;
      }>(`/api/coordinator/trips/${tripId}/boarding/scan`, {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });

      if (res.action === "PAYMENT_REQUIRED") {
        setWalkInPrompt({
          studentId: res.studentId ?? identifier.toUpperCase(),
          fullName: res.fullName ?? res.name ?? identifier.toUpperCase(),
          walletBalance: res.walletBalance ?? 0,
          amountDue: res.amountDue ?? 7000,
        });
        setManualIdentifier("");
        return;
      }

      playScanBeep("success");
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(15);
      }
      const actionTitle =
        res.action === "WAITLIST_BOARDED"
          ? "✓ Đã vớt hàng chờ lên xe"
          : res.action === "WALK_IN_PASS"
            ? "✓ Lên xe trực tiếp (Thẻ F-BUS · 0₫)"
            : res.action === "WALK_IN_WALLET"
              ? "✓ Lên xe trực tiếp (Đã trừ Ví F-BUS 7.000₫)"
              : "✓ Đã xác nhận lên xe";
      setScanBanner({
        kind: "success",
        title: actionTitle,
        detail: `${res.fullName ?? res.name ?? ""} (${res.studentId ?? identifier}) | ${res.ticketCode ?? identifier}`,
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
          } else {
            playScanBeep("error");
            setScanBanner({
              kind: "error",
              title: "✕ Không tìm thấy vé trên chuyến này",
              detail: `Mã '${upper}' không thuộc chuyến hiện tại hoặc thuộc chuyến khác.`,
            });
          }
        }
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

  async function handleNoShow(passenger: RosterPassenger) {
    if (!roster || roster.trip.status !== "OPEN") return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/coordinator/trips/${tripId}/boarding/no-show`, {
        method: "POST",
        body: JSON.stringify({ reservationId: passenger.id }),
      });
      setScanBanner({
        kind: "success",
        title: "Đã chốt NO_SHOW (+1 Strike)",
        detail: `${passenger.fullName} (${passenger.studentId}) — giải phóng 1 ghế trống thực tế.`,
      });
      await loadRoster();
    } catch (err) {
      if (demoMode) {
        const nextConfirmed = roster.confirmed.map((p) =>
          p.id === passenger.id
            ? { ...p, status: "NO_SHOW" as const, noShowAt: new Date().toISOString() }
            : p,
        );
        setRoster({
          ...roster,
          confirmed: nextConfirmed,
          stats: {
            ...roster.stats,
            confirmedCount: Math.max(0, roster.stats.confirmedCount - 1),
            noShowCount: roster.stats.noShowCount + 1,
            availableSeats: roster.stats.availableSeats + 1,
          },
        });
        setScanBanner({
          kind: "success",
          title: "Đã chốt NO_SHOW (+1 Strike · Demo)",
          detail: `${passenger.fullName} (${passenger.studentId}) — giải phóng 1 ghế trống.`,
        });
      } else {
        setScanBanner({
          kind: "error",
          title: "✕ Lỗi đánh dấu No-show",
          detail: err instanceof Error ? err.message : "Không thể đánh dấu No-show",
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

  async function handleDepartStop(stopOrder: number, stopName: string, unboardedCount: number) {
    if (!roster || roster.trip.status !== "OPEN") return;
    const ok = window.confirm(
      unboardedCount > 0
        ? `Xác nhận rời trạm ${stopName}? (${unboardedCount} khách chưa lên tại trạm này vẫn có thể quét mã ở các trạm kế tiếp; chỉ tính vắng mặt khi chuyến kết thúc.)`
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
      playScanBeep("success");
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

  async function handleDepartTrip() {
    if (!roster || roster.trip.status !== "OPEN") return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/coordinator/trips/${tripId}/depart`, { method: "POST" });
      setDepartModalOpen(false);
      setScanBanner({
        kind: "success",
        title: "✓ Đã chốt Xe xuất bến (DEPARTED)",
        detail: "Các vé CONFIRMED còn sót chuyển NO_SHOW (+1 Strike), hàng chờ chuyển EXPIRED.",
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
        setDepartModalOpen(false);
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

  const displayedPassengers = useMemo(() => {
    if (!roster) return [];
    const q = searchQuery.trim().toLowerCase();
    return roster.confirmed
      .filter((p) => {
        if (isDeparted) {
          if (p.status !== "BOARDED" && p.status !== "NO_SHOW") return false;
          if (passengerFilter !== "ALL" && p.status !== passengerFilter) return false;
        } else {
          // Live boarding: show ONLY students who boarded + pending walk-in QR payments
          if (p.status !== "BOARDED" && p.status !== "PENDING_PAYMENT") return false;
        }
        if (stopFilterOrder !== null && (p.boardingStopOrder ?? 1) !== stopFilterOrder) return false;
        if (!q) return true;
        return (
          p.studentId.toLowerCase().includes(q) ||
          p.fullName.toLowerCase().includes(q) ||
          p.ticketCode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Pin PENDING_PAYMENT at top so coordinator never loses an open QR
        if (a.status === "PENDING_PAYMENT" && b.status !== "PENDING_PAYMENT") return -1;
        if (b.status === "PENDING_PAYMENT" && a.status !== "PENDING_PAYMENT") return 1;
        // Newest boarded student at the very top
        const ta = a.boardedAt ? new Date(a.boardedAt).getTime() : 0;
        const tb = b.boardedAt ? new Date(b.boardedAt).getTime() : 0;
        return tb - ta;
      });
  }, [roster, isDeparted, searchQuery, passengerFilter, stopFilterOrder]);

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

  const pendingCount = Math.max(0, roster.stats.confirmedCount - roster.stats.boardedCount);
  const boardedPct = Math.min(
    100,
    Math.round((roster.stats.boardedCount / Math.max(1, roster.trip.capacity)) * 100),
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
        <div>
          <Link
            href={isDeparted ? "/coordinator?view=history" : "/coordinator?view=boarding"}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-[#EA580C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>
              {isDeparted ? "Quay lại lịch sử vận hành" : "Quay lại danh sách điểm danh"}
            </span>
          </Link>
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
            onOpenDepartTrip={() => setDepartModalOpen(true)}
          />
        )}

        <ReconciliationBar
          roster={roster}
          isBoardingOpen={isBoardingOpen}
          isDeparted={isDeparted}
          pendingCount={pendingCount}
          boardedPct={boardedPct}
          pendingPct={pendingPct}
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {!isDeparted && (
            <BoardingInputColumn
              canScan={!isDeparted && isBoardingOpen}
              submitting={submitting}
              availableSeats={roster.stats.availableSeats}
              scanBanner={scanBanner}
              manualIdentifier={manualIdentifier}
              onManualIdentifierChange={setManualIdentifier}
              onScanIdentifier={handleScanIdentifier}
            />
          )}

          <div className={`space-y-4 ${isDeparted ? "lg:col-span-12" : "lg:col-span-7"}`}>
            <ConfirmedRosterPanel
              totalShown={displayedPassengers.length}
              filteredPassengers={displayedPassengers}
              isBoardingOpen={isBoardingOpen}
              isDeparted={isDeparted}
              submitting={submitting}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              passengerFilter={passengerFilter}
              onFilterChange={setPassengerFilter}
              onReopenPayment={(studentId) => void handleScanIdentifier(studentId)}
            />
          </div>
        </div>
      </div>

      <MobileDepartBar
        visible={!isDeparted && isBoardingOpen}
        boardedPct={boardedPct}
        boardedCount={roster.stats.boardedCount}
        capacity={roster.trip.capacity}
        availableSeats={roster.stats.availableSeats}
        submitting={submitting}
        onOpenDepartModal={() => setDepartModalOpen(true)}
      />

      <DepartConfirmModal
        open={departModalOpen}
        roster={roster}
        pendingCount={pendingCount}
        submitting={submitting}
        onClose={() => setDepartModalOpen(false)}
        onConfirm={handleDepartTrip}
      />

      <WalkInPaymentModal
        tripId={tripId}
        prompt={walkInPrompt}
        currentStopOrder={roster.trip.currentBoardingStopOrder ?? 1}
        onClose={() => {
          setWalkInPrompt(null);
          void loadRoster();
        }}
        onPaidCash={(ticketCode, fullName, studentId, amount) => {
          setWalkInPrompt(null);
          playScanBeep("success");
          setScanBanner({
            kind: "success",
            title: `✓ Đã thu tiền mặt ${amount.toLocaleString("vi-VN")}₫ & Cho lên xe`,
            detail: `${fullName} (${studentId}) | ${ticketCode}`,
          });
          void loadRoster();
        }}
        onPaidQr={(ticketCode) => {
          setWalkInPrompt(null);
          void handleScanIdentifier(ticketCode);
        }}
      />
    </OpsShell>
  );
}
