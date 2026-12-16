import { reportBlocks } from "@/lib/reportBlocks";
import { ReportsClient } from "@/components/ReportsClient";

export default function ReportsPage() {
  return <ReportsClient blocks={reportBlocks} />;
}
