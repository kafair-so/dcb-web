# dCB · d-Learning Course Builder
**Public frontend preview only — no backend, AI, authentication or d-Learning connection.** This repository contains an interface for reviewing the planned workflow, not a production platform.

## Launch
Serve this directory as a static site (e.g. GitHub Pages from the repository root). All assets use relative paths. No installation, account, API key, or external service is required. For a local preview, run `python -m http.server 8080` in this directory and open `http://127.0.0.1:8080/`.

## What works
- Thai/English, light/dark theme, collapsible navigation with component subpages.
- Blank project creation, rename, archive, delete, and browser-local metadata backup/import.
- Select **synthetic PDFs only**; this only validates the PDF header/size and stores filename/size metadata locally. It does not retain file bytes or read teaching content.
- Slide style settings and style-only sample preview, with bundled open-license Noto Thai fonts and license.
- Explore plan mapping and component screens without invented outcomes, generated artifacts, or course fixtures.
- Explore an explicitly simulated import workflow, without any LMS action.
- Download a local issue report; no automatic message is sent.

## Safety and scope
There is no backend or external network request; the page CSP blocks connection requests. Do not enter actual institutional documents, personal data, passwords, or secrets into the public preview. Project metadata is saved in local browser storage and can be removed through the project list or browser settings. Exported JSON contains only preview project metadata, not files. In browsers that disable local storage, metadata is session-only; download a backup before closing the page.

Production AI, parsing, lesson content, assessment, confirmation and import are deliberately unavailable. No data is sent into d-Learning. Fonts are distributed with their accompanying license in `fonts/LICENSE.txt`.
