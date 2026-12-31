import LegalPage from "./LegalPage";

export default function HowToRhymeRoute() {
  return (
    <LegalPage
      keyName="how-to-rhyme"
      related={[{ label: "How Rhyme Finder Works: data sources and matching method", href: "/about/" }]}
    />
  );
}
