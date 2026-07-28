import { useState } from "react";
import { getTheme, setTheme } from "../theme/theme";
import type { Theme } from "../theme/applyTokens";
import { PatientList } from "./PatientList";
import { FilterBar } from "./FilterBar";
import { FocusTimeline } from "./FocusTimeline";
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
  const [theme, setThemeState] = useState<Theme>(() => getTheme());
  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setThemeState(next);
  };

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <PatientList />
      </aside>

      <main className={styles.main}>
        <AllergyBanner />
        <div className={styles.variantBar}>
          <span className={styles.variantLabel}>Patient Timeline</span>
          <div className={styles.variantRight}>
            <button
              type="button"
              className={styles.themeBtn}
              onClick={toggleTheme}
              aria-pressed={theme === "dark"}
              aria-label="Toggle dark mode"
              title="Toggle dark mode"
            >
              {theme === "dark" ? "☀" : "☾"}
            </button>
            <button
              type="button"
              className={summaryOpen ? styles.summaryToggleOn : styles.summaryToggle}
              aria-pressed={summaryOpen}
              onClick={() => setSummaryOpen((v) => !v)}
            >
              Summary
            </button>
          </div>
        </div>
        <FilterBar />
        <AiBrief />
        <div className={styles.stage}>
          <div className={styles.timelineWrap}>
            <FocusTimeline />
          </div>
          {summaryOpen && <SummaryPanel onClose={() => setSummaryOpen(false)} />}
        </div>
        <DetailPanel />
      </main>
    </div>
  );
}
