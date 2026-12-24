"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False in the page as the server sends it, true once the browser has taken over. For forms whose
 * buttons need JavaScript: pressed any earlier, they just reload the page or skip a question.
 */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
