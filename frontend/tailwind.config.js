/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Deep navy / indigo (primary) - kept under the existing "primary" name
        primary: {
          50: '#eef1fb', 100: '#dde3f6', 200: '#b9c5ec', 300: '#8d9fdf', 400: '#6075cc',
          500: '#3f55b4', 600: '#2f4296', 700: '#27357a', 800: '#1f2b63', 900: '#162050', 950: '#0d1433',
        },
        // Teal accent
        accent: {
          50: '#effdfb', 100: '#c9f7f1', 200: '#97ece3', 300: '#5ddbd0', 400: '#2bc2b8',
          500: '#12a69d', 600: '#0b8580', 700: '#0d6a67', 800: '#0f5553', 900: '#104645', DEFAULT: '#12a69d',
        },
        // Warm neutrals
        warm: { 50: '#fbfaf7', 100: '#f5f3ee', 200: '#e9e6de', 300: '#d6d2c6' },
      },
      fontFamily: { sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'] },
      borderRadius: { xl: '0.875rem', '2xl': '1.25rem' },
      boxShadow: {
        card: '0 1px 2px rgba(22,32,80,0.05), 0 4px 16px rgba(22,32,80,0.06)',
        pop: '0 12px 40px rgba(22,32,80,0.18)',
      },
    },
  },
  plugins: [],
}
