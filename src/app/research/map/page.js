import {Label} from "@/context/LanguageContext";
import { RiskMapWrapper } from "@/components/RiskMapWrapper";
import { canonicalDistrict } from "@/lib/karnatakaScope";

export default async function ResearchMap({ searchParams }) {
  const query = await searchParams;
  const layer = query.layer === "infrastructure" ? "infrastructure" : "all";
  const district = canonicalDistrict(query.district) || "";
  return (
    <>
      <h1 className="eco-page-title"><Label>Advanced map layers</Label></h1>
      <RiskMapWrapper key={layer + district} initialLayer={layer} initialDistrict={district} />
    </>
  );
}
