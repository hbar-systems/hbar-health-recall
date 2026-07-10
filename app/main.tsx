/**
 * hbar.health — Recall
 *
 * "Übernahme der Bürokratie": record a billing code / vaccination / DMP event,
 * and the practice never misses the follow-up. A deterministic rules engine
 * (recallRules.ts) computes the next recall date; the due-list surfaces what is
 * overdue, due soon, and later. German-first UI. No LLM call — the value is
 * reliability, so nothing here can hallucinate a date.
 */

import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
// HashRouter — the app runs as a brain-app iframe served from a nested base
// path (/api/bf/apps/<id>/); hash routing is self-contained under any base.
import { HashRouter, Routes, Route, Link, useLocation, useNavigate } from "react-router-dom";
import { type Theme, type ThemeColors, getStoredTheme, storeTheme, colors } from "./theme";
import {
  RECALL_RULES,
  RULES_DISCLAIMER,
  recallableRules,
  ruleById,
  addMonths,
  daysUntil,
  formatDE,
  todayISO,
  dueBucket,
  type Category,
  type DueBucket,
} from "./recallRules";
import {
  type Recall,
  listRecalls,
  addRecall,
  toggleDone,
  removeRecall,
  seedDemoData,
  clearAll,
} from "./store";
import { memoryWrite, inBrain } from "./brainBridge";
import {
  type Lang,
  type Strings,
  getStoredLang,
  storeLang,
  t,
  ruleLabel,
  ruleNote,
  ruleLabelById,
  categoryLabel,
  rulesDisclaimer,
  relTimeText,
  intervalText,
} from "./i18n";
import "./styles.css";

// ---------------------------------------------------------------------------
// Shared style helpers
// ---------------------------------------------------------------------------

function inputStyle(c: ThemeColors): React.CSSProperties {
  return {
    width: "100%",
    padding: "0.55rem 0.65rem",
    fontSize: "0.95rem",
    border: `1px solid ${c.border}`,
    borderRadius: 6,
    outline: "none",
    background: c.inputBg,
    color: c.text,
  };
}

function cardStyle(c: ThemeColors): React.CSSProperties {
  return {
    background: c.card,
    border: `1px solid ${c.border}`,
    borderRadius: 10,
    padding: "1rem 1.1rem",
  };
}

function label(c: ThemeColors): React.CSSProperties {
  return { fontSize: "0.8rem", fontWeight: 600, color: c.muted, display: "block", marginBottom: "0.35rem" };
}

// Relative-time phrasing for a due date, localised.
function relTime(iso: string, lang: Lang): string {
  return relTimeText(lang, daysUntil(iso));
}

function bucketColors(c: ThemeColors, b: DueBucket): { bg: string; text: string } {
  if (b === "overdue") return { bg: c.overdueBg, text: c.overdueText };
  if (b === "soon") return { bg: c.soonBg, text: c.soonText };
  return { bg: c.okBg, text: c.okText };
}

// ---------------------------------------------------------------------------
// Nav
// ---------------------------------------------------------------------------

function NavBar({
  s,
  c,
  lang,
  theme,
  onToggleLang,
  onToggleTheme,
}: {
  s: Strings;
  c: ThemeColors;
  lang: Lang;
  theme: Theme;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}) {
  const loc = useLocation();
  const pillStyle: React.CSSProperties = {
    padding: "0.2rem 0.55rem",
    fontSize: "0.75rem",
    fontWeight: 600,
    border: `1px solid ${c.border}`,
    borderRadius: 4,
    background: "transparent",
    color: c.muted,
    cursor: "pointer",
  };
  const linkStyle = (path: string): React.CSSProperties => ({
    textDecoration: "none",
    fontSize: "0.85rem",
    fontWeight: loc.pathname === path ? 600 : 400,
    color: loc.pathname === path ? c.brand : c.muted,
    borderBottom: loc.pathname === path ? `2px solid ${c.brand}` : "2px solid transparent",
    paddingBottom: "0.15rem",
  });
  return (
    <nav
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "0.7rem 0",
        borderBottom: `1px solid ${c.navBorder}`,
        marginBottom: "1.5rem",
        flexWrap: "wrap",
        gap: "0.75rem",
      }}
    >
      <Link to="/" style={{ textDecoration: "none" }}>
        <span style={{ fontSize: "0.9rem", fontWeight: 700, color: c.brand, letterSpacing: "0.04em" }}>
          {s.navTitle}
        </span>
      </Link>
      <div style={{ display: "flex", alignItems: "center", gap: "1.1rem" }}>
        <Link to="/" style={linkStyle("/")}>{s.navUebersicht}</Link>
        <Link to="/neu" style={linkStyle("/neu")}>{s.navNeu}</Link>
        <Link to="/regeln" style={linkStyle("/regeln")}>{s.navRegeln}</Link>
        <button type="button" onClick={onToggleLang} style={pillStyle}>
          {lang === "de" ? "DE → EN" : "EN → DE"}
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          style={pillStyle}
          title={theme === "light" ? s.themeDark : s.themeLight}
        >
          {theme === "light" ? "☀ → ☾" : "☾ → ☀"}
        </button>
      </div>
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Dashboard — the due-list
// ---------------------------------------------------------------------------

