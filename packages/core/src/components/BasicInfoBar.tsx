import { useDashboard } from "../state/DashboardContext";
import { ageFromDob } from "../data/derive";
import styles from "./BasicInfoBar.module.css";

const initials = (name: string): string =>
  name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

function Field({
  label,
  children,
  danger,
}: {
  label: string;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <span className={danger ? styles.valDanger : styles.val}>{children}</span>
    </div>
  );
}

/**
 * Constant at-a-glance strip. Reads ONLY the selected patient — it never reacts to
 * timeline selection or filters (spec §6).
 */
export function BasicInfoBar() {
  const { patient } = useDashboard();
  const dob = new Date(patient.dob).toLocaleDateString("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <div className={styles.bar}>
      <div className={styles.identity}>
        <span className={styles.avatar}>{initials(patient.name)}</span>
        <div>
          <div className={styles.name}>{patient.name}</div>
          <div className={styles.meta}>
            {ageFromDob(patient.dob)} yrs · {patient.sex} · DOB {dob}
          </div>
        </div>
      </div>

      <div className={styles.fields}>
        <Field label="Blood type">{patient.bloodType ?? "—"}</Field>
        <Field label="Allergies" danger={patient.allergies.length > 0}>
          {patient.allergies.length ? patient.allergies.join(", ") : "None known"}
        </Field>
        <Field label="Active conditions">{patient.conditions.join(" · ")}</Field>
        <Field label="Primary provider">{patient.primaryProvider ?? "—"}</Field>
      </div>
    </div>
  );
}
