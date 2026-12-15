# Changes

## 0.7.0

- Switch the canvas background between dots, square cells, and a radial grid, or hide the grid. The view preference stays in the browser, independent of the chart.
- Radial grids use the magic-ring centre when there is one. Grid choice does not rewrite stitches, change snapping, or enter any export.

## 0.6.0

- Mirror a whole selection left to right around its own centre without rewriting the chart’s working order. Individual symbol flipping remains separate.
- Select the active row or round with one tap; show labelled selection controls where they are reachable on short phone screens.
- Warn before a mirror would stack a new symbol directly over an unselected mark; reflection is one Undo step.

## 0.5.0

- Changing the brush colour no longer recolours earlier marks. Selection mode keeps in-place recolouring.
- Unapplied row drafts stay with their own row and chart while you look around this tab, without entering autosave or exports.
- Automatic repeat, paste and circular layout refuse unsafe overlaps or move a copy to a free position without changing other rows.
- A rejected insertion keeps its input; successful insertion refits an already auto-fitted chart. Letter shortcuts work with a Cyrillic keyboard layout.
- Browser regression tests cover two-colour drawing, draft isolation and the 100-row / 1,500-symbol project limit.

## 0.4.0

- A macOS-inspired editor shell with adaptive light and dark appearance, redesigned dialogs, popovers, toolbars, and reading mode.
- White chart paper and original authored colours in either appearance; unchanged portable project data and SVG artwork.
- Responsive tools for phone and tablet, clearer keyboard focus, and voice-control labels that include the visible command.

## 0.3.0

- Edit an existing row or round directly above the chart, with a visual group editor or RU/EN sequence input. Keep same-length layout and colours; explicitly confirm a changed layout. Undo the whole edit at once.
- Copy symbols to the end or append a new row from the draft. Correct first working row and numbering after a foundation; mirror copied flat positions when direction changes. Recall the last fill for this project and see its target before committing.
- Separate template instructions from new custom projects. Explain unsaved drafts, numbered input, and note limitations. Cancel unfinished canvas edits when a second finger touches the screen.
- Expanded browser coverage of 320px touch editing, keyboard actions, project isolation, oversized rounds, export and re-opening.

## 0.2.0

- A single New chart menu for rows, rounds, a blank canvas and an editable example.
- A visible builder beside the canvas: symbol × quantity, multi-row text and in-place replacement.
- Multi-stitch drawing with one undo per stroke; one-click selection inside an existing group.
- Shorter phone workflow, inline preview/invalid-line reporting and RU/EN labels.

## 0.1.1

- English and Russian UI, crochet abbreviations, starter projects and export legends.
- Remembers the last reading row of each local project without rewriting chart data.
- Row notes save during editing and before leaving. Canvas selection does not retain focus in another row's text field.
- Browser printing always builds a fresh chart with its notes and legend.
- More room for the chart on phones, better fit for wide charts, and distinct positions for circular repeat and unequal neighboring rounds.
- Additional tests for export bounds, escaping, repeat geometry, storage and actual Chromium interaction.

## 0.1.0

- First working SVG editor: editable row and round templates, hand placement and sequence input,
  15 crochet symbols, group moves, repeat, undo/redo, a local multi-chart library, and clean SVG,
  PNG, print/PDF and project JSON exports.
