# Loopwork · Crochet Scheme Editor v2

[Open the editor](https://hosttik.github.io/Crochet-Scheme-Editor-v2/)

Loopwork is a browser editor for **crochet symbol charts**, not a colour-per-cell grid. This repository implements v2 from scratch with native SVG and browser ES modules. No account or build is needed to use the published editor. The interface and chart legend are available in English and Russian; switch from the toolbar.

## Appearance

The editor follows the system’s light or dark appearance. The canvas remains white in both, so a chart’s saved yarn colours and exports are not reinterpreted. See [design and checks](docs/appearance-0.4.md).

## Choose a grid

Open **Grid** for **Dots**, **Square cells**, or **Radial grid**. Use **Show grid** to hide it without forgetting the selected style. The setting is local to this browser and does not change chart layout, snapping, the saved project, undo history, or any export. [About grids and guides](docs/grids-0.7.md).

## Mirror a motif

In **Select**, drag a frame from an empty spot around the motif; on a phone, drag with one finger. For a full row or round, choose **Whole row / Whole round**. Once two or more symbols are selected, choose **Mirror group**. It reflects the group left to right in place. **Flip symbol / Symbols only** changes the glyphs in their current positions. One Undo reverses either action. The visual mirror keeps colours, row membership and the author’s working order, and does not change a front-post stitch into a back-post stitch. [Selection tools and next improvements](docs/selection-tools-0.6.md).

## Editing without starting over

Choose an existing row **above the canvas**. Open **Groups** to change the type or number in one run, insert another group, or remove one. Or edit the same sequence directly, e.g. `[sc, dc] x 7`. A group is a run of the same symbol in working order, regardless of colour.

- **Apply** replaces the target in one undoable edit. With the same number of symbols, positions, IDs and colours stay in place. Enter applies a same-length edit. If the count changes, Enter focuses **Apply & arrange** for explicit confirmation. This reflows only that row: previous positions/angles can change, removed symbols lose their colours, and new ones use the selected colour. An oversized round can be refused rather than crossing an outer round.
- **+ Copy** appends the active row's symbols at the end, not between existing rows. It leaves out notes and the central ring. Straight copies follow the new working direction; round copies retain the original direction. **+ New** or Ctrl/⌘ Enter adds the draft sequence as a new row instead of changing its source.
- Until you apply or add a draft, it is **not saved or exported**. Escape cancels the visible draft. While this tab is open, drafts stay with their row and project as you look elsewhere. If the underlying stitches or layout change through another tool, the affected draft cannot be applied to that changed row. Undo/redo acts on committed changes.
- **Build → Use last fill** recalls the last completed non-replacement fill for the current project in this tab, always targeting new rows. Review the destination, then confirm. Numbered text lines are labels, not commands to overwrite existing rows. Written notes are separate from calculated symbols and do not update automatically.

## A practical workflow

**New chart** starts a whole swatch or a basic circle in one operation. **Build** opens beside the canvas for single-symbol fill, one sequence per line, or replacement in the same positions. **Brush** places a series by dragging; Undo reverses the complete stroke. While using the Brush, changing its colour affects only new symbols. Use **Select** to recolour existing symbols. [Why the workflow changed](docs/workflow-0.2.md). [Measured row editing workflows](docs/workflow-0.3.md).

1. Open a ready-to-edit granny square or swatch, or choose **Blank chart** and **New project**.
2. Select **Rounds** or **Rows** and add a row. Pick a stitch and click the canvas. Use **Select** to drag symbols, Shift-click to add to your selection, and **Draw + Shift-click** to replace a symbol in place. Selecting and then choosing a palette symbol also replaces the selection.
3. Type e.g. `3 dc, 2 ch` or `[dc, ch] x 3` to append stitches in order. **Arrange** explicitly spaces the active row or round. Manual positioning is preserved on append.
4. Draw one sector, select its symbols, set the total repeats (including the original), and repeat. In rounds the axis is the sole magic-ring symbol, or the chart origin if no unique ring exists. In rows the copies run in the chosen reading direction. One Undo reverses the repeat.
5. Turn on **Read mode** to step through the rows one at a time; the browser remembers your last reading row for each chart. Notes are editable in normal mode. Export a clean SVG, PNG or PDF via **Print**. Save the editable project as JSON for backups or to open it on a different device.

The panel lists the symbols in the authored sequence and estimates worked stitches and bases using the supported abbreviations. It does **not** infer placement into the previous row, decide whether turning chains count, or certify an instruction as a wearable pattern. Illustrative templates should be checked against the written pattern before use. The project is not a migration from v1 and does not have all of its advanced modes. Automatic topology validation and photo conversion are not provided.

## Saving and versioning

- Projects are local to the current browser profile. Autosave does not sync across devices. Clearing site data removes local charts. Export JSON to keep a backup.
- The versioned JSON format is specific to v2. Import creates a new chart and does not replace the active chart. v1 data is not automatically opened or changed. Both project URLs are on the same origin; the separate persistence key avoids accidental collisions, not cross-site sandboxing.
- The editor supports up to 100 rows/rounds, 1,500 symbols per chart and 30 local projects, subject to your browser's storage quota. It reports save errors; export a backup if local save stops working.
- The independent research and test cases are in [docs/research.md](docs/research.md) and [docs/acceptance.md](docs/acceptance.md).

## Development

Serve the repository root over HTTP, not `file:`:

```sh
python3 -m http.server 8080
npm test
```

Browser smoke tests require Node 22+, Chromium and the Playwright package (for example `npm install --no-save playwright`). Run `node tests/smoke.playwright.mjs` (set `CHROMIUM` if Chromium is not at `/usr/bin/chromium`). The test serves under the actual project subpath rather than just `/`.

The touch regression uses the same browser dependency: `CHROMIUM=/path/to/chromium node tests/touch.playwright.cjs`. The capacity and JSON portability regression is `CHROMIUM=/path/to/chromium node tests/limits.playwright.cjs`. The focused workflows run with the same `CHROMIUM` setting: `node tests/brush-color.playwright.cjs`, `node tests/drafts.playwright.cjs`, `node tests/mirror.playwright.cjs`, and `node tests/grid.playwright.cjs`.

GitHub Pages publishes directly from `main / (root)`. Asset and module references are relative. No old editor code or browser credentials are included.

Diagram glyphs are original SVG drawings following conventional [Craft Yarn Council chart notation](https://www.craftyarncouncil.com/standards/crochet-chart-symbols); labels use US terminology where noted. Product labels and symbols do not imply certification or affiliation.
