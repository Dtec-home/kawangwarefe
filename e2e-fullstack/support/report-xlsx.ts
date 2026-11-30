/**
 * Just enough of an .xlsx reader to check report totals (no zip library in the
 * project): an .xlsx is a zip of XML parts; read the central directory and
 * inflate each part with Node's zlib.
 */

import { inflateRawSync } from "zlib";

function unzip(file: Buffer): Record<string, string> {
  const eocd = file.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const entries = file.readUInt16LE(eocd + 10);
  let offset = file.readUInt32LE(eocd + 16);
  const parts: Record<string, string> = {};
  for (let i = 0; i < entries; i++) {
    const method = file.readUInt16LE(offset + 10);
    const size = file.readUInt32LE(offset + 20);
    const nameLength = file.readUInt16LE(offset + 28);
    const extraLength = file.readUInt16LE(offset + 30);
    const commentLength = file.readUInt16LE(offset + 32);
    const local = file.readUInt32LE(offset + 42);
    const name = file.toString("utf8", offset + 46, offset + 46 + nameLength);
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    const data = file.subarray(start, start + size);
    parts[name] = (method === 8 ? inflateRawSync(data) : data).toString("utf8");
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return parts;
}

const unescape = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

export interface Sheet {
  /** cell reference ("C4") -> displayed value; formula cells without a cached value are skipped */
  cells: Record<string, string>;
}

export function readWorkbook(file: Buffer): Sheet[] {
  const parts = unzip(file);
  const shared = [...(parts["xl/sharedStrings.xml"] ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    unescape([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")),
  );
  return Object.keys(parts)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/g)!.pop()) - Number(b.match(/\d+/g)!.pop()))
    .map((name) => {
      const cells: Record<string, string> = {};
      for (const m of parts[name].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const [, ref, attrs, body = ""] = m;
        const inline = body.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/);
        const value = body.match(/<v>([\s\S]*?)<\/v>/);
        if (inline) cells[ref] = unescape(inline[1]);
        else if (value) cells[ref] = /t="s"/.test(attrs) ? shared[Number(value[1])] : unescape(value[1]);
      }
      return { cells };
    });
}

/** Cash Statement: the sum of every receipt's RECEIPT TOTAL (column C) on the day sheets. */
export function cashStatementTotal(file: Buffer): number {
  let total = 0;
  for (const { cells } of readWorkbook(file)) {
    if (cells.C3 !== "RECEIPT TOTAL") continue; // the Summary sheet
    for (const [ref, value] of Object.entries(cells)) {
      const row = Number(ref.slice(1));
      if (ref.startsWith("C") && row > 3 && cells[`B${row}`] && !Number.isNaN(Number(value))) total += Number(value);
    }
  }
  return total;
}

/** Simple contribution report: its "Total Amount" summary value and its dated rows. */
export function contributionReport(file: Buffer): { totalAmount: string; rowDates: string[] } {
  const { cells } = readWorkbook(file)[0];
  const label = Object.keys(cells).find((ref) => ref.startsWith("A") && cells[ref] === "Total Amount");
  const rowDates = Object.entries(cells)
    .filter(([ref, value]) => ref.startsWith("A") && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value))
    .map(([, value]) => value);
  return { totalAmount: label ? cells[`B${label.slice(1)}`] : "", rowDates };
}
