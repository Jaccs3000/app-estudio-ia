import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"]
      },
      colors: {
        surface: "hsl(var(--surface))",
        ink: "hsl(var(--ink))"
      },
      boxShadow: {
        glow: "0 24px 90px rgba(20, 184, 166, 0.16)"
      }
    }
  },
  plugins: []
};

export default config;
