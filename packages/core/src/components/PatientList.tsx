import { useMemo, useState } from "react";
import { getBrand } from "../theme/theme";
import { useDashboard } from "../state/DashboardContext";
import { useI18n } from "../i18n/i18n";
import { ageFromDob } from "../data/derive";
import type { Sex } from "../data/types";
import { eventsForPatient, encountersForPatient } from "../fixtures";
import { workQueueMeta } from "../timeline/queries";
import { NOW } from "../timeline/now";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Selector } from "@astryxdesign/core/Selector";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { SelectableCard } from "@astryxdesign/core/SelectableCard";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Badge } from "@astryxdesign/core/Badge";
import styles from "./PatientList.module.css";

type AgeBand = "all" | "u40" | "mid" | "senior";
const AGE_BANDS: { id: AgeBand; label: string }[] = [
  { id: "all", label: "All" },
  { id: "u40", label: "<40" },
  { id: "mid", label: "40–64" },
  { id: "senior", label: "65+" },
];
const inBand = (age: number, b: AgeBand): boolean =>
  b === "all" || (b === "u40" && age < 40) || (b === "mid" && age >= 40 && age < 65) || (b === "senior" && age >= 65);

type SortId = "overdue" | "lastSeen" | "name";
const SORTS: { id: SortId; label: string }[] = [
  { id: "overdue", label: "Needs attention" },
  { id: "lastSeen", label: "Last seen" },
  { id: "name", label: "Name" },
];

const fmt = (ms: number, lang: string) => new Date(ms).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { month: "short", day: "numeric", year: "numeric" });

