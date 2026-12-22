"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import couple from "@/content/couple.json";
import Reveal from "./Reveal";
import Raised from "./Raised";
import Notes from "./Notes";
import type { Note } from "@/lib/store";
import { googleCalendarUrl, mapUrl } from "@/lib/calendar";
import s from "./sections.module.css";

const WHO = `${couple.groom.name} & ${couple.bride.name}`;

/** An aronai band that weaves itself, thread by thread, the first time it is scrolled to. */
export function Band({ tone = "scarlet" }: { tone?: "scarlet" | "emerald" | "navy" | "yellow" | "magenta" }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(root.current, { "--w": 0 }, {
        "--w": 1, duration: 2.8, ease: "sine.inOut",
        scrollTrigger: { trigger: root.current, start: "top 88%", once: true },
      });
    });
    return () => ctx.revert();
  }, []);
  return <div ref={root} className={`band band--${tone}`} aria-hidden><div className="band-cloth" data-band /></div>;
}

/** Add to a calendar: Google Calendar, filled in, or on Apple devices their own calendar (see lib/calendar.ts). */
function CalendarLink({ event, children }: { event: string; children: React.ReactNode }) {
  const [apple, setApple] = useState(false);
  useEffect(() => setApple(/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)), []);
  return apple
    ? <a className="link" href={`/api/calendar?event=${event}`}>{children}</a>
    : <a className="link" href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer">{children}</a>;
}

/** A rendered object from Bodo life: it acts as the section's emblem and carries the depth. */
function Emblem({ src, alt, width }: { src: string; alt: string; width: number }) {
  return (
    <Reveal className={s.emblem}>
      <img src={`/art/${src}.webp`} alt={alt} style={{ width }} />
    </Reveal>
  );
}

/** Section title in the reference order: big light caps title, a gold agor hairline, a spaced label. */
function Heading({ children, kicker }: { children: React.ReactNode; kicker?: string }) {
  return (
    <Reveal className={s.heading} delay={0.05}>
      <h2 className="display h-section press">{children}</h2>
      <div className="agor-rule"><span /></div>
      {kicker && <p className="caps kicker">{kicker}</p>}
    </Reveal>
  );
}

export function Welcome() {
  return (
    <section className={`section ${s.welcome}`}>
      {/* marigold strands hanging from the woven ribbon above, and vines climbing both edges */}
      <Raised src="garland" width="100%" lift={10} className={s.garland} />
      <Raised src="vine-l" width={40} lift={6} className={`${s.vine} ${s.vineL}`} />
      <Raised src="vine-r" width={40} lift={6} className={`${s.vine} ${s.vineR}`} />
      <div className="stack">
        <Reveal className={s.couple}>
          <img src="/art/relief/couple.webp" width={620} height={1049}
            alt={`${WHO}, the groom in a gamsa with an aronai, the bride in a dokhona and jwmgra`} />
        </Reveal>
        <Heading kicker="Haba · our wedding">Welcome</Heading>
        <Reveal as="p" className="lead" delay={0.1}>{couple.welcome}</Reveal>
        <Reveal className={s.folded} delay={0.1}>
          <img src="/art/fold-aronai.webp" alt="Folded aronai" />
        </Reveal>
        <Reveal as="p" className={`caps soft ${s.aside}`} delay={0.15}>Khulumbai · we await you</Reveal>
      </div>
    </section>
  );
}

function useCountdown(target: string) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const t = new Date(target).getTime();
    const tick = () => setLeft(Math.max(0, t - Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [target]);
  if (left === null) return null;
  const sec = Math.floor(left / 1000);
  return [
    [Math.floor(sec / 86400), "Days"], [Math.floor(sec / 3600) % 24, "Hours"], [Math.floor(sec / 60) % 60, "Minutes"],
  ] as [number, string][];
}

