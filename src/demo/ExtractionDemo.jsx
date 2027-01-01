import { useEffect, useRef, useState } from "react";
import Brand from "../Brand.jsx";
import ScreenRecorder from "./ScreenRecorder.jsx";
import "./demo.css";
import { extractionJSON } from "./api.js";
import { businessRequest, businessResultState } from "./business.js";
import BusinessResult from "./BusinessResult.jsx";

const configuredBase = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);
const sampleURL = (file) => `${import.meta.env.BASE_URL}samples/${file}`;
const allModes = ["STREAM", "LATTICE", "OCRSTREAM", "OCR", "HYBRID"];
const publicModes = (modes) => allModes.filter((value) =>
  modes.includes(value) && !(value === "OCRSTREAM" && modes.includes("OCR")));
const sampleModes = (modes) => examples.map((example) => example.id === "scanned" && modes.includes("OCR")
  ? { ...example, mode: "OCR", detail: "Recognise text, tables and document fields from a scan." } : example);
const isImage = (file) => !!file && (/^image\/(png|jpeg)$/i.test(file.type) || /\.(png|jpe?g)$/i.test(file.name));
const readyMessage = "Choose a document and extraction mode, then click Extract.";
const examples = [
  {
    id: "scanned",
    name: "Scanned statement",
    file: "scanned.pdf",
    mode: "OCRSTREAM",
    detail: "Read transaction tables from a scanned statement.",
  },
  {
    id: "invoice",
    name: "Multiline invoice",
    file: "invoice.pdf",
    mode: "LATTICE",
    detail: "Extract invoice items using table borders.",
  },
  {
    id: "statement",
    name: "Two-page statement",
    file: "statement.pdf",
    mode: "STREAM",
    detail: "Extract transactions from a text-based statement.",
  },
  {
    id: "hybrid",
    sample: "invoice",
    name: "Automatic mode selection",
    file: "invoice.pdf",
    mode: "HYBRID",
    detail: "Compare extraction methods and select the strongest result.",
  },
];

