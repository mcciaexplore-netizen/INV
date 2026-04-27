/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F5F2ED',
        surface: '#FEFCF9',
        border: '#DDD8CF',
        text: {
          DEFAULT: '#1C1A17',
          muted: '#7A7269',
        },
        primary: '#1A6B4A',
        accent: '#C4521A',
        success: '#1D8A5A',
        warning: '#B07012',
        danger: '#B53A2A',
      },
      fontFamily: {
        heading: ['"DM Sans"', 'sans-serif'],
        body: ['"IBM Plex Sans"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
}
