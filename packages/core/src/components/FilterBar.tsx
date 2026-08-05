import { useDashboard } from "../state/DashboardContext";
import { useI18n } from "../i18n/i18n";
import { CATEGORIES } from "../data/categories";
import { BODY_REGIONS, BODY_REGION_LABEL } from "../data/bodyRegions";
import type { Department } from "../data/departments";
import type { BodyRegion } from "../data/types";
import { CategoryIcon } from "./CategoryIcon";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { Selector } from "@astryxdesign/core/Selector";
import { Button } from "@astryxdesign/core/Button";
import styles from "./FilterBar.module.css";

/** Event filters — migrated to Astryx: TextInput search, ToggleButton chips, Selector dropdowns. */
export function FilterBar({ onCustomize }: { onCustomize?: () => void }) {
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
          <TextInput label={t("Search events…")} isLabelHidden size="sm" placeholder={t("Search events…")} value={search} onChange={(v) => setSearch(v)} hasClear />
        </div>

        <div className={styles.right}>
          <Selector
            label={t("All specialties")}
            isLabelHidden
            size="sm"
            placeholder={t("All specialties")}
            value={activeDepartment ?? null}
            options={availableDepartments.map((d) => ({ value: d.id, label: t(d.label) }))}
            hasClear
            onChange={(v) => setDepartment((v as Department) || null)}
          />
          <Selector
            label={t("All regions")}
            isLabelHidden
            size="sm"
            placeholder={t("All regions")}
            value={bodyRegion ?? null}
            options={BODY_REGIONS.map((r) => ({ value: r, label: t(BODY_REGION_LABEL[r]) }))}
            hasClear
            onChange={(v) => setBodyRegion((v as BodyRegion) || null)}
          />
          {isFilterActive && (
            <span className={styles.count}>
              <strong>{match.matchCount}</strong> {t("matching")}
            </span>
          )}
          {isFilterActive && <Button label={t("Clear")} variant="ghost" size="sm" onClick={clearFilters} />}
          {onCustomize && <Button label={t("Set up view")} variant="secondary" size="sm" onClick={onCustomize} />}
        </div>
      </div>

      <div className={styles.chips} role="group" aria-label="Category filters">
        {CATEGORIES.map((c) => (
          <ToggleButton key={c.id} label={t(c.label)} size="sm" isPressed={activeCategories.has(c.id)} onPressedChange={() => toggleCategory(c.id)} icon={<CategoryIcon cat={c.id} size={14} color={c.color} />}>
            {t(c.label)}
          </ToggleButton>
        ))}
      </div>
    </div>
  );
}