/** Countdown on a die-cut card with an aronai ribbon threaded through it. */
export function Countdown() {
  const parts = useCountdown(couple.date);
  return (
    <section className={`section ${s.countSection}`}>
      <Reveal className={s.countWrap}>
        <div className={s.ribbon} aria-hidden />
        <Raised src="sprig-tl" width={96} lift={7} className={`${s.corner} ${s.cornerTL}`} />
        <Raised src="sprig-br" width={96} lift={7} className={`${s.corner} ${s.cornerBR}`} />
        <div className={`paper ${s.countCard}`}>
          <span className="paper-face" />
          <h2 className="display h-section press">Countdown</h2>
          <p className="caps kicker">Until {couple.dateLabel.split("·")[1]?.trim()}</p>
          <div className={s.count}>
            {(parts ?? [[0, "Days"], [0, "Hours"], [0, "Minutes"]]).map(([n, label]) => (
              <div className={s.cell} key={label}>
                <span className={`display ${s.num}`}>{String(n).padStart(2, "0")}</span>
                <span className="caps soft">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </Reveal>
      <Reveal className={s.saveDate} delay={0.15}>
        <CalendarLink event="day">Save the date</CalendarLink>
      </Reveal>
    </section>
  );
}

export function Events() {
  return (
    <section className="section">
      <div className="stack">
        <Emblem src="lamps3" alt="Three brass lamps, lit" width={230} />
        <Heading kicker="Where and when">The ceremonies</Heading>
        {couple.events.map((e, i) => {
          const d = new Date(e.start);
          const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
          const day = d.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Asia/Kolkata" });
          const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
          return (
            <Reveal className={`arch ${s.event}`} key={e.id} delay={i * 0.1}>
              <Raised src="arch-swag" width={210} lift={8} className={s.archSwag} />
              <img className={s.eventArt} src={`/art/${e.id === "haba" ? "bathou" : "gramophone"}.webp`} alt={e.id === "haba"
                ? "The Bathou: a sijou plant in its bamboo fence, an aronai tied round it, lamps on either side" : "A gramophone with a brass horn, marigolds beside it"} />
              <h3 className={`display ${s.eventTitle}`}>{e.title}</h3>
              <p className="caps soft">{e.subtitle}</p>
              <div className={s.block}>
                <p className={`display ${s.blockHead}`}>When</p>
                <p className="caps soft">On {day}</p>
                <p className={`display ${s.big}`}>{date}</p>
                <p className={s.mid}>{time}</p>
              </div>
              <div className={s.block}>
                <p className={`display ${s.blockHead}`}>Where</p>
                <p className={s.mid}>{e.venue}</p>
                <p className="soft">{e.address}</p>
              </div>
              <p className={`soft ${s.note}`}>{e.note}</p>
              <div className="links">
                <a className="link" href={mapUrl(e)} target="_blank" rel="noopener noreferrer">Open in maps</a>
                <CalendarLink event={e.id}>Add to calendar</CalendarLink>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

/** The day: times on the left of a gold thread that draws itself as you scroll, the moments on the right. */
export function Timeline() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(`.${s.thread}`, { scaleY: 0 }, {
        scaleY: 1, ease: "none",
        scrollTrigger: { trigger: `.${s.steps}`, start: "top 70%", end: "bottom 60%", scrub: true },
      });
      gsap.utils.toArray<HTMLElement>(`.${s.bead}`).forEach((k) => {
        gsap.fromTo(k, { scale: 0, opacity: 0 }, {
          scale: 1, opacity: 1, duration: 0.6, ease: "sine.out",
          scrollTrigger: { trigger: k, start: "top 66%", toggleActions: "play none none reverse" },
        });
      });
    }, root);
    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, []);
  return (
    <section ref={root} className="section">
      <div className="stack">
        {/* a lit lamp cradled between two sprays of marigold */}
        <Reveal className={s.gate}>
          <Raised src="sprig-bl" width={104} lift={6} />
          <img className={s.gateLamp} src="/art/lamp.webp" alt="A lit brass saki lamp" />
          <Raised src="sprig-br" width={104} lift={6} />
        </Reveal>
        <Heading kicker={`On ${couple.dateLabel.split("·")[1]?.trim()}`}>The big day</Heading>
      </div>
      <ol className={s.steps}>
        <span className={s.track} aria-hidden><span className={s.thread} /></span>
        {couple.timeline.map((t) => {
          const w = ("artWidth" in t && t.artWidth) || 58;   // tall objects are shown narrower
          return (
          <li key={t.title} className={s.step}>
            <Raised src={t.art} width={w} lift={5} className={s.bead} style={{ left: 100 - w / 2 }} />
            <Reveal className={s.stepTime}><span className="display">{t.time}</span></Reveal>
            <Reveal className={s.stepBody} delay={0.05}>
              <h3 className={`display ${s.stepTitle}`}>{t.title}</h3>
              <p className="soft">{t.text}</p>
            </Reveal>
          </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Family to call or message, from couple.json. Online, one is shown once its phone number is filled in; the preview shows the blanks too. */
const contacts = couple.contacts.filter((c) => c.phone || process.env.NODE_ENV === "development");

export function Travel() {
  return (
    <section className={`section ${s.travelPage}`}>
      <div className="stack">
        <Heading kicker="Coming to Kokrajhar">Travel</Heading>
        {couple.travel.map((t, i) => (
          <Reveal className={`paper ${s.travel}`} key={t.title} delay={i * 0.08}>
            <span className="paper-face" />
            <p className="caps kicker">{t.title}</p>
            <p className={s.travelText}>{t.text}</p>
          </Reveal>
        ))}
        {contacts.length > 0 && (
          <Reveal className={`paper ${s.travel}`} delay={0.08}>
            <span className="paper-face" />
            <p className="caps kicker">Questions? Ask us</p>
            {contacts.map((c) => (
              <div className={s.contact} key={c.role + c.name}>
                <p className={`display ${s.contactName}`}>{c.name || "Name to add"}</p>
                <p className="soft">{c.role}</p>
                <div className="links">
                  <a className="link" href={`tel:${c.phone.replace(/[^+\d]/g, "")}`} aria-label={`Call ${c.name}`}>Call</a>
                  <a className="link" href={`https://wa.me/${c.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Khulumbai! I have a question about the wedding of ${WHO}.`)}`}
                    target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${c.name}`}>WhatsApp</a>
                </div>
              </div>
            ))}
          </Reveal>
        )}
      </div>
      <img className={s.travelFlowers} src="/art/meadow.webp" alt="" />
    </section>
  );
}

export function Gift() {
  return (
    <section className="section">
      <div className="stack">
        <div className={s.offering}>
          <img className={s.hung} src="/art/aronai-hang.webp" alt="" />
          <Emblem src="plate" alt="A brass plate with a folded aronai and marigolds" width={210} />
          <img className={s.hung} src="/art/aronai-hang.webp" alt="" />
        </div>
        <Heading kicker="With blessings">Gifts</Heading>
        <Reveal as="p" className="lead" delay={0.1}>{couple.gift}</Reveal>
      </div>
    </section>
  );
}

export function Rsvp() {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [mine, setMine] = useState<Note | null>(null);
  const [coming, setComing] = useState(true);
  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(ev.currentTarget));
    setState("sending");
    try {
      const r = await fetch("/api/rsvp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Something went wrong");
      setMine(j.note ?? null);
      setComing(data.attending === "yes");
      setState("done");
    } catch (e) {
      setError((e as Error).message);
      setState("error");
    }
  }
  return (
    <section className={`section ${s.withVines}`} id="rsvp">
      <Raised src="vine-l" width={40} lift={6} className={`${s.vine} ${s.vineL}`} />
      <Raised src="vine-r" width={40} lift={6} className={`${s.vine} ${s.vineR}`} />
      <Raised src="vine-r" width={40} lift={6} className={`${s.vine} ${s.vineL} ${s.vineLow}`} />
      <Raised src="vine-l" width={40} lift={6} className={`${s.vine} ${s.vineR} ${s.vineLow}`} />
      <div className="stack">
        <Heading>RSVP</Heading>
        <Reveal className={`paper ${s.rsvpCard}`} delay={0.1}>
          <span className="paper-face" />
          <p className={`caps soft ${s.replyBy}`}>Kindly respond by<br />{couple.rsvpBy}</p>
          {state === "done" ? (
            <div className={s.thanks}>
              <img className={s.thanksArt} src="/art/fold-aronai.webp" alt="" />
              <p className="lead">{coming ? "Thank you. We look forward to seeing you." : "Thank you for telling us. You will be missed."}</p>
            </div>
          ) : (
            <form className={s.form} onSubmit={submit}>
              <label className={s.field}>
                <span>Full name *</span>
                <input name="name" required autoComplete="name" placeholder="Enter your full name" />
              </label>
              <fieldset className={s.field}>
                <legend>Will you be attending? *</legend>
                <div className={s.choices}>
                  <label className={s.choice}>
                    <input type="radio" name="attending" value="yes" required />
                    <span className={s.dot} aria-hidden />
                    <span>Joyfully accepts</span>
                  </label>
                  <label className={s.choice}>
                    <input type="radio" name="attending" value="no" />
                    <span className={s.dot} aria-hidden />
                    <span>Regretfully declines</span>
                  </label>
                </div>
              </fieldset>
              <label className={s.field}>
                <span>Guests with you</span>
                <select name="guests" defaultValue="0">
                  <option value="0">Just me</option>
                  <option value="1">One more</option>
                  <option value="2">Two more</option>
                  <option value="3">Three more</option>
                </select>
              </label>
              <label className={s.field}>
                <span>A note for us</span>
                <textarea name="message" rows={3} maxLength={300} placeholder="A wish, a memory, a blessing" />
                <span className={`soft ${s.hint}`}>Shown below with your name, for everyone to read</span>
              </label>
              <input className={s.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden />
              {state === "error" && <p className={s.error} role="alert">{error}</p>}
              <button className="link" type="submit" disabled={state === "sending"}>
                {state === "sending" ? "Sending" : "Send RSVP"}
              </button>
            </form>
          )}
        </Reveal>
        <Notes mine={mine} />
      </div>
    </section>
  );
}

/** A raised marigold divider between sections. */
export function Divider() {
  return (
    <Reveal className={s.divider}>
      <Raised src="divider" width={240} lift={5} />
    </Reveal>
  );
}

/** Marigolds hung right across, a long strand at each edge; the next page starts under its curves. */
export function Festoon() {
  return (
    <div className={s.festoon} aria-hidden>
      <Raised src="festoon" width="100%" lift={9} />
    </div>
  );
}

export function Footer() {
  return (
    <footer className={`section ${s.footer}`}>
      {/* it closes as it opened: the toran, and marigolds along the ground */}
      <div className={s.closing} aria-hidden>
        <img src="/art/toran-l.webp" alt="" /><img src="/art/toran-r.webp" alt="" />
      </div>
      <img className={s.ground} src="/art/meadow.webp" alt="" />
      <div className="stack">
        <img className={s.lamp} src="/art/lamps3.webp" alt="Three brass lamps, lit" />
        <p className="caps kicker">With love</p>
        <p className={`display ${s.sign}`}>{couple.groom.name}<span>&amp;</span>{couple.bride.name}</p>
        <Raised src="divider" width={220} lift={5} />
        <p className="caps soft">{couple.place}</p>
      </div>
    </footer>
  );
}