function downloadFile(content, type, filename) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function DocumentResult({ document: doc }) {
  return (
    <section className="demo-document">
      <div className="demo-result-bar">
        <strong>Recognised document</strong>
        <button onClick={() => downloadFile(JSON.stringify(doc, null, 2), "application/json", "ocr-document.json")}>Download JSON</button>
        <button onClick={() => downloadFile(doc.text || "", "text/plain", "ocr-text.txt")}>Download text</button>
      </div>
      <p className="demo-note">Document type: {doc.documentType || "Unknown"} · {doc.requiresReview ? "Review recommended" : "Check extracted values against the original"}</p>
      {(doc.pages || []).map((page, index) => (
        <section className="demo-ocr-page" key={page.page ?? index}>
          <h3>Page {page.page ?? index + 1}</h3>
          {page.requiresReview && <p className="demo-warning">This page requires review.</p>}
          <details open>
            <summary>Recognised text (reconstructed reading order)</summary>
            {page.text?.trim() ? <pre className="demo-ocr-text">{page.text}</pre> : <p className="demo-warning">No readable text detected on this page. Review the source image; this does not mean the page is blank.</p>}
          </details>
          {!!page.fields?.length && <details open><summary>Recognised fields ({page.fields.length})</summary>
            <dl className="demo-fields">{page.fields.map((field, i) =>
              <div key={i}><dt>{field.label || field.key}</dt><dd>{String(field.value ?? "")}
                {Number.isFinite(field.minimumOcrConfidence) && field.minimumOcrConfidence >= 0 &&
                  <small title="Lowest source token score. This is not a probability of correctness."> · Raw OCR score {field.minimumOcrConfidence.toFixed(1)}</small>}
                {field.association === "numeric_retry" && <span className="demo-warning"> · Check corrected digits against the original</span>}
                {field.requiresReview && <span className="demo-warning"> · Review</span>}
              </dd></div>)}</dl>
          </details>}
          {!!page.records?.length && <details open>
            <summary>Extracted records ({page.records.length})</summary>
            {page.records.map((record, i) => (
              <section key={i}>
                <strong>{String(record.kind || "Record").replaceAll("_", " ")} {i + 1}</strong>
                {record.requiresReview && <span className="demo-warning"> · Review</span>}
                <dl className="demo-fields">
                  {Object.entries(record.values || {}).map(([name, value]) => (
                    <div key={name}><dt>{name.replaceAll("_", " ")}</dt><dd>{String(value?.text ?? "")}</dd></div>
                  ))}
                </dl>
                {!!record.validations?.length && <ul>{record.validations.map((v, j) =>
                  <li key={j}>{v.status} {v.message || v.code}</li>)}</ul>}
              </section>
            ))}
          </details>}
          {!!page.validations?.length && <details><summary>Validation findings ({page.validations.length})</summary>
            <ul>{page.validations.map((finding, i) => <li key={i}>{finding.status}: {finding.message || finding.code}</li>)}</ul>
          </details>}
          {(page.entities?.length > 0 || page.records?.length > 0 || page.evidence) && <details><summary>Structured data and source evidence</summary><pre className="demo-ocr-text">{JSON.stringify({ entities: page.entities, records: page.records, evidence: page.evidence }, null, 2)}</pre></details>}
        </section>
      ))}
      {!doc.pages?.length && <p className="demo-note">{doc.text?.trim() || "No readable text was reported."}</p>}
    </section>
  );
}
function downloadCSV(table) {
  const url = URL.createObjectURL(
    new Blob([table.csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = table.filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ExtractionDemo() {
  const [apiBase, setApiBase] = useState(configuredBase);
  const [settings, setSettings] = useState("checking");
  const [settingsMessage, setSettingsMessage] = useState(
    "Loading demo settings…",
  );
  const [settingsAttempt, setSettingsAttempt] = useState(0);
  const [uploadsEnabled, setUploadsEnabled] = useState(false);
  const [availableModes, setAvailableModes] = useState(allModes);
  const [maxUploadMiB, setMaxUploadMiB] = useState(20);
  const [maxPages, setMaxPages] = useState(null);
  const [selected, setSelected] = useState(examples[2]);
  const [upload, setUpload] = useState(null);
  const [preview, setPreview] = useState(sampleURL("statement.pdf"));
  const [mode, setMode] = useState("STREAM");
  const [businessEnabled, setBusinessEnabled] = useState(false);
  const business = businessRequest(mode, businessEnabled);
  const [capabilityMessage, setCapabilityMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(readyMessage);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const input = useRef(null);
  const uploadURL = useRef(null);
  const request = useRef(null);

  useEffect(
    () => () => {
      request.current?.abort();
      if (uploadURL.current) URL.revokeObjectURL(uploadURL.current);
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    let active = true;
    async function loadSettings() {
      setSettings("checking");
      setSettingsMessage("Loading demo settings…");
      try {
        let base = configuredBase;
        let config = {};
        const response = await fetch(
          `${import.meta.env.BASE_URL}demo-config.json`,
          { signal: controller.signal, cache: "no-store" },
        );
        if (!response.ok)
          throw new Error("Demo settings could not be loaded. Please reload the settings.");
        config = await response.json();
        base = configuredBase || String(config.apiBaseUrl || "").replace(/\/$/, "");
        if (!base && window.location.hostname.endsWith(".github.io"))
          throw new Error(
            "The live extraction service has not been deployed yet. PDF previews are available.",
          );
        if (
          base &&
          !/^https:\/\//.test(base) &&
          !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(base)
        )
          throw new Error("The extraction service address must use HTTPS.");
        if (active) {
          const configuredModes = publicModes(Array.isArray(config.availableModes) ? config.availableModes : allModes);
          if (configuredModes.length === 0)
            throw new Error("No extraction modes are enabled on this demo.");
          setAvailableModes(configuredModes);
          setMode((value) => configuredModes.includes(value) ? value : configuredModes[0]);
          if (selected && !configuredModes.includes(selected.mode)) {
            const fallback = sampleModes(configuredModes).find((example) => configuredModes.includes(example.mode));
            setSelected(fallback || null);
            if (fallback) setPreview(sampleURL(fallback.file));
          }
          setMaxUploadMiB(Number.isFinite(config.maxUploadMiB) && config.maxUploadMiB > 0
            ? Math.min(20, config.maxUploadMiB) : 20);
          setMaxPages(Number.isInteger(config.maxPages) && config.maxPages > 0 ? config.maxPages : null);
          setApiBase(base);
          setSettings("ready");
          setUploadsEnabled(config.uploadsEnabled !== false);
          setSettingsMessage(
            "Your document is sent for processing only when you click Extract.",
          );
        }
      } catch (err) {
        if (active) {
          setSettings("offline");
          setSettingsMessage(
            err.name === "AbortError"
              ? "Demo settings took too long to load. Please reload the settings."
              : err.message === "Failed to fetch"
                ? "Demo settings could not be loaded. Please reload the settings."
                : err.message,
          );
        }
      } finally {
        clearTimeout(timeout);
      }
    }
    loadSettings();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [settingsAttempt]);

  const visibleExamples = sampleModes(availableModes);
  const incompatibleImage = isImage(upload) && mode !== "OCR";
  async function checkCapabilities() {
    if (busy || request.current || settings !== "ready") return;
    setBusy(true);
    setCapabilityMessage("Checking available modes…");
    request.current = new AbortController();
    try {
      const { response, data } = await extractionJSON(
        `${apiBase}/api/v1/modes`, { method: "GET" }, request.current, 10000);
      const modes = publicModes(Array.isArray(data) ? data : []);
      if (!response.ok || !modes.length) throw new Error("No supported modes were reported.");
      setAvailableModes(modes);
      if (!modes.includes(mode)) setMode(modes.includes("OCR") && mode === "OCRSTREAM" ? "OCR" : modes[0]);
      if (selected) {
        const next = sampleModes(modes).find((item) => item.id === selected.id && modes.includes(item.mode))
          || sampleModes(modes).find((item) => modes.includes(item.mode));
        setSelected(next);
        setPreview(sampleURL(next.file));
      }
      reset();
      setCapabilityMessage("API reports: " + modes.join(", "));
    } catch (error) {
      setCapabilityMessage("Could not check capabilities. Try again or contact the maintainer.");
    } finally {
      request.current = null;
      setBusy(false);
    }
  }
  function reset() {
    setResult(null);
    setError("");
    setStatus("Ready for a fresh extraction.");
  }
  function choose(example) {
    if (busy) return;
    if (upload) {
      setMode(example.mode);
      reset();
      return;
    }
    chooseSample(example);
  }
  function chooseSample(example) {
    if (busy) return;
    if (uploadURL.current) {
      URL.revokeObjectURL(uploadURL.current);
      uploadURL.current = null;
    }
    setSelected(example);
    setUpload(null);
    setMode(example.mode);
    setPreview(sampleURL(example.file));
    input.current.value = "";
    reset();
  }
  function chooseUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (isImage(file) && mode !== "OCR") {
      setError("Choose OCR mode to process PNG or JPEG images.");
      event.target.value = "";
      return;
    }
    if (file.size > maxUploadMiB * 1024 * 1024) {
      setError(`Choose a document no larger than ${maxUploadMiB} MiB.`);
      event.target.value = "";
      return;
    }
    if (uploadURL.current) URL.revokeObjectURL(uploadURL.current);
    uploadURL.current = URL.createObjectURL(file);
    setPreview(uploadURL.current);
    setSelected(null);
    setUpload(file);
    reset();
  }
  async function extract() {
    if (busy || request.current || settings !== "ready" || incompatibleImage || (!upload && !selected)) return;
    setBusy(true);
    setError("");
    setResult(null);
    setStatus("Running the Java extraction engine…");
    request.current = new AbortController();
    try {
      let body;
      if (upload) {
        body = new FormData();
        body.append("file", upload);
        body.append("mode", mode);
        if (business.businessIntelligence) body.append("businessIntelligence", "true");
      } else body = JSON.stringify({ sample: selected.sample || selected.id, mode, ...business });
      const { response, data } = await extractionJSON(
        `${apiBase}/api/v1/extract${upload ? "/upload" : ""}`,
        {
          method: "POST",
          headers: upload ? undefined : { "Content-Type": "application/json" },
          body,
        },
        request.current,
      );
      if (!response.ok) throw new Error(data.error || "Extraction failed.");
      businessResultState(data, business.businessIntelligence);
      if (!Array.isArray(data.tables)) throw new Error("The extraction service returned an invalid result.");
      setResult(data);
      setStatus(
        `Fresh extraction complete · ${data.tables.length} table${data.tables.length === 1 ? "" : "s"} · ${data.seconds}s${data.libraryVersion ? ` · ExtractPDF4J ${data.libraryVersion}` : ""}`,
      );
    } catch (err) {
      setError(
        err.name === "AbortError"
          ? "Extraction timed out. Please retry with a smaller PDF."
          : err.message === "Failed to fetch"
            ? "Cannot reach the extraction service. Please retry shortly."
            : err.message,
      );
    } finally {
      request.current = null;
      setBusy(false);
    }
  }
  const command = (
    upload
      ? [
          `curl -X POST "${apiBase || "https://YOUR-API-HOST"}/api/v1/extract/upload"`,
          '-F "file=@your-document.pdf"',
          `-F "mode=${mode}"`,
          ...(business.businessIntelligence ? ['-F "businessIntelligence=true"'] : []),
        ]
      : [
          `curl -X POST "${apiBase || "https://YOUR-API-HOST"}/api/v1/extract"`,
          '-H "Content-Type: application/json"',
          `-d '${JSON.stringify({ sample: selected?.sample || selected?.id || "statement", mode, ...business })}'`,
        ]
  ).join(" \\\n  ");

  return (
    <div className="pdf-demo">
      <header className="demo-header">
        <Brand />
        <span className="demo-eyebrow">JAVA PDF EXTRACTION</span>
        <nav
          style={{
            marginLeft: "auto",
            display: "flex",
            gap: 18,
            flexWrap: "wrap",
            fontSize: 14,
          }}
        >
          <a
            href="https://extractpdf4j.github.io/ExtractPDF4J/"
            target="_blank"
            rel="noreferrer"
          >
            Documentation
          </a>
          <a
            href="https://github.com/ExtractPDF4J/ExtractPDF4J"
            target="_blank"
            rel="noreferrer"
          >
            Java library
          </a>
          <a
            href="https://github.com/ExtractPDF4J/ExtractPDF4J-WebReact"
            target="_blank"
            rel="noreferrer"
          >
            Web app source
          </a>
        </nav>
      </header>
      {new URLSearchParams(window.location.search).has("record") && (
        <ScreenRecorder />
      )}
      <main className="demo-main">
        <div className="demo-eyebrow">FROM DOCUMENT TO DATA</div>
        <h1>
          Your document contains data.
          <br />
          <span>Put it back to work.</span>
        </h1>
        <p className="demo-intro">
          Choose a synthetic example or upload a document. Extract tables with Java or use OCR for recognised text and structured fields.
        </p>
        <div className="demo-samples" aria-label="Sample documents">
          {visibleExamples.map((example) => (
            <button
              key={example.id}
              disabled={busy || !availableModes.includes(example.mode)}
              onClick={() => choose(example)}
              className={
                "demo-sample" + ((upload ? mode === example.mode : selected?.id === example.id) ? " active" : "")
              }
            >
              <span className="demo-pill">{example.mode}</span>
              <strong>{example.name}</strong>
              <span>{availableModes.includes(example.mode) ? example.detail : "Not available on this demo yet"}</span>
            </button>
          ))}
        </div>
        <aside
          className={"demo-connection " + settings}
          role="status"
          aria-live="polite"
        >
          <div>
            <strong>
              {settings === "ready"
                ? "Ready when you are"
                : settings === "checking"
                  ? "Loading demo settings"
                  : "Demo settings are unavailable"}
            </strong>
            <p>{settingsMessage}</p>{capabilityMessage && <p>{capabilityMessage}</p>}
          </div>
          {settings === "ready" && <button disabled={busy} onClick={checkCapabilities}>Check API capabilities</button>}
          {settings === "offline" && (
            <button onClick={() => setSettingsAttempt((value) => value + 1)}>
              Reload settings
            </button>
          )}
        </aside>
        <p className="demo-note">
          This public demo processes one document at a time. If the service is busy,
          please retry shortly.
        </p>
        {availableModes.length < 4 && (
          <p className="demo-note">
            Live demo: {availableModes.join(", ")}. Other modes are not enabled on this demo.
          </p>
        )}
        {["OCR", "OCRSTREAM", "HYBRID"].includes(mode) && (
          <p className="demo-note">
            OCR can misread text. Review extracted values against the source document. Advanced neural handwriting models are not enabled on this small-host demo.
          </p>
        )}
        {mode === "HYBRID" && (
          <p className="demo-note">
            Hybrid compares text, table-border and OCR extraction. It may take longer than a single mode.
          </p>
        )}
        <section className="demo-workspace">
          <div className="demo-panel">
            <div className="demo-panel-head">
              <h2>Source document</h2>
              <a href={preview} target="_blank" rel="noreferrer">
                Open source
              </a>
            </div>
            {isImage(upload) ? <img className="demo-image-preview" src={preview} alt="Selected image document" /> :
            <iframe title="Selected PDF document" src={preview + (upload ? "" : "#toolbar=0&view=FitH")} />}
            <div className="demo-upload">
              <label htmlFor="pdf-upload">
                Or choose your own {mode === "OCR" ? "PDF, PNG or JPEG" : "PDF"} (up to {maxUploadMiB} MiB{maxPages ? `, ${maxPages} pages` : ""})
              </label>
              <input
                id="pdf-upload"
                ref={input}
                type="file"
                accept={mode === "OCR" ? "application/pdf,image/png,image/jpeg" : "application/pdf"}
                disabled={busy || settings !== "ready" || !uploadsEnabled}
                onChange={chooseUpload}
              />
              {upload && (
                <div>
                  <p>{upload.name}</p>
                  <p className="demo-note">Your document stays selected when you switch parsing modes.</p>
                  <button
                    disabled={busy}
                    onClick={() => chooseSample(visibleExamples.find((example) => example.mode === mode) || visibleExamples.find((example) => availableModes.includes(example.mode)))}
                  >
                    Use sample PDFs
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="demo-panel">
            <div className="demo-panel-head">
              <h2>Extracted data</h2>
              <span className="demo-pill">{mode}</span>
            </div>
            <div className="demo-controls">
              <label htmlFor="extract-mode">
                Extraction mode
                <select
                  id="extract-mode"
                  value={mode}
                  disabled={busy || settings !== "ready"}
                  onChange={(event) => {
                    setMode(event.target.value);
                    reset();
                  }}
                >
                  {availableModes.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <button
                className="demo-primary"
                disabled={busy || settings !== "ready" || incompatibleImage || (!selected && !upload)}
                onClick={extract}
              >
                {busy
                  ? "Extracting…"
                  : settings === "checking"
                    ? "Loading settings…"
                    : mode === "OCR" ? "Extract document" : "Extract tables"}
              </button>
            </div>
            {mode === "OCR" && <label className="demo-note"><input type="checkbox" checked={businessEnabled} disabled={busy || settings !== "ready"} onChange={e => { setBusinessEnabled(e.target.checked); reset(); }} /> Business intelligence (fields, records and reconciliation)</label>}
            {incompatibleImage && <p className="demo-warning">Select OCR mode to extract this image.</p>}
            <p
              className={
                "demo-status" + (error ? " error" : result ? " success" : "")
              }
              role="status"
              aria-live="polite"
            >
              {error || status}
            </p>
            {!result && !busy && !error && (
              <div className="demo-empty">
                <h3>See what comes out.</h3>
                <p>
                  {settings === "ready"
                    ? "Click Extract to run a fresh extraction."
                    : "PDF previews are available while demo settings load."}
                </p>
                <p>
                  STREAM reads text. LATTICE follows borders.
                  <br />
                  {availableModes.includes("OCR") ? "OCR recognises text, tables and fields, including image-only pages." : "OCRSTREAM reads image-only pages."}
                </p>
              </div>
            )}
            {result?.warnings?.map((warning, i) => <p className="demo-warning" key={i}>{warning.page ? `Page ${warning.page}: ` : ""}{warning.message}</p>)}
            {result && !result.tables?.length && <p className="demo-warning">No tables detected. {result.document ? "See the recognised document below." : "This does not establish that the source has no text; try OCR."}</p>}
            {result?.mode === "OCR" && !result.document && <p className="demo-warning">No OCR document details were returned. Check the API version and capabilities.</p>}
            {result?.businessIntelligence && <BusinessResult business={result.businessIntelligence} download={() => downloadFile(JSON.stringify(result.businessIntelligence, null, 2), "application/json", "business-intelligence.json")}/>}
            {result?.document && <DocumentResult document={result.document} />}
            {result?.tables?.map((table, index) => (
              <div key={table.filename}>
                <div className="demo-result-bar">
                  <span>
                    Table {index + 1} · {table.rows.length} rows
                  </span>
                  <button onClick={() => downloadCSV(table)}>
                    Download CSV
                  </button>
                </div>
                <div className="demo-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {table.columns.map((cell, i) => (
                          <th key={i}>{cell}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row, i) => (
                        <tr key={i}>
                          {row.map((cell, j) => (
                            <td key={j}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="demo-note">{table.headerSource}</p>
              </div>
            ))}
          </div>
        </section>
        <details className="demo-technical">
          <summary>Reproduce this extraction</summary>
          <pre>{command}</pre>
          <p>
            Each request runs ExtractPDF4J in an isolated Java process behind
            the Spring Boot API. OCR uses server-side Tesseract. Sample results
            are not cached.
          </p>
        </details>
        <footer className="demo-footer">
          <span>All included documents are synthetic.</span>
          <span>
            Documents are sent to the extraction server for processing. Temporary
            files are deleted after each extraction. Use synthetic or
            non-sensitive documents in this public demo.
          </span>
        </footer>
      </main>
    </div>
  );
}
