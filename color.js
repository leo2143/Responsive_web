// Contraste entre colores según WCAG: de 1 (iguales) a 21 (blanco y negro)
function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

export const isLight = (hex) => luminance(hex) > 0.35;

// Blanco si se lee bien sobre el color; si no, el que mejor contraste
export function textOn(hex) {
  const white = contrast("#ffffff", hex);
  return white >= 4.5 || white >= contrast("#000000", hex) ? "#ffffff" : "#000000";
}
