import { useDashboard } from "../state/DashboardContext";
import { useI18n } from "../i18n/i18n";
import { CATEGORIES } from "../data/categories";
import type { Department } from "../data/departments";
import { CategoryIcon } from "./CategoryIcon";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { Button } from "@astryxdesign/core/Button";
import styles from "./ViewSetup.module.css";

// Primary-action color — the brand's `--primary` (base = navy), so each hospital skin colors it.
const NAVY = "var(--primary)";

/**
 * A "set up your view" step shown before the chart so a clinician can narrow to what's relevant
 * (a specialist rarely wants every event for a patient) — pick an area of care and/or event types,
 * or keep the default "Show everything". It just drives the same live filter state the FilterBar uses,
 * so the chart behind it updates as you choose; closing reveals the filtered timeline.
 */
export function ViewSetup({ onClose }: { onClose: () => void }) {
  const {
    patient,
    patientEvents,
    activeCategories,
    toggleCategory,
    activeDepartment,
    setDepartment,
    availableDepartments,
    clearFilters,
    match,
    isFilterActive,
  } = useDashboard();
  const { t } = useI18n();

  const shown = isFilterActive ? match.matchCount : patientEvents.length;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={t("Set up your view")}>
      <div className={styles.card}>
        <div className={styles.head}>
          <div>
            <div className={styles.title}>{t("Set up your view")}</div>
            <div className={styles.sub}>
              {t("Choose what to focus on for {name} — a specialist rarely needs every event. You can change this anytime.", {
                name: patient.name,
              })}
            </div>
          </div>
          <button type="button" className={styles.x} onClick={onClose} aria-label={t("Close")}>
            ×
          </button>
        </div>

        {availableDepartments.length > 0 && (
          <div className={styles.section}>
            <div className={styles.sectionTitle}>{t("Area of care")}</div>
            <div className={styles.chipRow}>
              <ToggleButton label={t("All areas")} size="sm" isPressed={!activeDepartment} onPressedChange={() => setDepartment(null)}>
                {t("All areas")}
              </ToggleButton>
              {availableDepartments.map((d) => (
                <ToggleButton
                  key={d.id}
                  label={t(d.label)}
                  size="sm"
                  isPressed={activeDepartment === d.id}
                  onPressedChange={() => setDepartment(activeDepartment === d.id ? null : (d.id as Department))}
                >
                  {t(d.label)}
                </ToggleButton>
              ))}
            </div>
          </div>
        )}

        <div className={styles.section}>
          <div className={styles.sectionTitle}>{t("Event types")}</div>
          <div className={styles.chipRow}>
            {CATEGORIES.map((c) => (
              <ToggleButton
                key={c.id}
                label={t(c.label)}
                size="sm"
                isPressed={activeCategories.has(c.id)}
                onPressedChange={() => toggleCategory(c.id)}
                icon={<CategoryIcon cat={c.id} size={14} color={c.color} />}
              >
                {t(c.label)}
              </ToggleButton>
            ))}
          </div>
        </div>

        <div className={styles.footer}>
          <span className={styles.count}>
            {t("Showing {shown} of {total} events", { shown, total: patientEvents.length })}
          </span>
          <div className={styles.actions}>
            <Button
              label={t("Show everything")}
              variant="ghost"
              size="sm"
              onClick={() => {
                clearFilters();
                onClose();
              }}
            />
            <Button label={t("View timeline")} variant="primary" size="sm" onClick={onClose} style={{ backgroundColor: NAVY, borderColor: NAVY, color: "var(--on-primary)" }} />
          </div>
        </div>
      </div>
    </div>
  );
}
