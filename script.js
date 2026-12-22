// --- Settings ---
const LINE_COUNT = 5;     // number of staff lines
const LINE_GAP = 20;       // vertical distance between lines
const TOP_MARGIN = 60;     // space above the first line
const SLOT_WIDTH = 50;     // horizontal distance between notes
const LEFT_MARGIN = 80;    // space before the first slot (room for the clef)
const EXTRA_SLOTS = 20;    // empty slots always kept after the last note
const CLEF_SIZE = 8;           // clef font size, in line gaps
const CLEF_BASELINE_STEP = 10.4; // where the clef's baseline sits (steps below the top line)
const BOTTOM_MARGIN = 80;  // space below the last line (room for low guitar notes)
const LABEL_AREA = 30;     // space at the bottom for note names

// --- Pitch ---
// Notes are counted diatonically (white keys only): index = octave * 7 + letter.
// The top staff line is F5 (treble clef), so the 5 lines read F5, D5, B4, G4, E4.
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const SOLFEGE = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Ti"];
const TOP_LINE_INDEX = 5 * 7 + 3; // F5

// Violin strings (open notes), lowest to highest, as diatonic indexes.
const VIOLIN_STRINGS = [
  { name: "G", index: 3 * 7 + 4 }, // G3
  { name: "D", index: 4 * 7 + 1 }, // D4
  { name: "A", index: 4 * 7 + 5 }, // A4
  { name: "E", index: 5 * 7 + 2 }, // E5
];
const MAX_FINGER = 4;

// Guitar strings (open notes, as written on the treble staff, which is one
// octave above the sounding pitch), lowest to highest, as semitone numbers.
const LETTER_SEMITONES = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B
const semitone = (octave, letter) => octave * 12 + LETTER_SEMITONES[letter];
const GUITAR_STRINGS = [
  { name: "Mi", semitone: semitone(3, 2) },  // 6th string, low E
  { name: "La", semitone: semitone(3, 5) },  // A
  { name: "Re", semitone: semitone(4, 1) },  // D
  { name: "Sol", semitone: semitone(4, 4) }, // G
  { name: "Ti", semitone: semitone(4, 6) },  // B
  { name: "mi", semitone: semitone(5, 2) },  // 1st string, high e
];
const MAX_FRET = 12;

let notation = "letters";

const SVG_NS = "http://www.w3.org/2000/svg";
const sheet = document.getElementById("sheet");
const container = document.getElementById("sheet-container");

const staffBottom = TOP_MARGIN + LINE_GAP * (LINE_COUNT - 1);
const height = staffBottom + BOTTOM_MARGIN + LABEL_AREA; // height of one row (staff)
// Highest and lowest steps that fit on the sheet
const MIN_STEP = -Math.floor(TOP_MARGIN / (LINE_GAP / 2));
const MAX_STEP = Math.floor((staffBottom + BOTTOM_MARGIN - TOP_MARGIN) / (LINE_GAP / 2));

// Each note: { row, slot, step, string? }
//   row    = which staff (sheet line), top to bottom
//   slot   = horizontal index, step = half-gap position (line or space)
//   string = optional guitar string (index in GUITAR_STRINGS) chosen on the tab
let notes = [];
let rowCount = 1;

// Song title shown above the sheet (editable)
const titleInput = document.getElementById("song-title");
titleInput.addEventListener("input", () => saveState());

// Older saves have no row: put those notes on the first row.
function normalizeNotes(list) {
  return list.map((n) => {
    const note = { row: n.row || 0, slot: n.slot, step: n.step };
    if (n.string !== undefined) note.string = n.string;
    return note;
  });
}

function lastSlotOfRow(row) {
  return notes.filter((n) => n.row === row).reduce((max, n) => Math.max(max, n.slot), -1);
}

function sheetWidth() {
  const lastSlot = notes.reduce((max, n) => Math.max(max, n.slot), -1);
  const minWidth = container.clientWidth;
  const needed = LEFT_MARGIN + (lastSlot + 1 + EXTRA_SLOTS) * SLOT_WIDTH;
  return Math.max(minWidth, needed);
}

function slotToX(slot) {
  return LEFT_MARGIN + slot * SLOT_WIDTH + SLOT_WIDTH / 2;
}

