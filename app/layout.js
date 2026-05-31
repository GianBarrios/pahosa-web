import "./globals.css";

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
    <html lang="es" className="h-full">
      <body className="h-full bg-gray-50 antialiased">{children}</body>
    </html>
  );
}
