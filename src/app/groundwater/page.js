import { Waves } from "lucide-react";
import { GroundwaterRelease } from "@/components/GroundwaterRelease";
import { ReleaseHeader } from "@/components/ReleaseLayout";
import { districtTable } from "@/lib/wqmisPublished";

export const metadata = { title: "Groundwater · EcoGene Watch" };

export default function Groundwater() {
  return <>
    <ReleaseHeader title="Karnataka groundwater" icon={Waves}
      action={{ href: "#stations", label: "Go to station map" }}>
      <p>Explore historical water levels and chemistry from the Central Ground Water Board through the National Water Data Portal.</p>
    </ReleaseHeader>
    <GroundwaterRelease districts={districtTable.map(row => row.name)} />
  </>;
}
