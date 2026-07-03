/**
 * Recall rules — the deterministic heart of the app.
 *
 * Maps a billing code (EBM-Ziffer) or a vaccination/DMP event to a recall
 * interval. Entering the event on a date yields the next recall date by simple
 * calendar math. NO clinical inference happens here — these are administrative
 * scheduling defaults a practice configures once, not medical recommendations.
 *
 * The intervals below are sensible German-Hausarzt starting values (STIKO /
 * EBM-oriented). They are DEFAULTS meant to be reviewed and overridden per
 * practice; the app surfaces that explicitly. Where the statutory rhythm varies
 * (e.g. DMP documentation can be quarterly or half-yearly by programme), the
 * note says so and the interval is editable at recall-creation time.
 */

export type Category = "Vorsorge" | "Impfung" | "DMP" | "Verordnung" | "Sonstige";

export interface RecallRule {
  id: string;
  /** EBM-Ziffer or programme code, where one cleanly applies. */
  ziffer?: string;
  label: string;
  category: Category;
  /** Default recall interval in months, or null for one-time (no recall). */
  intervalMonths: number | null;
  /** Human note: statutory nuance, age gate, seasonality. */
  note?: string;
}

/**
 * Disclaimer shown in the UI. These are administrative defaults, editable per
 * practice; nothing here is a medical recommendation, and every recall is a
 * reminder the doctor acts on, not an automated clinical action.
 */
export const RULES_DISCLAIMER =
  "Die Intervalle sind konfigurierbare Voreinstellungen für die Terminplanung, " +
  "keine medizinische Empfehlung. Jeder Recall ist eine Erinnerung — die " +
  "ärztliche Entscheidung bleibt unberührt.";

export const RECALL_RULES: RecallRule[] = [
  {
    id: "checkup-35",
    ziffer: "01732",
    label: "Gesundheitsuntersuchung (Check-up), ab 35 J.",
    category: "Vorsorge",
    intervalMonths: 36,
    note: "Ab 35 Jahren alle 3 Jahre.",
  },
  {
    id: "checkup-einmalig",
    ziffer: "01732",
    label: "Gesundheitsuntersuchung, 18–34 J. (einmalig)",
    category: "Vorsorge",
    intervalMonths: null,
    note: "Einmaliger Anspruch — kein wiederkehrender Recall.",
  },
  {
    id: "hautkrebs-screening",
    ziffer: "01745",
    label: "Hautkrebs-Screening, ab 35 J.",
    category: "Vorsorge",
    intervalMonths: 24,
    note: "Ab 35 Jahren alle 2 Jahre.",
  },
  {
    id: "krebsfrueh-frau",
    ziffer: "01730",
    label: "Krebsfrüherkennung Frau",
    category: "Vorsorge",
    intervalMonths: 12,
    note: "Jährlicher Anspruch.",
  },
  {
    id: "krebsfrueh-mann",
    ziffer: "01731",
    label: "Krebsfrüherkennung Mann, ab 45 J.",
    category: "Vorsorge",
    intervalMonths: 12,
    note: "Jährlicher Anspruch ab 45 Jahren.",
  },
  {
    id: "dmp-doku",
    label: "DMP-Dokumentation (Diabetes, KHK, COPD, Asthma, HI)",
    category: "DMP",
    intervalMonths: 3,
    note: "Dokumentationsintervall je Programm — meist quartalsweise, teils halbjährlich. Intervall bei Anlage prüfen.",
  },
  {
    id: "impf-tdap",
    label: "Tetanus / Diphtherie / Pertussis (Td/Tdap) — Auffrischung",
    category: "Impfung",
    intervalMonths: 120,
    note: "Auffrischung alle 10 Jahre (STIKO).",
  },
  {
    id: "impf-fsme",
    label: "FSME — Auffrischung",
    category: "Impfung",
    intervalMonths: 60,
    note: "Nach Grundimmunisierung: 1. Auffrischung nach 3 Jahren, danach alle 5 Jahre (herstellerabhängig). Intervall prüfen.",
  },
  {
    id: "impf-influenza",
    label: "Influenza — jährliche Impfung",
    category: "Impfung",
    intervalMonths: 12,
    note: "Jährlich, i. d. R. im Herbst (Okt–Nov).",
  },
  {
    id: "impf-pneumokokken",
    label: "Pneumokokken — Auffrischung, ab 60 J.",
    category: "Impfung",
    intervalMonths: 72,
    note: "Wiederholung frühestens nach 6 Jahren, individuelle STIKO-Indikation.",
  },
  {
    id: "dauerrezept",
    label: "Langzeitverordnung / Dauerrezept — Kontrolle",
    category: "Verordnung",
    intervalMonths: 3,
    note: "Regelmäßige Verordnungskontrolle, Intervall praxisabhängig.",
  },
  {
    id: "kontrolltermin",
    label: "Wiedervorstellung / Kontrolltermin (frei)",
    category: "Sonstige",
    intervalMonths: 3,
    note: "Freier Kontrolltermin — Intervall bei Anlage frei wählbar.",
  },
];

export function ruleById(id: string): RecallRule | undefined {
  return RECALL_RULES.find((r) => r.id === id);
}

/** Rules that produce a recurring recall (excludes one-time entitlements). */
export function recallableRules(): RecallRule[] {
  return RECALL_RULES.filter((r) => r.intervalMonths !== null);
}

// ---------------------------------------------------------------------------
// Date math — deterministic, calendar-correct month addition.
// ---------------------------------------------------------------------------

/** Today's date as an ISO yyyy-mm-dd string in local time. */
export function todayISO(): string {
  const d = new Date();
  return toISODate(d);
}

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Add `months` calendar months to an ISO date, clamping the day so e.g.
 * 31 Jan + 1 month = 28/29 Feb rather than spilling into March.
 */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const base = new Date(y, m - 1, d);
  const targetMonthIndex = base.getMonth() + months;
  const targetYear = base.getFullYear() + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const daysInTarget = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, daysInTarget);
  return toISODate(new Date(targetYear, normalizedMonth, clampedDay));
}

/** Whole days from today until `iso` (negative = overdue). */
export function daysUntil(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - midnight) / 86_400_000);
}

/** Format an ISO date as German dd.mm.yyyy. */
export function formatDE(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

export type DueBucket = "overdue" | "soon" | "later";

/** Bucket a recall by urgency: overdue, due within 30 days, or later. */
export function dueBucket(iso: string): DueBucket {
  const days = daysUntil(iso);
  if (days < 0) return "overdue";
  if (days <= 30) return "soon";
  return "later";
}
