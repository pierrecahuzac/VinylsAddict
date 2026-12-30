import { colorSwatch } from "../../lib/colorSwatch.ts";

// Pastille de couleur devant le libellé (« Blanc solide »…) : lecture
// immédiate de la version d'un coup d'œil.
const ColorSwatch = ({ color }: { color?: string | null }) => {
  const background = colorSwatch(color);
  if (!background) return null;
  return (
    <span
      aria-hidden
      style={{ background }}
      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/50"
    />
  );
};

export default ColorSwatch;
