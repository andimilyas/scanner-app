import { NextResponse } from "next/server";

/** Login password lokal diganti SSO RSUD Pasar Rebo. */
export async function POST() {
  return NextResponse.json(
    {
      success: false,
      message: "Login memakai SSO. Buka /login lalu pilih Masuk dengan SSO.",
    },
    { status: 410 }
  );
}
