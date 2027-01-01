# ExtractPDF4J React website

Product website and browser demo for [ExtractPDF4J](https://github.com/ExtractPDF4J/ExtractPDF4J).

- [Published website](https://extractpdf4j.github.io/ExtractPDF4J-WebReact/)
- [Library documentation](https://extractpdf4j.github.io/ExtractPDF4J/)
- [Spring Boot API repository](https://github.com/ExtractPDF4J/ExtractPDF4J-Web)

## Run the demo locally

Start the Spring Boot API in `ExtractPDF4J-Web` using that repository's README. Then:

```sh
npm ci
npm run dev
```

Open http://localhost:5173/#demo. Vite proxies `/api` to the API on localhost:8080. Synthetic PDFs are served by Vite. The API requires JDK 21 and Tesseract; the frontend requires Node 20+.

## Connect a hosted API

The current demo uses the Oracle-hosted API. Its runtime configuration in `public/demo-config.json` is:

```json
{
  "apiBaseUrl": "https://161-33-83-98.sslip.io",
  "availableModes": [
    "STREAM",
    "LATTICE",
    "OCRSTREAM",
    "HYBRID"
  ],
  "maxUploadMiB": 5,
  "maxPages": 2
}
```

Use the real HTTPS origin with no `/api/v1` suffix. The app reads this file at runtime with caching disabled. `VITE_API_BASE_URL` can override it at build time. An empty value uses the same-origin local dev proxy; on GitHub Pages it clearly reports that the service is not configured and does not attempt fake extraction.

`availableModes`, `maxUploadMiB` and `maxPages` describe this deployment in the UI; they do not enforce server limits. The server independently enforces one extraction at a time, a 5 MiB upload limit and two pages. STREAM, LATTICE and OCRSTREAM were verified on the VM. The scanned OCR sample returned one table with 18 rows through the HTTPS API. At the current 150 DPI setting, 17 rows matched the CSV baseline exactly; one description read “Schosl activity fee” instead of “School activity fee”. OCR output requires review. HYBRID is enabled in the selector and has an invoice sample card. It compares text, table-border and OCR results, so it may take longer. Live HYBRID extraction has not been verified on the current deployment. The sslip.io hostname depends on the VM keeping its public IP.

On the API configure `ALLOWED_ORIGINS=https://extractpdf4j.github.io`. For localhost development the API defaults also allow `http://localhost:5173` and `http://127.0.0.1:5173`.

```sh
npm run build
```

Commit generated `docs/` output together with source/config changes. GitHub Pages publishes `main /docs`; `.nojekyll` is copied from public. CI rebuilds and rejects stale artifacts.

## Demo behavior

Opening the demo loads only GitHub Pages assets and `demo-config.json`; it does not call the Oracle API or check `/api/v1/health`. Selecting a sample/mode or choosing a PDF is local. Only an explicit **Extract tables** click contacts the API, with a single extraction POST and no preceding health probe. Double clicks are ignored while a request is active; failed requests require a manual retry. Samples call `POST /api/v1/extract`; uploads use multipart `POST /api/v1/extract/upload`. Results display the actual server response and downloads use the returned original CSV. Set `uploadsEnabled: false` in the static demo configuration to disable the upload picker. The API independently enforces its own upload policy and returns errors only after an explicit request. Requests have a 190-second client timeout; the server uses 180 seconds by default. API availability is not proof of extraction success: test all three sample modes after deployment.

The homepage's small sample preview is explicitly labeled verified output and does not run extraction. The demo runs fresh extraction only after the user clicks **Extract tables**. No results are fabricated when the service is offline.

PDFs uploaded in the demo are sent to your API host. Use synthetic or non-sensitive documents. Temporary server files are deleted after processing; see the API README for resource limits.

Legacy Python backend, launcher and IntelliJ example files remain for historical local demonstrations; the React demo now targets the Spring Boot API and those launchers are not the supported way to run this version.

## Frontend checks

```sh
npm test
npm run build
```

Component tests verify no API traffic on mount, sample/mode changes, file selection or settings reload. They also cover explicit sample/upload requests, duplicate-click prevention and manual retry after HTTP 429. Requests are mocked; these tests send no traffic to Oracle.

## Screen recording

Use `?record=1#demo` for browser screen-capture controls. Allow tab sharing, perform the real interactions and stop/download the recording. Supported browsers require HTTPS or localhost. This records video only.

## Branding and fixtures

The official logo/favicon are unchanged copies from the library docs. PDFs are synthetic; `expected/` contains verified CSV baselines. The parser's multiline invoice-description joining limitation is preserved.

Licensed under [Apache 2.0](LICENSE).

## Library 2.3.2 rollout

The homepage installation examples target ExtractPDF4J 2.3.2. Merge this change
only after that version is published to Maven Central. The separate Spring Boot
API must also be upgraded and redeployed; a frontend deployment cannot change
the server's library dependency. Each completed extraction now shows the API's
reported `libraryVersion`, so an older server is not labelled as upgraded.
No health probe or extraction is triggered when opening the demo or selecting a mode.

The optional legacy Python CLI helper in `backend/setup_engine.py` remains pinned
to its independently verified 2.3.1 JAR/checksum. It is not used by the hosted
Spring Boot API demo. Update that pin only after downloading and independently
verifying the new CLI artifact; do not reuse the previous release's checksum.

### Opt-in business document intelligence

Select **OCR**, enable **Business intelligence**, then click Extract document.
This sends the single existing sample/upload request with `businessIntelligence=true`.
Requires the matching business-enabled API deployment; older deployments may return
an unsupported-capability error. Legacy table/OCR requests are unchanged.
Results distinguish unresolved claims, observed values with source evidence, and
derived reconciliation findings. No source document should be sensitive or private.
Run `npm ci && npm test && npm run build`; commit the generated Pages files and
confirm the existing Pages verification succeeds before merging.
