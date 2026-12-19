import { NextRequest } from "next/server";
import { POST as ssoLogout } from "@/app/bff/auth/logout/route";

export async function POST(req: NextRequest) {
  return ssoLogout(req);
}
