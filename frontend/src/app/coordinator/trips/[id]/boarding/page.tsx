"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Flag,
  History,
  QrCode,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  UserX,
  Undo2,
  Users,
} from "lucide-react";
import { OpsNavItem, OpsShell } from "@/components/OpsShell";
import { QrScannerBox } from "@/components/QrScannerBox";
import { apiFetch, AuthUser } from "@/lib/api";
import { formatDateTimeVN, formatTimeVN } from "@/lib/format";
import {
  createDemoRoster,
  DEMO_COORDINATOR_USER,
  isBackendOfflineError,
  RosterPassenger,
  RosterResponse,
  WaitlistPassenger,
} from "@/lib/opsMockData";

type PassengerFilter = "ALL" | "CONFIRMED" | "BOARDED" | "NO_SHOW";
type MobileTab = "CONFIRMED" | "WAITLIST" | "WALKIN";

interface ScanResultBanner {
  kind: "success" | "error";
  title: string;
  detail: string;
}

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
  const [walkInStudentId, setWalkInStudentId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [passengerFilter, setPassengerFilter] = useState<PassengerFilter>("ALL");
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

  const isBoardingOpen = useMemo(() => {
    if (!roster) return false;
    if (roster.trip.status !== "OPEN") return false;
    if (roster.trip.boardingOpenedAt) return true;
    const diffMs = new Date(roster.trip.departureTime).getTime() - Date.now();
    return diffMs <= 15 * 60 * 1000;
  }, [roster]);

  const recomputeStats = useCallback(
    (confirmed: RosterPassenger[], waitlist: WaitlistPassenger[], capacity: number) => {
      const boardedCount = confirmed.filter((p) => p.status === "BOARDED").length;
      const pendingConfirmed = confirmed.filter((p) => p.status === "CONFIRMED").length;
      const noShowCount = confirmed.filter((p) => p.status === "NO_SHOW").length;
      // Match spec formula when real data; keep realistic capacity delta in demo mode
      const occupied = boardedCount + pendingConfirmed;
      const availableSeats = Math.max(0, capacity - occupied);
      return {
        confirmedCount: occupied,
        boardedCount,
        noShowCount,
        waitlistCount: waitlist.length,
        availableSeats,
      };
    },
    [],
  );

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
      }>(`/api/coordinator/trips/${tripId}/boarding/scan`, {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });
      setScanBanner({
        kind: "success",
        title:
          res.action === "WAITLIST_BOARDED"
            ? "✓ VỚT HÀNG CHỜ LÊN XE"
            : "✓ ĐÃ LÊN XE (BOARDED)",
        detail: `${res.fullName ?? res.name ?? ""} (${res.studentId ?? identifier}) · ${res.ticketCode ?? identifier}`,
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
            setScanBanner({
              kind: "error",
              title: "✕ Sinh viên đã lên xe",
              detail: `${foundConfirmed.fullName} (${foundConfirmed.studentId}) đã điểm danh trước đó.`,
            });
          } else if (foundConfirmed.status === "NO_SHOW") {
            setScanBanner({
              kind: "error",
              title: "✕ Vé đang ở trạng thái NO_SHOW",
              detail: "Hãy bấm 'Hoàn tác No-show' trong danh sách nếu còn ghế trống.",
            });
          } else {
            const nextConfirmed = roster.confirmed.map((p) =>
              p.id === foundConfirmed.id
                ? { ...p, status: "BOARDED" as const, boardedAt: new Date().toISOString() }
                : p,
            );
            setRoster({
              ...roster,
              confirmed: nextConfirmed,
              stats: {
                ...roster.stats,
                boardedCount: roster.stats.boardedCount + 1,
              },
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
              setScanBanner({
                kind: "error",
                title: "✕ Chưa tới giờ vớt chỗ",
                detail: "Hãy bật 'Mở Boarding (Demo)' trước khi vớt hàng chờ.",
              });
            } else if (roster.stats.availableSeats <= 0) {
              setScanBanner({
                kind: "error",
                title: "✕ Xe đã đủ chỗ",
                detail: "Không còn ghế trống thực tế để vớt vé hàng chờ.",
              });
            } else {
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
            setScanBanner({
              kind: "error",
              title: "✕ Không tìm thấy vé trên chuyến này",
              detail: `Mã '${upper}' không thuộc chuyến hiện tại hoặc thuộc chuyến khác.`,
            });
          }
        }
      } else {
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
      await apiFetch(`/api/coordinator/trips/${tripId}/boarding/open-demo`, {
        method: "POST",
      });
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

  async function handleWalkIn(e: React.FormEvent) {
    e.preventDefault();
    if (!roster || roster.trip.status !== "OPEN") return;
    const mssv = walkInStudentId.trim().toUpperCase();
    if (!/^[A-Z]{2}\d{6}$/.test(mssv)) {
      setScanBanner({
        kind: "error",
        title: "✕ MSSV không hợp lệ",
        detail: "MSSV phải gồm 2 chữ + 6 số (vd: SE180200).",
      });
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch(`/api/coordinator/trips/${tripId}/boarding/walk-in`, {
        method: "POST",
        body: JSON.stringify({ studentId: mssv }),
      });
      setWalkInStudentId("");
      setScanBanner({
        kind: "success",
        title: "✓ Đón khách Walk-in thành công",
        detail: `Sinh viên ${mssv} đã lên xe (WALK_IN).`,
      });
      await loadRoster();
    } catch (err) {
      if (demoMode) {
        if (roster.stats.availableSeats <= 0) {
          setScanBanner({
            kind: "error",
            title: "✕ Xe đã đủ chỗ",
            detail: "Không còn ghế trống để đón Walk-in.",
          });
        } else {
          const newEntry: RosterPassenger = {
            id: `walkin-${Date.now()}`,
            studentId: mssv,
            fullName: `Sinh viên ${mssv}`,
            ticketCode: `FBUS-${Math.floor(1000 + Math.random() * 9000)}`,
            status: "BOARDED",
            entryType: "WALK_IN",
            boardedAt: new Date().toISOString(),
          };
          const nextConfirmed = [newEntry, ...roster.confirmed];
          setRoster({
            ...roster,
            confirmed: nextConfirmed,
            stats: {
              ...roster.stats,
              confirmedCount: roster.stats.confirmedCount + 1,
              boardedCount: roster.stats.boardedCount + 1,
              availableSeats: Math.max(0, roster.stats.availableSeats - 1),
            },
          });
          setWalkInStudentId("");
          setScanBanner({
            kind: "success",
            title: "✓ Đón khách Walk-in thành công (Demo)",
            detail: `${mssv} · Mã vé ${newEntry.ticketCode} · BOARDED`,
          });
        }
      } else {
        setScanBanner({
          kind: "error",
          title: "✕ Không thể đón Walk-in",
          detail: err instanceof Error ? err.message : "Thẻ tháng không hợp lệ hoặc trùng giờ",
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

  const filteredConfirmed = useMemo(() => {
    if (!roster) return [];
    const q = searchQuery.trim().toLowerCase();
    return roster.confirmed.filter((p) => {
      if (passengerFilter !== "ALL" && p.status !== passengerFilter) return false;
      if (!q) return true;
      return (
        p.studentId.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.ticketCode.toLowerCase().includes(q)
      );
    });
  }, [roster, searchQuery, passengerFilter]);

  if (!user || loading || !roster) {
    return (
      <main className="fbus-ambient-bg flex min-h-screen items-center justify-center p-6 text-sm text-[#565E74]">
        Đang tải màn hình Điểm danh Boarding...
      </main>
    );
  }

  const navItems: OpsNavItem[] = [
    {
      key: "trips",
      label: "Quản lý chuyến",
      icon: ClipboardList,
      href: "/coordinator",
    },
    {
      key: "boarding",
      label: "Điểm danh Boarding",
      icon: QrCode,
      active: true,
      href: `/coordinator/trips/${tripId}/boarding`,
    },
    {
      key: "history",
      label: "Lịch sử vận hành",
      icon: History,
      href: "/coordinator",
    },
  ];

  const isDeparted = roster.trip.status !== "OPEN";
  const pendingCount = Math.max(
    0,
    roster.stats.confirmedCount - roster.stats.boardedCount,
  );
  const boardedPct = Math.min(
    100,
    Math.round((roster.stats.boardedCount / Math.max(1, roster.trip.capacity)) * 100),
  );
  const pendingPct = Math.min(
    100 - boardedPct,
    Math.round((pendingCount / Math.max(1, roster.trip.capacity)) * 100),
  );

  // Use recomputeStats ref only if needed later (avoid lint unused warning)
  void recomputeStats;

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
        <div className="liquid-glass-subtle rounded-xl border border-orange-200/70 bg-orange-50/40 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F37021]">
            <QrCode className="h-3.5 w-3.5" />
            <span>{isBoardingOpen ? "Đang mở Boarding" : "Chưa tới giờ Boarding"}</span>
          </div>
          <p className="mt-1 text-[11px] text-[#565E74]">
            {formatDateTimeVN(roster.trip.departureTime)}
          </p>
        </div>
      }
      headerActions={
        <div className="flex w-full flex-wrap items-center justify-between gap-2 md:w-auto md:justify-start">
          <Link
            href="/coordinator"
            className="liquid-glass inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[#0F172A] hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay lại</span>
          </Link>

          {!isDeparted && (
            <>
              <button
                type="button"
                onClick={handleOpenDemoBoarding}
                disabled={submitting || isBoardingOpen}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-60 ${
                  isBoardingOpen
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "liquid-glass text-[#0F172A] hover:bg-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F37021]" />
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
                onClick={() => setDepartModalOpen(true)}
                disabled={submitting}
                className="hidden items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white shadow-md transition hover:bg-slate-800 disabled:opacity-50 lg:inline-flex"
              >
                <Flag className="h-3.5 w-3.5 text-[#F37021]" />
                <span>Xe đã xuất bến (DEPARTED)</span>
              </button>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-5 pb-24 lg:pb-0">
        {demoMode && (
          <div className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-4 py-2 text-xs text-amber-800">
            <span className="font-medium">
              Chế độ mô phỏng Frontend (Backend 8080 chưa bật) — mọi thao tác quét QR, No-show,
              vớt Waitlist & Walk-in hoạt động cục bộ.
            </span>
            <div className="flex flex-wrap items-center gap-3 font-bold">
              <Link
                href="/coordinator"
                className="text-[#0F172A] underline-offset-2 hover:underline"
              >
                ← Về /coordinator
              </Link>
              <Link href="/admin" className="text-[#F37021] underline-offset-2 hover:underline">
                Xem /admin →
              </Link>
            </div>
          </div>
        )}

        {/* Hero Realtime Reconciliation Bar */}
        <section className="liquid-glass rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#565E74]">
                Thanh đối chiếu trực tiếp
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  roster.trip.status === "DEPARTED"
                    ? "bg-slate-100 text-slate-700"
                    : isBoardingOpen
                      ? "bg-orange-100 text-[#F37021]"
                      : "bg-sky-100 text-sky-700"
                }`}
              >
                {roster.trip.status === "DEPARTED"
                  ? "DEPARTED · ĐÃ XUẤT BẾN"
                  : isBoardingOpen
                    ? "OPEN · ĐANG MỞ BOARDING"
                    : "OPEN · CHỜ MỞ BOARDING"}
              </span>
            </div>
            <span className="text-xs font-semibold text-[#565E74]">
              Tỷ lệ lên xe: <strong className="text-[#191c1e]">{boardedPct}%</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="liquid-glass-subtle rounded-xl p-3">
              <p className="text-[11px] font-bold text-[#565E74]">Đã lên xe (BOARDED)</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-600">
                {roster.stats.boardedCount}
              </p>
            </div>
            <div className="liquid-glass-subtle rounded-xl p-3">
              <p className="text-[11px] font-bold text-[#565E74]">Chưa lên (CONFIRMED)</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-600">{pendingCount}</p>
            </div>
            <div className="liquid-glass-subtle rounded-xl border border-orange-200/70 bg-orange-50/40 p-3">
              <p className="text-[11px] font-bold text-[#F37021]">Ghế trống thực tế</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold text-[#F37021]">
                  {roster.stats.availableSeats}
                </span>
                {roster.stats.availableSeats > 0 && isBoardingOpen && !isDeparted && (
                  <span className="text-[10px] font-bold text-orange-700">Sẵn sàng vớt</span>
                )}
              </div>
            </div>
            <div className="liquid-glass-subtle rounded-xl p-3">
              <p className="text-[11px] font-bold text-[#565E74]">Sức chứa xe</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#0F172A]">
                {roster.trip.capacity}
              </p>
            </div>
          </div>

          {/* Segmented Progress Bar */}
          <div className="mt-3.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200/70">
            <div
              className="h-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${boardedPct}%` }}
              title={`Đã lên xe: ${roster.stats.boardedCount}`}
            />
            <div
              className="h-full bg-amber-400 transition-all duration-500"
              style={{ width: `${pendingPct}%` }}
              title={`Chưa lên: ${pendingCount}`}
            />
          </div>
        </section>

        {/* 2-Column Operational Workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Camera QR + Manual Scan + Walk-in */}
          <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
            <QrScannerBox disabled={isDeparted} onScan={handleScanIdentifier} />

            {scanBanner && (
              <div
                role="status"
                className={`liquid-glass rounded-2xl border p-3.5 ${
                  scanBanner.kind === "success"
                    ? "border-emerald-200 bg-emerald-50/85 text-emerald-900"
                    : "border-rose-200 bg-rose-50/85 text-rose-900"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {scanBanner.kind === "success" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <div className="text-xs">
                    <p className="font-bold">{scanBanner.title}</p>
                    <p className="mt-0.5 opacity-90">{scanBanner.detail}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Manual Entry (Shared for CONFIRMED & WAITLISTED rescue) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleScanIdentifier(manualIdentifier);
              }}
              className="liquid-glass rounded-2xl p-4"
            >
              <label className="block text-xs font-bold text-[#191c1e]">
                Nhập mã vé / MSSV dự phòng
              </label>
              <p className="mt-0.5 text-[11px] text-[#565E74]">
                Dùng chung cho cả vé Có chỗ & vớt vé Hàng chờ khi còn ghế trống.
              </p>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  placeholder="Vd: SE180002 hoặc FBUS-8421"
                  disabled={isDeparted || submitting}
                  value={manualIdentifier}
                  onChange={(e) => setManualIdentifier(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-white/90 bg-white/80 px-3 py-2.5 text-xs font-semibold uppercase text-[#191c1e] placeholder:normal-case focus:border-[#F37021] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isDeparted || submitting || !manualIdentifier.trim()}
                  className="liquid-glass-orange liquid-shine min-h-[44px] shrink-0 rounded-xl px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  Lên xe
                </button>
              </div>
            </form>

            {/* Mobile Tabs Switcher */}
            <div className="liquid-glass-subtle grid grid-cols-3 gap-1 rounded-2xl p-1 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileTab("CONFIRMED")}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  mobileTab === "CONFIRMED" ? "bg-white text-[#F37021] shadow-xs" : "text-[#565E74]"
                }`}
              >
                Có chỗ ({roster.confirmed.length})
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("WAITLIST")}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  mobileTab === "WAITLIST" ? "bg-white text-[#F37021] shadow-xs" : "text-[#565E74]"
                }`}
              >
                Hàng chờ ({roster.waitlist.length})
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("WALKIN")}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  mobileTab === "WALKIN" ? "bg-white text-[#F37021] shadow-xs" : "text-[#565E74]"
                }`}
              >
                Walk-in
              </button>
            </div>

            {/* Walk-in Card */}
            <form
              onSubmit={handleWalkIn}
              className={`liquid-glass rounded-2xl p-4 ${
                mobileTab === "WALKIN" ? "block" : "hidden lg:block"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#191c1e]">
                  Đón khách vãng lai (Walk-in)
                </span>
                <span className="rounded-full bg-slate-900/5 px-2 py-0.5 text-[10px] font-bold text-[#0F172A]">
                  Còn {roster.stats.availableSeats} ghế
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#565E74]">
                Yêu cầu Thẻ tháng PayOS còn hạn &amp; còn ghế trống — vẫn đón SV đang bị khóa
                Strike đặt online.
              </p>
              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  placeholder="Nhập MSSV (vd: SE180200)"
                  disabled={isDeparted || submitting || roster.stats.availableSeats <= 0}
                  value={walkInStudentId}
                  onChange={(e) => setWalkInStudentId(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-white/90 bg-white/80 px-3 py-2.5 text-xs font-semibold uppercase text-[#191c1e] placeholder:normal-case focus:border-[#F37021] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={
                    isDeparted ||
                    submitting ||
                    roster.stats.availableSeats <= 0 ||
                    !walkInStudentId.trim()
                  }
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Đón Walk-in</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Confirmed & Waitlist Rosters */}
          <div className="space-y-4 lg:col-span-7">
            {/* List 1: Confirmed / Boarded / No-show */}
            <section
              className={`liquid-glass rounded-2xl p-4 sm:p-5 ${
                mobileTab === "CONFIRMED" ? "block" : "hidden lg:block"
              }`}
            >
              <div className="flex flex-col gap-3 border-b border-black/5 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#F37021]" />
                  <h2 className="font-display text-sm font-bold text-[#191c1e]">
                    Đã có chỗ ({roster.confirmed.length})
                  </h2>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#565E74]" />
                  <input
                    type="text"
                    placeholder="Tìm MSSV, tên, mã vé..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded-xl border border-white/90 bg-white/75 py-1.5 pl-8 pr-3 text-xs focus:border-[#F37021] focus:outline-none sm:w-56"
                  />
                </div>
              </div>

              {/* Filter Chips */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "ALL", label: "Tất cả" },
                    { id: "CONFIRMED", label: "Chưa lên" },
                    { id: "BOARDED", label: "Đã lên" },
                    { id: "NO_SHOW", label: "No-show" },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setPassengerFilter(chip.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      passengerFilter === chip.id
                        ? "bg-[#F37021] text-white"
                        : "bg-white/60 text-[#565E74] hover:bg-white"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 space-y-2.5">
                {filteredConfirmed.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#565E74]">
                    Không có hành khách nào khớp bộ lọc.
                  </p>
                ) : (
                  filteredConfirmed.map((p) => (
                    <div
                      key={p.id}
                      className="liquid-glass-subtle flex flex-col gap-3 rounded-xl p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#0F172A]">
                            {p.studentId}
                          </span>
                          <span className="text-sm font-bold text-[#191c1e]">{p.fullName}</span>
                          <span className="rounded bg-slate-900/5 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#565E74]">
                            {p.ticketCode}
                          </span>
                          {p.entryType === "WALK_IN" && (
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                              WALK-IN
                            </span>
                          )}
                        </div>
                        <div className="mt-1">
                          {p.status === "BOARDED" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              ✓ BOARDED {p.boardedAt ? `· ${formatTimeVN(p.boardedAt)}` : ""}
                            </span>
                          )}
                          {p.status === "CONFIRMED" && (
                            <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                              CONFIRMED · Chưa lên xe
                            </span>
                          )}
                          {p.status === "NO_SHOW" && (
                            <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              NO_SHOW (+1 Strike)
                            </span>
                          )}
                        </div>
                      </div>

                      {!isDeparted && (
                        <div className="flex flex-wrap items-center gap-2">
                          {p.status === "CONFIRMED" && (
                            <>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleScanIdentifier(p.ticketCode)}
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 sm:flex-none"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                <span>Lên xe</span>
                              </button>
                              <button
                                type="button"
                                disabled={submitting || !isBoardingOpen}
                                title={
                                  isBoardingOpen
                                    ? "Đánh dấu vắng mặt (+1 Strike)"
                                    : "Chỉ tick No-show khi đã mở Boarding"
                                }
                                onClick={() => handleNoShow(p)}
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 sm:flex-none"
                              >
                                <UserX className="h-3.5 w-3.5" />
                                <span>No-show</span>
                              </button>
                            </>
                          )}

                          {p.status === "NO_SHOW" && (
                            <button
                              type="button"
                              disabled={submitting || roster.stats.availableSeats <= 0}
                              onClick={() => handleUndoNoShow(p)}
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-700 hover:bg-sky-100 disabled:opacity-50 sm:flex-none"
                            >
                              <Undo2 className="h-3.5 w-3.5" />
                              <span>Hoàn tác No-show</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Mobile Waitlist #1 Teaser matching Stitch Screen 08 */}
              {!isDeparted &&
                roster.waitlist.length > 0 &&
                roster.stats.availableSeats > 0 && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-orange-200/70 bg-orange-50/70 p-3 lg:hidden">
                    <div className="min-w-0 text-xs">
                      <p className="font-bold text-[#F37021]">
                        Hàng chờ #1: {roster.waitlist[0].fullName} ({roster.waitlist[0].studentId})
                      </p>
                      <p className="text-[11px] text-[#565E74]">
                        Còn {roster.stats.availableSeats} ghế trống · Sẵn sàng vớt FIFO
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={submitting || !isBoardingOpen}
                      onClick={() => handleScanIdentifier(roster.waitlist[0].ticketCode)}
                      className="liquid-glass-orange shrink-0 rounded-xl px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      Vớt ngay
                    </button>
                  </div>
                )}
            </section>

            {/* List 2: Waitlist Rescue at Bus Door */}
            <section
              className={`liquid-glass rounded-2xl p-4 sm:p-5 ${
                mobileTab === "WAITLIST" ? "block" : "hidden lg:block"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 pb-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-[#191c1e]">
                    Hàng chờ tại bến ({roster.waitlist.length})
                  </h2>
                  <p className="text-[11px] text-[#565E74]">
                    {roster.stats.availableSeats > 0 && isBoardingOpen
                      ? `Ưu tiên theo thứ tự đăng ký (FIFO). Quét QR hoặc bấm Vớt để lên xe ngay bằng Thẻ tháng 30 ngày.`
                      : "Ưu tiên theo thứ tự đăng ký (FIFO). Vớt vé chờ khi đã mở Boarding và còn ghế trống thực tế."}
                  </p>
                </div>
                {roster.stats.availableSeats > 0 && !isDeparted && (
                  <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-[#F37021]">
                    {roster.stats.availableSeats} ghế trống
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-2.5">
                {roster.waitlist.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#565E74]">
                    Không còn sinh viên trong hàng chờ.
                  </p>
                ) : (
                  roster.waitlist.map((w) => (
                    <div
                      key={w.id}
                      className="liquid-glass-subtle flex flex-col gap-2.5 rounded-xl p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800">
                          #{w.position}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#0F172A]">
                              {w.studentId}
                            </span>
                            <span className="text-sm font-bold text-[#191c1e]">{w.fullName}</span>
                          </div>
                          <span className="text-[11px] font-mono text-[#565E74]">
                            {w.ticketCode} · WAITLISTED #{w.position}
                          </span>
                        </div>
                      </div>

                      {!isDeparted && (
                        <button
                          type="button"
                          disabled={
                            submitting || !isBoardingOpen || roster.stats.availableSeats <= 0
                          }
                          onClick={() => handleScanIdentifier(w.ticketCode)}
                          className="liquid-glass-orange inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-45 sm:w-auto"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>Vớt lên xe</span>
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar (Screen 08) */}
      {!isDeparted && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/80 bg-white/85 px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-bold text-[#191c1e]">
                {boardedPct}% ({roster.stats.boardedCount}/{roster.trip.capacity})
              </p>
              <p className="text-[11px] text-[#565E74]">
                Trống: {roster.stats.availableSeats} ghế
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDepartModalOpen(true)}
              disabled={submitting}
              className="flex-1 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800 disabled:opacity-50"
            >
              Chốt Xe đã xuất bến (DEPARTED)
            </button>
          </div>
        </div>
      )}

      {/* Depart Confirmation Modal */}
      {departModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
            <h2 className="font-display text-lg font-bold text-[#191c1e]">
              Xác nhận Xe đã xuất bến (DEPARTED)
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#565E74]">
              Chốt xuất bến sẽ khóa điểm danh chuyến{" "}
              <strong>
                {formatTimeVN(roster.trip.departureTime)} · {roster.trip.origin} →{" "}
                {roster.trip.destination}
              </strong>
              :
            </p>
            <ul className="mt-2.5 list-disc space-y-1 pl-5 text-xs text-[#191c1e]">
              <li>
                <strong>{pendingCount}</strong> vé CONFIRMED chưa lên xe sẽ tự động chuyển{" "}
                <strong className="text-rose-600">NO_SHOW (+1 Strike)</strong>.
              </li>
              <li>
                <strong>{roster.waitlist.length}</strong> vé WAITLISTED còn lại chuyển{" "}
                <strong>EXPIRED</strong> (0 Strike).
              </li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setDepartModalOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#565E74] hover:bg-black/5"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDepartTrip}
                className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? "Đang chốt sổ..." : "Xác nhận xuất bến"}
              </button>
            </div>
          </div>
        </div>
      )}
    </OpsShell>
  );
}
