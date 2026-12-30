# AJ-2027: portfolio of Abubaker Jassim

A personal portfolio laid out as a component datasheet, with a working lab bench:
a live oscilloscope in the header, an interactive block diagram, and seven
"typical application" figures you can operate (Dijkstra on a street grid, a
playable Flappy Bird, a joystick-to-PWM bench, and more).

Plain static files. No build step, no framework, no CDN, no trackers, no cookies.

## Preview locally

Either open `index.html` directly in a browser (it works from `file://`), or serve the folder:

```sh
cd portfolio
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploy to GitHub Pages

1. Create a repository (for a site at `https://<user>.github.io/` name it `<user>.github.io`;
   any other name gives `https://<user>.github.io/<repo>/`). All URLs in the site are
   relative, so both work without changes.
2. Copy the contents of this folder to the repository root, commit and push.
3. In the repository: **Settings > Pages > Build and deployment > Source: Deploy from a branch**,
   pick `main` and `/ (root)`, save. The site is live a minute or two later.
4. Optional but recommended, once the final URL is known: in `index.html` change the two
   image tags `og:image` and `twitter:image` from `assets/img/og.png` to the full
   `https://.../assets/img/og.png`, and add `<link rel="canonical" href="https://.../">`
   and `<meta property="og:url" content="https://.../">`. Link previews on LinkedIn and
   Slack need an absolute image URL; nothing else on the site does.

`404.html` is picked up by GitHub Pages automatically. Add an empty `.nojekyll` file if
you ever add folders that start with an underscore.

## Files

```
index.html                         the datasheet (all content lives here)
404.html                           self-contained "no signal" page
assets/css/main.css                tokens, both themes, layout, tables
assets/css/figures.css             figure frames and figure-specific styles
assets/css/print.css               prints as a two-page datasheet
assets/js/core.js                  theme, canvas sizing, visibility-gated animation loop, nav
assets/js/scope.js                 header oscilloscope
assets/js/blockdiagram.js          Figure 4-1
assets/js/fig-drift.js             Figure 6-1  thermal-drift simulation
assets/js/fig-dijkstra.js          Figure 6-2  turn-aware Dijkstra
assets/js/fig-flappy.js            Figure 6-3  Flappy Bird + seven-segment score
assets/js/fig-pwm.js               Figure 6-4  joystick to 20 kHz PWM
assets/js/fig-data.js              Figure 6-5  results chart, Figure 6-6 TF-IDF demo
assets/js/fig-proto.js             Figure 6-7  protocol sequence diagram
assets/js/console.js               the "/" console (command palette)
assets/fonts/                      IBM Plex subsets (WOFF2) + OFL licence
assets/img/favicon.svg, og.png     icon and link-preview image
assets/Abubaker_Jassim_Resume.pdf  one-page resume
```

## Editing content

Everything a recruiter reads is ordinary HTML in `index.html`; no JavaScript is needed to
change wording. Three places hold content inside scripts and must be kept in step with it:

- `assets/js/blockdiagram.js`: the `BLOCKS` and `ITEMS` lists (skills per block, designs per block).
- `assets/js/console.js`: the `PROJECTS` list used by the `projects` and `open` commands.
- The JSON-LD block in the `<head>` of `index.html`.

To replace the resume, overwrite `assets/Abubaker_Jassim_Resume.pdf` (keep the file name).
Note that the PDF, unlike the page, contains a phone number.

## Honesty rules this site follows

- Every number in the text and tables comes from the resume.
- The figures are re-creations written in JavaScript for this page. Each caption says what is
  real and what is illustrative. The Zebra figure is a simulation and is labelled as one on
  the figure itself; it contains no employer data.
- The TF-IDF demo runs on six invented sample texts, labelled as invented.

## Behaviour notes

- Themes: follows the operating system until the toggle is used; the choice is then kept in
  `localStorage` when available (the site works without it).
- Motion: with "reduce motion" set in the OS, nothing animates on its own. Figures still
  respond to their controls, and the game still runs once you start it.
- Canvases animate only while on screen and while the tab is visible.
- Keyboard: every figure can be operated without a mouse. `/` opens the console.

## Credits

Typeface: IBM Plex Sans, Sans Condensed and Mono, (c) IBM Corp., SIL Open Font License 1.1
(see `assets/fonts/OFL.txt`). The WOFF2 files are subsets containing only the glyphs used here.
