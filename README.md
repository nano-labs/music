# Music Studies

A small, dependency-free web page for writing and studying melodies, using plain HTML, CSS and JavaScript.

## Running

Open `index.html` in a browser. No build or install is needed.

If your browser doesn't keep saved data for local files (Safari can be strict about this), serve the folder instead:

```sh
python3 -m http.server
```

Then open <http://localhost:8000>.

## Features

- **Music sheet**: a treble-clef staff with no width limit. Click to add a note; notes snap to evenly spaced positions and to the nearest line or space. Clicking a filled position moves that note.
- **New line**: adds another staff below the current one.
- **Notations**: note names are shown under the staff in one of these:
  - Letters: `C D E F G A B`
  - Solfège: `Do Re Mi Fa Sol La Ti`
  - Violin: string + finger in first position, e.g. `A0`, `A1`
  - Guitar: string + fret, e.g. `La2`, `mi3`. With Guitar selected, the sheet becomes a guitar tab.
- **Typing notes**: type notes in the selected notation and press Enter to add them after the last note.
  - Letters/solfège: `C D E` or `C5 G4` (with octave)
  - Violin: `G0 D1 A0`
  - Guitar: `Mi0 La2 Ti0 mi3`. `Mi` is the low string and `mi` the high one.
- **Guitar tab**:
  - Click a string to place an open note; click it again to move up a fret.
  - **Previous / Next position** moves the whole song so it starts at another place on the neck where its first note can be played.
- **Song title**: editable, shown above the sheet.
- **Saving**:
  - The page saves itself in the browser's local storage and comes back after a refresh.
  - **Save song** stores the current song under a name. You can load or delete saved songs from the list.

## Limitations

- Only natural notes (no sharps or flats) and no rhythm/durations yet.
- No ledger lines for notes above or below the staff.
- Data lives only in the current browser's local storage.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page layout |
| `style.css` | Classic music theme |
| `script.js` | Sheet/tab drawing, input, notations, storage |
