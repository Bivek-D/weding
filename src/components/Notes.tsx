"use client";

import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Note } from "@/lib/store";
import s from "./notes.module.css";

const STEP = 5;
const day = (iso: string) => {
  const d = new Date(iso);
  return isNaN(+d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
};
const same = (a: Note, b: Note) => a.name === b.name && Math.abs(+new Date(a.created_at) - +new Date(b.created_at)) < 1000;

/** The hearts this phone has given: one for each note. */
const GIVEN = "hearts-given";
const given = () => { try { return new Set<string>(JSON.parse(localStorage.getItem(GIVEN) || "[]")); } catch { return new Set<string>(); } };

function Heart({ note }: { note: Note }) {
  const [on, setOn] = useState(false);
  const [count, setCount] = useState(note.hearts ?? 0);
  const [burst, setBurst] = useState(0);
  const busy = useRef(false);
  useEffect(() => setOn(given().has(note.created_at)), [note.created_at]);

  async function tap() {
    if (busy.current) return;
    busy.current = true;
    const next = !on, before = count;
    setOn(next); setCount(Math.max(0, count + (next ? 1 : -1)));      // at once; put right by the answer
    if (next) setBurst((b) => b + 1);
    try {
      const r = await fetch("/api/rsvp", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: note.created_at, on: next }) });
      if (!r.ok) throw new Error(String(r.status));
      setCount((await r.json()).hearts);
      const all = given();
      if (next) all.add(note.created_at); else all.delete(note.created_at);
      try { localStorage.setItem(GIVEN, JSON.stringify([...all])); } catch { /* private window: this visit only */ }
    } catch {
      setOn(!next); setCount(before);
    }
    busy.current = false;
  }

  return (
    <button className={s.heart} data-on={on} aria-pressed={on} aria-label={`Heart for ${note.name}'s note`} onClick={tap}>
      <span className={s.count}>{count > 0 ? count : ""}</span>
      <span className={s.mark}>
        <svg key={burst} viewBox="0 0 24 24" aria-hidden><path d="M12 20.3C6.6 16 3.2 12.9 3.2 9.1c0-2.6 2-4.6 4.5-4.6 1.7 0 3.3.9 4.3 2.5 1-1.6 2.6-2.5 4.3-2.5 2.5 0 4.5 2 4.5 4.6 0 3.8-3.4 6.9-8.8 11.2Z" /></svg>
        {burst > 0 && on && <span key={`p${burst}`} className={s.petals} aria-hidden>{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} />)}</span>}
      </span>
    </button>
  );
}

/** The notes guests leave with their RSVP, as comments, newest first. `mine` is the one just sent from here.
 *  Nothing is shown until there is a note to show. */
export default function Notes({ mine }: { mine: Note | null }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [shown, setShown] = useState(STEP);

  useEffect(() => {
    let on = true;
    fetch("/api/rsvp")
      .then((r) => (r.ok ? r.json() : { notes: [] }))
      .then((j: { notes: Note[] }) => { if (on) setNotes(j.notes); })
      .catch(() => {});
    return () => { on = false; };
  }, []);

  const all = mine && !notes.some((n) => same(n, mine)) ? [mine, ...notes] : notes;

  // the page below moved: its scroll effects need their new places
  useEffect(() => { ScrollTrigger.refresh(); }, [all.length, shown]);

  if (!all.length) return null;
  return (
    <div className={s.notes}>
      <p className="caps kicker">Notes from our guests</p>
      <ul className={s.list}>
        {all.slice(0, shown).map((n) => (
          <li key={n.created_at + n.name} className={s.note}>
            <p className={s.from}><span className="display">{n.name}</span><span className="caps soft">{day(n.created_at)}</span></p>
            <p className={s.text}>{n.message}</p>
            {n.hearts !== undefined && <Heart note={n} />}
          </li>
        ))}
      </ul>
      {all.length > shown && <button className="link" onClick={() => setShown((c) => c + STEP)}>Read more notes</button>}
    </div>
  );
}
