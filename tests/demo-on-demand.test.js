import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import React from "react";
import TestRenderer from "react-test-renderer";

const { act, create } = TestRenderer;
const testDir = dirname(fileURLToPath(import.meta.url));
const temp = await mkdtemp(join(testDir, ".render-"));
const output = join(temp, "demo.mjs");
await build({
  entryPoints: [join(testDir, "../src/demo/ExtractionDemo.jsx")],
  outfile: output,
  bundle: true,
  platform: "node",
  format: "esm",
  jsx: "automatic",
  external: ["react", "react/jsx-runtime"],
  loader: { ".css": "empty" },
  define: {
    "import.meta.env.VITE_API_BASE_URL": '""',
    "import.meta.env.BASE_URL": '"/"',
  },
});
const { default: Demo } = await import(pathToFileURL(output));
after(() => rm(temp, { recursive: true, force: true }));

const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;
let renderer;
afterEach(async () => {
  if (renderer) await act(async () => renderer.unmount());
  renderer = undefined;
  globalThis.fetch = originalFetch;
  globalThis.window = originalWindow;
});

const config = {
  apiBaseUrl: "https://api.example.test",
  availableModes: ["STREAM", "LATTICE", "OCRSTREAM"],
  maxUploadMiB: 5,
  maxPages: 2,
};
const extraction = {
  tables: [{ filename: "table.csv", columns: ["Item"], rows: [["Test"]], csv: "Item\nTest" }],
  seconds: 1,
};
const json = (data) => new Response(JSON.stringify(data), {
  headers: { "Content-Type": "application/json" },
});
async function mount(fetcher) {
  globalThis.fetch = fetcher;
  globalThis.window = { location: { hostname: "extractpdf4j.github.io", search: "" } };
  await act(async () => {
    renderer = create(React.createElement(Demo), {
      createNodeMock: () => ({ value: "" }),
    });
  });
}
const extractButton = () => renderer.root.findAllByType("button")
  .find((button) => button.props.className === "demo-primary");

test("opening, selecting a sample/mode and choosing a file never call the API", async () => {
  const calls = [];
  await mount(async (url) => {
    calls.push(url);
    assert.equal(url, "/demo-config.json");
    return json(config);
  });
  assert.equal(extractButton().props.disabled, false);
  assert.match(JSON.stringify(renderer.toJSON()), /Ready when you are/);
  await act(async () => renderer.root.findAllByType("button")
    .find((button) => button.props.className?.includes("demo-sample") &&
      button.findAllByType("strong")[0]?.children[0] === "Multiline invoice")
    .props.onClick());
  await act(async () => renderer.root.findByType("select")
    .props.onChange({ target: { value: "OCRSTREAM" } }));
  assert.deepEqual(renderer.root.findByType("select").findAllByType("option")
    .map((option) => option.children[0]), config.availableModes);
  const file = new File(["%PDF-test"], "test.pdf", { type: "application/pdf" });
  await act(async () => renderer.root.findAllByType("input").find(n => n.props.type === "file")
    .props.onChange({ target: { files: [file], value: "test.pdf" } }));
  assert.deepEqual(calls, ["/demo-config.json"]);
});

test("one explicit click sends the chosen mode once, with no health probe", async () => {
  const calls = [];
  let finish;
  await mount(async (url, options) => {
    calls.push({ url, options });
    if (url === "/demo-config.json") return json(config);
    return new Promise((resolve) => { finish = resolve; });
  });
  await act(async () => renderer.root.findByType("select")
    .props.onChange({ target: { value: "LATTICE" } }));
  const click = extractButton().props.onClick;
  let pending;
  act(() => { pending = click(); click(); });
  assert.equal(extractButton().props.disabled, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, "https://api.example.test/api/v1/extract");
  assert.equal(calls[1].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[1].options.body), { sample: "statement", mode: "LATTICE" });
  await act(async () => { finish(json(extraction)); await pending; });
  assert.equal(extractButton().props.disabled, false);
  assert.match(JSON.stringify(renderer.toJSON()), /Fresh extraction complete/);
});

test("a PDF is uploaded only after Extract tables is clicked", async () => {
  const calls = [];
  await mount(async (url, options) => {
    calls.push({ url, options });
    return json(url === "/demo-config.json" ? config : extraction);
  });
  const file = new File(["%PDF-test"], "test.pdf", { type: "application/pdf" });
  await act(async () => renderer.root.findAllByType("input").find(n => n.props.type === "file")
    .props.onChange({ target: { files: [file], value: "test.pdf" } }));
  assert.equal(calls.length, 1);
  await act(async () => extractButton().props.onClick());
  assert.equal(calls[1].url, "https://api.example.test/api/v1/extract/upload");
  assert.equal(calls[1].options.body.get("file").name, "test.pdf");
  assert.equal(calls[1].options.body.get("mode"), "STREAM");
});

