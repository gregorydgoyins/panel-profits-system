import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      borderRadius: {
        DEFAULT: '0',
        none: '0',
        sm: '0',
        md: '0',
        lg: '0',
        xl: '0',
        '2xl': '0',
        '3xl': '0',
        full: '0',
      },
      boxShadow: {
        none: 'none',
        'noir-sm': '5px 5px 0px rgba(0, 0, 0, 1)',
        'noir-md': '10px 10px 0px rgba(0, 0, 0, 1)',
        'noir-lg': '15px 15px 0px rgba(0, 0, 0, 1), 20px 20px 20px rgba(0, 0, 0, 0.8)',
        'noir-xl': '20px 20px 0px rgba(0, 0, 0, 1), 30px 30px 30px rgba(0, 0, 0, 0.7)',
        'noir-2xl': '30px 30px 0px rgba(0, 0, 0, 1), 40px 40px 40px rgba(0, 0, 0, 0.6)',
        'brutal': '10px 10px 20px rgba(0, 0, 0, 0.9), 20px 20px 40px rgba(0, 0, 0, 0.7)',
        sm: '5px 5px 0px rgba(0, 0, 0, 1)',
        DEFAULT: '10px 10px 0px rgba(0, 0, 0, 1)',
        md: '10px 10px 0px rgba(0, 0, 0, 1)',
        lg: '15px 15px 0px rgba(0, 0, 0, 1)',
        xl: '20px 20px 0px rgba(0, 0, 0, 1)',
        '2xl': '30px 30px 0px rgba(0, 0, 0, 1)',
        inner: '0px 0px 30px rgba(0, 0, 0, 1) inset',
      },
      colors: {
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        border: "hsl(var(--border) / <alpha-value>)",
        input: "hsl(var(--input) / <alpha-value>)",
        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          foreground: "hsl(var(--card-foreground) / <alpha-value>)",
        },
        popover: {
          DEFAULT: "hsl(var(--popover) / <alpha-value>)",
          foreground: "hsl(var(--popover-foreground) / <alpha-value>)",
        },
        primary: {
          DEFAULT: "hsl(var(--primary) / <alpha-value>)",
          foreground: "hsl(var(--primary-foreground) / <alpha-value>)",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary) / <alpha-value>)",
          foreground: "hsl(var(--secondary-foreground) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted) / <alpha-value>)",
          foreground: "hsl(var(--muted-foreground) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          foreground: "hsl(var(--accent-foreground) / <alpha-value>)",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
        },
        ring: "hsl(var(--ring) / <alpha-value>)",
        chart: {
          "1": "hsl(var(--chart-1) / <alpha-value>)",
          "2": "hsl(var(--chart-2) / <alpha-value>)",
          "3": "hsl(var(--chart-3) / <alpha-value>)",
          "4": "hsl(var(--chart-4) / <alpha-value>)",
          "5": "hsl(var(--chart-5) / <alpha-value>)",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar) / <alpha-value>)",
          foreground: "hsl(var(--sidebar-foreground) / <alpha-value>)",
          border: "hsl(var(--sidebar-border) / <alpha-value>)",
          ring: "hsl(var(--sidebar-ring) / <alpha-value>)",
        },
        "sidebar-primary": {
          DEFAULT: "hsl(var(--sidebar-primary) / <alpha-value>)",
          foreground: "hsl(var(--sidebar-primary-foreground) / <alpha-value>)",
        },
        "sidebar-accent": {
          DEFAULT: "hsl(var(--sidebar-accent) / <alpha-value>)",
          foreground: "hsl(var(--sidebar-accent-foreground) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ['Hind', 'system-ui', 'sans-serif'],
        display: ['Hind', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
