"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { apiClient, ApiClientError } from "@/lib/api";
import type { BudgetTier, UserDto } from "@/types/api";

interface LoginInput {
  email: string;
  password: string;
}

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  preferredBudgetTier?: BudgetTier;
}

interface UpdateProfileInput {
  name?: string;
  preferredBudgetTier?: BudgetTier;
}

interface AuthContextValue {
  user: UserDto | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<UserDto>;
  register: (input: RegisterInput) => Promise<UserDto>;
  logout: () => Promise<void>;
  updateProfile: (input: UpdateProfileInput) => Promise<UserDto>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<UserDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiClient.get<{ user: UserDto }>("/auth/me", undefined, {
        cache: "no-store",
      });
      setUser(res.data?.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    apiClient
      .get<{ user: UserDto }>("/auth/me", undefined, { cache: "no-store" })
      .then((res) => {
        if (active) setUser(res.data?.user ?? null);
      })
      .catch((err) => {
        if (
          active &&
          err instanceof ApiClientError &&
          (err.status === 401 || err.status === 403)
        ) {
          setUser(null);
        } else if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (input: LoginInput): Promise<UserDto> => {
    const res = await apiClient.post<{ user: UserDto }>("/auth/login", input);
    const loggedInUser = res.data!.user;
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(
    async (input: RegisterInput): Promise<UserDto> => {
      const res = await apiClient.post<{ user: UserDto }>(
        "/auth/register",
        input
      );
      const createdUser = res.data!.user;
      setUser(createdUser);
      return createdUser;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.post<null>("/auth/logout");
    } finally {
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(
    async (input: UpdateProfileInput): Promise<UserDto> => {
      const res = await apiClient.patch<{ user: UserDto }>("/auth/me", input);
      const updatedUser = res.data!.user;
      setUser(updatedUser);
      return updatedUser;
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        logout,
        updateProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
