import { useState } from "react";
import { getTheme, setTheme } from "../theme/theme";
import type { Theme } from "../theme/applyTokens";
import { MonitorProvider } from "../state/MonitorContext";
import { PatientList } from "./PatientList";
import { Masthead } from "./Masthead";
import { FilterBar } from "./FilterBar";
import { FocusTimeline } from "./FocusTimeline";
import { RegisterView } from "./RegisterView";
import type { TimelineView } from "./ViewToggle";
import { AiBrief } from "./AiBrief";
import { AllergyBanner } from "./AllergyBanner";
import { SummaryPanel } from "./SummaryPanel";
import { DetailPanel } from "./DetailPanel";
import styles from "./AppShell.module.css";

/**
 * The dashboard: patient work queue (left) · main (allergy banner → filters → the Focus timeline +
 * summary) · slide-in detail. The Focus timeline (recent-detail window over a whole-life minimap) is
 * now the single timeline view; the earlier layout experiments were retired.
 */
export function AppShell() {
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [timelineView, setTimelineView] = useState<TimelineView>("chart");
  const [theme, setThemeState] = useState<Theme>(() => getTheme());
  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setThemeState(next);
  };

  return (
    <MonitorProvider>
    <div className={sidebarOpen ? styles.shell : `${styles.shell} ${styles.shellCollapsed}`}>
      <aside className={styles.sidebar}>
        <PatientList />
      </aside>

      <main className={styles.main}>
        <AllergyBanner />
        <Masthead
          theme={theme}
          summaryOpen={summaryOpen}
          sidebarOpen={sidebarOpen}
          onToggleTheme={toggleTheme}
          onToggleSummary={() => setSummaryOpen((v) => !v)}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
        />
        <FilterBar />
        <AiBrief />
        <div className={styles.stage}>
          <div className={styles.timelineWrap}>
            {timelineView === "chart" ? (
              <FocusTimeline view={timelineView} onView={setTimelineView} />
            ) : (
              <RegisterView view={timelineView} onView={setTimelineView} />
            )}
          </div>
          {summaryOpen && <SummaryPanel onClose={() => setSummaryOpen(false)} />}
        </div>
        <DetailPanel />
      </main>
    </div>
    </MonitorProvider>
  );
}
