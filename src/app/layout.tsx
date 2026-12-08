import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Câmara Transparente",
  description: "Transparência de emendas e assistente legislativo para Câmaras Municipais de Minas Gerais",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
