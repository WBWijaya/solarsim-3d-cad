/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        cad: {
          bg: '#0B0F17',
          panel: 'rgba(11, 15, 23, 0.78)',
          solar: '#F59E0B',
          battery: '#10B981',
          ac: '#06B6D4',
          grid: '#8B5CF6',
          fault: '#EF4444',
        },
      },
    },
  },
  plugins: [],
};
