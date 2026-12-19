import Image from "next/image";
import React from "react";

interface HeaderProps {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  isLoggedIn?: boolean;
  currentPage?: string;
  handleLogout?: () => void;
}

const Header: React.FC<HeaderProps> = ({
  title,
  showBack = false,
  onBack,
}) => (
  <div className="bg-white shadow-md">
    <div className="max-w-2xl mx-auto w-full px-4 py-4 flex items-center gap-2">
      {showBack ? (
        <button
          onClick={
            onBack
              ? onBack
              : () => {
                if (typeof window !== "undefined" && window.history.length > 1) {
                  window.history.back();
                }
              }
          }
          className="p-1 rounded-full text-indigo-600 hover:bg-indigo-50 shrink-0"
          aria-label="Kembali"
        >
          <svg
              width="24"
              height="24"
              fill="none"
              stroke="#6366f1"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
            >
              <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      ) : null}
      <h1 className="w-full flex items-center justify-between min-w-0">
        <span className="sr-only">{title}</span>
        <Image
          src="/asset/logo/app.svg"
          alt=""
          width={96}
          height={31}
          className="w-24 h-auto"
          unoptimized
          priority
        />
        <Image
          src="/asset/logo/rs.svg"
          alt=""
          width={96}
          height={57}
          className="w-24 h-auto"
          unoptimized
          priority
        />
      </h1>
    </div>
  </div>
);

export default Header;
