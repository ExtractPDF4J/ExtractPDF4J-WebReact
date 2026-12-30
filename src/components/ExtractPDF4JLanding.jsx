import { useEffect, useState } from "react";
import {
  Github,
  BookOpen,
  FileText,
  Grid2X2,
  ScanLine,
  Code2,
  Layers3,
  Braces,
  Table2,
  Copy,
  Check,
  Menu,
  X,
  ChevronRight,
  Download,
  Play,
  Pause,
} from "lucide-react";
import Brand from "../Brand.jsx";
import data from "./preview-data.json";
import "./product-home.css";

const DOCS = "https://extractpdf4j.github.io/ExtractPDF4J/";
const REPO = "https://github.com/ExtractPDF4J/ExtractPDF4J";
const WEB = "https://github.com/ExtractPDF4J/ExtractPDF4J-WebReact";
const modes = {
  STREAM: {
    title: "Text-based PDFs",
    icon: FileText,
    file: "statement.pdf",
    pages: 2,
    path: "stream",
    description:
      "Recover table columns from text alignment and spacing, even when there are no visible borders.",
  },
  LATTICE: {
    title: "Ruled tables",
    icon: Grid2X2,
    file: "invoice.pdf",
    pages: 1,
    path: "lattice",
    description:
      "Follow visible horizontal and vertical lines to identify cells and keep their values together.",
  },
  HYBRID: {
    title: "Mixed layouts",
    icon: Layers3,
    file: "invoice.pdf",
    pages: 1,
    path: "hybrid",
    description: "Compare extraction strategies page by page when a PDF contains different table layouts.",
  },
  OCR: {
    title: "Scanned documents",
    icon: ScanLine,
    file: "medical-receipt.png",
    pages: 1,
    path: "ocr-stream",
    description:
      "Read scanned PDFs and images with Tesseract. Review detected fields, tables and records alongside the source text.",
  },
};
const examples = {
  Maven: `<dependency>\n  <groupId>io.github.extractpdf4j</groupId>\n  <artifactId>extractpdf4j-core</artifactId>\n  <version>2.3.2</version>\n</dependency>`,
  Java: `import com.extractpdf4j.parsers.StreamParser;\nimport com.extractpdf4j.helpers.Table;\nimport java.util.List;\n\nvar parser = new StreamParser("statement.pdf");\nList<Table> tables = parser.pages("all").parse();\n\nfor (Table table : tables) {\n    System.out.println(table.toCSV(','));\n}`,
  CLI: [
    "java -jar extractpdf4j-cli-2.3.2.jar \\",
    "  statement.pdf \\",
    "  --mode STREAM --pages all \\",
    "  --out transactions.csv",
  ].join("\n"),
};

const rotation = ["STREAM", "OCR", "LATTICE"];

