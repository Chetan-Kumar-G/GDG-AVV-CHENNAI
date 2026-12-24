import assert from "node:assert/strict";
import { test } from "node:test";
import { jamLink, musicEmbed, slidesEmbed } from "../src/lib/embeds.ts";

test("share links become the service's own player", () => {
  assert.equal(musicEmbed("https://open.spotify.com/intl-de/playlist/37i9dQZF1DXcBWIGoYBM5M?si=abc")?.src, "https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M");
  assert.equal(musicEmbed("https://youtu.be/dQw4w9WgXcQ")?.src, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(musicEmbed("https://music.youtube.com/playlist?list=PL123456789")?.src, "https://www.youtube-nocookie.com/embed/videoseries?list=PL123456789");
  assert.equal(musicEmbed("https://music.apple.com/in/album/name/123?i=456")?.src, "https://embed.music.apple.com/in/album/name/123?i=456");
  assert.match(musicEmbed("https://soundcloud.com/artist/track")!.src, /^https:\/\/w\.soundcloud\.com\/player\/\?url=https%3A/);
  assert.equal(slidesEmbed("https://docs.google.com/presentation/d/abc123/edit#slide=1"), "https://docs.google.com/presentation/d/abc123/embed");
  assert.equal(jamLink("https://spotify.link/abc"), "https://spotify.link/abc");
});

test("anything else is refused", () => {
  for (const bad of ["", "hello", "javascript:alert(1)", "http://open.spotify.com/track/abcdefg", "https://open.spotify.com.evil.test/track/abcdefg", "https://open.spotify.com/track/../../x", "https://evil.test/?v=dQw4w9WgXcQ"]) {
    assert.equal(musicEmbed(bad), null, bad);
    assert.equal(slidesEmbed(bad), null, bad);
    assert.equal(jamLink(bad), null, bad);
  }
});

test("only YouTube links count as event videos", async () => {
  const { youtubeEmbed } = await import("../src/lib/embeds.ts");
  assert.equal(youtubeEmbed("https://www.youtube.com/shorts/dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(youtubeEmbed("https://open.spotify.com/track/abcdefg"), null);
  assert.equal(youtubeEmbed("https://www.youtube.com/@channel"), null);
});
