import { notFound } from "next/navigation";
import { ReviewLabs } from "@/components/CitizenLabs";
import { isDemoDataMode } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default function ReviewPage() {
  const demo = isDemoDataMode();
  if (!demo && process.env.ECOGENE_CITIZEN_LABS !== "enabled") notFound();
  return <ReviewLabs demo={demo} />;
}