function stepToY(step) {
  return TOP_MARGIN + step * (LINE_GAP / 2);
}

// --- Persistence (browser local storage) ---
const STORAGE_KEY = "music-studies-state";

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ notes, rowCount, notation, title: titleInput.value }));
}

function loadState() {
  try {
    const state = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!state) return;
    if (Array.isArray(state.notes)) notes = normalizeNotes(state.notes);
    rowCount = Math.max(state.rowCount || 1, ...notes.map((n) => n.row + 1));
    if (state.notation) notation = state.notation;
    if (state.title) titleInput.value = state.title;
    const radio = document.querySelector(`input[name="notation"][value="${notation}"]`);
    if (radio) radio.checked = true;
  } catch {
    // Ignore corrupted data and start fresh
  }
}

function stepToIndex(step) {
  return TOP_LINE_INDEX - step;
}

// String + finger in first position, e.g. A0 (open A), A1 (B on the A string).
function violinLabel(index) {
  let string = null;
  for (const s of VIOLIN_STRINGS) {
    if (index >= s.index) string = s;
  }
  if (!string) return "—";
  const finger = index - string.index;
  return finger <= MAX_FINGER ? string.name + finger : "—";
}

function indexToSemitone(index) {
  return semitone(Math.floor(index / 7), ((index % 7) + 7) % 7);
}

// Where a note is played on the guitar: { string, fret } or null if out of range.
// Uses the note's chosen string when it can play it, else the highest string that can.
function guitarPosition(note) {
  const pitch = indexToSemitone(stepToIndex(note.step));
  const fits = (i) => {
    const fret = pitch - GUITAR_STRINGS[i].semitone;
    return fret >= 0 && fret <= MAX_FRET;
  };
  let string = note.string !== undefined && fits(note.string) ? note.string : null;
  if (string === null) {
    for (let i = 0; i < GUITAR_STRINGS.length; i++) {
      if (pitch >= GUITAR_STRINGS[i].semitone) string = i;
    }
  }
  if (string === null || !fits(string)) return null;
  return { string, fret: pitch - GUITAR_STRINGS[string].semitone };
}

// String + fret, e.g. La0 (open A), La2 (B on the A string), mi3 (G on the high e).
function guitarLabel(note) {
  const pos = guitarPosition(note);
  return pos ? GUITAR_STRINGS[pos.string].name + pos.fret : "—";
}

function noteLabel(note) {
  const index = stepToIndex(note.step);
  const letter = ((index % 7) + 7) % 7;
  if (notation === "solfege") return SOLFEGE[letter];
  if (notation === "violin") return violinLabel(index);
  if (notation === "guitar") return guitarLabel(note);
  return LETTERS[letter];
}

function render() {
  const width = sheetWidth();
  sheet.setAttribute("width", width);
  sheet.setAttribute("height", height * rowCount);
  sheet.innerHTML = "";
  for (let row = 0; row < rowCount; row++) {
    const g = document.createElementNS(SVG_NS, "g");
    g.setAttribute("transform", `translate(0 ${row * height})`);
    sheet.appendChild(g);
    if (notation === "guitar") renderTabRow(g, row, width);
    else renderStaffRow(g, row, width);
  }
  updateTabControls();
}

// --- Guitar tab ---
// 6 lines, high mi on top, low Mi at the bottom; fret numbers sit on the lines.
const TAB_GAP = LINE_GAP;

// Tab line (from the top) for a guitar string index, and back.
const stringToTabY = (string) => TOP_MARGIN + (GUITAR_STRINGS.length - 1 - string) * TAB_GAP;
const tabYToString = (y) => {
  const line = Math.round((y - TOP_MARGIN) / TAB_GAP);
  const clamped = Math.min(GUITAR_STRINGS.length - 1, Math.max(0, line));
  return GUITAR_STRINGS.length - 1 - clamped;
};

function svgText(g, x, y, text, cls) {
  const t = document.createElementNS(SVG_NS, "text");
  t.setAttribute("x", x);
  t.setAttribute("y", y);
  t.setAttribute("class", cls);
  t.textContent = text;
  g.appendChild(t);
  return t;
}

