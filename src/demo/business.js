// Validate only the versioned response contract; the engine owns recognition.
export function businessRequest(mode, enabled) {
  return mode === "OCR" && enabled ? { businessIntelligence: true } : {};
}
export function businessResultState(result, requested) {
  if (!requested) return "not-requested";
  const b = result?.businessIntelligence;
  if (!b || b.schemaVersion !== 1 || !["scopes", "records", "checks", "links", "issues"].every(k => Array.isArray(b[k]))
      || !Array.isArray(b.source?.evidence)
      || !b.scopes.every(s => Number.isInteger(s.page) && Array.isArray(s.fields))
      || !b.records.every(r => r.roles && Object.values(r.roles).every(Array.isArray))) {
    throw new Error("Business intelligence was not returned in a supported format. Check API capabilities and retry.");
  }
  const claims = [...b.scopes.flatMap(s => s.fields), ...b.records.flatMap(r => Object.values(r.roles).flat())];
  if (!claims.some(c => c.assertion?.state === "OBSERVED") && !b.checks.length) return "empty";
  return "ready";
}
export function observedValue(assertion) {
  if (assertion?.state !== "OBSERVED" || typeof assertion.observedText !== "string"
      || !Number.isInteger(assertion.page) || assertion.page < 1
      || !Array.isArray(assertion.sourceBox) || assertion.sourceBox.length !== 4
      || !assertion.sourceBox.every(Number.isFinite) || assertion.sourceBox[2] <= 0 || assertion.sourceBox[3] <= 0
      || !assertion.evidenceRefs?.length) return null;
  return assertion;
}