export function Preview() {
  const [mode, setMode] = useState("STREAM");
  const [view, setView] = useState(null);
  const [playing, setPlaying] = useState(() =>
    typeof window !== "undefined" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!playing || hovered) return;
    const timer = setInterval(() => {
      setMode(current => rotation[(rotation.indexOf(current) + 1) % rotation.length]);
      setView(null);
    }, 7000);
    return () => clearInterval(timer);
  }, [playing, hovered]);
  const format = view ?? (mode === "OCR" ? "Fields" : "Tables");
  const sample = modes[mode];
  const result = data[mode === "HYBRID" ? "LATTICE" : mode];
  const rows = result.rows.map(row => Object.fromEntries(
    result.fields.map((field, i) => [field, row[i]]),
  ));
  const plainText = [sample.file, ...result.rows.map(row => row.join("  ")),
    ...Object.entries(result.details).map(([label, value]) => label + ": " + value)].join("\n");
  return (
    <div className="hp-preview" role="region" aria-label="Synthetic sample output preview"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={event => { if (!event.target.closest(".hp-rotation")) setPlaying(false); }}>
      <div className="hp-preview-bar">
        <div className="hp-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <span>ExtractPDF4J workspace</span>
        <b>SYNTHETIC EXAMPLE</b>
        <button className="hp-rotation" aria-label={playing ? "Pause examples" : "Play examples"}
          onClick={() => setPlaying(value => !value)}>
          {playing ? <Pause size={14} /> : <Play size={14} />}
        </button>
      </div>
      <div className="hp-preview-body">
        <div className="hp-file">
          <span className="hp-file-icon">
            <FileText size={23} />
          </span>
          <div>
            <strong>{sample.file}</strong>
            <small>
              {result.type} · {sample.pages}{" "}
              {sample.pages === 1 ? "page" : "pages"}
            </small>
          </div>
          <span className="hp-file-type">{sample.file.split(".").pop().toUpperCase()}</span>
        </div>
        <div className="hp-modes" aria-label="Sample extraction strategy">
          {Object.keys(modes).map((key) => (
            <button
              key={key}
              aria-pressed={mode === key}
              onClick={() => { setPlaying(false); setView(null); setMode(key); }}
            >
              {key}
            </button>
          ))}
        </div>
        <div className="hp-flow">
          <span />
          <Layers3 size={17} />
          <span />
          <p>Structured document output</p>
        </div>
        <div className="hp-output">
          <div className="hp-output-head">
            <strong>
              <Table2 size={15} /> Extraction results
            </strong>
            <div>
              {["Text", "Tables", "Fields", "JSON"].map((key) => (
                <button
                  key={key}
                  aria-pressed={format === key}
                  onClick={() => { setPlaying(false); setView(key); }}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>
          <div className="hp-result-view" key={mode + format}>
          {format === "Text" ? <pre className="hp-json">{plainText}</pre>
          : format === "Fields" ? (
            <dl className="hp-record">
              {Object.entries(result.details).map(([name, value]) =>
                <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
            </dl>
          ) : format === "Tables" ? (
            <div className="hp-table-scroll">
              <table>
                <thead>
                  <tr>
                    {result.fields.map((field) => (
                      <th key={field}>{field}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, i) => (
                    <tr key={i}>
                      {row.map((value, j) => (
                        <td key={j} title={value}>
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <pre className="hp-json">
              {JSON.stringify({ documentType: result.type, fields: result.details, rows }, null, 2)}
            </pre>
          )}
          </div>
        </div>
        <div className="hp-preview-meta">
          <span>
            <Braces size={14} /> CSV · JSON · Excel · Java objects
          </span>
          <span>Selected fields shown</span>
        </div>
      </div>
      <div className="hp-preview-note">
        <BookOpen size={14} />
        <span>
          Illustrative examples only. Try the live demo to run extraction.
        </span>
      </div>
    </div>
  );
}

export default function ExtractPDF4JLanding() {
  const [menu, setMenu] = useState(false);
  const [tab, setTab] = useState("Maven");
  const [copied, setCopied] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(examples[tab]);
      setCopied("Copied");
      setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("Select the code to copy manually.");
    }
  }
  return (
    <div className="hp-site">
      <a className="hp-skip" href="#main-content">
        Skip to content
      </a>
      <header className="hp-header">
        <div className="hp-container hp-header-inner">
          <Brand />
          <nav
            aria-label="Main navigation"
            className={"hp-nav" + (menu ? " is-open" : "")}
          >
            <a href="#capabilities" onClick={() => setMenu(false)}>
              Product
            </a>
            <a href="#workflow" onClick={() => setMenu(false)}>
              How it works
            </a>
            <a href="#developers" onClick={() => setMenu(false)}>
              Developers
            </a>
            <a href={DOCS}>Documentation</a>
          </nav>
          <a
            className="hp-button hp-github"
            href={REPO}
            target="_blank"
            rel="noreferrer"
          >
            <Github size={17} /> GitHub
          </a>
          <button
            className="hp-mobile-toggle"
            aria-label={menu ? "Close navigation" : "Open navigation"}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main id="main-content">
        <section className="hp-hero">
          <div className="hp-container hp-hero-grid">
            <div className="hp-hero-copy">
              <p className="hp-eyebrow">
                <span /> THE OPEN-SOURCE JAVA DOCUMENT EXTRACTION LIBRARY
              </p>
              <h1>
                Turn documents
                <br />
                into <span>structured data.</span>
              </h1>
              <p className="hp-hero-description">
                Extract text, tables, key-value pairs and structured records from
                PDFs, scans and images. Use OCR, layout analysis and automatic
                document classification in your Java applications.
              </p>
              <div className="hp-actions">
                <a className="hp-button hp-primary" href={DOCS + "quickstart/"}>
                  Start building
                </a>
                <a className="hp-button hp-demo-cta" href="#demo">
                  <Play size={17} fill="currentColor" aria-hidden="true" />
                  Try the live demo
                  <ChevronRight size={18} aria-hidden="true" />
                </a>
              </div>
              <div className="hp-hero-facts">
                <span>
                  <Code2 size={15} /> Java 17+
                </span>
                <span>Apache 2.0</span>
                <span>Open source</span>
                <span>PDF · PNG · JPEG</span>
              </div>
            </div>
            <Preview />
          </div>
        </section>
        <div className="hp-foundation">
          <div className="hp-container hp-foundation-inner">
            <span>Fits your Java stack</span>
            <div>
              <strong>PDFBox</strong>
              <strong>Tesseract OCR</strong>
              <strong>OpenCV</strong>
              <strong>Maven</strong>
              <strong>CSV & JSON</strong>
            </div>
          </div>
        </div>
        <section id="capabilities" className="hp-section">
          <div className="hp-container">
            <div className="hp-section-heading">
              <div>
                <p className="hp-eyebrow">
                  THE RIGHT APPROACH FOR EACH DOCUMENT
                </p>
                <h2>
                  Different PDFs.
                  <br />
                  One extraction library.
                </h2>
              </div>
              <p>
                Text alignment, visible borders and scanned images need
                different strategies. Choose the parser that fits your document.
              </p>
            </div>
            <div className="hp-capabilities">
              {Object.entries(modes).map(([key, value]) => {
                const Icon = value.icon;
                return (
                  <article key={key}>
                    <div className="hp-capability-top">
                      <span>
                        <Icon size={24} />
                      </span>
                      <small>{key}</small>
                    </div>
                    <h3>{value.title}</h3>
                    <p>{value.description}</p>
                    <a href={DOCS + "how-it-works/" + value.path + "/"}>
                      Explore the parser <ChevronRight size={15} />
                    </a>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        <section id="developers" className="hp-developers">
          <div className="hp-container hp-developer-grid">
            <div>
              <p className="hp-eyebrow">
                FROM YOUR FIRST TABLE TO YOUR WORKFLOW
              </p>
              <h2>
                A small integration.
                <br />A useful building block.
              </h2>
              <p className="hp-developer-copy">
                Add the library, select a parser and work with the extracted
                rows. Export CSV or JSON, or pass table objects into the next
                step of your Java application.
              </p>
              <ul>
                <li>
                  <Check size={17} /> Select the pages you need
                </li>
                <li>
                  <Check size={17} /> Choose a document-specific strategy
                </li>
                <li>
                  <Check size={17} /> Inspect and export the resulting tables
                </li>
              </ul>
              <a className="hp-doc-link" href={DOCS + "quickstart/"}>
                Read the quickstart <BookOpen size={17} />
              </a>
            </div>
            <div className="hp-code">
              <div className="hp-code-toolbar">
                <div role="tablist" aria-label="Integration examples">
                  {Object.keys(examples).map((key) => (
                    <button
                      key={key}
                      id={"example-" + key}
                      role="tab"
                      aria-selected={tab === key}
                      aria-controls="integration-code"
                      onClick={() => {
                        setTab(key);
                        setCopied("");
                      }}
                    >
                      {key}
                    </button>
                  ))}
                </div>
                <button onClick={copy} aria-label="Copy integration code">
                  {copied === "Copied" ? (
                    <Check size={16} />
                  ) : (
                    <Copy size={16} />
                  )}
                  <span>{copied === "Copied" ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <pre
                id="integration-code"
                role="tabpanel"
                aria-labelledby={"example-" + tab}
              >
                <code>{examples[tab]}</code>
              </pre>
              <div className="hp-code-meta">
                <span>ExtractPDF4J 2.3.2</span>
                <span role="status">
                  {copied && copied !== "Copied" ? copied : "Java 17 or newer"}
                </span>
              </div>
            </div>
          </div>
        </section>
        <section id="workflow" className="hp-section">
          <div className="hp-container">
            <div className="hp-workflow-heading">
              <p className="hp-eyebrow">A CLEAR PATH FROM INPUT TO OUTPUT</p>
              <h2>Keep your documents moving.</h2>
              <p>Use extraction as one step in a workflow you control.</p>
            </div>
            <div className="hp-workflow">
              <article>
                <span>01</span>
                <FileText size={25} />
                <h3>Start with your PDF</h3>
                <p>
                  Use a text-based document, a ruled table or a scanned page.
                  Begin with a sample you can validate.
                </p>
              </article>
              <article>
                <span>02</span>
                <Code2 size={25} />
                <h3>Run the right parser</h3>
                <p>
                  Choose STREAM, LATTICE, HYBRID or OCR to match your document.
                </p>
              </article>
              <article>
                <span>03</span>
                <Download size={25} />
                <h3>Put the rows to work</h3>
                <p>
                  Review the extracted values, export CSV or JSON, and pass
                  validated data to your application.
                </p>
              </article>
            </div>
          </div>
        </section>
        <section className="hp-resources">
          <div className="hp-container hp-resource-grid">
            <div>
              <p className="hp-eyebrow">EXPLORE BEFORE YOU INTEGRATE</p>
              <h2>
                See the details. <br />
                Build with context.
              </h2>
            </div>
            <a className="hp-resource" href="#demo">
              <Table2 size={23} />
              <h3>Explore the samples</h3>
              <p>
                Preview synthetic documents and find instructions for running
                live extraction locally.
              </p>
              <span>
                Open the demo <ChevronRight size={15} />
              </span>
            </a>
            <a className="hp-resource" href={DOCS}>
              <BookOpen size={23} />
              <h3>Go deeper in the docs</h3>
              <p>
                Read parser guides, OCR setup, API references and working Java
                examples.
              </p>
              <span>
                Open documentation <ChevronRight size={15} />
              </span>
            </a>
          </div>
        </section>
        <section className="hp-cta">
          <div className="hp-container hp-cta-inner">
            <div>
              <p className="hp-eyebrow">OPEN SOURCE. BUILT FOR JAVA.</p>
              <h2>Build your next PDF workflow.</h2>
              <p>
                Start with a sample. Understand the output. Make it part of your
                application.
              </p>
            </div>
            <div>
              <a className="hp-button hp-primary" href={DOCS + "quickstart/"}>
                Get started
              </a>
              <a
                className="hp-button"
                href={REPO}
                target="_blank"
                rel="noreferrer"
              >
                <Github size={17} /> View on GitHub
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer className="hp-footer">
        <div className="hp-container hp-footer-grid">
          <div>
            <Brand />
            <p>
              Structured data from PDFs, scans and images.
              <br />A reusable part of your Java workflow.
            </p>
          </div>
          <div>
            <h3>Product</h3>
            <a href="#capabilities">Extraction modes</a>
            <a href="#demo">Sample documents</a>
            <a href={REPO + "/releases"}>Releases</a>
          </div>
          <div>
            <h3>Developers</h3>
            <a href={DOCS}>Documentation</a>
            <a href={DOCS + "quickstart/"}>Quickstart</a>
            <a href={DOCS + "apidocs/index.html"}>Java API reference</a>
          </div>
          <div>
            <h3>Open source</h3>
            <a href={REPO}>Java library</a>
            <a href={WEB}>Web app source</a>
            <a href={REPO + "/issues"}>Report an issue</a>
          </div>
        </div>
        <div className="hp-container hp-footer-bottom">
          <span>© {new Date().getFullYear()} ExtractPDF4J</span>
          <span>Apache License 2.0</span>
        </div>
      </footer>
    </div>
  );
}
