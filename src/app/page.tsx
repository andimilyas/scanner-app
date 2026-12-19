"use client";
import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/app/context/AppContext";
import { buildScannerUrl, defaultScanInput } from "@/app/lib/scanner-nav";

export default function RootPage() {
  const { isHydrated, isLoggedIn } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (!isHydrated) return;
    if (isLoggedIn) {
      router.push(buildScannerUrl("validation", defaultScanInput()));
      return;
    }
    router.push("/login");
  }, [isHydrated, isLoggedIn, router]);

  // Show loading while hydrating
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
    </div>
  );
}
