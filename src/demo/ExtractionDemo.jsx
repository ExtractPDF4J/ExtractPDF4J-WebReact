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
const allModes = ["STREAM", "LATTICE", "OCRSTREAM", "HYBRID"];
const readyMessage = "Choose an example, then extract its tables.";
const examples = [
  {
    id: "scanned",
    name: "Scanned statement",
    file: "scanned.pdf",
    mode: "OCRSTREAM",
    detail: "18 transactions in an image-only PDF",
  },
  {
    id: "invoice",
    name: "Multiline invoice",
    file: "invoice.pdf",
    mode: "LATTICE",
    detail: "22 items across two ruled pages",
  },
  {
    id: "statement",
    name: "Two-page statement",
    file: "statement.pdf",
    mode: "STREAM",
    detail: "Seven fields and long descriptions",
  },
];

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
  const [connection, setConnection] = useState("checking");
  const [connectionMessage, setConnectionMessage] = useState(
    "Connecting to the extraction service…",
  );
  const [connectionAttempt, setConnectionAttempt] = useState(0);
  const [uploadsEnabled, setUploadsEnabled] = useState(false);
  const [availableModes, setAvailableModes] = useState(allModes);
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
    async function connect() {
      setConnection("checking");
      setConnectionMessage("Connecting to the extraction service…");
      try {
        let base = configuredBase;
        let config = {};
        if (!base) {
          const response = await fetch(
            `${import.meta.env.BASE_URL}demo-config.json`,
            { signal: controller.signal, cache: "no-store" },
          );
          if (response.ok) {
            config = await response.json();
            base = String(config.apiBaseUrl || "").replace(/\/$/, "");
          }
        }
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
        const response = await fetch(`${base}/api/v1/health`, {
          signal: controller.signal,
        });
        if (
          !response.ok ||
          !response.headers.get("content-type")?.includes("application/json")
        )
          throw new Error(
            "The extraction service is unavailable. Please retry shortly.",
          );
        const health = await response.json();
        if (health.status !== "ok")
          throw new Error("The extraction service is not ready yet.");
        if (active) {
          const configuredModes = Array.isArray(config.availableModes)
            ? allModes.filter((value) => config.availableModes.includes(value))
            : allModes;
          if (configuredModes.length === 0)
            throw new Error("No extraction modes are enabled on this demo.");
          setAvailableModes(configuredModes);
          setMode((value) => configuredModes.includes(value) ? value : configuredModes[0]);
          if (selected && !configuredModes.includes(selected.mode)) {
            const fallback = examples.find((example) => configuredModes.includes(example.mode));
            setSelected(fallback || null);
            if (fallback) setPreview(sampleURL(fallback.file));
          }
          setMaxUploadMiB(Number.isFinite(config.maxUploadMiB) && config.maxUploadMiB > 0
            ? Math.min(20, config.maxUploadMiB) : 20);
          setMaxPages(Number.isInteger(config.maxPages) && config.maxPages > 0 ? config.maxPages : null);
          setApiBase(base);
          setConnection("ready");
          setUploadsEnabled(health.uploadsEnabled === true);
          setConnectionMessage(
            `Connected to ExtractPDF4J ${health.libraryVersion}`,
          );
        }
      } catch (err) {
        if (active) {
          setConnection("offline");
          setConnectionMessage(
            err.name === "AbortError"
              ? "The extraction service is taking too long to start. Please retry."
              : err.message === "Failed to fetch"
                ? "Cannot reach the extraction service. Please retry shortly."
                : err.message,
          );
        }
      } finally {
        clearTimeout(timeout);
      }
    }
    connect();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [connectionAttempt]);

  function reset() {
    setResult(null);
    setError("");
    setStatus("Ready for a fresh extraction.");
  }
  function choose(example) {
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
    if (file.size > maxUploadMiB * 1024 * 1024) {
      setError(`Choose a PDF no larger than ${maxUploadMiB} MiB.`);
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
    if (busy || connection !== "ready") return;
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
      } else body = JSON.stringify({ sample: selected.id, mode });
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
      setResult(data);
      setStatus(
        `Fresh extraction complete · ${data.tables.length} table${data.tables.length === 1 ? "" : "s"} · ${data.seconds}s`,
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
          `-d '${JSON.stringify({ sample: selected?.id || "statement", mode })}'`,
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
          Choose a synthetic example. Extract its tables with Java. Download the
          actual CSV.
        </p>
        <div className="demo-samples" aria-label="Sample documents">
          {examples.map((example) => (
            <button
              key={example.id}
              disabled={busy || !availableModes.includes(example.mode)}
              onClick={() => choose(example)}
              className={
                "demo-sample" + (selected?.id === example.id ? " active" : "")
              }
            >
              <span className="demo-pill">{example.mode}</span>
              <strong>{example.name}</strong>
              <span>{availableModes.includes(example.mode) ? example.detail : "Not available on this demo yet"}</span>
            </button>
          ))}
        </div>
        <aside
          className={"demo-connection " + connection}
          role="status"
          aria-live="polite"
        >
          <div>
            <strong>
              {connection === "ready"
                ? "Live extraction is ready"
                : connection === "checking"
                  ? "Connecting to live extraction"
                  : "Live extraction is unavailable"}
            </strong>
            <p>{connectionMessage}</p>
          </div>
          {connection === "offline" && (
            <button onClick={() => setConnectionAttempt((value) => value + 1)}>
              Retry connection
            </button>
          )}
        </aside>
        {availableModes.length < allModes.length && (
          <p className="demo-note">
            Live demo: {availableModes.join(", ")}. Other modes are not enabled on this demo.
          </p>
        )}
        {["OCRSTREAM", "HYBRID"].includes(mode) && (
          <p className="demo-note">
            OCR can misread text. Review extracted values against the source PDF.
          </p>
        )}
        {mode === "HYBRID" && (
          <p className="demo-note">
            HYBRID compares text, table-border and OCR extraction. It may take longer than a single mode.
          </p>
        )}
        <section className="demo-workspace">
          <div className="demo-panel">
            <div className="demo-panel-head">
              <h2>Source PDF</h2>
              <a href={preview} target="_blank" rel="noreferrer">
                Open PDF
              </a>
            </div>
            <iframe
              title="Selected PDF document"
              src={preview + (upload ? "" : "#toolbar=0&view=FitH")}
            />
            <div className="demo-upload">
              <label htmlFor="pdf-upload">
                Or choose your own PDF (up to {maxUploadMiB} MiB{maxPages ? `, ${maxPages} pages` : ""})
              </label>
              <input
                id="pdf-upload"
                ref={input}
                type="file"
                accept="application/pdf"
                disabled={busy || connection !== "ready" || !uploadsEnabled}
                onChange={chooseUpload}
              />
              {upload && <p>{upload.name}</p>}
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
                  disabled={busy}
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
                disabled={busy || connection !== "ready"}
                onClick={extract}
              >
                {busy
                  ? "Extracting…"
                  : connection === "checking"
                    ? "Connecting…"
                    : "Extract tables"}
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
                  {connection === "ready"
                    ? "Choose Extract tables to run a fresh extraction."
                    : "PDF previews are available. Live extraction requires a connection to the service."}
                </p>
                <p>
                  STREAM reads text. LATTICE follows borders.
                  <br />
                  OCRSTREAM reads image-only pages.
                </p>
              </div>
            )}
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
