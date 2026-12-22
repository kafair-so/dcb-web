# dCB – browser-local PDF extraction (public preview)
This is a public GitHub Pages frontend, **not a private or authenticated service**. It reads text-layer PDFs locally using bundled PDF.js and shows source metadata, official CLO, 15-week schedule and TQF/schedule conflicts. AI generation, outcome mapping, artifact creation, final instructor confirmation and live d-Learning actions remain disabled. No backend, API keys or billing.
 
## Use
Serve this directory at /dcb-web/ (repository root on GitHub Pages). All asset/module/worker/font paths are relative. For local testing: `python -m http.server 8080`, then open this directory's URL. Browser must support module workers and Web Crypto. Select two text-layer PDFs, maximum 10 MiB each. The parser does not OCR scanned images or invent missing fields; resolve discrepancies manually. The plan screen shows source data, not generated CLO/LO/SLO/KSEC/Bloom.
 
## Metadata and privacy
Use fictional or non-sensitive public documents only. Do not enter actual internal university documents, personal information, passwords or secrets. CSP blocks outgoing connections (connect-src none); the PDF worker and assets are self-hosted. PDFs and extracted text/provenance exist only in the open tab's memory. The original public project metadata storage key remains compatible: old project names, timestamps, filenames/sizes, archive state and slide settings are preserved. Reload/import retains metadata only; reselect source PDFs to parse again. Metadata backup excludes extracted content and file bytes. Browser storage is not encrypted and public Pages repositories may share an origin: avoid shared computers and clear metadata through the project list or browser settings.
 
## Licenses
Bundled PDF.js from Mozilla is distributed under Apache-2.0; see vendor/PDFJS-LICENSE. Included Noto Thai fonts are under the accompanying SIL Open Font License: fonts/LICENSE.txt. No stock images, private teaching files or test fixtures are included.
 
No AI inference or actual production is enabled by this release. No record is sent to d-Learning.