/** The sidebar work queue — migrated to Astryx controls + SelectableCard patient rows. */
export function PatientList() {
  const { patients, selectedPatientId, selectPatient } = useDashboard();
  const { t, lang } = useI18n();
  const [query, setQuery] = useState("");
  const [sex, setSex] = useState<"all" | Sex>("all");
  const [band, setBand] = useState<AgeBand>("all");
  const [sort, setSort] = useState<SortId>("overdue");
  const [chips, setChips] = useState({ careGap: false, overdueScreening: false, discharged: false });
  // Brand logo (top-left). Falls back to the built-in "Patient Timeline" mark if none is set or the
  // image fails to load (so an app can ship its logo file later without touching this component).
  const brand = getBrand();
  const [logoBroken, setLogoBroken] = useState(false);
  const showBrandLogo = Boolean(brand?.logo) && !logoBroken;

  const meta = useMemo(() => {
    const m = new Map<string, ReturnType<typeof workQueueMeta> & { meds: string[] }>();
    for (const p of patients) {
      const events = eventsForPatient(p.id);
      m.set(p.id, {
        ...workQueueMeta(events, encountersForPatient(p.id), p, NOW),
        meds: events.filter((e) => e.category === "medication").map((e) => e.title.toLowerCase()),
      });
    }
    return m;
  }, [patients]);

  const toggleChip = (k: keyof typeof chips) => setChips((c) => ({ ...c, [k]: !c[k] }));

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = patients.filter((p) => {
      const md = meta.get(p.id)!;
      if (sex !== "all" && p.sex !== sex) return false;
      if (!inBand(ageFromDob(p.dob), band)) return false;
      if (chips.careGap && !md.careGap) return false;
      if (chips.overdueScreening && !md.overdueScreening) return false;
      if (chips.discharged && !md.recentlyDischarged) return false;
      if (q) {
        const hit = p.name.toLowerCase().includes(q) || p.conditions.some((c) => c.toLowerCase().includes(q)) || md.meds.some((m) => m.includes(q));
        if (!hit) return false;
      }
      return true;
    });
    return filtered.sort((a, b) => {
      const ma = meta.get(a.id)!;
      const mb = meta.get(b.id)!;
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "overdue") return mb.overdue - ma.overdue || (mb.lastSeenMs ?? 0) - (ma.lastSeenMs ?? 0);
      return (mb.lastSeenMs ?? 0) - (ma.lastSeenMs ?? 0);
    });
  }, [patients, meta, query, sex, band, sort, chips]);

  const CHIP_DEFS: { id: keyof typeof chips; label: string }[] = [
    { id: "careGap", label: "Care gaps" },
    { id: "overdueScreening", label: "Overdue screening" },
    { id: "discharged", label: "Recently discharged" },
  ];

  return (
    <div className={styles.wrap}>
      <div className={styles.brand}>
        {showBrandLogo ? (
          <img
            className={styles.brandLogo}
            src={brand!.logo}
            alt={brand!.logoAlt ?? brand!.name}
            onError={() => setLogoBroken(true)}
          />
        ) : (
          <>
            <span className={styles.logo} aria-hidden>
              <span className={styles.logoV} />
              <span className={styles.logoH} />
            </span>
            <span className={styles.brandWord}>{t("Patient Timeline")}</span>
          </>
        )}
      </div>

      <div className={styles.controls}>
        <TextInput label={t("Search name, condition, medication")} isLabelHidden size="sm" placeholder={t("Search name, condition, medication")} value={query} onChange={(v) => setQuery(v)} hasClear />
        <div className={styles.sortRow}>
          <span className={styles.sortLabel}>{t("Sort")}</span>
          <Selector label={t("Sort")} isLabelHidden size="sm" value={sort} options={SORTS.map((s) => ({ value: s.id, label: t(s.label) }))} onChange={(v) => setSort(v as SortId)} />
        </div>
        <div className={styles.chipRow} role="group" aria-label="Filter queue">
          {CHIP_DEFS.map((c) => (
            <ToggleButton key={c.id} label={t(c.label)} size="sm" isPressed={chips[c.id]} onPressedChange={() => toggleChip(c.id)}>
              {t(c.label)}
            </ToggleButton>
          ))}
        </div>
        <SegmentedControl label="Filter by sex" size="sm" value={sex} onChange={(v) => setSex(v as "all" | Sex)}>
          <SegmentedControlItem value="all" label={t("All")} />
          <SegmentedControlItem value="female" label={t("Female")} />
          <SegmentedControlItem value="male" label={t("Male")} />
        </SegmentedControl>
        <SegmentedControl label="Filter by age" size="sm" value={band} onChange={(v) => setBand(v as AgeBand)}>
          {AGE_BANDS.map((b) => (
            <SegmentedControlItem key={b.id} value={b.id} label={t(b.label)} />
          ))}
        </SegmentedControl>
      </div>

      <div className={styles.count}>{t(shown.length === 1 ? "{n} patient" : "{n} patients", { n: shown.length })}</div>

      <div className={styles.list} role="list" aria-label="Patients">
        {shown.map((p) => {
          const md = meta.get(p.id)!;
          return (
            <SelectableCard key={p.id} label={p.name} isSelected={p.id === selectedPatientId} onChange={() => selectPatient(p.id)} variant="transparent" padding={2}>
              <div className={styles.itemInner}>
                <Avatar name={p.name} size="sm" status={md.overdue > 0 ? <Badge variant="error" label={md.overdue} /> : undefined} />
                <span className={styles.info}>
                  <span className={styles.name}>{p.name}</span>
                  <span className={styles.sub}>
                    {ageFromDob(p.dob)} · {p.sex === "female" ? "F" : "M"} · {p.conditions[0]}
                  </span>
                  <span className={styles.queueMeta}>
                    {md.recentlyDischarged && <Badge variant="warning" label={t("Discharged")} />}
                    <span>{t("Seen {date}", { date: md.lastSeenMs ? fmt(md.lastSeenMs, lang) : "—" })}</span>
                  </span>
                </span>
              </div>
            </SelectableCard>
          );
        })}
        {shown.length === 0 && <div className={styles.none}>{t("No patients match.")}</div>}
      </div>
    </div>
  );
}
