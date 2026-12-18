import "./style.css";
export const metadata = {
  title: "ClearQueue | Requests & approvals",
  description: "Organize, prioritize and review team requests.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
