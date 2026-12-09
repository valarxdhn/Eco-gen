import { GroundwaterRelease } from "@/components/GroundwaterRelease";
import { ReleaseHeader } from "@/components/ReleaseLayout";
import { districtTable } from "@/lib/wqmisPublished";

export const metadata = { title: "Groundwater · EcoGene Watch" };

export default function Groundwater() {
  return <>
    <ReleaseHeader title="Karnataka groundwater"><p>Historical Central Ground Water Board measurements from the National Water Data Portal.</p></ReleaseHeader>
    <GroundwaterRelease districts={districtTable.map(row => row.name)} />
  </>;
}
