/**
 * Recall store — the practice's list of scheduled recalls.
 *
 * For the demo this lives in browser localStorage (survives refresh, no server
 * needed, works with networking disabled). A recall can additionally be pushed
 * into the brain's episodic memory via the memory.write bridge — that is the
 * "connects back to the brain" moment: the app is a doorway, the brain is the
 * durable record.
 */

export interface Recall {
  id: string;
  patient: string;
  ruleId: string;
  /** Snapshot of the rule label at creation time (rules may change later). */
  eventLabel: string;
  ziffer?: string;
  /** Date the billing code / event was recorded (ISO yyyy-mm-dd). */
  performedDate: string;
  /** Computed recall date (ISO yyyy-mm-dd). */
  dueDate: string;
  /** Interval used, in months (may be an override of the rule default). */
  intervalMonths: number;
  done: boolean;
  createdAt: number;
}

const STORAGE_KEY = "hbar-health-recalls";

function read(): Recall[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Recall[]) : [];
  } catch {
    return [];
  }
}

function write(recalls: Recall[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recalls));
  } catch {
    // storage full / disabled — demo continues in-memory for this session
  }
}

export function listRecalls(): Recall[] {
  // Soonest due first; done ones sink to the bottom.
  return read().sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
}

export function addRecall(r: Omit<Recall, "id" | "done" | "createdAt">): Recall {
  const recall: Recall = {
    ...r,
    id: `rc-${Date.now()}-${Math.floor(performance.now())}`,
    done: false,
    createdAt: Date.now(),
  };
  const all = read();
  all.push(recall);
  write(all);
  return recall;
}

export function toggleDone(id: string): void {
  write(read().map((r) => (r.id === id ? { ...r, done: !r.done } : r)));
}

export function removeRecall(id: string): void {
  write(read().filter((r) => r.id !== id));
}

export function seedDemoData(): void {
  // Only seed once, and only if empty, so a live demo starts populated but a
  // real practice's data is never overwritten.
  if (read().length > 0) return;
  const now = Date.now();
  const demo: Recall[] = [
    {
      id: `rc-seed-1`,
      patient: "Erika Beispielmann",
      ruleId: "impf-influenza",
      eventLabel: "Influenza — jährliche Impfung",
      performedDate: isoMinus(400),
      dueDate: isoMinus(35),
      intervalMonths: 12,
      done: false,
      createdAt: now,
    },
    {
      id: `rc-seed-2`,
      patient: "Hans Mustermann",
      ruleId: "checkup-35",
      eventLabel: "Gesundheitsuntersuchung (Check-up), ab 35 J.",
      performedDate: isoMinus(1080),
      dueDate: isoPlus(20),
      intervalMonths: 36,
      done: false,
      createdAt: now,
    },
    {
      id: `rc-seed-3`,
      patient: "Ingrid Sommer",
      ruleId: "dmp-doku",
      eventLabel: "DMP-Dokumentation (Diabetes, KHK, COPD, Asthma, HI)",
      performedDate: isoMinus(70),
      dueDate: isoPlus(20),
      intervalMonths: 3,
      done: false,
      createdAt: now,
    },
    {
      id: `rc-seed-4`,
      patient: "Karl Neumann",
      ruleId: "impf-tdap",
      eventLabel: "Tetanus / Diphtherie / Pertussis (Td/Tdap) — Auffrischung",
      performedDate: isoMinus(120),
      dueDate: isoPlus(200),
      intervalMonths: 120,
      done: false,
      createdAt: now,
    },
  ];
  write(demo);
}

export function clearAll(): void {
  write([]);
}

function isoMinus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function isoPlus(days: number): string {
  return isoMinus(-days);
}
