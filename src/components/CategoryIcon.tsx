import type { ReactElement } from "react";
import type { EventCategory } from "../data/types";

/**
 * A small, monochrome line icon per event category — so a category is identified by SHAPE, not just
 * colour (colour meanings vary person to person; an icon reads the same for everyone). Renders as an
 * inline `<svg>`, which is valid both in HTML (filter chips, legend) and nested inside another `<svg>`
 * (the timeline markers) — pass `x`/`y` for the nested case.
 */
export function CategoryIcon({
  cat,
  size = 16,
  color = "currentColor",
  x,
  y,
  className,
}: {
  cat: EventCategory;
  size?: number;
  color?: string;
  x?: number;
  y?: number;
  className?: string;
}) {
  const c = color;
  let body: ReactElement;
  switch (cat) {
    case "diagnosis": // clipboard with a pulse line — the record / condition
      body = (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <rect x="9" y="2.5" width="6" height="3" rx="1" fill={c} stroke="none" />
          <path d="M7.5 14 h2.4 l1.4 -3 l1.9 5 l1.1 -2 h2.6" />
        </>
      );
      break;
    case "medication": // capsule / pill
      body = (
        <g transform="rotate(45 12 12)">
          <rect x="3" y="8.5" width="18" height="7" rx="3.5" />
          <line x1="12" y1="8.5" x2="12" y2="15.5" />
        </g>
      );
      break;
    case "bloodwork": // blood drop
      body = <path d="M12 3 C12 3 6 10 6 14.5 A6 6 0 0 0 18 14.5 C18 10 12 3 12 3 Z" fill={c} stroke="none" />;
      break;
    case "treatment": // medical cross in a circle — care given
      body = (
        <>
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="7.5" x2="12" y2="16.5" />
          <line x1="7.5" y1="12" x2="16.5" y2="12" />
        </>
      );
      break;
    case "procedure": // scalpel
      body = (
        <>
          <path d="M3.5 20.5 L13 11" />
          <path d="M13 11 L20.5 3.5 L20.5 8.5 L15.5 11 Z" fill={c} stroke={c} />
        </>
      );
      break;
    case "imaging": // framed image with a scan line
      body = (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="8.3" cy="10" r="1.6" />
          <path d="M4 17.5 l4.5 -4.5 3 3 3.5 -3.5 5 5" />
        </>
      );
      break;
    case "immunization": // syringe
      body = (
        <>
          <path d="M16.5 3.5 L20.5 7.5" />
          <path d="M18.5 5.5 L9 15" />
          <path d="M9 15 L5 19" />
          <path d="M13.5 8.5 l2 2 M11 11 l2 2" />
          <path d="M6.5 17.5 l1.8 1.8" />
        </>
      );
      break;
    case "visit": // stethoscope
      body = (
        <>
          <path d="M5.5 3 v5 a4.5 4.5 0 0 0 9 0 V3" />
          <path d="M4.3 3 h1.4 M13.3 3 h1.4" />
          <path d="M10 12.4 v1.6 a4.6 4.6 0 0 0 4.6 4.6" />
          <circle cx="18" cy="16.5" r="2.4" />
        </>
      );
      break;
    case "milestone": // flag
      body = (
        <>
          <line x1="6" y1="3" x2="6" y2="21" />
          <path d="M6 4 h11 l-2.5 3.6 l2.5 3.6 H6 Z" fill={c} stroke={c} />
        </>
      );
      break;
    default:
      body = <circle cx="12" cy="12" r="6" fill={c} stroke="none" />;
  }
  return (
    <svg
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={c}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {body}
    </svg>
  );
}
