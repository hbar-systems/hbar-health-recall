/**
 * UI-only i18n for Recall.
 *
 * The app is a deterministic rules engine — no LLM, no generated prose. Only
 * interface chrome (labels, buttons, headers, notes, disclaimers) is
 * translated. German rule labels/notes still live in recallRules.ts as the
 * canonical data (and as the snapshot stored on each recall); the English
 * overlay below is looked up by rule id / category, with the German value as a
 * fallback. Billing-code identifiers (EBM-Ziffern like 01732) are never
 * translated — only their descriptive labels.
 */

import type { Category, RecallRule } from "./recallRules";

export type Lang = "de" | "en";

const STORAGE_KEY = "hbar-health-lang";

export function getStoredLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "en") return "en";
  } catch {
    // SSR or blocked localStorage — fall back
  }
  return "de";
}

export function storeLang(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export interface Strings {
  // Nav
  navTitle: string;
  navUebersicht: string;
  navNeu: string;
  navRegeln: string;
  themeLight: string;
  themeDark: string;
  // Recall row
  doneSuffix: string;
  zifferLabel: string;
  rowOpen: string;
  rowDone: string;
  rowDelete: string;
  // Dashboard
  emptyText: string;
  emptyCreateFirst: string;
  emptyLoadDemo: string;
  sectionOverdue: string;
  sectionSoon: string;
  sectionLater: string;
  sectionDone: string;
  newRecallBtn: string;
  confirmClearAll: string;
  clearAllBtn: string;
  // New recall form
  fieldPatient: string;
  patientPlaceholder: string;
  fieldAnlass: string;
  fieldPerformedDate: string;
  fieldInterval: string;
  dueLabel: string;
  saveToBrain: string;
  brainUnavailable: string;
  submitBtn: string;
  cancelBtn: string;
  // Rules table
  thZiffer: string;
  thAnlass: string;
  thKategorie: string;
  thIntervall: string;
  thHinweis: string;
  // Footer
  footer: string;
}

const de: Strings = {
  navTitle: "hbar.health · Recall",
  navUebersicht: "Übersicht",
  navNeu: "Neuer Recall",
  navRegeln: "Regeln",
  themeLight: "Hell",
  themeDark: "Dunkel",
  doneSuffix: " · erledigt",
  zifferLabel: "Ziffer",
  rowOpen: "Öffnen",
  rowDone: "Erledigt",
  rowDelete: "Löschen",
  emptyText: "Noch keine Recalls angelegt.",
  emptyCreateFirst: "Ersten Recall anlegen",
  emptyLoadDemo: "Demodaten laden",
  sectionOverdue: "Überfällig",
  sectionSoon: "Bald fällig (≤ 30 Tage)",
  sectionLater: "Später",
  sectionDone: "Erledigt",
  newRecallBtn: "+ Neuer Recall",
  confirmClearAll: "Alle Recalls löschen? (Demo)",
  clearAllBtn: "Alle löschen",
  fieldPatient: "Patient / Patientin",
  patientPlaceholder: "Name",
  fieldAnlass: "Anlass / Abrechnungsziffer",
  fieldPerformedDate: "Leistungsdatum",
  fieldInterval: "Intervall (Monate)",
  dueLabel: "Recall fällig am",
  saveToBrain: "Recall zusätzlich im Praxis-Brain sichern",
  brainUnavailable: " (nur innerhalb des Brains verfügbar)",
  submitBtn: "Recall anlegen",
  cancelBtn: "Abbrechen",
  thZiffer: "Ziffer",
  thAnlass: "Anlass",
  thKategorie: "Kategorie",
  thIntervall: "Intervall",
  thHinweis: "Hinweis",
  footer:
    "Recall erinnert an fällige Vorsorgen, Impfauffrischungen und DMP-Dokumentationen. " +
    "Die Terminintervalle sind konfigurierbare Voreinstellungen, keine medizinische Empfehlung.",
};

const en: Strings = {
  navTitle: "hbar.health · Recall",
  navUebersicht: "Overview",
  navNeu: "New recall",
  navRegeln: "Rules",
  themeLight: "Light",
  themeDark: "Dark",
  doneSuffix: " · done",
  zifferLabel: "Code",
  rowOpen: "Reopen",
  rowDone: "Done",
  rowDelete: "Delete",
  emptyText: "No recalls created yet.",
  emptyCreateFirst: "Create first recall",
  emptyLoadDemo: "Load demo data",
  sectionOverdue: "Overdue",
  sectionSoon: "Due soon (≤ 30 days)",
  sectionLater: "Later",
  sectionDone: "Done",
  newRecallBtn: "+ New recall",
  confirmClearAll: "Delete all recalls? (Demo)",
  clearAllBtn: "Delete all",
  fieldPatient: "Patient",
  patientPlaceholder: "Name",
  fieldAnlass: "Reason / billing code",
  fieldPerformedDate: "Service date",
  fieldInterval: "Interval (months)",
  dueLabel: "Recall due on",
  saveToBrain: "Also save recall in the practice brain",
  brainUnavailable: " (only available inside the brain)",
  submitBtn: "Create recall",
  cancelBtn: "Cancel",
  thZiffer: "Code",
  thAnlass: "Reason",
  thKategorie: "Category",
  thIntervall: "Interval",
  thHinweis: "Note",
  footer:
    "Recall reminds you of due preventive check-ups, vaccination boosters and DMP documentation. " +
    "The scheduling intervals are configurable presets, not a medical recommendation.",
};

const strings: Record<Lang, Strings> = { de, en };

export function t(lang: Lang): Strings {
  return strings[lang];
}

// ---------------------------------------------------------------------------
// Data-driven translations (rule labels/notes, categories, disclaimer)
// ---------------------------------------------------------------------------

const categoryEN: Record<Category, string> = {
  Vorsorge: "Prevention",
  Impfung: "Vaccination",
  DMP: "DMP",
  Verordnung: "Prescription",
  Sonstige: "Other",
};

const ruleLabelEN: Record<string, string> = {
  "checkup-35": "Health check-up, age 35+",
  "checkup-einmalig": "Health check-up, age 18–34 (one-time)",
  "hautkrebs-screening": "Skin cancer screening, age 35+",
  "krebsfrueh-frau": "Cancer screening (women)",
  "krebsfrueh-mann": "Cancer screening (men), age 45+",
  "dmp-doku": "DMP documentation (diabetes, CHD, COPD, asthma, HF)",
  "impf-tdap": "Tetanus / diphtheria / pertussis (Td/Tdap) — booster",
  "impf-fsme": "TBE — booster",
  "impf-influenza": "Influenza — annual vaccination",
  "impf-pneumokokken": "Pneumococcus — booster, age 60+",
  "dauerrezept": "Long-term prescription — review",
  "kontrolltermin": "Follow-up / review appointment (custom)",
};

const ruleNoteEN: Record<string, string> = {
  "checkup-35": "Every 3 years from age 35.",
  "checkup-einmalig": "One-time entitlement — no recurring recall.",
  "hautkrebs-screening": "Every 2 years from age 35.",
  "krebsfrueh-frau": "Annual entitlement.",
  "krebsfrueh-mann": "Annual entitlement from age 45.",
  "dmp-doku":
    "Documentation interval varies by programme — usually quarterly, sometimes half-yearly. Check the interval when creating.",
  "impf-tdap": "Booster every 10 years (STIKO).",
  "impf-fsme":
    "After primary immunisation: first booster after 3 years, then every 5 years (manufacturer-dependent). Check the interval.",
  "impf-influenza": "Annually, usually in autumn (Oct–Nov).",
  "impf-pneumokokken":
    "Repeat no sooner than after 6 years, individual STIKO indication.",
  "dauerrezept": "Regular prescription review, interval depends on the practice.",
  "kontrolltermin": "Custom follow-up — interval freely selectable when creating.",
};

const rulesDisclaimerEN =
  "The intervals are configurable scheduling presets, not a medical recommendation. " +
  "Every recall is a reminder — the physician's decision is unaffected.";

export function ruleLabel(lang: Lang, rule: RecallRule): string {
  if (lang === "en") return ruleLabelEN[rule.id] ?? rule.label;
  return rule.label;
}

export function ruleNote(lang: Lang, rule: RecallRule): string | undefined {
  if (!rule.note) return undefined;
  if (lang === "en") return ruleNoteEN[rule.id] ?? rule.note;
  return rule.note;
}

/** Translate a rule label given only its id (for stored recall snapshots). */
export function ruleLabelById(lang: Lang, id: string, fallback: string): string {
  if (lang === "en") return ruleLabelEN[id] ?? fallback;
  return fallback;
}

export function categoryLabel(lang: Lang, cat: Category): string {
  if (lang === "en") return categoryEN[cat] ?? cat;
  return cat;
}

export function rulesDisclaimer(lang: Lang, deText: string): string {
  return lang === "en" ? rulesDisclaimerEN : deText;
}

// ---------------------------------------------------------------------------
// Interpolated microcopy
// ---------------------------------------------------------------------------

/** Relative-time phrasing for a due date, from whole days until due. */
export function relTimeText(lang: Lang, days: number): string {
  if (lang === "en") {
    if (days < -1) return `${Math.abs(days)} days overdue`;
    if (days === -1) return "overdue since yesterday";
    if (days === 0) return "due today";
    if (days === 1) return "due tomorrow";
    return `in ${days} days`;
  }
  if (days < -1) return `seit ${Math.abs(days)} Tagen überfällig`;
  if (days === -1) return "seit gestern überfällig";
  if (days === 0) return "heute fällig";
  if (days === 1) return "morgen fällig";
  return `in ${days} Tagen`;
}

/** Compact interval phrasing for the rules table. */
export function intervalText(lang: Lang, months: number | null): string {
  if (months === null) return lang === "en" ? "one-time" : "einmalig";
  if (months % 12 === 0) {
    const years = months / 12;
    return lang === "en" ? `${years} yr` : `${years} J.`;
  }
  return lang === "en" ? `${months} mo` : `${months} Mon.`;
}
