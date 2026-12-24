"use client";

import { jamLink, musicEmbed } from "@/lib/embeds";
import { field } from "./styles";
import { Qr } from "./Tools";
import { useStored } from "./useStored";

/** The music services' own players. Nobody's account or password passes through this site. */
export default function Music({ slug }: { slug: string }) {
  const [link, setLink] = useStored(`stage:${slug}:music`, "");
  const [jam, setJam] = useStored(`stage:${slug}:jam`, "");
  const player = musicEmbed(link);
  const invite = jamLink(jam);
  return (
    <div className="grid w-full gap-8 lg:grid-cols-[3fr_2fr]">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Play</h2>
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Paste a Spotify, YouTube, Apple Music or SoundCloud link"
          aria-label="Music link"
          className={`${field} w-full`}
        />
        {link && !player && <p className="text-sm text-g-yellow">Use the &quot;Share&quot; link of a playlist, album or song.</p>}
        {player && (
          <iframe
            key={player.src}
            src={player.src}
            title={`${player.service} player`}
            height={player.height}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            className="w-full rounded-2xl"
          />
        )}
        <p className="text-xs text-white/40">
          Sign in to the service in this browser first. Some browsers only play short previews here; if so, play from the service&apos;s app
          instead. Music keeps playing while you use the other tools.
        </p>
      </section>
      <section className="space-y-3 text-center">
        <h2 className="text-xl font-semibold">Let teams add songs</h2>
        <p className="text-sm text-white/60">In the Spotify app on the speaker device, start a Jam, choose Share, and paste the link here.</p>
        <input value={jam} onChange={(e) => setJam(e.target.value)} placeholder="Spotify Jam link" aria-label="Spotify Jam link" className={`${field} w-full`} />
        {jam && !invite && <p className="text-sm text-g-yellow">That isn&apos;t a Spotify Jam link.</p>}
        {invite && (
          <>
            <Qr link={invite} size={260} />
            <p className="text-lg">Scan to add your songs</p>
          </>
        )}
      </section>
    </div>
  );
}