test("busy responses allow a manual retry without background API calls", async () => {
  let apiCalls = 0;
  await mount(async (url) => {
    if (url === "/demo-config.json") return json(config);
    apiCalls++;
    return apiCalls === 1 ? new Response("Busy", { status: 429 }) : json(extraction);
  });
  await act(async () => extractButton().props.onClick());
  assert.match(JSON.stringify(renderer.toJSON()), /Service busy/);
  assert.equal(extractButton().props.disabled, false);
  assert.equal(apiCalls, 1);
  await act(async () => extractButton().props.onClick());
  assert.equal(apiCalls, 2);
});

test("reloading failed settings contacts only the static configuration file", async () => {
  const calls = [];
  await mount(async (url) => {
    calls.push(url);
    return calls.length === 1 ? new Response("Unavailable", { status: 503 }) : json(config);
  });
  assert.equal(extractButton().props.disabled, true);
  await act(async () => renderer.root.findAllByType("button")
    .find((button) => button.children[0] === "Reload settings").props.onClick());
  assert.deepEqual(calls, ["/demo-config.json", "/demo-config.json"]);
  assert.equal(extractButton().props.disabled, false);
});


test("Hybrid card selects the invoice without an API call, then extracts only on click", async () => {
  const calls = [];
  await mount(async (url, options) => {
    calls.push({ url, options });
    return json(options?.method === "POST" ? extraction : {
      ...config, availableModes: [...config.availableModes, "HYBRID"],
    });
  });
  const card = renderer.root.findAllByType("button").find((button) =>
    button.props.className?.includes("demo-sample") &&
    button.findAllByType("strong")[0]?.children[0] === "Automatic mode selection");
  assert.equal(card.props.disabled, false);
  await act(async () => card.props.onClick());
  assert.equal(renderer.root.findByType("select").props.value, "HYBRID");
  assert.equal(calls.length, 1);
  await act(async () => extractButton().props.onClick());
  assert.equal(calls.length, 2);
  assert.deepEqual(JSON.parse(calls[1].options.body), { sample: "invoice", mode: "HYBRID" });
});


test("results report the API library version rather than the website release", async () => {
  const calls = [];
  await mount(async (url, options) => {
    calls.push(url);
    return json(options?.method === "POST"
      ? { ...extraction, libraryVersion: "2.3.1" } : config);
  });
  assert.deepEqual(calls, ["/demo-config.json"]);
  await act(async () => extractButton().props.onClick());
  assert.match(JSON.stringify(renderer.toJSON()), /ExtractPDF4J 2\.3\.1/);
});

test("uploaded PDFs survive every mode card and dropdown change until samples are explicitly selected", async () => {
  const calls = [];
  const modes = ["STREAM", "LATTICE", "OCRSTREAM", "HYBRID"];
  await mount(async (url, options) => {
    calls.push({ url, options });
    return json(options?.method === "POST" ? extraction : { ...config, availableModes: modes });
  });
  const file = new File(["%PDF-uploaded-content"], "my-statement.pdf", { type: "application/pdf" });
  await act(async () => renderer.root.findAllByType("input").find(n => n.props.type === "file").props.onChange({
    target: { files: [file], value: file.name },
  }));
  const preview = renderer.root.findByType("iframe").props.src;
  for (const mode of modes) {
    const before = calls.length;
    const card = renderer.root.findAllByType("button").find((button) =>
      button.props.className?.includes("demo-sample") &&
      button.findAllByType("span")[0]?.children[0] === mode);
    await act(async () => card.props.onClick());
    assert.equal(renderer.root.findByType("select").props.value, mode);
    assert.equal(renderer.root.findByType("iframe").props.src, preview);
    assert.match(JSON.stringify(renderer.toJSON()), /my-statement\.pdf/);
    assert.equal(calls.length, before);
    await act(async () => renderer.root.findByType("select").props.onChange({ target: { value: mode } }));
    assert.equal(renderer.root.findByType("iframe").props.src, preview);
    assert.equal(calls.length, before);
    await act(async () => extractButton().props.onClick());
    const request = calls.at(-1);
    assert.equal(request.url, config.apiBaseUrl + "/api/v1/extract/upload");
    assert.equal(request.options.body.get("mode"), mode);
    assert.equal(request.options.body.get("file").name, file.name);
    assert.equal(await request.options.body.get("file").text(), await file.text());
  }
  const before = calls.length;
  await act(async () => renderer.root.findAllByType("button")
    .find((button) => button.children[0] === "Use sample PDFs").props.onClick());
  assert.equal(calls.length, before);
  assert.notEqual(renderer.root.findByType("iframe").props.src, preview);
  assert.doesNotMatch(JSON.stringify(renderer.toJSON()), /my-statement\.pdf/);
  await act(async () => extractButton().props.onClick());
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), { sample: "invoice", mode: "HYBRID" });
});

