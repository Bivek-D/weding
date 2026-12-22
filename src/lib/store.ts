/** Where the guests' replies are kept, and the notes that come with them. Server only.
 *  1. a Google Sheet, when SHEET_URL and SHEET_KEY are set (docs/google-sheet.gs, docs/RSVP-SETUP.md)
 *  2. Supabase, when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set (table in .env.example)
 *  3. files in data/, for trying it out on this computer. Online hosts cannot write files, so there it fails
 *     and the guest is told, rather than a reply being lost quietly. */
import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";

export type RsvpRow = { name: string; attending: boolean; guests: number; message: string; created_at: string };
export type Note = { name: string; message: string; created_at: string };

const MOST = 200;
const file = (name: string) => path.join(process.cwd(), "data", name);

async function sheet<T>(body: object): Promise<T> {
  const r = await fetch(process.env.SHEET_URL!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: process.env.SHEET_KEY, ...body }),
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  const j = await r.json();                  // a wrong address or permission answers with a web page: this throws
  if (!j.ok) throw new Error(`sheet: ${j.error}`);
  return j as T;
}

async function supabase(query: string, row?: object) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${query}`, {
    method: row ? "POST" : "GET",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: row ? JSON.stringify(row) : undefined,
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`supabase ${r.status}`);
  return r;
}

const hasSheet = () => !!(process.env.SHEET_URL && process.env.SHEET_KEY);
const hasSupabase = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

export async function addRsvp(row: RsvpRow) {
  if (hasSheet()) { await sheet({ action: "rsvp", row }); return; }
  if (hasSupabase()) { await supabase("rsvps", row); return; }
  await mkdir(path.join(process.cwd(), "data"), { recursive: true });
  await appendFile(file("rsvps.jsonl"), JSON.stringify(row) + "\n");
}

/** The notes on show, newest first: only the name, the note and its date, never who is coming. */
export async function listNotes(): Promise<Note[]> {
  if (hasSheet()) return (await sheet<{ notes: Note[] }>({ action: "notes" })).notes;
  if (hasSupabase()) {
    return (await supabase(`rsvps?select=name,message,created_at&show=is.true&message=neq.&order=created_at.desc&limit=${MOST}`)).json();
  }
  const text = await readFile(file("rsvps.jsonl"), "utf8").catch(() => "");
  return text.split("\n").filter(Boolean).map((l) => JSON.parse(l) as RsvpRow).filter((r) => r.message)
    .map(({ name, message, created_at }) => ({ name, message, created_at })).reverse().slice(0, MOST);
}
