/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx,css}",
  ],
  theme: {
    extend: {
      colors: {
        /* Marca Conecta Juntos (claves planas: bg-cj-red, hover:bg-cj-red-hover, …) */
        'cj-red': '#E30613',
        'cj-red-hover': '#C10511',
        'cj-navy': '#2B3E66',
        'cj-link': '#4A90E2',
        'cj-pale': '#E8EEF5',
        /* Alias “stormy” = tokens de UI (compatibilidad con clases existentes) */
        'stormy-blue-grey': '#6B7280',
        'stormy-pale-blue': '#E8EEF5',
        'stormy-sky-blue': '#E30613',
        'stormy-dark-blue': '#2B3E66',
        'stormy-link': '#4A90E2',
      },
    },
  },
  plugins: [],
}