function renderTabRow(g, row, width) {
  GUITAR_STRINGS.forEach((s, i) => {
    const y = stringToTabY(i);
    const line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", 40);
    line.setAttribute("x2", width);
    line.setAttribute("y1", y);
    line.setAttribute("y2", y);
    line.setAttribute("class", "staff-line");
    g.appendChild(line);
    svgText(g, 10, y, s.name, "tab-string-name");
  });

  for (const n of notes.filter((n) => n.row === row)) {
    const pos = guitarPosition(n);
    const x = slotToX(n.slot);
    if (!pos) {
      // Not playable: show a marker above the tab
      svgText(g, x, TOP_MARGIN - TAB_GAP, "?", "tab-fret");
      continue;
    }
    const y = stringToTabY(pos.string);
    // White box hides the string line behind the number
    const bg = document.createElementNS(SVG_NS, "rect");
    bg.setAttribute("x", x - 10);
    bg.setAttribute("y", y - 9);
    bg.setAttribute("width", 20);
    bg.setAttribute("height", 18);
    bg.setAttribute("class", "tab-fret-bg");
    g.appendChild(bg);
    svgText(g, x, y, pos.fret, "tab-fret");
  }
}

// Next fret on a string that is a natural note (no sharps), wrapping to 0 after MAX_FRET.
function nextNaturalFret(string, fret) {
  for (let f = fret + 1; f <= MAX_FRET; f++) {
    if (semitoneToIndex(GUITAR_STRINGS[string].semitone + f) !== null) return f;
  }
  return 0;
}

function fretToStep(string, fret) {
  return TOP_LINE_INDEX - semitoneToIndex(GUITAR_STRINGS[string].semitone + fret);
}

// --- Move the whole tab an octave up or down ---
// All places on the neck where a note name (e.g. any "E") can be played,
// lowest pitch first, then lowest fret first: Mi0, Re2, La7, Mi12, mi0, Ti5, ...
function positionsOfLetter(letter) {
  const list = [];
  GUITAR_STRINGS.forEach((s, string) => {
    for (let fret = 0; fret <= MAX_FRET; fret++) {
      const index = semitoneToIndex(s.semitone + fret);
      if (index !== null && ((index % 7) + 7) % 7 === letter) list.push({ string, fret, index });
    }
  });
  return list.sort((a, b) => a.index - b.index || a.fret - b.fret);
}

function firstNoteOfSong() {
  return [...notes].sort((a, b) => a.row - b.row || a.slot - b.slot)[0];
}

// Rebuilds every note so the first note sits at `target`. Other notes move by the
// same number of octaves and go on the string whose fret is closest to the target
// fret (the hand position). Returns null if any note doesn't fit.
function tabAtPosition(first, target) {
  const octaveShift = target.index - stepToIndex(first.step); // in diatonic steps
  const moved = [];
  for (const n of notes) {
    const step = n.step - octaveShift;
    if (step < MIN_STEP || step > MAX_STEP) return null;
    let string;
    if (n === first) {
      string = target.string;
    } else {
      const pitch = indexToSemitone(stepToIndex(step));
      let bestDistance = Infinity;
      GUITAR_STRINGS.forEach((s, i) => {
        const fret = pitch - s.semitone;
        if (fret < 0 || fret > MAX_FRET) return;
        const distance = Math.abs(fret - target.fret);
        if (distance < bestDistance) {
          bestDistance = distance;
          string = i;
        }
      });
      if (string === undefined) return null;
    }
    moved.push({ ...n, step, string });
  }
  return moved;
}

// Moves the song one octave (direction = 1 up, -1 down), placing the first
// note on the lowest fret that can play it, e.g. Mi0 -> Re2 -> mi0.
function moveTab(direction) {
  const first = firstNoteOfSong();
  const pos = first && guitarPosition(first);
  if (!pos) return;
  const index = stepToIndex(first.step);
  const target = index + 7 * direction; // one octave up or down

  // Places for the first note in the new octave, lowest fret first;
  // skip any where some note of the song can't be played.
  const candidates = positionsOfLetter(((index % 7) + 7) % 7).filter((p) => p.index === target);
  for (const candidate of candidates) {
    const moved = tabAtPosition(first, candidate);
    if (moved) {
      notes = moved;
      saveState();
      render();
      return;
    }
  }
  tabStatus.textContent = direction > 0 ? "Can't move an octave higher" : "Can't move an octave lower";
}

