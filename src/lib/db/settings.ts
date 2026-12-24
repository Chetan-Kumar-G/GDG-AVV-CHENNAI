import { db } from "./firestore.ts";

const settings = (name: "features" | "backup") => db().collection("settings").doc(name);

export const readOff = async () => ((await settings("features").get()).data()?.off as string[] | undefined) ?? [];
export const saveOff = async (off: string[]) => void (await settings("features").set({ off }));

export const lastBackup = async () => (await settings("backup").get()).data()?.at.toDate() as Date | undefined;
export const markBackup = async () => void (await settings("backup").set({ at: new Date() }));