test("unified OCR replaces OCRSTREAM publicly, retains explicit-only requests and displays page diagnostics", async () => {
  const calls = [];
  await mount(async (url, options) => {
    calls.push({ url, options });
    return json(options?.method === "POST" ? {
      mode: "OCR", libraryVersion: "2.4.0", tables: [], seconds: 3,
      resultStatus: "TEXT_ONLY",
      warnings: [{ code: "PAGE_NO_TEXT", page: 2, message: "OCR found no readable text on this page." }],
      document: { documentType: "RECEIPT", text: "GP visit NZD 50.00", requiresReview: true,
        pages: [{ page: 1, text: "GP visit NZD 50.00", fields: [{ label: "Total", value: "50.00", requiresReview: true,
          association: "numeric_retry", minimumOcrConfidence: 71.25 }, { label: "Ref", value: "Q", minimumOcrConfidence: -1 }],
          records: [{ kind: "RECEIPT_LINE", requiresReview: true, values: { unit_price: { text: "50.00" } },
            validations: [{ status: "UNVERIFIED", message: "Verify receipt amount" }] }] },
          { page: 2, text: "", requiresReview: true }] },
    } : { ...config, availableModes: [...config.availableModes, "OCR", "HYBRID"] });
  });
  assert.deepEqual(renderer.root.findByType("select").findAllByType("option").map(o => o.children[0]),
    ["STREAM", "LATTICE", "OCR", "HYBRID"]);
  const card = renderer.root.findAllByType("button").find(button => button.props.className?.includes("demo-sample") &&
    button.findAllByType("span")[0]?.children[0] === "OCR");
  await act(async () => card.props.onClick());
  assert.equal(calls.length, 1);
  await act(async () => extractButton().props.onClick());
  assert.deepEqual(JSON.parse(calls[1].options.body), { sample: "scanned", mode: "OCR" });
  const rendered = JSON.stringify(renderer.toJSON());
  assert.ok(renderer.root.findAllByType("dt").some(node => node.children[0] === "unit price"));
  assert.ok(renderer.root.findAllByType("li").some(node => node.children.includes("Verify receipt amount")));
  assert.ok(rendered.includes("71.3") && !rendered.includes("-1.0"));
  assert.ok(rendered.includes("Check corrected digits"));
  for (const expected of ["GP visit NZD 50.00", "Total", "Review recommended", "No readable text detected on this page", "No tables detected", "Download JSON", "Download text"]) assert.ok(rendered.includes(expected), expected);
});

test("image uploads stay local until an explicit OCR request and cannot be submitted in table mode", async () => {
  const calls = [];
  await mount(async (url, options) => {
    calls.push({ url, options });
    return json(options?.method === "POST" ? { ...extraction, mode: "OCR", document: { pages: [] } } :
      { ...config, availableModes: ["STREAM", "OCR", "HYBRID"] });
  });
  await act(async () => renderer.root.findByType("select").props.onChange({ target: { value: "OCR" } }));
  const file = new File(["synthetic"], "scan.png", { type: "image/png" });
  await act(async () => renderer.root.findAllByType("input").find(n => n.props.type === "file").props.onChange({ target: { files: [file], value: file.name } }));
  assert.ok(renderer.root.findAllByType("img").some(img => img.props.alt === "Selected image document"));
  await act(async () => renderer.root.findByType("select").props.onChange({ target: { value: "STREAM" } }));
  assert.equal(extractButton().props.disabled, true);
  assert.equal(calls.length, 1);
  await act(async () => renderer.root.findByType("select").props.onChange({ target: { value: "OCR" } }));
  await act(async () => extractButton().props.onClick());
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.body.get("file").name, "scan.png");
  assert.equal(calls[1].options.body.get("mode"), "OCR");
});

