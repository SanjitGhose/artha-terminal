import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: { amber: { DEFAULT: "#ffa028" } } } },
  plugins: [],
} satisfies Config;
