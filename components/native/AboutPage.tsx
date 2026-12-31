import LegalPage from "./LegalPage";

export default function AboutRoute() {
  return (
    <LegalPage
      keyName="about"
      related={[{ label: "How to Rhyme: where rhymes go and how to place them", href: "/how-to-rhyme/" }]}
    />
  );
}
