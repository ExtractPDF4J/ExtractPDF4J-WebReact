import assert from "node:assert/strict";
import { test } from "node:test";
import { businessRequest, businessResultState, observedValue } from "../src/demo/business.js";
const empty = { schemaVersion: 1, scopes: [], records: [], checks: [], links: [], issues: [], source: { evidence: [] } };
test("OCR business is opt-in; old requests retain exactly their mode", () => {
  assert.deepEqual(businessRequest("STREAM", true), {});
  assert.deepEqual(businessRequest("OCR", false), {});
  assert.deepEqual(businessRequest("OCR", true), { businessIntelligence: true });
});
test("absent and unknown response versions fail closed", () => {
  assert.equal(businessResultState({}, false), "not-requested");
  assert.throws(() => businessResultState({}, true), /not returned/);
  assert.throws(() => businessResultState({ businessIntelligence: { ...empty, schemaVersion: 2 } }, true), /not returned/);
});
test("empty and unresolved results are not asserted; observed geometry stays visible", () => {
  const candidate = {state:"UNRESOLVED", candidateNotAsserted:"50"};
  assert.equal(observedValue(candidate), null);
  const assertion = {state:"OBSERVED", observedText:"-25.00", page:2, sourceBox:[1,2,10,4], evidenceRefs:["r"]};
  assert.equal(observedValue(assertion), assertion);
  assert.equal(observedValue({...assertion, sourceBox:null}), null);
  assert.equal(businessResultState({businessIntelligence: empty}, true), "empty");
  assert.equal(businessResultState({businessIntelligence:{...empty,scopes:[{page:1,fields:[{assertion}]}]}},true), "ready");
});
