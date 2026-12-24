// Draws the tickets saved on this phone. Text goes in as text, never as HTML.
(() => {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem("club-tickets") || "{}");
  } catch {}
  const box = document.getElementById("tickets");
  const add = (parent, tag, text) => {
    const el = parent.appendChild(document.createElement(tag));
    if (text) el.textContent = text;
    return el;
  };
  // A day after it ends, a ticket is only clutter.
  const tickets = Object.values(saved).filter((t) => Date.parse(t.ends) > Date.now() - 86400000);
  tickets.sort((a, b) => Date.parse(a.ends) - Date.parse(b.ends));
  if (!tickets.length) add(box, "p", "No tickets saved yet. Open an event you've signed up for while online.");
  for (const t of tickets) {
    const card = add(box, "article");
    add(card, "h2", t.title);
    add(card, "p", [t.when, t.venue, t.seat && "Seat " + t.seat].filter(Boolean).join(" · "));
    const img = add(card, "img");
    img.alt = "Entry QR code for " + t.title;
    if (String(t.qr).startsWith("data:image/")) img.src = t.qr;
  }
})();
