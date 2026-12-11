import "./globals.css";
export const metadata = { title: "ARTHA<GO> India Macro Terminal", description: "India macro-financial terminal" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
