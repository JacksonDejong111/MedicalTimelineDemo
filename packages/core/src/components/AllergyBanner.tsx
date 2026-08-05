import { useDashboard } from "../state/DashboardContext";
import { useI18n } from "../i18n/i18n";
import { Banner } from "@astryxdesign/core/Banner";
import styles from "./AllergyBanner.module.css";

/**
 * Life-safety strip at the top of the patient view — an Astryx <Banner> (migration), compressed via
 * `styles.strip` into a single slim line so the timeline below gets more vertical room.
 * Allergies present → an "error" (alert) banner listing them; none → a "success" banner.
 */
export function AllergyBanner() {
  const { patient } = useDashboard();
  const { t } = useI18n();
  const has = patient.allergies.length > 0;

  return (
    <div className={styles.strip}>
      {has ? (
        <Banner status="error" container="section" title={t("Allergies")} description={patient.allergies.join(" · ")} />
      ) : (
        <Banner status="success" container="section" title={t("No known drug allergies")} />
      )}
    </div>
  );
}
