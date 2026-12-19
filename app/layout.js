import "./globals.css";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";

// Texto y datos técnicos (códigos, series, IP) de la misma familia
const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--fuente-texto" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--fuente-datos" });

export const metadata = {
  title: "Soporte Tecnico — Gestión de Activos Fijos",
  description: "Panel de supervisión GCTS-F-722 / F-726",
  icons: {
    icon:  "/icon.png",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={`h-full ${sans.variable} ${mono.variable}`}>
      <body className="h-full bg-slate-50 text-slate-800 antialiased">{children}</body>
    </html>
  );
}
