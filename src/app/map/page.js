import { CitizenHome } from "@/components/CitizenHome";
import { districtTable } from "@/lib/wqmisPublished";

export default function MapPage() {
  return <CitizenHome view="map" districts={districtTable.map(row => row.name)} />;
}
