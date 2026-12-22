"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import couple from "@/content/couple.json";
import Reveal from "./Reveal";
import Raised from "./Raised";
import s from "./gallery.module.css";

const photos = couple.photos;
const N = photos.length;
/** where a butterfly may land on the top print: [left %, top %, turn] */
const PERCH = [[-6, 4, -18], [88, -2, 20], [92, 78, 34], [-5, 70, -30], [40, -6, 6]];
/** how the prints under the top one lie */
const LIE = ["none", "translate(9px, 7px) rotate(3.2deg)", "translate(-8px, 12px) rotate(-4deg)", "translate(3px, 16px) rotate(1.6deg)"];

/** Pre-wedding photos as a pile of prints. Swipe the top one away and it goes to the bottom of the pile; the
 *  two Bagurumba butterflies fly up and settle on the next. Tap a photo to see it large. */
export default function Gallery() {
  const [top, setTop] = useState(0);
  const [large, setLarge] = useState(false);
  const deck = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; t: number; el: HTMLElement } | null>(null);
  const busy = useRef(false);

  const go = useCallback((d: 1 | -1) => setTop((v) => (v + d + N) % N), []);

  // the butterflies: up in an arc, wings beating, and down on a new corner of the print now on top
  const first = useRef(true);
  useEffect(() => {
    const flies = gsap.utils.toArray<HTMLElement>(`.${s.fly}`, deck.current);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => flies.forEach((el, i) => {
      const [l, t, r] = PERCH[(top * 2 + i * 3 + (i ? 1 : 0)) % PERCH.length];
      if (first.current || still) { gsap.set(el, { left: `${l}%`, top: `${t}%`, rotate: r, y: 0 }); return; }
      const wing = el.firstElementChild;
      gsap.timeline({ delay: i * 0.12 })
        .to(wing, { scaleX: 0.35, duration: 0.09, repeat: 13, yoyo: true, ease: "sine.inOut" }, 0)
        .to(el, { left: `${l}%`, top: `${t}%`, duration: 1.25, ease: "sine.inOut" }, 0)
        .to(el, { y: -58 - i * 18, rotate: r * -0.6, duration: 0.6, ease: "sine.out" }, 0)
        .to(el, { y: 0, rotate: r, duration: 0.65, ease: "sine.in" }, 0.6)
        .to(wing, { scaleX: 1, duration: 0.4, ease: "sine.out" }, 1.26);
    }));
    first.current = false;
    return () => ctx.kill();
  }, [top]);

  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (large && !d.open) d.showModal();
    if (!large && d.open) d.close();
  }, [large]);

  const down = (e: React.PointerEvent<HTMLElement>) => {
    if (busy.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, t: performance.now(), el: e.currentTarget };
    e.currentTarget.style.transition = "none";
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.dx = e.clientX - d.x;
    d.el.style.transform = `translate(${d.dx}px, ${Math.abs(d.dx) * 0.04}px) rotate(${d.dx * 0.05}deg)`;
  };
  const up = (e: React.PointerEvent, cancelled = false) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const { el, dx } = d, fast = Math.abs(dx) / (performance.now() - d.t) > 0.45;
    el.style.transition = "";
    if (!cancelled && (Math.abs(dx) > 70 || (fast && Math.abs(dx) > 24))) {
      busy.current = true;                                // off to the side, then under the pile
      el.style.transform = `translate(${Math.sign(dx) * 125}%, 10px) rotate(${Math.sign(dx) * 16}deg)`;
      window.setTimeout(() => { go(1); busy.current = false; }, 230);
      return;
    }
    el.style.transform = LIE[0];
    if (!cancelled && Math.abs(dx) < 6 && Math.abs(e.clientY - d.y) < 6 && photos[top].src) setLarge(true);
  };

  if (!N) return null;
  return (
    <section className={`section ${s.wrap}`} aria-roledescription="carousel" aria-label="Photos of the couple">
      <div className="stack">
        <Reveal className={s.heading}>
          <h2 className="display h-section press">The two of us</h2>
          <div className="agor-rule"><span /></div>
          <p className="caps kicker">Before the haba</p>
        </Reveal>
        <Reveal className={s.deckWrap} delay={0.1}>
          <div className={s.deck} ref={deck}>
            {photos.map((p, i) => {
              const k = (i - top + N) % N, front = k === 0;
              return (
                <figure key={i} className={s.print} aria-hidden={!front}
                  style={{ zIndex: N - k, transform: LIE[Math.min(k, 3)], opacity: k > 3 ? 0 : 1 }}
                  {...(front ? { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: (e: React.PointerEvent) => up(e, true) } : {})}>
                  {p.src
                    ? <img src={p.src} alt={p.alt || `${couple.groom.name} and ${couple.bride.name}`} draggable={false} loading="lazy" style={{ objectPosition: `50% ${p.focus}%` }} />
                    : <div className={s.empty}><span className="caps">Photo {i + 1}</span></div>}
                </figure>
              );
            })}
            <div className={s.fly} aria-hidden><div><Raised src="butterfly-l" width={58} lift={9} /></div></div>
            <div className={s.fly} aria-hidden><div><Raised src="butterfly-r" width={50} lift={9} /></div></div>
          </div>
        </Reveal>
        <div className={s.nav}>
          <button className={s.arrow} onClick={() => go(-1)} aria-label="Previous photo">‹</button>
          <p className="caps soft" aria-live="polite">{top + 1} of {N}</p>
          <button className={s.arrow} onClick={() => go(1)} aria-label="Next photo">›</button>
        </div>
      </div>
      <dialog ref={box} className={s.large} onClose={() => setLarge(false)} onClick={() => setLarge(false)} aria-label="Photo, large" data-lenis-prevent>
        {large && photos[top].src && <img src={photos[top].src} alt={photos[top].alt || ""} />}
        <button className={`caps ${s.close}`}>Close</button>
      </dialog>
    </section>
  );
}
