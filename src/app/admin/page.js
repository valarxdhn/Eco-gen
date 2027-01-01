import { getAdminSession } from "@/lib/auth";
import { demoCommunityReports } from "@/data/demo";
import { AdminDashboard } from "@/components/AdminDashboard";

export const metadata = {title:"Report administration · EcoGene", robots:{index:false,follow:false}};
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  // Only the fixed teaching examples may cross the public page boundary.
  const examples = demoCommunityReports.map(({id,title,area,description,status,concern_date,created_at,category}) =>
    ({id,title,area,description,status,concern_date,created_at,category}));
  return <AdminDashboard authorized={!!session} examples={examples}/>;
}
