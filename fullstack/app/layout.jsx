import "@fontsource-variable/manrope";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "./style.css";
export const metadata = {
  title: "Ember & Leaf | Global kitchen",
  description:
    "Explore the menu, tailor your dish and reserve your table at Ember & Leaf.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
