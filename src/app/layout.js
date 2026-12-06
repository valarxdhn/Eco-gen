import { Noto_Sans_Devanagari, Noto_Sans_Kannada } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { LanguageProvider } from "@/context/LanguageContext";

const notoKannada = Noto_Sans_Kannada({
  subsets: ["kannada"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-kannada",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari",
  display: "swap",
});

export const metadata = {
  title: "EcoGene Watch — Community Water Monitoring & Risk Reporting",
  description:
    "Preliminary community water quality telemetry (turbidity & TDS), official government data integration, rule-based anomaly detection, laboratory records, and community concern reporting.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${notoKannada.variable} ${notoDevanagari.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F5F7FA] text-[#101C2C]">
        <LanguageProvider>
          <AppShell>{children}</AppShell>
        </LanguageProvider>
      </body>
    </html>
  );
}
