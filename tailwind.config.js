/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'stormy-blue-grey': '#6A89A7',
        'stormy-pale-blue': '#BDDDFC',
        'stormy-sky-blue': '#88BDF2',
        'stormy-dark-blue': '#384959',
      },
    },
  },
  plugins: [],
}

