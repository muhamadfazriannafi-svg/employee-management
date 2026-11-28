/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#1B4DB1',
          50: '#EEF3FC',
          600: '#2B6BE0',
          700: '#17419A',
        },
        ink: '#0F172A',
        muted: '#64748B',
        faint: '#94A3B8',
        line: '#E2E8F0',
        app: '#F6F8FB',
        success: '#16A34A',
        danger: '#DC2626',
        warning: '#B45309',
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.06), 0 8px 24px rgba(16,24,40,.06)',
        pop: '0 8px 24px rgba(16,24,40,.12)',
      },
      borderRadius: {
        xl2: '12px',
      },
      screens: {
        xs: '480px',
      },
    },
  },
  plugins: [],
};
