/**
 * @type {import('tailwindcss').Config}
 *
 * I colori NON sono scritti qui: leggono le custom properties definite in
 * src/index.css, che sono l'unica sorgente di verità. Il formato
 * `rgb(var(--x) / <alpha-value>)` mantiene funzionanti gli opacity modifier
 * (bg-pink/20, text-accent/70).
 */
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Sfondo pagina: blu notte.
        canvas: token('canvas'),
        // Fondale delle card e dei pulsanti: un gradino sopra il blu notte.
        'dark-green': token('deep'),
        // Verde segnale: indicazioni, bordi, feedback, particelle.
        'swiss-pink': token('pink'),
        'light-green': token('pink'),
        // Giallo: riservato alla tipografia display (i testi grandi).
        accent: token('accent'),
        // Bianco freddo: bodycopy e sub-headline.
        ink: token('ink'),
        // Grigio telemetria: coordinate e metadati.
        muted: token('muted'),
        // Il blu del vecchio fondo, ora usato come luce.
        signal: token('signal'),
        // Palette aggiuntiva, usata oggi dalle navicelle e disponibile per
        // qualunque altro elemento abbia bisogno di queste tinte.
        violet: token('violet'),
        orchid: token('orchid'),
        amber: token('amber'),
      },
      fontFamily: {
        display: ['Epilogue', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
