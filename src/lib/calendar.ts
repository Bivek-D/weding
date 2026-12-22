/** Calendar entries and map links for the events in couple.json.
 *  Android and computers get a filled-in Google Calendar page; iPhones, iPads and Macs get a calendar file from
 *  /api/calendar, which opens their own "Add event" sheet and carries its reminders. */
import couple from "@/content/couple.json";

export type Ev = { id: string; title: string; start: string; end?: string; venue: string; address: string; pin?: string; note?: string };

const WHO = `${couple.groom.name} & ${couple.bride.name}`;
const DAY = 86400e3;
const stamp = (t: string | number) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
/** the date in India, as 20270211 */
const ymd = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).replace(/-/g, "");
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** One entry: a ceremony by its id, or the whole wedding day for "day". */
function entry(id: string) {
  const events = couple.events as Ev[];
  if (id === "day") {
    const e = events[0], t = new Date(couple.date).getTime();
    const plan = [...events].sort((a, b) => a.start.localeCompare(b.start)).map((x) => `${clock(x.start)}: ${x.title}`);
    return {
      title: `${WHO}: wedding day`, place: `${e.venue}, ${e.address}`, pin: e.pin, allDay: true,
      from: ymd(t), to: ymd(t + DAY), text: [...plan, `Map: ${mapUrl(e)}`].join("\n"),
      reminders: ["-PT15H"],                              // 9 in the morning, the day before
    };
  }
  const e = events.find((x) => x.id === id);
  if (!e) return null;
  return {
    title: `${WHO}: ${e.title}`, place: `${e.venue}, ${e.address}`, pin: e.pin, allDay: false,
    // no end time given: hold two hours
    from: stamp(e.start), to: stamp(e.end ?? new Date(e.start).getTime() + 2 * 3600e3),
    text: [e.note, `Map: ${mapUrl(e)}`].filter(Boolean).join("\n"),
    reminders: ["-P1D", "-PT2H"],
  };
}

export function googleCalendarUrl(id: string) {
  const e = entry(id)!;
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${e.from}/${e.to}`, details: e.text, location: e.place, ctz: "Asia/Kolkata" });
  return `https://calendar.google.com/calendar/render?${q}`;
}

const esc = (s: string) => s.replace(/[\\;,]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
/** calendar files allow 75 bytes a line; longer ones go on in the next, after a space */
const fold = (l: string) => l.match(/.{1,60}/gu)!.join("\r\n ");

export function icsFile(id: string) {
  const e = entry(id);
  if (!e) return null;
  const d = e.allDay ? ";VALUE=DATE" : "";
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Haba invitation//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${id}-${e.from}@haba-invite`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART${d}:${e.from}`, `DTEND${d}:${e.to}`,
    `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.place)}`, ...(e.pin ? [`GEO:${e.pin.replace(",", ";")}`] : []), `DESCRIPTION:${esc(e.text)}`,
    ...e.reminders.flatMap((r) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:${r}`, "END:VALARM"]),
    "END:VEVENT", "END:VCALENDAR", "",
  ].map((l) => (l ? fold(l) : l)).join("\r\n");
}

/** The venue's exact pin when we have one, else a search for its address. The full google.com address, not a
 *  maps.app.goo.gl short link: some Indian networks do not open those. */
export function mapUrl(e: Pick<Ev, "venue" | "address" | "pin">) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.pin ?? `${e.venue}, ${e.address}`)}`;
}
