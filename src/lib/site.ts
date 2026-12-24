// Edit this file to change the text on the landing page.

export const site = {
  chapter: "GDG on Campus",
  college: "Amrita Vishwa Vidyapeetham",
  city: "Chennai",
  // Shown on the Privacy Policy and Terms pages. Change to the club's real address.
  contactEmail: "gdg@yourcollege.edu",
  // Shown on the Contact page. Leave empty to hide it.
  contactPhone: "",
  // The chapter's own page on Google's community site. Leave empty to hide it.
  chapterUrl: "https://gdg.community.dev/gdg-on-campus-amrita-vishwa-vidyapeetham-chennai-india/",
  // Community links. Leave empty to hide them.
  discordUrl: "https://discord.gg/Hsq2AXx8yp", // an invite link like https://discord.gg/abc123
  telegramBot: "gdg_avv_chennai_bot", // the bot's username from @BotFather, without the @
  tagline: "Build, learn and ship with the student developer community on campus.",
  // Set to true to show the "Book ticket" buttons and the "Grab your seat" section on the landing page.
  ticketsOpen: false,
  nextEvent: {
    name: "DevFest on Campus 2027",
    date: "14 Feb 2027",
    venue: "Main Auditorium",
  },
  statement:
    "We are students who build, break and ship things together. Workshops, hackathons and talks on Android, Web, Cloud and AI, open to everyone on campus.",
  // Words in the statement that get a Google colour.
  highlights: {
    build: "#4285F4",
    ship: "#34A853",
    hackathons: "#EA4335",
    AI: "#F9AB00",
  } as Record<string, string>,
  stats: [
    { value: 1200, suffix: "+", label: "Members" },
    { value: 45, suffix: "+", label: "Events run" },
    { value: 30, suffix: "", label: "Speakers" },
  ],
  tech: ["Android", "Flutter", "Web", "Firebase", "Cloud", "Gemini", "AI / ML", "Kotlin", "Open Source"],
  events: [
    {
      kind: "Workshop",
      title: "Study Jams",
      text: "Hands-on weekly sessions where you build real projects with Google tech.",
      color: "#4285F4",
    },
    {
      kind: "Hackathon",
      title: "Solution Challenge",
      text: "Team up, pick a real-world problem and ship a working solution in 36 hours.",
      color: "#EA4335",
    },
    {
      kind: "Talks",
      title: "Tech Talks",
      text: "Engineers and alumni share real stories about the things they build.",
      color: "#F9AB00",
    },
    {
      kind: "Community",
      title: "Networking",
      text: "Meet people who like the same things you do. Projects, careers and friendships.",
      color: "#34A853",
    },
  ],
};

export const GOOGLE = {
  blue: "#4285F4",
  red: "#EA4335",
  yellow: "#F9AB00",
  green: "#34A853",
};
