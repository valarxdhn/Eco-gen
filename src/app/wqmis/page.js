import { WqmisClient } from "@/components/WqmisClient";
import { WqmisDistrictSnapshot } from "@/components/WqmisDistrictSnapshot";

export default function WqmisPage() {
  return <WqmisClient districtReport={<WqmisDistrictSnapshot />} />;
}
