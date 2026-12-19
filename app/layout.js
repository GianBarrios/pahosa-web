import "./globals.css";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";

// Misma tipografía que la app móvil: texto y datos técnicos (códigos, series, IP)
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--fuente-texto" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--fuente-datos" });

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
      <body className="h-full bg-gray-50 antialiased">{children}</body>
    </html>
  );
}
