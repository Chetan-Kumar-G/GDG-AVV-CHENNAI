// Points and badges are worked out from check-ins and published projects, never stored,
// so they can't drift from what actually happened.

export const POINTS = { attended: 10, project: 15 };

export type Activity = { attended: number; projects: number };

const BADGES: { name: string; about: string; earned: (a: Activity) => boolean }[] = [
  { name: "First steps", about: "Attended an event", earned: (a) => a.attended >= 1 },
  { name: "Regular", about: "Attended 3 events", earned: (a) => a.attended >= 3 },
  { name: "Dedicated", about: "Attended 8 events", earned: (a) => a.attended >= 8 },
  { name: "Builder", about: "Shared a project", earned: (a) => a.projects >= 1 },
  { name: "Maker", about: "Shared 3 projects", earned: (a) => a.projects >= 3 },
];

export const points = (a: Activity) => a.attended * POINTS.attended + a.projects * POINTS.project;
export const badges = (a: Activity) => BADGES.filter((b) => b.earned(a)).map(({ name, about }) => ({ name, about }));
