// Opciones de apariencia: las usan el admin, la validación y la página pública
export const LOOK = {
  background: { gradient: "Degradado", solid: "Color liso", image: "Foto" },
  pattern: { none: "Sin trama", dots: "Puntos", grid: "Cuadrícula", stripes: "Rayas" },
  logoShape: { circle: "Círculo", rounded: "Cuadrado redondeado", free: "Sin marco" },
  cardShape: { rounded: "Redondeadas", pill: "Píldora", square: "Rectas" },
  cardStyle: { filled: "Con borde", outline: "Solo borde", shadow: "Con sombra" },
  font: {
    original: "Shantell Sans (manuscrita)",
    Poppins: "Poppins (geométrica)",
    "Playfair Display": "Playfair Display (clásica)",
    "Space Grotesk": "Space Grotesk (técnica)",
    Fredoka: "Fredoka (redonda)",
    "Bebas Neue": "Bebas Neue (cartel)",
  },
};

export const BASE_LOOK = {
  background: "gradient",
  pattern: "none",
  logoShape: "circle",
  logoGlow: true,
  cardShape: "rounded",
  cardStyle: "filled",
  font: "original",
};

export const SUNSET_COLORS = {
  backgroundTop: "#fcb359",
  backgroundBottom: "#f7b4b3",
  card: "#f7b4b3",
  accent: "#d90000",
  text: "#000000",
};

const theme = (name, [backgroundTop, backgroundBottom, card, accent, text], look) => ({
  name,
  colors: { backgroundTop, backgroundBottom, card, accent, text },
  look: { ...BASE_LOOK, ...look },
});

export const THEMES = [
  { name: "Atardecer", colors: SUNSET_COLORS, look: BASE_LOOK },
  theme("Cuaderno", ["#ffffff", "#ffffff", "#ffffff", "#2455c3", "#10244f"], {
    background: "solid", pattern: "grid", cardShape: "square",
  }),
  theme("Jardín", ["#cfe8c6", "#8fc7a4", "#f4fbe9", "#1f6b45", "#12351f"], {
    pattern: "dots", cardShape: "pill", font: "Fredoka",
  }),
  theme("Noche", ["#1b1f4b", "#45206b", "#2c2a68", "#ff8fb8", "#ffffff"], {
    cardShape: "pill", cardStyle: "shadow", font: "Poppins",
  }),
  theme("Galería", ["#e9e9e6", "#e9e9e6", "#e9e9e6", "#1c1c1c", "#1c1c1c"], {
    background: "solid", logoGlow: false, cardShape: "square", cardStyle: "outline", font: "Playfair Display",
  }),
  theme("Afiche", ["#ffd400", "#ff7a00", "#ffffff", "#0047ff", "#001a5e"], {
    pattern: "stripes", cardShape: "square", font: "Bebas Neue",
  }),
];
