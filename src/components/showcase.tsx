"use client";

// Where the React Bits components (components/bits) meet the site. Heavy ones load only in the browser.
import dynamic from "next/dynamic";
import { type ReactNode } from "react";
import SpotlightCard from "./bits/SpotlightCard";

const DomeGallery = dynamic(() => import("./bits/DomeGallery"), { ssr: false });
const DepthCarousel = dynamic(() => import("./bits/DepthCarousel"), { ssr: false });
const LetterGlitch = dynamic(() => import("./bits/LetterGlitch"), { ssr: false });
const ProfileCard = dynamic(() => import("./bits/ProfileCard"), { ssr: false, loading: () => <div className="h-[420px]" /> });

type Photo = { src: string; alt: string };

/** Event photos on the inside of a globe, in full colour. Drag to spin, tap to open. */
export function PhotoDome({ photos }: { photos: Photo[] }) {
  return (
    <div className="mt-8 h-[55vh] max-h-[640px] min-h-[360px] sm:h-[70vh] overflow-hidden rounded-3xl bg-night [&_main]:touch-pan-y!">
      <DomeGallery images={photos} grayscale={false} overlayBlurColor="#111111" openedImageWidth="min(400px, 80vw)" openedImageHeight="min(400px, 80vw)" />
    </div>
  );
}

export function PhotoCarousel({ photos }: { photos: Photo[] }) {
  return (
    <div className="mt-6 h-[440px] overflow-hidden rounded-3xl bg-night">
      <DepthCarousel items={photos.map((p) => ({ image: p.src, alt: p.alt }))} cardWidth={280} cardHeight={350} autoplay={false} />
    </div>
  );
}

export function TeamCard({ children }: { children: ReactNode }) {
  return (
    <SpotlightCard
      spotlightColor="#4285F4"
      className="flex h-full flex-col p-6! ring-1 ring-ink/5"
      style={{ "--spotlight-card-surface": "var(--surface)", "--spotlight-card-border": "transparent", "--spotlight-card-shadow": "none" } as React.CSSProperties}
    >
      {children}
    </SpotlightCard>
  );
}

export function MemberCard({ name, title, photo, link, linkLabel = "Visit" }: { name: string; title: string; photo: string; link?: string; linkLabel?: string }) {
  // Google hands out thumbnails; ask for one big enough to fill the card.
  const large = photo.includes("googleusercontent.com") ? photo.replace(/=s\d+(-c)?$/, "=s600-c") : photo;
  return (
    <ProfileCard
      name={name}
      title={title}
      avatarUrl={large}
      handle=""
      status=""
      contactText={linkLabel}
      showUserInfo={Boolean(link)}
      onContactClick={() => link && window.open(link, "_blank", "noopener,noreferrer")}
    />
  );
}

export function GlitchBanner({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden rounded-3xl bg-[#0b0f0c] px-6 py-12 text-white">
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <LetterGlitch glitchColors={["#1f5f34", "#34A853", "#7ee2a0"]} backgroundColor="#0b0f0c" baseOpacity={0.35} centerFade={0.8} interactive={false} />
      </div>
      {children}
    </div>
  );
}
