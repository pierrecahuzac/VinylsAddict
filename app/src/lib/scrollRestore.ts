// Positions de scroll mémorisées par page : restaurées au retour arrière
// (navigation POP), remises à zéro pour une visite neuve (PUSH/REPLACE).
const positions = new Map<string, number>();

export const saveScrollPosition = (key: string, top: number) => {
  if (top > 0) positions.set(key, top);
};

export const getScrollPosition = (key: string): number =>
  positions.get(key) ?? 0;

/** Faut-il restaurer la position ? Uniquement sur retour arrière. */
export const shouldRestoreScroll = (navigationType: string): boolean =>
  navigationType === "POP";
