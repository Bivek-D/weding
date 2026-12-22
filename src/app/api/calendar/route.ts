import { icsFile } from "@/lib/calendar";

/** /api/calendar?event=haba (or reception, or day): the calendar file for iPhones, iPads and Macs. */
export function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("event") ?? "day";
  const ics = icsFile(id);
  if (!ics) return new Response("No such event", { status: 404 });
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="wedding.ics"' } });
}
