"use client";

import { useEffect, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Note } from "@/lib/store";
import s from "./notes.module.css";

const STEP = 5;
const day = (iso: string) => {
  const d = new Date(iso);
  return isNaN(+d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
};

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

  const all = mine && !notes.some((n) => n.created_at === mine.created_at) ? [mine, ...notes] : notes;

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
          </li>
        ))}
      </ul>
      {all.length > shown && <button className="link" onClick={() => setShown((c) => c + STEP)}>Read more notes</button>}
    </div>
  );
}
