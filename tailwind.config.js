/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f7fc',
          100: '#dceaf4',
          500: '#4A90C4',
          600: '#3a7da8',
          700: '#2E5E8E',
          800: '#234a72',
        },
      },
    },
  },
  plugins: [],
};
