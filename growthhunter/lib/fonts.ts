import { Rubik } from "next/font/google";

export const rubik = Rubik({
  subsets: ["hebrew", "latin"],
  display: "swap",
  variable: "--font-rubik",
  fallback: ["system-ui", "Arial", "sans-serif"],
});
