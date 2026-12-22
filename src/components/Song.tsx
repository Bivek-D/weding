"use client";

import { useEffect, useRef, useState } from "react";
import s from "./song.module.css";

/** The song in public/music, looped. It starts with the tap that opens the invitation (phones allow sound only
 *  from a tap), rests while the guest is in another app or tab, and has a button to turn it off and on. */
export default function Song({ src }: { src: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const wanted = useRef(false);
  const [shown, setShown] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const a = audio.current!;
    const play = () => { a.play().catch(() => {}); };   // refused: the button stays, showing it is off
    const opened = () => {
      wanted.current = true;
      setShown(true);
      a.volume = 0;                                       // a soft start (iPhones keep their own volume)
      play();
      const from = performance.now();
      const rise = () => {
        const k = Math.min((performance.now() - from) / 3000, 1);
        a.volume = 0.7 * k;
        if (k < 1) setTimeout(rise, 60);
      };
      rise();
    };
    const away = () => { if (document.hidden) a.pause(); else if (wanted.current) play(); };
    window.addEventListener("invitation:open", opened);
    document.addEventListener("visibilitychange", away);
    return () => {
      window.removeEventListener("invitation:open", opened);
      document.removeEventListener("visibilitychange", away);
      a.pause();
    };
  }, []);

  function toggle() {
    const a = audio.current!;
    wanted.current = a.paused;
    if (a.paused) a.play().catch(() => {}); else a.pause();
  }

  return (
    <>
      <audio ref={audio} src={src} loop preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setShown(false)} />
      {shown && (
        <button className={s.song} data-playing={playing} onClick={toggle} aria-pressed={playing} aria-label="Song">
          <span className={s.bars} aria-hidden><i /><i /><i /><i /></span>
        </button>
      )}
    </>
  );
}
