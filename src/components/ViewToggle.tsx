import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { useI18n } from "../i18n/i18n";

/** Chart ↔ Register switch for the timeline card. Kept tiny so it sits inline next to the title. */
export type TimelineView = "chart" | "register";

export function ViewToggle({ view, onChange }: { view: TimelineView; onChange: (v: TimelineView) => void }) {
  const { t } = useI18n();
  return (
    <SegmentedControl label={t("Timeline view")} size="sm" value={view} onChange={(v) => onChange(v as TimelineView)}>
      <SegmentedControlItem value="chart" label={t("Chart")} />
      <SegmentedControlItem value="register" label={t("Register")} />
    </SegmentedControl>
  );
}