const tabControls = document.getElementById("tab-controls");
const tabStatus = document.getElementById("tab-status");

function updateTabControls() {
  tabControls.hidden = notation !== "guitar";
  const first = firstNoteOfSong();
  const pos = first && guitarPosition(first);
  tabStatus.textContent = pos ? `Starts at ${guitarLabel(first)}` : "";
  document.getElementById("tab-prev").disabled = !pos;
  document.getElementById("tab-next").disabled = !pos;
}

document.getElementById("tab-prev").addEventListener("click", () => moveTab(-1));
document.getElementById("tab-next").addEventListener("click", () => moveTab(1));

// --- Music sheet ---
// Draws one staff (5 lines + clef + notes).
function renderStaffRow(g, row, width) {
  // Staff lines
  for (let i = 0; i < LINE_COUNT; i++) {
    const y = TOP_MARGIN + i * LINE_GAP;
    const line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", 0);
    line.setAttribute("x2", width);
    line.setAttribute("y1", y);
    line.setAttribute("y2", y);
    line.setAttribute("class", "staff-line");
    g.appendChild(line);
  }

  // G (treble) clef: its curl wraps the G line, the 2nd line from the bottom
  const clef = document.createElementNS(SVG_NS, "text");
  clef.setAttribute("x", 10);
  clef.setAttribute("y", stepToY(CLEF_BASELINE_STEP));
  clef.setAttribute("class", "clef");
  clef.setAttribute("font-size", LINE_GAP * CLEF_SIZE);
  clef.textContent = "\u{1D11E}"; // 𝄞
  g.appendChild(clef);

  // Notes
  for (const n of notes.filter((n) => n.row === row)) {
    const ellipse = document.createElementNS(SVG_NS, "ellipse");
    ellipse.setAttribute("cx", slotToX(n.slot));
    ellipse.setAttribute("cy", stepToY(n.step));
    ellipse.setAttribute("rx", LINE_GAP * 0.65);
    ellipse.setAttribute("ry", LINE_GAP * 0.45);
    ellipse.setAttribute("transform", `rotate(-20 ${slotToX(n.slot)} ${stepToY(n.step)})`);
    ellipse.setAttribute("class", "note");
    g.appendChild(ellipse);

    const label = document.createElementNS(SVG_NS, "text");
    label.setAttribute("x", slotToX(n.slot));
    label.setAttribute("y", height - LABEL_AREA / 2);
    label.setAttribute("class", "note-label");
    label.textContent = noteLabel(n);
    g.appendChild(label);
  }
}

document.querySelectorAll('input[name="notation"]').forEach((input) => {
  input.addEventListener("change", () => {
    notation = input.value;
    saveState();
    updateTextInputHint();
    render();
  });
});

sheet.addEventListener("click", (e) => {
  const rect = sheet.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const row = Math.min(rowCount - 1, Math.floor((e.clientY - rect.top) / height));
  const y = e.clientY - rect.top - row * height;

  // Snap horizontally to an evenly spaced slot
  const slot = Math.max(0, Math.floor((x - LEFT_MARGIN) / SLOT_WIDTH));
  const existing = notes.find((n) => n.row === row && n.slot === slot);
  let note;

  if (notation === "guitar") {
    // Tab: click a string to place an open string; click it again to go up a fret
    const string = tabYToString(y);
    const pos = existing && guitarPosition(existing);
    const fret = pos && pos.string === string ? nextNaturalFret(string, pos.fret) : 0;
    note = { row, slot, step: fretToStep(string, fret), string };
  } else {
    // Snap vertically to the nearest line or space
    note = { row, slot, step: Math.round((y - TOP_MARGIN) / (LINE_GAP / 2)) };
  }

  // One note per slot: replace if one already exists there
  notes = notes.filter((n) => n !== existing);
  notes.push(note);
  saveState();
  render();
});

document.getElementById("clear").addEventListener("click", () => {
  notes = [];
  rowCount = 1;
  titleInput.value = "";
  saveState();
  render();
});

document.getElementById("new-line").addEventListener("click", () => {
  rowCount++;
  saveState();
  render();
  sheet.lastElementChild.scrollIntoView({ behavior: "smooth", block: "center" });
});

