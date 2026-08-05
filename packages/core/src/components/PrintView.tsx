import type { Patient } from "../data/types";
import type { TimelineEvent } from "../timeline/model";
import { endMs, packRows, snapshotAt } from "../timeline/lanes";
import { timeToX, type Domain } from "../timeline/scale";
import { laneColor } from "../theme/tokens";

const fmt = (ms: number) => new Date(ms).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

/**
 * Print-optimized one-page export of the CURRENT viewport (Feature 3). Rendered into a `print-only`
 * root that `@media print` reveals while hiding the app. Header identifiers · the timeline rendered
 * flat · active problems & meds · generated-on date. Doctors still print for referrals.
 */
export function PrintView({
  patient,
  items,
  view,
  today,
}: {
  patient: Patient;
  items: TimelineEvent[];
  view: Domain;
  today: number;
}) {
  const W = 720;
  const ROW = 15;
  const BAR = 10;
  const xOf = (t: number) => timeToX(t, view, W);
  const inView = (e: TimelineEvent) => endMs(e, today) >= view.start && e.start.getTime() <= view.end;

  const problems = items.filter((e) => e.kind === "problem" && !e.projection && inView(e));
  const meds = items.filter((e) => e.kind === "medication" && !e.projection && inView(e));
  const points = items.filter(
    (e) =>
      (e.kind === "procedure" || e.kind === "lab" || e.kind === "routine") &&
      !e.projection &&
      e.start.getTime() >= view.start &&
      e.start.getTime() <= view.end,
  );
  const snap = snapshotAt(items, today, today);
  const pPack = packRows(problems, today);
  const mPack = packRows(meds, today);

  const pH = Math.max(1, pPack.rowCount) * ROW;
  const mH = Math.max(1, mPack.rowCount) * ROW;
  const medsTop = 20 + pH + 24;
  const evTop = medsTop + mH + 26;
  const H = evTop + 18;
  const todayX = xOf(today);

  const barFor = (e: TimelineEvent, row: number, color: string) => {
    const x1 = Math.max(0, xOf(e.start.getTime()));
    const x2 = Math.min(W, xOf(endMs(e, today)));
    return (
      <rect
        key={e.id}
        x={x1}
        y={row * ROW}
        width={Math.max(2, x2 - x1)}
        height={BAR}
        rx={2}
        fill={color}
        opacity={e.start.getTime() > today ? 0.4 : 0.85}
      />
    );
  };

  return (
    <div className="print-only">
      <div className="print-head">
        <div>
          <div className="print-name">{patient.name}</div>
          <div className="print-ids">
            DOB {fmt(new Date(patient.dob).getTime())} · {patient.sex} · Blood {patient.bloodType ?? "—"}
            {patient.primaryProvider ? ` · ${patient.primaryProvider}` : ""}
          </div>
          <div className="print-allergies">
            Allergies: {patient.allergies.length ? patient.allergies.join(", ") : "None known"}
          </div>
        </div>
        <div className="print-gen">
          <div className="print-gen-label">Timeline export</div>
          <div className="print-gen-range">
            {fmt(view.start)} – {fmt(view.end)}
          </div>
          <div className="print-gen-date">Generated {fmt(today)}</div>
        </div>
      </div>

      <svg className="print-chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {todayX >= 0 && todayX <= W && (
          <line x1={todayX} x2={todayX} y1={0} y2={H} stroke="#b23" strokeWidth={1} strokeDasharray="3 3" />
        )}
        <text x={0} y={13} className="print-cap">
          PROBLEMS
        </text>
        <g transform="translate(0,20)">{pPack.placed.map(({ item, row }) => barFor(item, row, laneColor.problem))}</g>
        <text x={0} y={medsTop - 7} className="print-cap">
          MEDICATIONS
        </text>
        <g transform={`translate(0,${medsTop})`}>{mPack.placed.map(({ item, row }) => barFor(item, row, laneColor.medication))}</g>
        <text x={0} y={evTop - 7} className="print-cap">
          KEY EVENTS
        </text>
        <g transform={`translate(0,${evTop})`}>
          {points.map((p) => (
            <line key={p.id} x1={xOf(p.start.getTime())} x2={xOf(p.start.getTime())} y1={0} y2={10} stroke={laneColor[p.kind]} strokeWidth={1.5} />
          ))}
        </g>
      </svg>

      <div className="print-lists">
        <div>
          <div className="print-list-head">Active problems ({snap.problems.length})</div>
          <ul>
            {snap.problems.map((p) => (
              <li key={p.id}>
                {p.label} <span>· since {p.start.getFullYear()}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="print-list-head">Current medications ({snap.meds.length})</div>
          <ul>
            {snap.meds.map((m) => (
              <li key={m.id}>{m.label}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
