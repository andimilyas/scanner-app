"use client";
import React, { createContext, useContext, useState, useEffect, ReactNode, Dispatch, SetStateAction } from "react";

type ScanMode = "validation" | "dispensing" | null;

interface User {
  no_absen: string;
  name?: string;
  role?: string;
}

interface AppContextType {
  isLoggedIn: boolean;
  setIsLoggedIn: Dispatch<SetStateAction<boolean>>;
  user: User | null;
  setUser: Dispatch<SetStateAction<User | null>>;
  scanMode: ScanMode;
  setScanMode: Dispatch<SetStateAction<ScanMode>>;
  scanResult: string | null;
  setScanResult: Dispatch<SetStateAction<string | null>>;
  isLoading: boolean;
  setIsLoading: Dispatch<SetStateAction<boolean>>;
  isHydrated: boolean;
  logout: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

interface AppProviderProps {
  children: ReactNode;
}

const SCAN_STATE_KEY = "scanner_app_scan_state";

export function AppProvider({ children }: AppProviderProps) {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [scanMode, setScanMode] = useState<ScanMode>(null);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        const res = await fetch("/bff/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data.user?.no_absen) {
            setIsLoggedIn(true);
            setUser(data.user);
          } else {
            setIsLoggedIn(false);
            setUser(null);
          }
        } else {
          setIsLoggedIn(false);
          setUser(null);
        }

        const saved = sessionStorage.getItem(SCAN_STATE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.scanResult) setScanResult(parsed.scanResult);
          if (parsed.scanMode) setScanMode(parsed.scanMode);
        }
      } catch (error) {
        console.error("Error loading session:", error);
        setIsLoggedIn(false);
        setUser(null);
      } finally {
        setIsLoading(false);
        setIsHydrated(true);
      }
    };

    void initializeApp();
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        SCAN_STATE_KEY,
        JSON.stringify({ scanResult, scanMode })
      );
    }
  }, [scanResult, scanMode, isHydrated]);

  const logout = () => {
    setIsLoggedIn(false);
    setUser(null);
    setScanResult(null);
    setScanMode(null);
    setIsLoading(false);

    if (typeof window !== "undefined") {
      sessionStorage.removeItem(SCAN_STATE_KEY);
      sessionStorage.removeItem("scanner_app_session");
    }
  };

  return (
    <AppContext.Provider
      value={{
        isLoggedIn,
        setIsLoggedIn,
        user,
        setUser,
        scanMode,
        setScanMode,
        scanResult,
        setScanResult,
        isLoading,
        setIsLoading,
        isHydrated,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
