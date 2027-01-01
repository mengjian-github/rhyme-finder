import LegalPage from "./LegalPage";

export default function PerfectRhymeVsNearRhymeRoute() {
  return (
    <LegalPage
      keyName="perfect-rhyme-vs-near-rhyme"
      related={[
        { label: "How to Rhyme: where rhymes go and how to find them", href: "/how-to-rhyme/" },
        { label: "How Rhyme Finder Works: data sources and matching method", href: "/about/" },
      ]}
    />
  );
}
