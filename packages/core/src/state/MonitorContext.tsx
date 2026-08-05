import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

/**
 * A deliberately tiny context shared ONLY by the Masthead (the monitor readout) and the
 * FocusTimeline (which owns the focus window). It carries two live links between them:
 *
 *  1. Time-travel — FocusTimeline reports the right edge of its focus window; the masthead recomputes
 *     its readout "as of" that date (or stays LIVE when the window includes today).
 *  2. Cross-highlight — the masthead reports which vital channel is hovered; the timeline highlights
 *     the matching events.
 *
 * It is intentionally NOT part of DashboardContext: the window edge changes on every drag frame, and
 * routing that through the app-wide context would re-render the whole dashboard each frame.
 */
interface MonitorState {
  asOfMs: number; // date the readout should reflect (right edge of the focus window)
  winStartMs: number; // left edge of the focus window (for the "what's in view" summary)
  isLive: boolean; // window includes ~today → show live values
  reportWindow: (startMs: number, endMs: number, isLive: boolean) => void; // FocusTimeline → provider
  goLiveTick: number; // bumped when the readout asks the timeline to snap back to today
  goLive: () => void; // Masthead → provider
  highlightLabel: string | null; // vital channel being hovered in the masthead (matched by title)
  setHighlightLabel: (label: string | null) => void;
}

const Ctx = createContext<MonitorState | null>(null);

export function MonitorProvider({ children }: { children: ReactNode }) {
  const [asOfMs, setAsOfMs] = useState(0);
  const [winStartMs, setWinStartMs] = useState(0);
  const [isLive, setIsLive] = useState(true);
  const [goLiveTick, setGoLiveTick] = useState(0);
  const [highlightLabel, setHighlightLabel] = useState<string | null>(null);
  const lastEndDay = useRef(-1);
  const lastStartDay = useRef(-1);

  // Throttle window reports to day granularity so a drag doesn't spam state updates every frame.
  const reportWindow = useCallback((startMs: number, endMs: number, live: boolean) => {
    const ed = Math.floor(endMs / 86_400_000);
    if (ed !== lastEndDay.current) {
      lastEndDay.current = ed;
      setAsOfMs(endMs);
    }
    const sd = Math.floor(startMs / 86_400_000);
    if (sd !== lastStartDay.current) {
      lastStartDay.current = sd;
      setWinStartMs(startMs);
    }
    setIsLive((prev) => (prev === live ? prev : live));
  }, []);
  const goLive = useCallback(() => setGoLiveTick((t) => t + 1), []);

  const value = useMemo(
    () => ({ asOfMs, winStartMs, isLive, reportWindow, goLiveTick, goLive, highlightLabel, setHighlightLabel }),
    [asOfMs, winStartMs, isLive, reportWindow, goLiveTick, goLive, highlightLabel],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMonitor(): MonitorState {
  const c = useContext(Ctx);
  if (!c) throw new Error("useMonitor must be used within MonitorProvider");
  return c;
}
