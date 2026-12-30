import "@fontsource-variable/manrope";
import "@fontsource-variable/lora";
import "@fontsource-variable/lora/wght-italic.css";
import "./globals.css";
import "./upgrade.css";
export const metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://127.0.0.1:3180"),
  openGraph: { title: "Luma Store", images: ["/images/home.webp"] },
  title: "Luma · Furniture & Lighting",
  description:
    "Explore a contemporary furniture collection, build a bag and try a simulated checkout.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
