import { NextResponse } from "next/server";
import couple from "@/content/couple.json";
import { addRsvp, heartNote, listNotes, type Note } from "@/lib/store";

export const dynamic = "force-dynamic";

/** The notes, kept for a few seconds so that many guests opening the page at once ask the sheet only once. */
let kept: { at: number; notes: Note[] } | null = null;

/** The notes guests left with their replies, for everyone to read. */
export async function GET() {
  try {
    if (!kept || Date.now() - kept.at > 20_000) kept = { at: Date.now(), notes: await listNotes() };
    return NextResponse.json({ notes: kept.notes }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=20, stale-while-revalidate=120" } });
  } catch (e) {
    console.error("notes not read", e);
    return NextResponse.json({ error: "The notes could not be loaded just now." }, { status: 502 });
  }
}

/** A brake on spam. Generous, because guests on one mobile network can share an address. */
const recent = new Map<string, number[]>();
function tooMany(ip: string, most = 20) {
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < 600_000);
  if (times.length >= most) return true;
  if (recent.size > 2000) recent.clear();
  recent.set(ip, [...times, now]);
  return false;
}

/** RSVP: kept by lib/store.ts (a Google Sheet, Supabase, or a file on this computer). The sheet emails the couple
 *  itself; without it, a Resend email goes out when RESEND_API_KEY and RSVP_NOTIFY_EMAIL are set. */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Please try again" }, { status: 400 });
  }
  const name = String(body.name ?? "").trim().slice(0, 120);
  const attending = body.attending === "yes" ? true : body.attending === "no" ? false : null;
  const guests = Math.min(Math.max(parseInt(String(body.guests ?? "0"), 10) || 0, 0), 6);
  const message = String(body.message ?? "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (!name) return NextResponse.json({ error: "Please add your name" }, { status: 400 });
  if (attending === null) return NextResponse.json({ error: "Please tell us if you can come" }, { status: 400 });

  if (message.length > 300) return NextResponse.json({ error: "Your note is a little too long. Please shorten it." }, { status: 400 });
  if (/https?:\/\/|www\./i.test(name + " " + message)) return NextResponse.json({ error: "Please leave out web links" }, { status: 400 });

  const row = { name, attending, guests, message, created_at: new Date().toISOString() };
  const note: Note | null = message ? { name, message, created_at: row.created_at } : null;
  // a field people never see: only a bot fills it in, and it is told all went well
  if (body.website) return NextResponse.json({ ok: true, note });
  if (tooMany(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local")) {
    return NextResponse.json({ error: "Too many replies just now. Please try again in a few minutes." }, { status: 429 });
  }

  try {
    const hearts = await addRsvp(row);
    if (note) note.hearts = hearts;
    kept = null;
  } catch (e) {
    console.error("rsvp store failed", e);
    return NextResponse.json({ error: "We could not save your reply. Please try again." }, { status: 500 });
  }

  const { RESEND_API_KEY, RSVP_NOTIFY_EMAIL, RSVP_FROM_EMAIL } = process.env;
  if (RESEND_API_KEY && RSVP_NOTIFY_EMAIL) {
    const who = `${couple.groom.name} & ${couple.bride.name}`;
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: RSVP_FROM_EMAIL || "Invitation <onboarding@resend.dev>",
        to: [RSVP_NOTIFY_EMAIL],
        subject: `RSVP for ${who}: ${name} ${attending ? "is coming" : "cannot come"}`,
        text: `${name} ${attending ? `is coming with ${guests} guest(s)` : "cannot come"}.\n\n${message}`,
      }),
    }).catch((e) => console.error("resend failed", e));
  }

  return NextResponse.json({ ok: true, note });
}

/** A heart on a note: { id: its created_at, on: true to give, false to take back }. */
export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "");
  if (!/^\d{4}-\d\d-\d\dT[\d:.]+(Z|\+00:00)$/.test(id) || typeof body.on !== "boolean") return NextResponse.json({ error: "Please try again" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (tooMany(`heart ${ip}`, 100)) return NextResponse.json({ error: "Please wait a few minutes" }, { status: 429 });
  try {
    const hearts = await heartNote(id, body.on ? 1 : -1);
    const note = kept?.notes.find((n) => n.created_at === id);
    if (note) note.hearts = hearts;
    return NextResponse.json({ hearts });
  } catch (e) {
    console.error("heart not saved", e);
    return NextResponse.json({ error: "Please try again" }, { status: 502 });
  }
}