function RecallRow({
  r,
  s,
  c,
  lang,
  onToggle,
  onRemove,
}: {
  r: Recall;
  s: Strings;
  c: ThemeColors;
  lang: Lang;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const b = dueBucket(r.dueDate);
  const bc = bucketColors(c, b);
  const eventLabel = ruleLabelById(lang, r.ruleId, r.eventLabel);
  return (
    <div
      style={{
        ...cardStyle(c),
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "1rem",
        opacity: r.done ? 0.5 : 1,
        borderLeft: `4px solid ${r.done ? c.border : bc.text}`,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600, color: c.text, fontSize: "0.98rem" }}>
          {r.patient}
          {r.done && <span style={{ color: c.muted, fontWeight: 400 }}>{s.doneSuffix}</span>}
        </div>
        <div style={{ fontSize: "0.85rem", color: c.muted, marginTop: "0.15rem" }}>
          {eventLabel}
          {r.ziffer && <span> · {s.zifferLabel} {r.ziffer}</span>}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "0.9rem", flexShrink: 0 }}>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontWeight: 600, color: c.text, fontSize: "0.92rem" }}>{formatDE(r.dueDate)}</div>
          {!r.done && (
            <span
              style={{
                display: "inline-block",
                marginTop: "0.2rem",
                fontSize: "0.72rem",
                fontWeight: 600,
                color: bc.text,
                background: bc.bg,
                borderRadius: 4,
                padding: "0.1rem 0.4rem",
              }}
            >
              {relTime(r.dueDate, lang)}
            </span>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <button
            type="button"
            className="rc-small"
            onClick={onToggle}
            style={{ border: `1px solid ${c.border}`, background: c.card, color: c.text }}
          >
            {r.done ? s.rowOpen : s.rowDone}
          </button>
          <button
            type="button"
            className="rc-small"
            onClick={onRemove}
            style={{ border: `1px solid ${c.border}`, background: "transparent", color: c.muted }}
          >
            {s.rowDelete}
          </button>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ s, c, lang }: { s: Strings; c: ThemeColors; lang: Lang }) {
  const [recalls, setRecalls] = useState<Recall[]>(() => listRecalls());
  const refresh = () => setRecalls(listRecalls());

  const groups = useMemo(() => {
    const open = recalls.filter((r) => !r.done);
    return {
      overdue: open.filter((r) => dueBucket(r.dueDate) === "overdue"),
      soon: open.filter((r) => dueBucket(r.dueDate) === "soon"),
      later: open.filter((r) => dueBucket(r.dueDate) === "later"),
      done: recalls.filter((r) => r.done),
    };
  }, [recalls]);

  const section = (title: string, items: Recall[], accent: string) =>
    items.length > 0 && (
      <div style={{ marginBottom: "1.5rem" }}>
        <h3 style={{ fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: "0.06em", color: accent, margin: "0 0 0.6rem 0" }}>
          {title} · {items.length}
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          {items.map((r) => (
            <RecallRow
              key={r.id}
              r={r}
              s={s}
              c={c}
              lang={lang}
              onToggle={() => {
                toggleDone(r.id);
                refresh();
              }}
              onRemove={() => {
                removeRecall(r.id);
                refresh();
              }}
            />
          ))}
        </div>
      </div>
    );

  if (recalls.length === 0) {
    return (
      <div style={{ ...cardStyle(c), textAlign: "center", padding: "2.5rem 1rem" }}>
        <p style={{ color: c.muted, margin: "0 0 1.25rem 0" }}>{s.emptyText}</p>
        <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
          <Link to="/neu">
            <button type="button" className="rc-btn" style={{ background: c.btnBg, color: c.btnText }}>
              {s.emptyCreateFirst}
            </button>
          </Link>
          <button
            type="button"
            className="rc-btn"
            onClick={() => {
              seedDemoData();
              refresh();
            }}
            style={{ background: "transparent", color: c.text, border: `1px solid ${c.border}` }}
          >
            {s.emptyLoadDemo}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {section(s.sectionOverdue, groups.overdue, c.overdueText)}
      {section(s.sectionSoon, groups.soon, c.soonText)}
      {section(s.sectionLater, groups.later, c.okText)}
      {section(s.sectionDone, groups.done, c.muted)}
      <div style={{ marginTop: "1rem", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
        <Link to="/neu">
          <button type="button" className="rc-btn" style={{ background: c.btnBg, color: c.btnText }}>
            {s.newRecallBtn}
          </button>
        </Link>
        <button
          type="button"
          className="rc-small"
          onClick={() => {
            if (confirm(s.confirmClearAll)) {
              clearAll();
              refresh();
            }
          }}
          style={{ border: `1px solid ${c.border}`, background: "transparent", color: c.muted }}
        >
          {s.clearAllBtn}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// New recall form
// ---------------------------------------------------------------------------

function NewRecall({ s, c, lang }: { s: Strings; c: ThemeColors; lang: Lang }) {
  const navigate = useNavigate();
  const rules = recallableRules();
  const [patient, setPatient] = useState("");
  const [ruleId, setRuleId] = useState(rules[0]?.id ?? "");
  const [performedDate, setPerformedDate] = useState(todayISO());
  const [interval, setInterval] = useState<number>(rules[0]?.intervalMonths ?? 12);
  const [saveToBrain, setSaveToBrain] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const rule = ruleById(ruleId);
  const dueDate = performedDate && interval > 0 ? addMonths(performedDate, interval) : "";

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  // When the selected rule changes, adopt its default interval.
  const onSelectRule = (id: string) => {
    setRuleId(id);
    const r = ruleById(id);
    if (r?.intervalMonths) setInterval(r.intervalMonths);
  };

  const grouped = useMemo(() => {
    const cats: Category[] = ["Vorsorge", "Impfung", "DMP", "Verordnung", "Sonstige"];
    return cats
      .map((cat) => ({ cat, items: rules.filter((r) => r.category === cat) }))
      .filter((g) => g.items.length > 0);
  }, [rules]);

  const canSubmit = patient.trim().length > 0 && !!rule && interval > 0 && !!dueDate;

  const submit = async () => {
    if (!canSubmit || !rule) return;
    addRecall({
      patient: patient.trim(),
      ruleId: rule.id,
      eventLabel: rule.label,
      ziffer: rule.ziffer,
      performedDate,
      dueDate,
      intervalMonths: interval,
    });
    if (saveToBrain && inBrain()) {
      const record =
        `Recall angelegt: ${patient.trim()} — ${rule.label}` +
        `${rule.ziffer ? ` (Ziffer ${rule.ziffer})` : ""}. ` +
        `Leistung am ${formatDE(performedDate)}, Recall fällig am ${formatDE(dueDate)}.`;
      try {
        await memoryWrite(record, "episodic", { kind: "recall", ruleId: rule.id, dueDate });
      } catch {
        // non-fatal: the recall is already saved locally
      }
    }
    navigate("/");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={cardStyle(c)}>
        <label style={label(c)}>{s.fieldPatient}</label>
        <input
          style={inputStyle(c)}
          value={patient}
          placeholder={s.patientPlaceholder}
          onChange={(e) => setPatient(e.target.value)}
        />
      </div>

      <div style={cardStyle(c)}>
        <label style={label(c)}>{s.fieldAnlass}</label>
        <select style={inputStyle(c)} value={ruleId} onChange={(e) => onSelectRule(e.target.value)}>
          {grouped.map((g) => (
            <optgroup key={g.cat} label={categoryLabel(lang, g.cat)}>
              {g.items.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.ziffer ? `${r.ziffer} · ` : ""}{ruleLabel(lang, r)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {rule?.note && (
          <p style={{ fontSize: "0.8rem", color: c.muted, margin: "0.6rem 0 0 0", lineHeight: 1.5 }}>{ruleNote(lang, rule)}</p>
        )}
      </div>

      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
        <div style={{ ...cardStyle(c), flex: "1 1 200px" }}>
          <label style={label(c)}>{s.fieldPerformedDate}</label>
          <input
            type="date"
            style={inputStyle(c)}
            value={performedDate}
            onChange={(e) => setPerformedDate(e.target.value)}
          />
        </div>
        <div style={{ ...cardStyle(c), flex: "1 1 160px" }}>
          <label style={label(c)}>{s.fieldInterval}</label>
          <input
            type="number"
            min={1}
            max={240}
            style={inputStyle(c)}
            value={interval}
            onChange={(e) => setInterval(Math.max(0, Number(e.target.value)))}
          />
        </div>
      </div>

      {/* Computed due-date preview */}
      <div
        style={{
          ...cardStyle(c),
          background: c.okBg,
          borderColor: "transparent",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ color: c.okText, fontSize: "0.9rem", fontWeight: 600 }}>{s.dueLabel}</span>
        <span style={{ color: c.okText, fontSize: "1.15rem", fontWeight: 700 }}>
          {dueDate ? formatDE(dueDate) : "—"}
        </span>
      </div>

      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: c.muted }}>
        <input type="checkbox" checked={saveToBrain} onChange={(e) => setSaveToBrain(e.target.checked)} />
        {s.saveToBrain}
        {!inBrain() && <span style={{ fontStyle: "italic" }}>{s.brainUnavailable}</span>}
      </label>

      <div style={{ display: "flex", gap: "0.75rem" }}>
        <button
          type="button"
          className="rc-btn"
          disabled={!canSubmit}
          onClick={submit}
          style={{ background: c.btnBg, color: c.btnText }}
        >
          {s.submitBtn}
        </button>
        <Link to="/">
          <button type="button" className="rc-btn" style={{ background: "transparent", color: c.muted, border: `1px solid ${c.border}` }}>
            {s.cancelBtn}
          </button>
        </Link>
      </div>

      {toast && <div style={{ color: c.okText, fontSize: "0.85rem" }}>{toast}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Rules table
// ---------------------------------------------------------------------------

function RulesTable({ s, c, lang }: { s: Strings; c: ThemeColors; lang: Lang }) {
  const th: React.CSSProperties = {
    textAlign: "left",
    fontSize: "0.75rem",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: c.muted,
    padding: "0.5rem 0.6rem",
    borderBottom: `1px solid ${c.border}`,
  };
  const td: React.CSSProperties = {
    padding: "0.6rem",
    fontSize: "0.86rem",
    color: c.text,
    borderBottom: `1px solid ${c.border}`,
    verticalAlign: "top",
  };
  return (
    <div style={cardStyle(c)}>
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th style={th}>{s.thZiffer}</th>
              <th style={th}>{s.thAnlass}</th>
              <th style={th}>{s.thKategorie}</th>
              <th style={th}>{s.thIntervall}</th>
              <th style={th}>{s.thHinweis}</th>
            </tr>
          </thead>
          <tbody>
            {RECALL_RULES.map((r) => (
              <tr key={r.id}>
                <td style={{ ...td, color: c.muted, whiteSpace: "nowrap" }}>{r.ziffer ?? "—"}</td>
                <td style={{ ...td, fontWeight: 600 }}>{ruleLabel(lang, r)}</td>
                <td style={{ ...td, color: c.muted }}>{categoryLabel(lang, r.category)}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{intervalText(lang, r.intervalMonths)}</td>
                <td style={{ ...td, color: c.muted, maxWidth: 260 }}>{ruleNote(lang, r) ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: "0.78rem", color: c.muted, margin: "1rem 0 0 0", lineHeight: 1.55 }}>{rulesDisclaimer(lang, RULES_DISCLAIMER)}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// App shell
// ---------------------------------------------------------------------------

function App() {
  const [theme, setTheme] = useState<Theme>(getStoredTheme);
  const [lang, setLang] = useState<Lang>(getStoredLang);
  const c = colors(theme);
  const s = t(lang);

  // Seed a populated due-list on first ever load so the demo opens with content.
  useEffect(() => {
    seedDemoData();
  }, []);

  const toggleTheme = () => {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    storeTheme(next);
  };

  const toggleLang = () => {
    const next: Lang = lang === "de" ? "en" : "de";
    setLang(next);
    storeLang(next);
  };

  return (
    <div style={{ minHeight: "100vh", background: c.bg, color: c.text, padding: "0 1rem" }}>
      <div style={{ maxWidth: 720, margin: "0 auto", paddingTop: "1rem", paddingBottom: "3rem" }}>
        <NavBar s={s} c={c} lang={lang} theme={theme} onToggleLang={toggleLang} onToggleTheme={toggleTheme} />
        <Routes>
          <Route path="/" element={<Dashboard s={s} c={c} lang={lang} />} />
          <Route path="/neu" element={<NewRecall s={s} c={c} lang={lang} />} />
          <Route path="/regeln" element={<RulesTable s={s} c={c} lang={lang} />} />
        </Routes>
        <p style={{ fontSize: "0.75rem", color: c.muted, marginTop: "2rem", lineHeight: 1.55 }}>
          {s.footer}
        </p>
      </div>
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(
  <HashRouter>
    <App />
  </HashRouter>
);
