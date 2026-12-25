// Reads and writes text files that belong to the user without changing their encoding.
// Windows PowerShell 5.1 writes UTF-16 for `>` and a byte-order mark for `-Encoding utf8`; read as plain UTF-8 the first
// comes back as garbage (and is destroyed when saved), and the second breaks JSON.parse.

import { readFileSync, statSync, writeFileSync } from "node:fs";

const BOM = "\uFEFF";
const ENCODINGS = { "utf-16le": [0xff, 0xfe], "utf-16be": [0xfe, 0xff], "utf-8": [0xef, 0xbb, 0xbf] };

/** Returns { text, encoding, bom }, text without the mark. Throws when the bytes are not text in a known encoding, so nothing overwrites them. */
export function readText(file) {
  const bytes = readFileSync(file);
  const encoding = Object.keys(ENCODINGS).find((name) => ENCODINGS[name].every((b, i) => bytes[i] === b));
  try {
    return { text: new TextDecoder(encoding ?? "utf-8", { fatal: true }).decode(bytes), encoding: encoding ?? "utf-8", bom: Boolean(encoding) };
  } catch {
    throw new Error(`${file} is not UTF-8 or UTF-16 text. Save it as UTF-8 and run this again; it was not changed.`);
  }
}

/** Writes text back the way `like` (a readText result) was stored; plain UTF-8 for a new file. */
export function writeText(file, text, like) {
  const full = like?.bom ? BOM + text : text;
  if (!like?.encoding.startsWith("utf-16")) { writeFileSync(file, full); return; }
  const bytes = Buffer.from(full, "utf16le");
  writeFileSync(file, like.encoding === "utf-16be" ? bytes.swap16() : bytes);
}

/** True when two paths are one file on disk, through a symbolic or a hard link. */
export function sameFile(a, b) {
  try {
    const [x, y] = [a, b].map((p) => statSync(p, { bigint: true }));
    return x.ino === y.ino && x.dev === y.dev;
  } catch { return false; } // one of them does not exist
}
