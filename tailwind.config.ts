import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#070b14",
        navyCard: "#0e1525",
        amberBrand: "#f59e0b",
        emeraldBrand: "#10b981",
        skyBrand: "#38bdf8",
      },
    },
  },
  plugins: [],
};

export default config;
