import { z } from "zod";
import { getAdminSession, recordAuditLog } from "@/lib/auth";
import { requireAdminSupabaseClient, isDemoDataMode } from "@/lib/supabase";
import { listReports } from "@/lib/dataService";
import { issueReceipt } from "@/lib/reportReceipt";

const headers = { "Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff" };
const json = (data,status=200) => Response.json(data,{headers,status});

export async function GET() {
  if (!(await getAdminSession())) return json({error:"admin_required"},403);
  try {
    const rows = await listReports();
    return json({reports:rows.map(({id,title,area,description,status,concern_date,created_at,category,image_path}) =>
      ({id,title,area,description,status,concern_date,created_at,category,hasPhoto:!!image_path}))});
  } catch { return json({error:"unavailable"},503); }
}

const action = z.object({id:z.string().uuid(),kind:z.enum(["photo","receipt"])}).strict();

export async function POST(request) {
  const session = await getAdminSession();
  if (!session || isDemoDataMode()) return json({error:"admin_required"},403);
  const parsed = action.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return json({error:"invalid"},400);
  const {id,kind}=parsed.data;
  try {
    const client=requireAdminSupabaseClient();
    const {data,error}=await client.from("community_reports").select("id,image_path").eq("id",id).maybeSingle();
    if (error) throw error;
    if (!data) return json({error:"missing"},404);
    await recordAuditLog({actor:session.email,actor_role:session.role,action:"report_"+kind+"_access",
      target_type:"community_report",target_id:data.id,details:{}});
    if (kind==="receipt") {
      const code=issueReceipt(data.id);
      return code ? json({code}) : json({error:"unavailable"},503);
    }
    if (!/^reports\/[a-f0-9-]{36}$/.test(data.image_path || "")) return json({error:"missing"},404);
    const file=await client.storage.from("community-report-images").download(data.image_path);
    if (file.error || !file.data || !["image/webp","image/jpeg","image/png"].includes(file.data.type)) throw Error();
    return new Response(file.data,{headers:{...headers,"Content-Type":file.data.type}});
  } catch { return json({error:"unavailable"},503); }
}
