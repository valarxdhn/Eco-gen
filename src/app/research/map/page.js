import {Label} from "@/context/LanguageContext";
import { RiskMapWrapper } from "@/components/RiskMapWrapper";
export default function ResearchMap() {
  return (
    <>
      <h1 className="eco-page-title"><Label>Advanced map layers</Label></h1>
      <RiskMapWrapper />
    </>
  );
}
