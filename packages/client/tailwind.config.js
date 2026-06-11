/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
        glass: {
          DEFAULT: 'rgba(255, 255, 255, 0.55)',
          light: 'rgba(255, 255, 255, 0.35)',
          heavy: 'rgba(255, 255, 255, 0.78)',
        },
      },
      backdropBlur: {
        xs: '2px',
        '2xs': '2px',
        '3xl': '24px',
        '4xl': '40px',
      },
      borderWidth: {
        DEFAULT: '1px',
        'glass': '1px',
      },
      borderRadius: {
        'glass': '16px',
        'glass-lg': '24px',
      },
      boxShadow: {
        'glass': '0 8px 32px rgba(37, 99, 235, 0.08), inset 0 1px 0 0 rgba(255, 255, 255, 0.65)',
        'glass-hover': '0 12px 48px rgba(37, 99, 235, 0.15), inset 0 1px 0 0 rgba(255, 255, 255, 0.65)',
        'glass-sm': '0 2px 12px rgba(37, 99, 235, 0.04), inset 0 1px 0 0 rgba(255, 255, 255, 0.5)',
        'glass-primary': '0 4px 16px rgba(37, 99, 235, 0.3), inset 0 1px 0 0 rgba(255, 255, 255, 0.25)',
        'glass-primary-hover': '0 6px 24px rgba(37, 99, 235, 0.4), inset 0 1px 0 0 rgba(255, 255, 255, 0.35)',
      },
      animation: {
        'glass-float': 'glass-float 6s ease-in-out infinite',
        'glass-pulse': 'glass-pulse 3s ease-in-out infinite',
        'glass-shimmer': 'glass-shimmer 3s ease-in-out infinite',
      },
      keyframes: {
        'glass-float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'glass-pulse': {
          '0%, 100%': { boxShadow: '0 4px 16px rgba(37, 99, 235, 0.1)' },
          '50%': { boxShadow: '0 8px 32px rgba(37, 99, 235, 0.2)' },
        },
        'glass-shimmer': {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};
