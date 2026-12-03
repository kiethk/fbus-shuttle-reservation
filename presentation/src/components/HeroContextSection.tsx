import { motion } from "motion/react";
import {
  ArrowDown,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Compass,
  GraduationCap,
  MapPin,
  QrCode,
  RadioTower,
  ShieldAlert,
  ShieldCheck,
  TicketCheck,
} from "lucide-react";
import {
  FEATURE_VALUE_CARDS,
  HERO_CONTENT,
  IN_SCOPE_CHIPS,
  OUT_OF_SCOPE_CHIPS,
  ROLE_ACTORS,
  type AccentTone,
  type FeatureCardIconKey,
  type RoleIconKey,
} from "../data/contextData";

export interface HeroContextSectionProps {
  onStartPresentation: () => void;
  onJumpToDemo: () => void;
}

const ACCENT_STYLE: Record<
  AccentTone,
  { badge: string; iconBg: string; border: string; titleColor: string }
> = {
  orange: {
    badge: "border-orange-200 bg-orange-50 text-[#C2410C]",
    iconBg: "bg-orange-50 text-[#F37021] ring-orange-200/80",
    border: "hover:border-orange-300",
    titleColor: "text-slate-900",
  },
  cyan: {
    badge: "border-sky-200 bg-sky-50 text-sky-800",
    iconBg: "bg-sky-50 text-[#0284C7] ring-sky-200/80",
    border: "hover:border-sky-300",
    titleColor: "text-slate-900",
  },
  violet: {
    badge: "border-violet-200 bg-violet-50 text-violet-800",
    iconBg: "bg-violet-50 text-[#7C3AED] ring-violet-200/80",
    border: "hover:border-violet-300",
    titleColor: "text-slate-900",
  },
  emerald: {
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
    iconBg: "bg-emerald-50 text-[#16A34A] ring-emerald-200/80",
    border: "hover:border-emerald-300",
    titleColor: "text-slate-900",
  },
};

function FeatureIcon({ iconKey }: { iconKey: FeatureCardIconKey }) {
  switch (iconKey) {
    case "compass":
      return <Compass className="h-5 w-5" aria-hidden="true" />;
    case "ticket-check":
      return <TicketCheck className="h-5 w-5" aria-hidden="true" />;
    case "map-pin":
      return <MapPin className="h-5 w-5" aria-hidden="true" />;
    case "qr-code":
      return <QrCode className="h-5 w-5" aria-hidden="true" />;
  }
}

function RoleIcon({ iconKey }: { iconKey: RoleIconKey }) {
  switch (iconKey) {
    case "graduation-cap":
      return <GraduationCap className="h-5 w-5" aria-hidden="true" />;
    case "radio-tower":
      return <RadioTower className="h-5 w-5" aria-hidden="true" />;
    case "shield-check":
      return <ShieldCheck className="h-5 w-5" aria-hidden="true" />;
  }
}

export function HeroContextSection({
  onStartPresentation,
  onJumpToDemo,
}: HeroContextSectionProps) {
  return (
    <section
      id="context"
      className="relative scroll-mt-16 pb-20 pt-14 sm:pb-24 sm:pt-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Airy Apple / Stripe Hero */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto flex max-w-4xl flex-col items-center text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-orange-200/90 bg-orange-50/90 px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#C2410C]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F37021]" aria-hidden="true" />
            {HERO_CONTENT.eyebrow}
          </span>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl lg:text-[4.25rem] lg:leading-[1.06]">
            <span className="bg-gradient-to-r from-[#F37021] to-[#EA580C] bg-clip-text text-transparent">
              {HERO_CONTENT.brandPrefix}
            </span>{" "}
            <span>{HERO_CONTENT.brandSuffix}</span>
          </h1>

          <p className="mt-5 max-w-3xl text-base font-medium leading-relaxed text-slate-500 sm:text-xl">
            {HERO_CONTENT.tagline}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStartPresentation}
              className="btn-shine inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#F37021] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#F37021]/25 transition-all hover:-translate-y-0.5 hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] focus-visible:ring-offset-2"
            >
              <span>{HERO_CONTENT.primaryCta}</span>
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onJumpToDemo}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-800 shadow-xs transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
            >
              <span>{HERO_CONTENT.secondaryCta}</span>
              <ArrowUpRight className="h-4 w-4 text-[#F37021]" aria-hidden="true" />
            </button>
          </div>
        </motion.div>

        {/* 4 User-Value Pillar Cards */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {FEATURE_VALUE_CARDS.map((card) => {
            const tone = ACCENT_STYLE[card.accent];
            return (
              <div
                key={card.id}
                className={`crisp-card flex flex-col items-start gap-3 rounded-2xl p-5 ${tone.border}`}
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${tone.iconBg}`}
                >
                  <FeatureIcon iconKey={card.iconKey} />
                </span>
                <div>
                  <h2 className={`text-base font-extrabold ${tone.titleColor}`}>
                    {card.title}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {card.subtitle}
                  </p>
                </div>
              </div>
            );
          })}
        </motion.div>

        {/* Compact Roles & Scope Strip */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45 }}
          className="mt-16 border-t border-slate-200/80 pt-14"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#F37021]">
                01 · ROLES &amp; SCOPE
              </span>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                3 Vai Trò &amp; Phạm Vi Hệ Thống
              </h2>
            </div>
            <span className="whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-semibold text-slate-600">
              20 Tuyến đa trạm · 14 Ga Metro · 20 Xe
            </span>
          </div>

          {/* 3 Ultra-Clean Role Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {ROLE_ACTORS.map((actor) => {
              const tone = ACCENT_STYLE[actor.accent];
              return (
                <div
                  key={actor.id}
                  className={`crisp-card flex flex-col justify-between rounded-2xl p-5 ${tone.border}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${tone.iconBg}`}
                        >
                          <RoleIcon iconKey={actor.iconKey} />
                        </span>
                        <h3 className="text-lg font-extrabold text-slate-900">
                          {actor.title}
                        </h3>
                      </div>
                      <span
                        className={`whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${tone.badge}`}
                      >
                        {actor.code}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {actor.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="whitespace-nowrap rounded-lg border border-slate-200/90 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs font-medium text-rose-600">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{actor.boundary}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 1-Row Compact In-Scope vs Out-of-Scope Strip */}
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/45 p-4 lg:col-span-8">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In-Scope (Đã triển khai)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {IN_SCOPE_CHIPS.map((chip) => (
                  <span
                    key={chip}
                    className="whitespace-nowrap rounded-lg border border-emerald-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-slate-50/80 p-4 lg:col-span-4">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Out-of-Scope</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {OUT_OF_SCOPE_CHIPS.map((chip) => (
                  <span
                    key={chip}
                    className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-500"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
