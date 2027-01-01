import { getAdminSession } from "@/lib/auth";
import { ReportReview } from "@/components/ReportReview";
import { reportBlocks } from "@/lib/reportBlocks";
import { ReportsClient } from "@/components/ReportsClient";

import {canonicalDistrict} from "@/lib/karnatakaScope";

export default async function ReportsPage({searchParams}) {
  const district=canonicalDistrict((await searchParams).district);
  return <>
    {await getAdminSession() && <ReportReview />}
    <ReportsClient key={district || ""} initialDistrict={reportBlocks[district] ? district : ""} blocks={reportBlocks} />
  </>;
}
