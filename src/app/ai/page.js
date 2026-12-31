import EcoGeneChat from "@/components/EcoGeneChat";
import { canonicalDistrict } from "@/lib/karnatakaScope";

export const metadata = { title: "EcoGene AI" };

export default async function AIPage({ searchParams }) {
  const { district,block,village } = await searchParams;
  return (
    <section className="cit-panel" aria-label="EcoGene AI">
      <EcoGeneChat block={typeof block==="string"?block:""} village={typeof village==="string"?village:""} district={canonicalDistrict(district) || ""} />
    </section>
  );
}
