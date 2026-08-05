import { useEffect, useRef, useState } from "react";
import { MonitorProvider } from "../state/MonitorContext";
import { useDashboard } from "../state/DashboardContext";
import { PatientList } from "./PatientList";
import { Masthead } from "./Masthead";
import { FilterBar } from "./FilterBar";
import { FocusTimeline } from "./FocusTimeline";
import { RegisterView } from "./RegisterView";
import type { TimelineView } from "./ViewToggle";
import { AllergyBanner } from "./AllergyBanner";
import { SummaryPanel } from "./SummaryPanel";
import { DetailPanel } from "./DetailPanel";
import { ViewSetup } from "./ViewSetup";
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

  // "Set up your view" gate — shown the first time each patient is opened this session (their filters
  // reset per patient anyway), so a specialist can narrow the record before the chart. Re-openable via
  // the FilterBar's "Set up view" button; "Show everything" keeps the full record.
  const { selectedPatientId } = useDashboard();
  const [showSetup, setShowSetup] = useState(true);
  const seen = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!seen.current.has(selectedPatientId)) {
      seen.current.add(selectedPatientId);
      setShowSetup(true);
    }
  }, [selectedPatientId]);

  return (
    <MonitorProvider>
    <div className={sidebarOpen ? styles.shell : `${styles.shell} ${styles.shellCollapsed}`}>
      <aside className={styles.sidebar}>
        <PatientList />
      </aside>

      <main className={styles.main}>
        <AllergyBanner />
        <Masthead
          summaryOpen={summaryOpen}
          sidebarOpen={sidebarOpen}
          onToggleSummary={() => setSummaryOpen((v) => !v)}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
        />
        <FilterBar onCustomize={() => setShowSetup(true)} />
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
        {showSetup && <ViewSetup onClose={() => setShowSetup(false)} />}
      </main>
    </div>
    </MonitorProvider>
  );
}
