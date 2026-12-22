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
  - Letter names: `C D E F G A B`
  - Solfège: `Do Re Mi Fa Sol La Ti`
  - Violin fingering: string + finger in first position, e.g. `A0`, `A1`
  - Guitar tablature: string + fret, e.g. `La2`, `mi3`. With it selected, the sheet becomes a guitar tab.
- **Typing notes**: type notes in the selected notation and press Enter to add them after the last note.
  - Letter names / solfège: `C D E` or `C5 G4` (with octave)
  - Violin fingering: `G0 D1 A0`
  - Guitar tablature: `Mi0 La2 Ti0 mi3`. `Mi` is the low string and `mi` the high one.
- **Guitar tab**:
  - Click a string to place an open note; click it again to move up a fret.
  - **Move octave up / down** moves the whole song one octave, starting on the lowest fret that can play the first note (e.g. `Mi0` → `Re2` → `mi0`).
- **Song title**: editable, shown above the sheet.
- **Saving**:
  - The page saves itself in the browser's local storage and comes back after a refresh.
  - **Save song** stores the current song under a name. You can load or delete saved songs from the list.
  - **Export** downloads the current song as a `.json` file; **Import** loads one back (e.g. to share songs or move them to another browser).

## Limitations

- Only natural notes (no sharps or flats) and no rhythm/durations yet.
- No ledger lines for notes above or below the staff.
- Saved data lives in the current browser's local storage; use Export to keep a copy.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page layout |
| `style.css` | Classic music theme |
| `script.js` | Sheet/tab drawing, input, notations, storage |
