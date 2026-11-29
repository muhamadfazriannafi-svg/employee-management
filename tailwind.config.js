/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(${name}) / <alpha-value>)`;

module.exports = {
  content: ['./src/**/*.{html,ts}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: token('--color-primary-rgb'),
          50: token('--color-primary-50-rgb'),
          600: token('--color-primary-600-rgb'),
          700: token('--color-primary-700-rgb'),
        },
        ink: token('--color-ink-rgb'),
        muted: token('--color-muted-rgb'),
        faint: token('--color-faint-rgb'),
        line: token('--color-line-rgb'),
        app: token('--color-app-rgb'),
        success: token('--color-success-rgb'),
        danger: token('--color-danger-rgb'),
        warning: token('--color-warning-rgb'),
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
