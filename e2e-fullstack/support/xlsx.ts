/**
 * A tiny .xlsx reader for the end-to-end checks on downloaded files (no extra
 * dependency): unzips with Node's zlib and reads cell values from the sheet XML.
 * Enough for openpyxl output: shared strings, inline strings, numbers and
 * formulas (a formula cell reads as "=FORMULA" since nothing calculated it).
 */

import { inflateRawSync } from "node:zlib";

function unzip(bytes: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  // End of central directory: signature 0x06054b50, searched from the end.
  let eocd = bytes.length - 22;
  while (eocd >= 0 && bytes.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("not a zip file");
  const count = bytes.readUInt16LE(eocd + 10);
  let offset = bytes.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    const method = bytes.readUInt16LE(offset + 10);
    const compressedSize = bytes.readUInt32LE(offset + 20);
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    const localHeader = bytes.readUInt32LE(offset + 42);
    const name = bytes.toString("utf8", offset + 46, offset + 46 + nameLength);
    const localNameLength = bytes.readUInt16LE(localHeader + 26);
    const localExtraLength = bytes.readUInt16LE(localHeader + 28);
    const start = localHeader + 30 + localNameLength + localExtraLength;
    const data = bytes.subarray(start, start + compressedSize);
    files.set(name, method === 8 ? inflateRawSync(data) : Buffer.from(data));
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

const decode = (text: string) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

export interface Sheet {
  name: string;
  /** Cell value by reference, e.g. cells.get("A1"). */
  cells: Map<string, string | number>;
}

export interface Workbook {
  sheetNames: string[];
  sheet(name: string): Sheet;
}

export function readXlsx(bytes: Buffer): Workbook {
  const files = unzip(bytes);
  const text = (path: string) => files.get(path)?.toString("utf8") ?? "";
  const shared = [...text("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    decode([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")),
  );
  const rels = new Map(
    [...text("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)].map((m) => [
      /Id="([^"]+)"/.exec(m[0])![1],
      /Target="([^"]+)"/.exec(m[0])![1].replace(/^\/?xl\//, ""),
    ]),
  );
  const sheets = [...text("xl/workbook.xml").matchAll(/<sheet\b[^>]*>/g)].map((m) => ({
    name: decode(/name="([^"]+)"/.exec(m[0])![1]),
    path: `xl/${rels.get(/r:id="([^"]+)"/.exec(m[0])![1])}`,
  }));
  return {
    sheetNames: sheets.map((s) => s.name),
    sheet(name: string): Sheet {
      const found = sheets.find((s) => s.name === name);
      if (!found) throw new Error(`no sheet "${name}" in ${sheets.map((s) => s.name).join(", ")}`);
      const cells = new Map<string, string | number>();
      for (const m of text(found.path).matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /r="([A-Z]+\d+)"/.exec(m[1])![1];
        const type = /t="([^"]+)"/.exec(m[1])?.[1];
        const body = m[2] ?? "";
        const formula = /<f>([\s\S]*?)<\/f>/.exec(body)?.[1];
        const value = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
        const inline = /<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/.exec(body)?.[1];
        if (formula !== undefined) cells.set(ref, `=${decode(formula)}`);
        else if (type === "s" && value !== undefined) cells.set(ref, shared[Number(value)]);
        else if (type === "inlineStr" && inline !== undefined) cells.set(ref, decode(inline));
        else if (type === "str" && value !== undefined) cells.set(ref, decode(value));
        else if (value !== undefined) cells.set(ref, Number(value));
      }
      return { name, cells };
    },
  };
}

/** The values of one row, from column A for `count` columns. */
export function rowValues(sheet: Sheet, row: number, count: number): (string | number | undefined)[] {
  return Array.from({ length: count }, (_, i) => sheet.cells.get(`${String.fromCharCode(65 + i)}${row}`));
}

/** Column A from row `from` down to the last filled row. */
export function columnA(sheet: Sheet, from = 1): (string | number)[] {
  const rows = [...sheet.cells.keys()].filter((ref) => ref.startsWith("A")).map((ref) => Number(ref.slice(1)));
  const last = Math.max(...rows);
  const values: (string | number)[] = [];
  for (let r = from; r <= last; r++) {
    const v = sheet.cells.get(`A${r}`);
    if (v !== undefined) values.push(v);
  }
  return values;
}
