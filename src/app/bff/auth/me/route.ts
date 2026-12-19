import { NextRequest, NextResponse } from "next/server";
import { readSession } from "@/app/lib/sso-server";

export async function GET(req: NextRequest) {
  const session = readSession(req);
  if (!session) {
    return NextResponse.json({ success: false, user: null }, { status: 401 });
  }
  return NextResponse.json({
    success: true,
    user: {
      no_absen: session.no_absen,
      name: session.name,
    },
  });
}
