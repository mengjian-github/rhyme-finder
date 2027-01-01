import LegalPage from "./LegalPage";

export default function HowToRhymeRoute() {
  return (
    <LegalPage
      keyName="how-to-rhyme"
      related={[
        { label: "Perfect Rhyme vs Near Rhyme: checked pairs and when to use each", href: "/perfect-rhyme-vs-near-rhyme/" },
        { label: "How Rhyme Finder Works: data sources and matching method", href: "/about/" },
      ]}
    />
  );
}
