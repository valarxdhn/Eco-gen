import { groundwaterResponse } from "@/lib/publicGroundwater";
export async function GET(request) {
  return groundwaterResponse(request,true);
}
