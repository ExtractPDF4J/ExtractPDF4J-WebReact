import React from "react";
import { businessResultState, observedValue } from "./business.js";

const label = s => String(s ?? "").replaceAll("_", " ");
function Claim({ claim }) {
  const a = observedValue(claim.assertion);
  return <div><dt>{label(claim.role)}</dt><dd>{a ? <>
    {a.observedText}
    <details><summary>Source evidence · page {a.page}</summary>
      <small>Box (PDF points, x/y/width/height): {a.sourceBox.map(n => n.toFixed(1)).join(", ")} · {a.method}
        {Number.isFinite(a.minimumRawConfidence) && a.minimumRawConfidence >= 0 ? ` · Raw OCR score ${a.minimumRawConfidence.toFixed(1)} (not calibrated)` : ""}</small>
      <div>Source references: {a.evidenceRefs.join(", ")}</div>
    </details>
  </> : <span className="demo-warning">Unresolved — {label(claim.assertion?.reason || "evidence unavailable")}</span>}</dd></div>;
}
export default function BusinessResult({ business, download }) {
  const state = businessResultState({ businessIntelligence: business }, true);
  return <section className="demo-document" aria-label="Business intelligence results">
    <div className="demo-result-bar"><strong>Business document intelligence</strong>
      <button onClick={download}>Download business JSON</button></div>
    <p className="demo-note">{business.requiresReview ? "Review required. " : ""}Observed values and calculations are separate. Review against the source; raw confidence is not calibrated accuracy.</p>
    {state === "empty" && <p className="demo-warning">No supported business values or reconciliation checks were found. The source may still contain text; review it.</p>}
    {business.scopes.map((s, i) => <section className="demo-ocr-page" key={i}>
      <h3>Page {s.page} · {label(s.kind)}</h3>
      <dl className="demo-fields">{s.fields.map((c, j) => <Claim key={j} claim={c}/>)}</dl>
    </section>)}
    {business.records.map((r, i) => <section className="demo-ocr-page" key={i}>
      <h3>{label(r.kind)} · {r.complete ? "Observed record" : "Incomplete — review"}</h3>
      <dl className="demo-fields">{Object.values(r.roles).flat().map((c, j) => <Claim key={j} claim={c}/>)}</dl>
      {!!r.unresolvedRoles?.length && <p className="demo-warning">Unresolved roles: {r.unresolvedRoles.map(label).join(", ")}</p>}
    </section>)}
    {!!business.checks.length && <details open><summary>Financial reconciliation ({business.checks.length})</summary>
      {business.checks.map((c, i) => <section className="demo-ocr-page" key={i}>
        <strong className={c.status === "RECONCILED" ? "" : "demo-warning"}>{label(c.status)} · page {c.page}</strong>
        <p>{c.formula}</p><p>{c.reason}</p>
        {c.target && <dl className="demo-fields"><Claim claim={c.target}/></dl>}
        {c.derived?.state === "DERIVED" && <p>Derived calculation: {String(c.derived.value)} {c.derived.currency || ""}{c.difference != null ? ` · Difference: ${c.difference}` : ""}</p>}
        <details><summary>Calculation inputs</summary><dl className="demo-fields">{(c.inputs || []).map((v,j) => <Claim key={j} claim={v}/>)}</dl></details>
      </section>)}</details>}
    {!!business.links.length && <details><summary>Cross-page links ({business.links.length})</summary><ul>{business.links.map((l,i) => <li key={i}>{label(l.kind)} · pages {l.fromPage} → {l.toPage}: {l.basis}</li>)}</ul></details>}
    {!!business.issues.length && <details open><summary>Review findings ({business.issues.length})</summary><ul>{business.issues.map((v,i) => <li key={i} className="demo-warning">Page {v.page}: {v.reason}</li>)}</ul></details>}
  </section>;
}
