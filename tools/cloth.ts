// Weaves the cloth for each network into public/cloth-*.svg. Change a pattern here, then run: bun tools/cloth.ts
// A tile is a strip of cells, WIDE by HIGH, and it repeats along the tape. The patterns are our own,
// after the way strip cloth is built in Ghana: striped lengths, bars, and one figure block between them.
import { join } from "node:path";

const HIGH = 24, WIDE = 96;
type Cell = string; // one letter of the palette
type Block = (x: number, y: number) => Cell;
type Piece = [width: number, block: Block];

/** Threads along the cloth. Each entry is a row, counted from both edges. */
const stripes = (rows: Record<number, Cell>): Block => (_, y) => rows[Math.min(y, HIGH - 1 - y)] ?? "a";
const bars = (cells: string): Piece => [cells.length, (x) => cells[x]!];
const middle = (v: number, size: number) => Math.floor(Math.abs(v - (size - 1) / 2) / 2);

const diamond = (rings: string, width: number): Piece => [width, (x, y) => rings[middle(x, width) + middle(y, HIGH)] ?? "a"];
const zigzag = (cells: string, width: number): Piece => [width, (x, y) => cells[Math.floor((y + Math.min(x % 12, 11 - (x % 12))) / 3) % cells.length]!];
const checks = (cells: string, width: number): Piece => [width, (x, y) => cells[(Math.floor(x / 4) + Math.floor(y / 4)) % cells.length]!];
const hourglass = (cells: string, width: number): Piece => [width, (x, y) => {
  const out = Math.floor(middle(y, HIGH) * 1.4) - middle(x, width);
  return out > 4 ? cells[2]! : out > 0 ? cells[1]! : cells[0]!;
}];
const stairs = (cells: string, width: number): Piece => [width, (x, y) => cells[Math.floor((middle(x, width) * 2 + (HIGH - 1 - y)) / 4) % cells.length]!];

const CLOTHS: Record<string, { palette: Record<Cell, string>; pieces: Piece[] }> = {
  mtn: {
    palette: { a: "#ffcb05", k: "#17181a", r: "#d3202a", g: "#0b7a47" },
    pieces: [[22, stripes({ 2: "k", 4: "r", 5: "r", 8: "g", 11: "k" })], bars("kkggarrakk"), diamond("raaggakkaakk", 28), bars("kkarraggkk"), [22, stripes({ 2: "k", 4: "r", 5: "r", 8: "g", 11: "k" })], bars("kggk")],
  },
  telecel: {
    palette: { a: "#d3001f", k: "#2a0509", d: "#8f0016", w: "#ffffff", o: "#ffb81c" },
    pieces: [[20, stripes({ 2: "w", 5: "d", 6: "d", 9: "o", 11: "d" })], bars("kkwwookk"), zigzag("waka", 36), bars("kkoowwkk"), [20, stripes({ 2: "w", 5: "d", 6: "d", 9: "o", 11: "d" })], bars("kwwk")],
  },
  at: {
    palette: { a: "#1d3fb0", k: "#0b1a52", r: "#e4233b", s: "#7fb2ff", w: "#ffffff" },
    pieces: [[20, stripes({ 2: "s", 5: "w", 8: "k", 9: "k", 11: "r" })], bars("kkwwrrkk"), hourglass("awr", 18), hourglass("ksw", 18), bars("kkrrwwkk"), [20, stripes({ 2: "s", 5: "w", 8: "k", 9: "k", 11: "r" })], bars("wkkw")],
  },
  bigtime: {
    palette: { a: "#14286f", k: "#0a1238", r: "#e4233b", s: "#4f86f7", w: "#ffffff" },
    pieces: [[20, stripes({ 2: "r", 5: "s", 6: "s", 9: "w", 11: "k" })], bars("wwkkrrkk"), stairs("wksa", 36), bars("kkrrkkww"), [20, stripes({ 2: "r", 5: "s", 6: "s", 9: "w", 11: "k" })], bars("krrk")],
  },
  other: {
    palette: { a: "#0a5c3c", k: "#062a1c", y: "#ffcb05", c: "#f3efe2" },
    pieces: [[22, stripes({ 2: "y", 5: "k", 6: "k", 9: "c", 11: "y" })], bars("kkyycckk"), checks("yk", 32), bars("kkccyykk"), [22, stripes({ 2: "y", 5: "k", 6: "k", 9: "c", 11: "y" })], bars("cykc")],
  },
};

for (const [name, { palette, pieces }] of Object.entries(CLOTHS)) {
  const width = pieces.reduce((sum, [w]) => sum + w, 0);
  if (width !== WIDE) throw new Error(`${name} is ${width} cells wide, not ${WIDE}.`);
  const boxes = new Map<Cell, string>();
  let left = 0;
  for (const [w, block] of pieces) {
    // Each run of one colour in a row is a box, and equal boxes below each other are joined.
    const open = new Map<string, { cell: Cell; x: number; run: number; from: number }>();
    for (let y = 0; y <= HIGH; y++) {
      const now = new Map<string, { cell: Cell; x: number; run: number; from: number }>();
      for (let x = 0; y < HIGH && x < w;) {
        const cell = block(x, y);
        let run = 1;
        while (x + run < w && block(x + run, y) === cell) run++;
        const key = `${cell} ${x} ${run}`;
        now.set(key, open.get(key) ?? { cell, x, run, from: y });
        x += run;
      }
      for (const [key, b] of open) if (!now.has(key) && b.cell !== "a")
        boxes.set(b.cell, `${boxes.get(b.cell) ?? ""}M${left + b.x} ${b.from}h${b.run}v${y - b.from}h-${b.run}z`);
      open.clear();
      for (const [key, b] of now) open.set(key, b);
    }
    left += w;
  }
  const threads = Array.from({ length: WIDE }, (_, x) => `M${x + 0.92} 0v${HIGH}`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${HIGH}" width="${WIDE * 4}" height="${HIGH * 4}" preserveAspectRatio="none"><g shape-rendering="crispEdges"><path fill="${palette.a}" d="M0 0h${WIDE}v${HIGH}H0z"/>${
    [...boxes].map(([cell, d]) => `<path fill="${palette[cell]}" d="${d}"/>`).join("")}</g><path stroke="#000" stroke-opacity=".12" stroke-width=".16" d="${threads}"/></svg>\n`;
  await Bun.write(join(import.meta.dir, `../public/cloth-${name}.svg`), svg);
  console.log(`cloth-${name}.svg ${svg.length} bytes`);
}
