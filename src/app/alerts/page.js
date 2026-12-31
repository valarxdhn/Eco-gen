import { CitizenHome } from "@/components/CitizenHome";
import { districtTable } from "@/lib/wqmisPublished";
import { AlertsClient } from "@/components/AlertsClient";

export default function AlertsPage() {
  return <div className="space-y-6">
    <CitizenHome view="alerts" districts={districtTable.map(row => row.name)} />
    <AlertsClient />
  </div>;
}
