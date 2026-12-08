import type { User } from "../types";

const BASE_URL = `${import.meta.env.VITE_API_BASE_URL}${import.meta.env.VITE_API_AUTH_ENDPOINT}`

export type LoginResult = {
  user: User;
  accessToken: string;
  expiresIn: number;
};

type LoginApiResponse = User & {
  accessToken: string;
  expiresIn: number;
};

type LoginErrorDetails = {
  code?: "INVALID_CREDENTIALS" | "LOGIN_COOLDOWN" | "ACCOUNT_LOCKED";
  remainingAttempts?: number;
  retryAfterSeconds?: number;
};

export class LoginError extends Error {
  readonly details: LoginErrorDetails;

  constructor(message: string, details: LoginErrorDetails) {
    super(message);
    this.details = details;
  }
}

export const login = async (username: string, password: string): Promise<LoginResult> => {
  const response = await fetch(BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username, password }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new LoginError(errorData?.message || "Unable to sign in. Please try again.", errorData ?? {});
  }

  const data = await response.json() as LoginApiResponse;

  if (!data.id || !data.accessToken || !Number.isFinite(data.expiresIn) || data.expiresIn <= 0) {
    throw new Error("Login response did not include valid credentials.");
  }

  const { accessToken, expiresIn, ...user } = data;
  return { user, accessToken, expiresIn };
};
