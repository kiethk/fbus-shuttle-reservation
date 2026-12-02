"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  apiFetch,
  AuthUser,
  CachedPassInfo,
  sessionCache,
} from "@/lib/api";
import type { WalletMeResponse } from "@/types/student";

export interface StudentSessionState {
  user: AuthUser | null;
  pass: CachedPassInfo | null;
  walletBalance: number | null;
  loading: boolean;
  refreshPass: () => Promise<CachedPassInfo | null>;
  refreshWallet: () => Promise<number | null>;
  refreshUser: () => Promise<AuthUser | null>;
}

export function useStudentSession(): StudentSessionState {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(() => sessionCache.user);
  const [pass, setPass] = useState<CachedPassInfo | null>(() => sessionCache.pass);
  const [walletBalance, setWalletBalance] = useState<number | null>(
    () => sessionCache.walletBalance,
  );
  const [loading, setLoading] = useState<boolean>(() => !sessionCache.user);

  const refreshPass = useCallback(async (): Promise<CachedPassInfo | null> => {
    try {
      const res = await apiFetch<CachedPassInfo>("/api/passes/me");
      sessionCache.pass = res;
      setPass(res);
      return res;
    } catch {
      return null;
    }
  }, []);

  const refreshWallet = useCallback(async (): Promise<number | null> => {
    try {
      const res = await apiFetch<WalletMeResponse>("/api/wallet/me");
      sessionCache.walletBalance = res.walletBalance;
      setWalletBalance(res.walletBalance);
      return res.walletBalance;
    } catch {
      return null;
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const u = await apiFetch<AuthUser>("/api/auth/me");
      sessionCache.user = u;
      setUser(u);
      return u;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<AuthUser>("/api/auth/me")
      .then((u) => {
        if (!active) return;
        if (u.role !== "STUDENT") {
          router.replace(u.role === "ADMIN" ? "/admin" : "/coordinator");
          return;
        }
        sessionCache.user = u;
        setUser(u);
        setLoading(false);
        void Promise.all([refreshPass(), refreshWallet()]);
      })
      .catch(() => {
        if (active) router.replace("/login");
      });

    const onPassUpdated = () => void refreshPass();
    const onWalletUpdated = () => void refreshWallet();
    const onUserUpdated = () => void refreshUser();

    window.addEventListener("fbus:pass-updated", onPassUpdated);
    window.addEventListener("fbus:wallet-updated", onWalletUpdated);
    window.addEventListener("fbus:user-updated", onUserUpdated);

    return () => {
      active = false;
      window.removeEventListener("fbus:pass-updated", onPassUpdated);
      window.removeEventListener("fbus:wallet-updated", onWalletUpdated);
      window.removeEventListener("fbus:user-updated", onUserUpdated);
    };
  }, [router, refreshPass, refreshWallet, refreshUser]);

  return {
    user,
    pass,
    walletBalance,
    loading,
    refreshPass,
    refreshWallet,
    refreshUser,
  };
}
