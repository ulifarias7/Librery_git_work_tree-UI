/** Tokens de tema oscuro (paleta inspirada en el mockup: gris azulado + acento azul). */
export const theme = {
  bg: "#0b0b0e",
  bgPanel: "#15151a",
  bgElevated: "#1c1c22",
  bgHover: "#25252c",
  line: "rgba(76, 141, 255, 0.18)",
  lineSoft: "rgba(255, 255, 255, 0.07)",
  text: "#f1f1f5",
  textMuted: "#8b8b96",

  /** Acento principal (antes amarillo → ahora azul, como en el mockup) */
  accent: "#4c8dff",
  accentDeep: "#2f6fed",
  accentSoft: "rgba(76, 141, 255, 0.14)",

  /** Chip rosa pastel: rama actual / confirmar commit */
  chipPinkBg: "#f6d3da",
  chipPinkText: "#7a2436",

  /** Chip celeste pastel: staged */
  chipBlueBg: "#d9e6ff",
  chipBlueText: "#28459c",

  /** Chip gris claro pastel: working */
  chipGrayBg: "#e4e4e9",
  chipGrayText: "#26262d",

  /** Nodo de merge en el grafo */
  merge: "#7f2338",
  mergeRing: "#c8546b",

  /**
   * Celeste: agentes de IA + estados hover. Azul = estructura, celeste = agentes.
   */
  agentCyan: "#22d3ee",
  agentCyanSoft: "rgba(34, 211, 238, 0.14)",
  agentCyanText: "#0e6f7a",

  /**
   * Rojo: reservado EXCLUSIVAMENTE para la rama/workspace activo (donde estás
   * parado ahora mismo). No usar este tono para otra cosa que no sea "current".
   */
  currentBg: "rgba(251, 113, 133, 0.18)",
  currentText: "#fb7185",

  danger: "#fb7185",
  ok: "#4ade80",
  fontDisplay: '"Syne", system-ui, sans-serif',
  fontBody: '"Outfit", system-ui, sans-serif',
} as const;
