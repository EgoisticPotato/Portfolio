# The Field — Mehul Dinesh

Certificate scans are not included; achievement objects are original abstract interpretations.

A lightweight, static portfolio with an abstract canvas field, interactive 3D achievement archive, research explainers, five project links, Model UN record and downloadable resumes.

## Run locally

```bash
python3 -m http.server 8000
```

Open http://localhost:8000. No backend or build step is required.

## Add research PDFs

See `papers/README.md`. Add only versions you are permitted to distribute, using the exact filenames documented there. The page reveals a PDF link automatically when a file exists. The cross-market paper is deliberately held pending co-author/supervisor review.

## Resumes

- `assets/resume/Mehul_Dinesh_Resume.pdf`
- `assets/resume/Mehul_Dinesh_MUN_Resume.pdf`

## Accessibility and motion

- Semantic links/buttons and visible focus styles.
- Research mini-labs are operable with keyboard.
- The 3D archive has button-based rotate/reset controls and keyboard-selectable objects.
- Auto-rotation starts by default unless the visitor requests reduced motion; the visitor can pause it.
- Animations pause when the tab is hidden.

## Project content note

All five listed projects — Veronica, Kaizen/ASAPP, ReZero (`R1ch3rd/ReZero`), JurisVision, and PixelPerfect — have descriptions verified directly from their source repositories in `C:\Mehul\ALLmyCODINGstuff`. Kaizen and ASAPP are represented once as the same project.


## Tests

Run the dependency-free checks:

```bash
python tests/static_test.py
node tests/interaction_test.cjs
```

For a full browser smoke test, install Playwright and Chromium, then run `python tests/smoke_test.py`. The browser test covers desktop/mobile navigation, achievement controls, the research mini-labs and resume links.

## Recent interaction and layout update

- Research cards now size independently to their own content; a longer paper no longer stretches the neighbouring card.
- A lightweight ambient particle field follows pointer movement across the page while preserving the existing dark/olive palette. It pauses when the page is hidden and respects reduced-motion preferences.
- Achievement controls use plain text labels; decorative crosshair and visible drag/zoom helper text were removed. Auto-rotation remains enabled by default, with a single pause/resume control.
- Contact links: email, GitHub (`EgoisticPotato`) and LinkedIn (`mehuldinesh`).

No backend is required. The site remains a static deployable portfolio.
