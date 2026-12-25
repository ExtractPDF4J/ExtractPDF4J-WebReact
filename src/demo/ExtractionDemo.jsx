import { useEffect, useRef, useState } from "react";
import Brand from "../Brand.jsx";
import ScreenRecorder from "./ScreenRecorder.jsx";
import "./demo.css";
import { extractionJSON } from "./api.js";

const configuredBase = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);
const sampleURL = (file) => `${import.meta.env.BASE_URL}samples/${file}`;
const legacyModes = ["STREAM", "LATTICE", "OCRSTREAM", "HYBRID"];
const allModes = [...legacyModes, "OCR"];
const isImage = (file) => !!file && ["image/png", "image/jpeg"].includes(file.type);
const readyMessage = "Choose a document and extraction mode, then click Extract tables.";
const ocrExample = {
  id: "intelligent-ocr",
  sample: "scanned",
  name: "Intelligent document OCR",
  file: "scanned.pdf",
  mode: "OCR",
  detail: "Recognize text, document fields and detected tables from scans or photos.",
};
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

function downloadDocument(document) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(document, null, 2)], {type: "application/json"}));
  const link = window.document.createElement("a");
  link.href = url;
  link.download = "ocr-document.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DocumentResult({ document }) {
  return <section className="demo-document-result" aria-label="OCR document result">
    <div className="demo-result-bar">
      <strong>{String(document.documentType || "UNKNOWN").replaceAll("_", " ")}</strong>
      <button onClick={() => downloadDocument(document)}>Download document JSON</button>
    </div>
    <p className="demo-note">Review all values against the source. Review flags identify uncertainty, not verified accuracy.</p>
    {(document.pages || []).map((page) => <section key={page.page} className="demo-document-page">
      <h3>Page {page.page} · Fields</h3>
      {page.fields?.length ? <div className="demo-table-wrap"><table><thead><tr>
        <th>Field</th><th>Observed value</th><th>Review</th>
      </tr></thead><tbody>{page.fields.map((field, i) => <tr key={i}>
        <td>{field.label || field.key}</td><td>{field.value}</td><td>{field.requiresReview ? "Review required" : "Check source"}</td>
      </tr>)}</tbody></table></div> : <p>No labelled fields detected.</p>}
    </section>)}
    <details open><summary>Recognized text</summary><pre className="demo-ocr-text">{document.text || "No text detected."}</pre></details>
  </section>;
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
  const [availableModes, setAvailableModes] = useState(legacyModes);
  const [maxUploadMiB, setMaxUploadMiB] = useState(20);
  const [maxPages, setMaxPages] = useState(null);
  const [selected, setSelected] = useState(examples[2]);
  const [upload, setUpload] = useState(null);
  const [preview, setPreview] = useState(sampleURL("statement.pdf"));
  const [mode, setMode] = useState("STREAM");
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
          let configuredModes = Array.isArray(config.availableModes)
            ? allModes.filter((value) => config.availableModes.includes(value))
            : legacyModes;
          // Candidate OCR is only offered when the running backend confirms support.
          if (configuredModes.includes("OCR")) {
            try {
              const caps = await fetch(`${base}/api/v1/modes`, { signal: controller.signal, cache: "no-store" });
              const modes = caps.ok ? await caps.json() : [];
              if (!Array.isArray(modes) || !modes.includes("OCR")) configuredModes = configuredModes.filter(value => value !== "OCR");
              else configuredModes = configuredModes.filter(value => modes.includes(value) && value !== "OCRSTREAM");
            } catch { configuredModes = configuredModes.filter(value => value !== "OCR"); }
          }
          if (!active) return;
          if (configuredModes.length === 0)
            throw new Error("No extraction modes are enabled on this demo.");
          setAvailableModes(configuredModes);
          setMode((value) => configuredModes.includes(value) ? value : configuredModes[0]);
          if (selected && !configuredModes.includes(selected.mode)) {
            const fallback = [...examples, ocrExample].find((example) => configuredModes.includes(example.mode));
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

  function reset() {
    setResult(null);
    setError("");
    setStatus("Ready for a fresh extraction.");
  }
  function choose(example) {
    if (busy) return;
    if (upload) {
      if (isImage(upload) && example.mode !== "OCR") return;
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
    if (isImage(file) && !availableModes.includes("OCR")) {
      setError("Image uploads require intelligent OCR, which is not available on this backend.");
      event.target.value = "";
      return;
    }
    if (!isImage(file) && file.type && file.type !== "application/pdf") {
      setError("Choose a PDF, PNG or JPEG.");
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
    if (isImage(file)) setMode("OCR");
    reset();
  }
  async function extract() {
    if (busy || request.current || settings !== "ready" || (isImage(upload) && mode !== "OCR")) return;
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
      } else body = JSON.stringify({ sample: selected.sample || selected.id, mode });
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
      if (mode === "OCR" && (!data.document || !Array.isArray(data.document.pages))) throw new Error("The backend did not return a unified OCR document.");
      setResult(data);
      setStatus(
        `Fresh extraction complete · ${data.document ? data.document.pages.length + " document page(s) · " : ""}${data.tables.length} table${data.tables.length === 1 ? "" : "s"} · ${data.seconds}s${data.libraryVersion ? ` · ExtractPDF4J ${data.libraryVersion}` : ""}`,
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
        ]
      : [
          `curl -X POST "${apiBase || "https://YOUR-API-HOST"}/api/v1/extract"`,
          '-H "Content-Type: application/json"',
          `-d '${JSON.stringify({ sample: selected?.sample || selected?.id || "statement", mode })}'`,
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
          Your table is in a PDF.
          <br />
          <span>Put it back to work.</span>
        </h1>
        <p className="demo-intro">
          {availableModes.includes("OCR") ? "Extract document text, fields and tables with Java. Download JSON or CSV." : "Choose a synthetic example. Extract its tables with Java. Download the actual CSV."}
        </p>
        <div className="demo-samples" aria-label="Sample documents">
          {(availableModes.includes("OCR") ? [ocrExample, ...examples.filter(e => e.mode !== "OCRSTREAM")] : examples).map((example) => (
            <button
              key={example.id}
              disabled={busy || !availableModes.includes(example.mode) || (isImage(upload) && example.mode !== "OCR")}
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
            <p>{settingsMessage}</p>
          </div>
          {settings === "offline" && (
            <button onClick={() => setSettingsAttempt((value) => value + 1)}>
              Reload settings
            </button>
          )}
        </aside>
        <p className="demo-note">
          This public demo processes one document at a time. If the service is busy,
          please retry shortly. Use synthetic or non-sensitive files only; do not upload real passports, medical or financial records to this public demo.
        </p>
        {!availableModes.includes("OCR") && availableModes.length < legacyModes.length && (
          <p className="demo-note">
            Live demo: {availableModes.join(", ")}. Other modes are not enabled on this demo.
          </p>
        )}
        {["OCR", "OCRSTREAM", "HYBRID"].includes(mode) && (
          <p className="demo-note">
            OCR can misread text. Review extracted values against the source document.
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
              <h2>Source {isImage(upload) ? "image" : "PDF"}</h2>
              <a href={preview} target="_blank" rel="noreferrer">
                Open {isImage(upload) ? "image" : "PDF"}
              </a>
            </div>
            {isImage(upload) ? <img className="demo-image-preview" src={preview} alt="Selected document image"/> : <iframe
              title="Selected PDF document"
              src={preview + (upload ? "" : "#toolbar=0&view=FitH")}
            />}
            <div className="demo-upload">
              <label htmlFor="pdf-upload">
                Or choose your own {availableModes.includes("OCR") ? "PDF, PNG or JPEG" : "PDF"} (up to {maxUploadMiB} MiB{maxPages ? `, ${maxPages} pages` : ""})
              </label>
              <input
                id="pdf-upload"
                ref={input}
                type="file"
                accept={availableModes.includes("OCR") ? "application/pdf,image/png,image/jpeg" : "application/pdf"}
                disabled={busy || settings !== "ready" || !uploadsEnabled}
                onChange={chooseUpload}
              />
              {upload && (
                <div>
                  <p>{upload.name}</p>
                  <p className="demo-note">Your document stays selected when you switch parsing modes.</p>
                  <button
                    disabled={busy}
                    onClick={() => chooseSample([ocrExample, ...examples].find((example) => example.mode === mode) || examples[2])}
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
                    <option key={value} disabled={isImage(upload) && value !== "OCR"}>{value}</option>
                  ))}
                </select>
              </label>
              <button
                className="demo-primary"
                disabled={busy || settings !== "ready" || (isImage(upload) && mode !== "OCR")}
                onClick={extract}
              >
                {busy
                  ? "Extracting…"
                  : settings === "checking"
                    ? "Loading settings…"
                    : mode === "OCR" ? "Extract document" : "Extract tables"}
              </button>
            </div>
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
                    ? (mode === "OCR" ? "Choose Extract document to run intelligent OCR." : "Choose Extract tables to run a fresh extraction.")
                    : "PDF previews are available while demo settings load."}
                </p>
                <p>
                  STREAM reads text. LATTICE follows borders.
                  <br />
                  {availableModes.includes("OCR") ? "OCR reads document text, fields and tables." : "OCRSTREAM reads image-only pages."}
                </p>
              </div>
            )}
            {result?.document && <DocumentResult document={result.document}/>}
            {result?.tables.map((table, index) => (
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
            PDFs are sent to the extraction server for processing. Temporary
            files are deleted after each extraction. Use synthetic or
            non-sensitive documents in this public demo.
          </span>
        </footer>
      </main>
    </div>
  );
}