// --- Saved songs (browser local storage) ---
const SONGS_KEY = "music-studies-songs";

function getSongs() {
  try {
    return JSON.parse(localStorage.getItem(SONGS_KEY)) || {};
  } catch {
    return {};
  }
}

function setSongs(songs) {
  localStorage.setItem(SONGS_KEY, JSON.stringify(songs));
}

function renderSongList() {
  const list = document.getElementById("song-list");
  const songs = getSongs();
  const names = Object.keys(songs).sort((a, b) => a.localeCompare(b));
  list.innerHTML = "";

  if (names.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No saved songs yet.";
    list.appendChild(li);
    return;
  }

  for (const name of names) {
    const li = document.createElement("li");

    const label = document.createElement("span");
    label.className = "song-name";
    label.textContent = name;

    const count = document.createElement("span");
    count.className = "song-count";
    const n = songs[name].notes.length;
    count.textContent = `${n} note${n === 1 ? "" : "s"}`;

    const loadBtn = document.createElement("button");
    loadBtn.textContent = "Load";
    loadBtn.className = "primary";
    loadBtn.addEventListener("click", () => {
      if (notes.length && !confirm(`Load "${name}"? Unsaved notes on the sheet will be replaced.`)) return;
      notes = normalizeNotes(songs[name].notes);
      rowCount = Math.max(songs[name].rowCount || 1, ...notes.map((n) => n.row + 1));
      titleInput.value = name;
      saveState();
      render();
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete";
    deleteBtn.className = "quiet";
    deleteBtn.addEventListener("click", () => {
      if (!confirm(`Delete "${name}"?`)) return;
      const all = getSongs();
      delete all[name];
      setSongs(all);
      renderSongList();
    });

    li.append(label, count, loadBtn, deleteBtn);
    list.appendChild(li);
  }
}

document.getElementById("save-song").addEventListener("click", () => {
  const name = (prompt("Song name:", titleInput.value.trim()) || "").trim();
  if (!name) return;
  titleInput.value = name;
  saveState();
  const songs = getSongs();
  if (songs[name] && !confirm(`"${name}" already exists. Overwrite it?`)) return;
  songs[name] = { notes: normalizeNotes(notes), rowCount, savedAt: new Date().toISOString() };
  setSongs(songs);
  renderSongList();
});

// --- Text input: type notes in the selected notation ---
const EXAMPLES = {
  letters: "e.g. C D E F G  (optional octave: C5 G4)",
  solfege: "e.g. Do Re Mi Fa Sol  (optional octave: Do5 Sol4)",
  violin: "e.g. G0 D1 A0 A1 E2  (string + finger)",
  guitar: "e.g. Ti0 Sol2 mi0 mi3 La2  (string + fret)",
};

const textInput = document.getElementById("note-text");
const textError = document.getElementById("note-text-error");

function updateTextInputHint() {
  textInput.placeholder = EXAMPLES[notation];
}

const lower = (str) => str.toLowerCase();

// Without an octave, pick the octave that puts the note inside the staff (F4..E5).
function letterToIndex(letter, octave) {
  if (octave !== undefined) return octave * 7 + letter;
  const middle = 4 * 7 + 6; // B4, the middle line
  const base = 4 * 7 + letter;
  return [base - 7, base, base + 7].reduce((best, i) =>
    Math.abs(i - middle) < Math.abs(best - middle) ? i : best);
}

// Converts a semitone number to a diatonic index, or null if it is a sharp/flat.
function semitoneToIndex(st) {
  const letter = LETTER_SEMITONES.indexOf(((st % 12) + 12) % 12);
  return letter === -1 ? null : Math.floor(st / 12) * 7 + letter;
}

// Returns { index, string? } for one written note, or null if it can't be read.
function parseToken(token) {
  const m = token.match(/^([A-Za-z]+)(\d+)?$/);
  if (!m) return null;
  const [, name, num] = m;
  const number = num === undefined ? undefined : Number(num);

  if (notation === "letters") {
    const letter = LETTERS.findIndex((l) => lower(l) === lower(name));
    return letter === -1 ? null : { index: letterToIndex(letter, number) };
  }
  if (notation === "solfege") {
    const letter = SOLFEGE.findIndex((l) => lower(l) === lower(name));
    return letter === -1 ? null : { index: letterToIndex(letter, number) };
  }
  if (number === undefined) return null;
  if (notation === "violin") {
    const string = VIOLIN_STRINGS.find((s) => lower(s.name) === lower(name));
    if (!string || number > MAX_FINGER) return null;
    return { index: string.index + number };
  }
  if (notation === "guitar") {
    // "Mi" (low) and "mi" (high) differ only by case; other names are case-insensitive.
    const string = GUITAR_STRINGS.findIndex((s) =>
      lower(name) === "mi" ? s.name === name : lower(s.name) === lower(name));
    if (string === -1 || number > MAX_FRET) return null;
    const index = semitoneToIndex(GUITAR_STRINGS[string].semitone + number);
    return index === null ? null : { index, string };
  }
  return null;
}

function addNotesFromText() {
  const tokens = textInput.value.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0) return;

  const parsed = [];
  const invalid = [];
  for (const token of tokens) {
    const p = parseToken(token);
    const step = p === null ? null : TOP_LINE_INDEX - p.index;
    if (step === null || step < MIN_STEP || step > MAX_STEP) invalid.push(token);
    else parsed.push({ step, string: p.string });
  }

  if (invalid.length) {
    textError.textContent = `Couldn't read: ${invalid.join(", ")}`;
    return;
  }

  // Typed notes continue the last line of the sheet
  const row = rowCount - 1;
  let slot = lastSlotOfRow(row) + 1;
  for (const { step, string } of parsed) {
    const note = { row, slot: slot++, step };
    if (string !== undefined) note.string = string;
    notes.push(note);
  }
  textInput.value = "";
  textError.textContent = "";
  saveState();
  render();
  container.scrollLeft = slotToX(slot) - container.clientWidth / 2;
}

document.getElementById("add-notes").addEventListener("click", addNotesFromText);
textInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addNotesFromText();
});

