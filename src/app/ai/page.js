import EcoGeneChat from "@/components/EcoGeneChat";
import { canonicalDistrict } from "@/lib/karnatakaScope";

export const metadata = { title: "EcoGene AI" };

export default async function AIPage({ searchParams }) {
  const { district } = await searchParams;
  return (
    <section className="cit-panel" aria-label="EcoGene AI">
      <EcoGeneChat district={canonicalDistrict(district) || ""} />
    </section>
  );
}
