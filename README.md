# A Different Way In

**Sina Matian | CSCI-UA 0004-001 | Final Project**

An interactive portfolio that begins on the private-aviation apron at Los Angeles International Airport and ends on a readable résumé. Visitors can take the guided departure, explore the airport, or skip the flight. The airport, résumé and writing index are the three HTML pages in this course edition.

## Getting Started

1. Extract the whole ZIP. Keep the folder structure intact.
2. In the folder containing `index.html`, run `python3 -m http.server 8080`.
3. Open `http://localhost:8080/` in a current browser with WebGL enabled. Use an HTTP server rather than opening the HTML with `file://`; the scene loads JavaScript modules and geographic data.
4. Follow the on-screen taxi prompt with the keyboard or touch control. Use the options menu to skip, pause or return to the aircraft; use **Résumé** for direct access without the 3D sequence.

## Features

- Modeled LAX airfield with local geographic data, landmarks, ground markings, aircraft and neighborhood scenery.
- A guided, fixed taxi route with directional input, camera transitions and fast-forward on the long straight segment.
- Automatic takeoff, cloud passage and landing onto the live résumé document.
- Compact playback controls, optional audio and direct résumé access; layouts adapt for small screens and reduced motion.
- Résumé with a printable PDF and a writing page with concise, non-operational research summaries.

## Structure and verification

`index.html` is the airport. `preview/resume.html` is both a standalone page and the flight destination. `blog.html` is the writing index. `src/` holds ES modules; `assets/` contains the local Three.js runtime, artwork, materials and processed geographic data. `scripts/` contains preview and asset-preparation utilities. Large intermediate map downloads, private review files and previous revisions are not part of the served site.

Run `node --test tests/*.test.mjs` from the project root for the deterministic flight and route checks. `SOURCES.md` credits source data and distinguishes mapped geometry from artistic reconstruction. The aircraft and airport are illustrative, not navigation aids. `FEATURES.md` details the components. `PROMPT_LOG.md` documents the ChatGPT Desktop/Codex collaboration retrospectively, with wording edited for tone. This course edition was prepared from the existing flying-résumé project, not a blank starter.
