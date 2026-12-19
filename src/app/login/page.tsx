"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/app/context/AppContext";
import Image from "next/image";
import { ShieldCheck } from "lucide-react";
import { buildScannerUrl, defaultScanInput } from "@/app/lib/scanner-nav";
import AppFooter from "@/components/AppFooter";

const MESSAGES: Record<string, string> = {
  ACCOUNT_INACTIVE: "Akun Anda tidak aktif. Hubungi DATIN.",
  SSO_LOGIN_FAILED: "Login SSO gagal. Silakan ulangi.",
  sso_not_configured: "SSO belum dikonfigurasi (SSO_BASE_URL / SSO_CLIENT_ID).",
  sso_session_lost: "Sesi login SSO kedaluwarsa. Ulangi login.",
  sso_state_mismatch: "Permintaan login tidak valid. Ulangi login.",
  user_not_in_directory: "Akun SSO tidak ditemukan di user manajemen.",
  access_denied: "Login dibatalkan.",
};

function LoginInner() {
  const { isHydrated, isLoggedIn } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorCode = searchParams.get("error");
  const errorMessage = errorCode
    ? (MESSAGES[errorCode] ?? searchParams.get("message") ?? "Login gagal. Silakan ulangi.")
    : null;

  useEffect(() => {
    if (isHydrated && isLoggedIn) {
      router.push(buildScannerUrl("validation", defaultScanInput()));
    }
  }, [isHydrated, isLoggedIn, router]);

  if (!isHydrated || isLoggedIn) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-4">
      <div className="w-full max-w-sm bg-white p-8 rounded-2xl shadow-xl">
        <div className="flex flex-col items-center mb-6">
          <Image
            src="/asset/logo/rs.svg"
            alt="RSUD Pasar Rebo Logo"
            width={152}
            height={152}
            className="w-38 h-38"
            style={{ objectFit: "contain" }}
          />
          <div className="flex flex-col items-center justify-center w-full text-center">
            <h2 className="text-3xl font-bold text-gray-800">Selamat Datang</h2>
            <p className="text-sm text-gray-500 mt-1 mb-8">
              Masuk dengan akun SSO rumah sakit untuk memulai scanning.
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-xl">
            <p className="text-sm text-red-600">{errorMessage}</p>
          </div>
        )}

        <a
          href="/bff/auth/sso/start"
          className="w-full py-3 px-4 font-semibold rounded-xl transition-colors bg-indigo-600 text-white hover:bg-indigo-700 flex items-center justify-center gap-2"
        >
          <ShieldCheck className="w-5 h-5" />
          Masuk dengan SSO
        </a>

        <p className="mt-4 text-center text-xs text-gray-500">
          Gunakan akun SIMRS / user manajemen RSUD Pasar Rebo.
        </p>

        {errorCode === "ACCOUNT_INACTIVE" && (
          <a
            href="/bff/auth/sso/start?prompt=login"
            className="mt-4 block text-center text-sm font-medium text-indigo-600"
          >
            Masuk dengan akun lain
          </a>
        )}
      </div>
      <div className="mt-8 w-full">
        <AppFooter />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      }
    >
      <LoginInner />
    </Suspense>
  );
}
