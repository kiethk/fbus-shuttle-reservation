import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Laptop,
  Loader2,
  Lock,
  QrCode,
  Radio,
  Rocket,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  DEMO_ACCOUNTS,
  DEMO_ENVIRONMENTS,
  type DemoAccount,
  type DemoEnvId,
} from "../data/demoData";
import { useHealthPing, type HealthStatus } from "../hooks/useHealthPing";

type CopyField = "email" | "password";

interface CopiedState {
  accountId: string;
  field: CopyField;
  label: string;
}

function copyTextSafe(value: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(value)
      .then(() => true)
      .catch(() => fallbackCopy(value));
  }
  return Promise.resolve(fallbackCopy(value));
}

function fallbackCopy(value: string): boolean {
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function AccountIcon({
  iconKey,
  color,
}: {
  iconKey: DemoAccount["iconKey"];
  color: string;
}) {
  const props = { className: "h-4 w-4 shrink-0", style: { color } };
  switch (iconKey) {
    case "shield":
      return <ShieldCheck {...props} />;
    case "qr":
      return <QrCode {...props} />;
    case "check":
      return <CheckCircle2 {...props} />;
    case "clock":
      return <Clock {...props} />;
    case "alert":
      return <AlertTriangle {...props} />;
    case "lock":
      return <Lock {...props} />;
  }
}

function getStatusVisuals(status: HealthStatus, latencyMs: number | null) {
  switch (status) {
    case "online":
      return {
        label: latencyMs !== null ? `Online · ${latencyMs}ms` : "Online",
        pillClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
        dotClass: "bg-emerald-500",
        pulse: true,
        icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />,
      };
    case "checking":
      return {
        label: "Đang kiểm tra...",
        pillClass: "border-sky-200 bg-sky-50 text-sky-700",
        dotClass: "bg-sky-500",
        pulse: true,
        icon: <Loader2 className="h-3.5 w-3.5 text-sky-600 animate-spin shrink-0" />,
      };
    case "waking":
      return {
        label: "Đang đánh thức Render...",
        pillClass: "border-amber-200 bg-amber-50 text-amber-800",
        dotClass: "bg-amber-500",
        pulse: true,
        icon: <Zap className="h-3.5 w-3.5 text-amber-600 shrink-0" />,
      };
    case "offline":
      return {
        label: "Chưa phản hồi",
        pillClass: "border-rose-200 bg-rose-50 text-rose-700",
        dotClass: "bg-rose-500",
        pulse: false,
        icon: <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />,
      };
    default:
      return {
        label: "Chưa kiểm tra",
        pillClass: "border-slate-200 bg-slate-50 text-slate-600",
        dotClass: "bg-slate-400",
        pulse: false,
        icon: <Radio className="h-3.5 w-3.5 text-slate-400 shrink-0" />,
      };
  }
}

export function DemoLaunchpadSection() {
  const [envId, setEnvId] = useState<DemoEnvId>("production");
  const [copied, setCopied] = useState<CopiedState | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const activeEnv = DEMO_ENVIRONMENTS[envId];
  const health = useHealthPing(activeEnv.healthUrl);
  const statusVisual = getStatusVisuals(health.status, health.latencyMs);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async (account: DemoAccount, field: CopyField) => {
    const value = field === "email" ? account.email : account.password;
    const ok = await copyTextSafe(value);
    if (!ok) return;

    setCopied({
      accountId: account.id,
      field,
      label: field === "email" ? account.email : `Mật khẩu (${account.roleLabel})`,
    });

    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(null), 1800);
  }, []);

  return (
    <section
      id="demo"
      className="relative scroll-mt-16 border-t border-slate-100 bg-slate-50/55 py-16 sm:py-22 px-4 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        {/* Clean Header + Env Switch */}
        <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#F37021]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F37021]" aria-hidden="true" />
              03 · LIVE DEMO
            </span>
            <h2 className="mt-1.5 text-3xl font-extrabold text-slate-900 sm:text-4xl">
              Chuyển Sang Demo Trực Tiếp
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Chọn môi trường Demo"
            className="inline-flex items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-2xs"
          >
            {(["production", "localhost"] as DemoEnvId[]).map((id) => {
              const env = DEMO_ENVIRONMENTS[id];
              const isSelected = envId === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setEnvId(id)}
                  className={`relative flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                    isSelected ? "text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="demo-env-toggle-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-slate-900"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {id === "production" ? (
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Laptop className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{env.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sleek Crisp Launch Card */}
        <div className="crisp-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            {/* Left: Status & Endpoint */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  role="status"
                  aria-live="polite"
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap ${statusVisual.pillClass}`}
                >
                  <span className="relative flex h-2 w-2">
                    {statusVisual.pulse && (
                      <span
                        className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${statusVisual.dotClass}`}
                      />
                    )}
                    <span
                      className={`relative inline-flex h-2 w-2 rounded-full ${statusVisual.dotClass}`}
                    />
                  </span>
                  {statusVisual.icon}
                  <span>{statusVisual.label}</span>
                </span>

                <button
                  type="button"
                  onClick={() => void health.ping()}
                  disabled={health.status === "checking"}
                  className="whitespace-nowrap inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
                >
                  <Activity className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>Đánh thức Server</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500">
                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-800">
                  {activeEnv.appUrl}
                </span>
              </div>
            </div>

            {/* Right: Hero Orange CTA */}
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={activeEnv.appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-shine inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-[#F37021] px-7 py-4 text-sm font-bold text-white shadow-lg shadow-[#F37021]/25 transition-all hover:-translate-y-0.5 hover:bg-[#EA580C] sm:text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] focus-visible:ring-offset-2"
              >
                <Rocket className="h-5 w-5 shrink-0" />
                <span>Mở Dự Án Demo Trực Tiếp</span>
                <ExternalLink className="h-4 w-4 shrink-0" />
              </a>
            </div>
          </div>
        </div>

        {/* Tidy 3x2 Quick-Copy Demo Accounts */}
        <div className="mt-7">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Tài Khoản Demo (1-Click Copy)
            </h3>
            {copied && (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Đã copy · {copied.label}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {DEMO_ACCOUNTS.map((account) => {
              const isEmailCopied =
                copied?.accountId === account.id && copied.field === "email";
              const isPasswordCopied =
                copied?.accountId === account.id && copied.field === "password";

              return (
                <div
                  key={account.id}
                  className="crisp-card flex flex-col justify-between rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
                        style={{
                          borderColor: `${account.accentHex}35`,
                          backgroundColor: `${account.accentHex}12`,
                        }}
                      >
                        <AccountIcon
                          iconKey={account.iconKey}
                          color={account.accentHex}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {account.roleLabel}
                        </p>
                        <p className="truncate font-mono text-[11px] text-slate-500">
                          {account.email}
                        </p>
                      </div>
                    </div>

                    <span
                      className="whitespace-nowrap shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        borderColor: `${account.accentHex}35`,
                        backgroundColor: `${account.accentHex}12`,
                        color: account.accentHex,
                      }}
                    >
                      {account.statusTag}
                    </span>
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy(account, "email")}
                      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                        isEmailCopied
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {isEmailCopied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 opacity-70" />
                      )}
                      <span>{isEmailCopied ? "Đã copy" : "Email"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopy(account, "password")}
                      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                        isPasswordCopied
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {isPasswordCopied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 opacity-70" />
                      )}
                      <span>{isPasswordCopied ? "Đã copy" : account.password}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
