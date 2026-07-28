import "./globals.css";

export const metadata = {
  title: "Чат с консультантом",
  description: "Список встреч и чат с консультантом",
} satisfies import("next").Metadata;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
