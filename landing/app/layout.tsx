import "../../shared/base.css";
import "./landing.css";
export const metadata = {
  icons: { icon: "/gathernote.svg" },
  title: "GatherNote | Photo memories and personal notes",
  description:
    "Collect the little things your guests want to say. Create a QR guestbook, approve their notes, and share a colorful memory wall.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
