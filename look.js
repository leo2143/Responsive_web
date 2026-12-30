import { textOn } from "./color.js";

// Opciones de apariencia: las usan el admin, la validación y la página pública.
// Cada valor es una clase de styles/page.css (por ejemplo, card-shape-pill).
export const LOOK = {
  background: { solid: "Color liso", gradient: "Degradado", image: "Foto" },
  pattern: { none: "Sin trama", dots: "Puntos", grid: "Cuadrícula", stripes: "Rayas" },
  logoShape: { circle: "Círculo", rounded: "Cuadrado redondeado", free: "Sin marco" },
  cardShape: { rounded: "Redondeadas", pill: "Píldora", square: "Rectas" },
  cardStyle: { filled: "Con borde", shadow: "Con sombra", outline: "Solo borde", glass: "Translúcidas" },
  cardLayout: { center: "Texto centrado", left: "Texto junto al ícono", split: "Texto a la derecha" },
};

const BASE_LOOK = {
  background: "solid",
  pattern: "none",
  logoShape: "circle",
  cardShape: "rounded",
  cardStyle: "filled",
  cardLayout: "center",
  font: "Hanken Grotesk",
};

const theme = (name, [backgroundTop, backgroundBottom, card, accent, text], look) => ({
  name,
  // El borde y el texto del hover arrancan a juego con el color destacado
  colors: { backgroundTop, backgroundBottom, card, text, border: accent, accent, hoverText: textOn(accent) },
  look: { ...BASE_LOOK, ...look },
});

export const THEMES = [
  theme("Claro", ["#eef1f0", "#dfe6e3", "#ffffff", "#1f6f5c", "#10201c"], { cardStyle: "shadow" }),
  theme("Editorial", ["#f7f7f7", "#e6e6e6", "#ffffff", "#111111", "#111111"], {
    cardShape: "square", cardStyle: "outline", font: "Playfair Display",
  }),
  theme("Cobalto", ["#2341e0", "#1629a8", "#ffffff", "#ffd84d", "#0d1440"], {
    cardShape: "square", cardLayout: "left", font: "Familjen Grotesk",
  }),
  theme("Menta", ["#d5f0e1", "#a9dcc6", "#f7fffb", "#0f6b50", "#0c2f25"], {
    background: "gradient", pattern: "dots", cardShape: "pill", font: "Fredoka",
  }),
  theme("Noche", ["#12141c", "#232a40", "#262b3d", "#8fb4ff", "#f2f4fb"], {
    background: "gradient", cardShape: "pill", font: "Poppins",
  }),
  theme("Ciruela", ["#4a1536", "#7a1f4f", "#ffe3ee", "#ff7aa8", "#3c0f2b"], {
    background: "gradient", cardLayout: "left", font: "Young Serif",
  }),
  theme("Cuaderno", ["#ffffff", "#e8eefc", "#ffffff", "#2455c3", "#10244f"], {
    pattern: "grid", cardLayout: "left", font: "Patrick Hand",
  }),
  theme("Afiche", ["#ffd400", "#ff8a00", "#ffffff", "#0047ff", "#001a5e"], {
    background: "gradient", pattern: "stripes", cardShape: "square", font: "Bebas Neue",
  }),
];