// --- Import / export (JSON file) ---
const FILE_FORMAT = "music-studies-song";

document.getElementById("export-song").addEventListener("click", () => {
  const title = titleInput.value.trim() || "Untitled song";
  const data = { format: FILE_FORMAT, version: 1, title, rowCount, notes: normalizeNotes(notes) };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${title.replace(/[\\/:*?"<>|]+/g, "_")}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
});

const importFile = document.getElementById("import-file");
document.getElementById("import-song").addEventListener("click", () => importFile.click());

// Checks a file's contents and returns a clean song, or throws with a message.
function readSongFile(data) {
  if (!data || data.format !== FILE_FORMAT || !Array.isArray(data.notes)) {
    throw new Error("This isn't a Music Studies song file.");
  }
  const isInt = (v) => Number.isInteger(v);
  for (const n of data.notes) {
    const ok = n && isInt(n.slot) && n.slot >= 0 && isInt(n.step) && n.step >= MIN_STEP && n.step <= MAX_STEP
      && (n.row === undefined || (isInt(n.row) && n.row >= 0))
      && (n.string === undefined || (isInt(n.string) && n.string >= 0 && n.string < GUITAR_STRINGS.length));
    if (!ok) throw new Error("The song file has an invalid note.");
  }
  const songNotes = normalizeNotes(data.notes);
  return {
    title: typeof data.title === "string" ? data.title : "",
    notes: songNotes,
    rowCount: Math.max(isInt(data.rowCount) ? data.rowCount : 1, 1, ...songNotes.map((n) => n.row + 1)),
  };
}

importFile.addEventListener("change", async () => {
  const file = importFile.files[0];
  importFile.value = ""; // allow importing the same file again
  if (!file) return;
  try {
    const song = readSongFile(JSON.parse(await file.text()));
    if (notes.length && !confirm(`Import "${song.title || file.name}"? Notes on the sheet will be replaced.`)) return;
    notes = song.notes;
    rowCount = song.rowCount;
    titleInput.value = song.title;
    saveState();
    render();
  } catch (err) {
    alert(err instanceof SyntaxError ? "Couldn't read the file: it isn't valid JSON." : err.message);
  }
});

window.addEventListener("resize", render);
loadState();
updateTextInputHint();
render();
renderSongList();
