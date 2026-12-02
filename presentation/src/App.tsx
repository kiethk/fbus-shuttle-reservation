import { MotionConfig } from "motion/react";
import { usePresenterNav } from "./hooks/usePresenterNav";
import { Navbar } from "./components/Navbar";
import { ChapterRail } from "./components/ChapterRail";
import { HeroContextSection } from "./components/HeroContextSection";
import { ArchitectureSection } from "./components/ArchitectureSection";
import { SwimlaneSection } from "./components/SwimlaneSection";
import { DemoLaunchpadSection } from "./components/DemoLaunchpadSection";
import { TeamSection } from "./components/TeamSection";

export function App() {
  const { chapters, activeChapter, scrollToChapter } = usePresenterNav();

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-white text-slate-900 selection:bg-[#F37021]/15 selection:text-[#0F172A]">
        {/* Ultra-subtle Crisp Light ambient mist & architectural grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div className="bg-arch-grid absolute inset-0 opacity-75" />
          <div
            className="absolute -top-48 left-1/2 h-[520px] w-[920px] -translate-x-1/2 rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(243, 112, 33, 0.09) 0%, rgba(251, 146, 60, 0.03) 48%, transparent 72%)",
            }}
          />
          <div
            className="absolute right-[-12rem] top-[42%] h-[420px] w-[420px] rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle at center, rgba(14, 165, 233, 0.06) 0%, transparent 70%)",
            }}
          />
        </div>

        <div className="relative z-10">
          <Navbar
            chapters={chapters}
            activeChapter={activeChapter}
            onSelectChapter={scrollToChapter}
            onJumpToDemo={() => scrollToChapter("demo")}
          />

          <ChapterRail
            chapters={chapters}
            activeChapter={activeChapter}
            onSelectChapter={scrollToChapter}
          />

          {/* 5 Airy Keynote Chapters */}
          <main className="relative flex flex-col">
            <HeroContextSection
              onStartPresentation={() => scrollToChapter("architecture")}
              onJumpToDemo={() => scrollToChapter("demo")}
            />
            <ArchitectureSection />
            <SwimlaneSection />
            <DemoLaunchpadSection />
            <TeamSection onBackToTop={() => scrollToChapter("context")} />
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}

export default App;
