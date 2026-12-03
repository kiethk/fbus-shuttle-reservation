import { motion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { TEAM_MEMBERS, type TeamMember } from "../data/teamData";

export interface TeamSectionProps {
  onBackToTop: () => void;
}

function getBentoPlacementClass(index: number): string {
  if (index === 3) {
    return "lg:col-span-2 lg:col-start-2";
  }
  if (index === 4) {
    return "md:col-span-2 md:max-w-[calc(50%-0.5rem)] md:mx-auto md:w-full lg:col-span-2 lg:col-start-4 lg:max-w-none lg:mx-0";
  }
  return "lg:col-span-2";
}

function MemberCard({ member, index }: { member: TeamMember; index: number }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.35, delay: index * 0.05 }}
      className={`crisp-card flex flex-col justify-between rounded-3xl p-6 ${getBentoPlacementClass(
        index
      )}`}
    >
      <div>
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-display text-base font-extrabold"
            style={{
              backgroundColor: `${member.accentHex}14`,
              color: member.accentHex,
              border: `1px solid ${member.accentHex}38`,
            }}
          >
            {member.initials}
          </div>

          <div className="min-w-0">
            <h3 className="truncate text-lg font-extrabold text-slate-900">
              {member.fullName}
            </h3>
            <p
              className="mt-0.5 truncate text-xs font-bold"
              style={{ color: member.accentHex }}
            >
              {member.role}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4">
          {member.keywords.map((kw) => (
            <span
              key={kw}
              className="whitespace-nowrap rounded-lg border border-slate-200/90 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700"
            >
              {kw}
            </span>
          ))}
        </div>
      </div>
    </motion.article>
  );
}

export function TeamSection({ onBackToTop }: TeamSectionProps) {
  return (
    <section
      id="team"
      className="relative scroll-mt-16 border-t border-slate-100 bg-white pb-16 pt-16 sm:pb-20 sm:pt-22 px-4 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        {/* Clean Centered Header */}
        <div className="mx-auto mb-10 max-w-xl text-center">
          <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#F37021]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F37021]" aria-hidden="true" />
            04 · TEAM
          </span>
          <h2 className="mt-1.5 text-3xl font-extrabold text-slate-900 sm:text-4xl">
            5 Thành Viên F-BUS
          </h2>
        </div>

        {/* 3 + 2 Centered Editorial Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
          {TEAM_MEMBERS.map((member, index) => (
            <MemberCard key={member.id} member={member} index={index} />
          ))}
        </div>

        {/* Minimal Light Footer */}
        <footer className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-slate-200/80 pt-8 sm:flex-row">
          <div className="flex items-center gap-3">
            <img
              src={`${import.meta.env.BASE_URL}brand/fbus-logo.png`}
              alt="F-BUS – FPTU Student Shuttle"
              className="h-7 w-auto object-contain"
            />
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="font-display text-sm font-bold text-slate-700">
              FPT University · Student Shuttle System
            </span>
          </div>

          <button
            type="button"
            onClick={onBackToTop}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
          >
            <ArrowUp className="h-3.5 w-3.5 text-[#F37021]" aria-hidden="true" />
            <span>Về đầu trang</span>
          </button>
        </footer>
      </div>
    </section>
  );
}