test("capability check is manual and can fall back to an older server without sending a document", async () => {
  const calls = [];
  await mount(async (url, options) => {
    calls.push({ url, options });
    return json(url === "/demo-config.json" ? { ...config, availableModes: ["STREAM", "OCR", "HYBRID"] } : config.availableModes);
  });
  assert.equal(calls.length, 1);
  await act(async () => renderer.root.findAllByType("button").find(b => b.children[0] === "Check API capabilities").props.onClick());
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, config.apiBaseUrl + "/api/v1/modes");
  assert.equal(calls[1].options.method, "GET");
  assert.deepEqual(renderer.root.findByType("select").findAllByType("option").map(o => o.children[0]), config.availableModes);
});

test("business OCR is opt-in, displays empty and missing-result states without asserting candidates", async () => {
  const calls = [];
  const empty = { schemaVersion:1, scopes:[{page:1,kind:"UNRESOLVED",fields:[{role:"total", assertion:{state:"UNRESOLVED",candidateNotAsserted:"SHOULD_NOT_RENDER"}}]}], records:[], checks:[], links:[], issues:[], source:{evidence:[]} };
  let reply = { ...extraction, mode:"OCR", businessIntelligence:empty };
  await mount(async (url, options) => {
    if (url === "/demo-config.json") return json({...config, availableModes:["STREAM","OCR"]});
    calls.push(JSON.parse(options.body)); return json(reply);
  });
  await act(async () => renderer.root.findByType("select").props.onChange({target:{value:"OCR"}}));
  await act(async () => renderer.root.findAllByType("input").find(n => n.props.type === "checkbox").props.onChange({target:{checked:true}}));
  await act(async () => extractButton().props.onClick());
  assert.equal(calls.length, 1);
  assert.equal(calls[0].businessIntelligence, true);
  assert.match(JSON.stringify(renderer.toJSON()), /No supported business values/);
  assert.doesNotMatch(JSON.stringify(renderer.toJSON()), /SHOULD_NOT_RENDER/);
  reply = extraction;
  await act(async () => extractButton().props.onClick());
  assert.match(JSON.stringify(renderer.toJSON()), /Business intelligence was not returned/);
  assert.doesNotMatch(JSON.stringify(renderer.toJSON()), /No supported business values/);
});
test("business OCR reports backend errors and timeouts", async () => {
  let failure = 503;
  await mount(async (url) => {
    if (url === "/demo-config.json") return json({...config, availableModes:["STREAM","OCR"]});
    if (failure === 503) return new Response(JSON.stringify({error:"Business intelligence is not available on this deployment."}), {status:503,headers:{"Content-Type":"application/json"}});
    throw new DOMException("deadline", "AbortError");
  });
  await act(async () => renderer.root.findByType("select").props.onChange({target:{value:"OCR"}}));
  await act(async () => renderer.root.findAllByType("input").find(n => n.props.type === "checkbox").props.onChange({target:{checked:true}}));
  await act(async () => extractButton().props.onClick());
  assert.match(JSON.stringify(renderer.toJSON()), /not available on this deployment/);
  failure = 504;
  await act(async () => extractButton().props.onClick());
  assert.match(JSON.stringify(renderer.toJSON()), /Extraction timed out/);
  assert.equal(extractButton().props.disabled, false);
});
test("business view renders signed observed evidence and mismatch without changing the source", async () => {
  const value = {state:"OBSERVED",observedText:"-30.00",page:2,sourceBox:[3,4,20,10],method:"literal",minimumRawConfidence:88,evidenceRefs:["token-2"]};
  const claim = {role:"total",assertion:value};
  const business = {schemaVersion:1,scopes:[{page:2,kind:"CLAIM",fields:[claim]}],records:[],links:[],issues:[],source:{evidence:[]},
    checks:[{page:2,status:"MISMATCH",formula:"sum = total",target:claim,inputs:[claim],derived:{state:"DERIVED",value:"-31.00",currency:"NZD"},difference:"-1.00"}]};
  await mount(async url => json(url === "/demo-config.json" ? {...config,availableModes:["STREAM","OCR"]} : {...extraction,businessIntelligence:business}));
  await act(async () => renderer.root.findByType("select").props.onChange({target:{value:"OCR"}}));
  await act(async () => renderer.root.findAllByType("input").find(n => n.props.type === "checkbox").props.onChange({target:{checked:true}}));
  await act(async () => extractButton().props.onClick());
  const rendered = JSON.stringify(renderer.toJSON());
  assert.match(rendered, /-30.00/);
  assert.match(rendered, /-31.00/);
  assert.match(rendered, /MISMATCH/);
  assert.match(rendered, /Source evidence/);
  assert.match(rendered, /Raw OCR score/);
});
