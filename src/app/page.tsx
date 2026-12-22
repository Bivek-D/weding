import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import Invitation from "@/components/Invitation";
import Song from "@/components/Song";

/** The song: whichever audio file lies in public/music (the first by name). None there: no music, no button. */
function findSong() {
  try {
    const dir = path.join(process.cwd(), "public", "music");
    const name = readdirSync(dir).filter((f) => /\.(mp3|m4a|ogg)$/i.test(f)).sort()[0];
    // the size in the address makes phones fetch a replaced song of the same name
    return name ? `/music/${encodeURIComponent(name)}?v=${statSync(path.join(dir, name)).size}` : null;
  } catch {
    return null;
  }
}

export default function Page() {
  const song = findSong();
  return (
    <>
      <Invitation />
      {song && <Song src={song} />}
    </>
  );
}
