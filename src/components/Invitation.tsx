"use client";

import { useRef } from "react";
import SmoothScroll from "./SmoothScroll";
import Opening from "./Opening";
import Gallery from "./Gallery";
import { useLift } from "./Raised";
import { Band, Countdown, Divider, Events, Festoon, Footer, Gift, Rsvp, Timeline, Travel, Welcome } from "./Sections";

export default function Invitation() {
  const card = useRef<HTMLElement>(null);
  useLift(card);
  return (
    <SmoothScroll>
      <main className="card" ref={card}>
        <Opening />
        {/* one woven ribbon closes the stage; every page after it lies on one length of handloom silk */}
        <div className="cloth">
          <Band tone="emerald" />
          <Welcome />
          <Countdown />
          <Divider />
          <Events />
          <Festoon />
          <Gallery />
          <Divider />
          <Timeline />
          <Festoon />
          <Travel />
          <Band tone="emerald" />
          <Gift />
          <Divider />
          <Rsvp />
          <Band tone="emerald" />
          <Footer />
        </div>
      </main>
    </SmoothScroll>
  );
}
