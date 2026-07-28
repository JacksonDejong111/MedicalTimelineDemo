import { useDashboard } from "../state/DashboardContext";
import { useI18n } from "../i18n/i18n";
import { CATEGORIES } from "../data/categories";
import { BODY_REGIONS, BODY_REGION_LABEL } from "../data/bodyRegions";
import type { Department } from "../data/departments";
import type { BodyRegion } from "../data/types";
import { CategoryIcon } from "./CategoryIcon";
import styles from "./FilterBar.module.css";

export function FilterBar() {
  const {
    activeCategories,
    toggleCategory,
    search,
    setSearch,
    bodyRegion,
    setBodyRegion,
    activeDepartment,
    setDepartment,
    availableDepartments,
    isFilterActive,
    clearFilters,
    match,
  } = useDashboard();
  const { t } = useI18n();

  return (
    <div className={styles.bar}>
      <div className={styles.topRow}>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon} aria-hidden>
            ⌕
          </span>
          <input
            className={styles.search}
            placeholder={t("Search events…")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search events"
          />
          {search && (
            <button
              type="button"
              className={styles.searchClear}
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className={styles.right}>
          <select
            className={activeDepartment ? styles.deptSelectOn : styles.bodySelect}
            value={activeDepartment ?? ""}
            onChange={(e) => setDepartment(e.target.value ? (e.target.value as Department) : null)}
            aria-label="Filter by hospital department or specialty"
          >
            <option value="">{t("All specialties")}</option>
            {availableDepartments.map((d) => (
              <option key={d.id} value={d.id}>
                {t(d.label)}
              </option>
            ))}
          </select>
          <select
            className={styles.bodySelect}
            value={bodyRegion ?? ""}
            onChange={(e) => setBodyRegion(e.target.value ? (e.target.value as BodyRegion) : null)}
            aria-label="Filter by body region"
          >
            <option value="">{t("All regions")}</option>
            {BODY_REGIONS.map((r) => (
              <option key={r} value={r}>
                {t(BODY_REGION_LABEL[r])}
              </option>
            ))}
          </select>

          {isFilterActive && (
            <span className={styles.count}>
              <strong>{match.matchCount}</strong> {t("matching")}
            </span>
          )}
          {isFilterActive && (
            <button type="button" className={styles.clear} onClick={clearFilters}>
              {t("Clear")}
            </button>
          )}
        </div>
      </div>

      <div className={styles.chips} role="group" aria-label="Category filters">
        {CATEGORIES.map((c) => {
          const on = activeCategories.has(c.id);
          return (
            <button
              key={c.id}
              type="button"
              className={on ? styles.chipOn : styles.chip}
              style={{ ["--chip"]: c.color } as React.CSSProperties}
              aria-pressed={on}
              onClick={() => toggleCategory(c.id)}
            >
              <CategoryIcon cat={c.id} size={14} color={c.color} className={styles.chipIcon} />
              {t(c.label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
