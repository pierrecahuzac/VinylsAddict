// Date de sortie d'un album — précision progressive :
// année seule (« 1995 »), année + mois (« juin 1995 »),
// ou complète (« 13 juin 1995 ») selon ce que la source connaît
// (champ `released` de Discogs, saisi ou complété à l'ouverture de la fiche).

export interface ReleaseDateParts {
  releaseDate?: string | number | null;
  releaseMonth?: number | null;
  releaseDay?: number | null;
}

export const RELEASE_MONTHS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
] as const;

export const formatReleaseDate = ({
  releaseDate,
  releaseMonth,
  releaseDay,
}: ReleaseDateParts): string => {
  if (releaseDate == null || releaseDate === "") return "";
  const year = Number(String(releaseDate).slice(0, 4));
  if (!Number.isInteger(year)) return "";

  const month =
    releaseMonth != null && RELEASE_MONTHS_FR[Number(releaseMonth) - 1]
      ? Number(releaseMonth)
      : null;
  const day =
    month != null &&
    releaseDay != null &&
    Number.isInteger(Number(releaseDay)) &&
    Number(releaseDay) >= 1 &&
    Number(releaseDay) <= 31
      ? Number(releaseDay)
      : null;

  if (month != null && day != null) return `${day} ${RELEASE_MONTHS_FR[month - 1]} ${year}`;
  if (month != null) return `${RELEASE_MONTHS_FR[month - 1]} ${year}`;
  return String(year);
};

// Valeur pour un <input type="date"> : exige année+mois+jour complets.
// Un album connu seulement par l'année (ou année+mois) ne peut pas être
// représenté par le calendrier natif → chaîne vide (le champ Année à côté
// garde l'année, et le mois seul éventuel reste en état tant que
// l'utilisateur ne touche pas au calendrier).
export const toDateInputValue = (
  year: string | number | null | undefined,
  month: string | number | null | undefined,
  day: string | number | null | undefined,
): string => {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!year || !month || !day) return "";
  if (!Number.isInteger(y) || m < 1 || m > 12 || d < 1 || d > 31) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${y}-${pad(m)}-${pad(d)}`;
};

// Parse la valeur d'un <input type="date"> ("1995-06-13") en champs de
// formulaire. Chaîne vide (calendrier effacé) → mois/jour effacés, l'année
// saisie à côté est conservée (gérée par l'appelant).
export const parseDateInputValue = (
  value: string,
): { year: string; releaseMonth: string; releaseDay: string } => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return { year: "", releaseMonth: "", releaseDay: "" };
  return { year: match[1], releaseMonth: match[2], releaseDay: match[3] };
};

// `released` Discogs : "1995-06-13", "1995-06", "1995" ou "".
// Renvoie des chaînes prêtes pour les champs de formulaire ("" = inconnu).
export const parseDiscogsReleased = (
  released?: string | null,
): { releaseMonth: string; releaseDay: string } => {
  const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(String(released || "").trim());
  if (!match) return { releaseMonth: "", releaseDay: "" };
  const year = Number(match[1]);
  let month = match[2] ? Number(match[2]) : null;
  let day = match[3] ? Number(match[3]) : null;
  if (month !== null && (month < 1 || month > 12)) {
    month = null;
    day = null;
  }
  if (day !== null && month !== null) {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (day < 1 || day > daysInMonth) day = null;
  }
  return {
    releaseMonth: month != null ? String(month) : "",
    releaseDay: day != null ? String(day) : "",
  };
};
