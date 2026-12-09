import { CitizenHome } from "@/components/CitizenHome";
import { districtTable } from "@/lib/wqmisPublished";
export default function Home() { return <CitizenHome districts={districtTable.map(row => row.name)} />; }
