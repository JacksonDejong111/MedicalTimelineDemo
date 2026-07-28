import { useDashboard } from "../state/DashboardContext";
import { useI18n } from "../i18n/i18n";
import styles from "./AllergyBanner.module.css";

/**
 * Life-safety strip, always visible at the top of the patient view. Allergies are the one thing
 * that must never be buried in 11px footer text — this is the danger role, full width, persistent.
 */
export function AllergyBanner() {
  const { patient } = useDashboard();
  const { t } = useI18n();
  const has = patient.allergies.length > 0;

  return (
    <div className={has ? styles.banner : styles.bannerClear} role="status" aria-live="polite">
      <span className={styles.icon} aria-hidden>
        {has ? "⚠" : "✓"}
      </span>
      <span className={styles.label}>{t("Allergies")}</span>
      {has ? (
        <span className={styles.list}>
          {patient.allergies.map((a) => (
            <span key={a} className={styles.chip}>
              {a}
            </span>
          ))}
        </span>
      ) : (
        <span className={styles.none}>{t("No known drug allergies")}</span>
      )}
    </div>
  );
}
