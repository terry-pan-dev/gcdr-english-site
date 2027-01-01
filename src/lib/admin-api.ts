// API client for admin dashboard
// Note: API URLs will be injected from SST config at runtime

import {
  confirmSignIn,
  fetchAuthSession,
  signIn,
  signOut,
  type SignInOutput,
} from "aws-amplify/auth";
import { ensureAmplifyConfigured } from "./amplify-config";
import { shouldShowDebugLogs } from "./env";
import { isAdminClaims } from "./admin-access";
import type { AdminRow } from "./admins/service";
import type { ActivityRow, ChangedMember, MemberRow } from "./members/admin";
import type { ImportInput, ImportResult } from "./members/import";
import type {
  AdminPersonRow,
  HistoryRow,
  Overview,
} from "./members/mantra-service";

export type {
  ActivityRow,
  AdminPersonRow,
  AdminRow,
  HistoryRow,
  ImportResult,
  MemberRow,
};
export type MantraOverview = Overview<AdminPersonRow>;

// Cache for API base URL
let apiBaseUrlCache: string | null = null;
let apiBaseUrlPromise: Promise<string> | null = null;

const loadApiBaseUrl = async (): Promise<string> => {
  if (apiBaseUrlCache) {
    return apiBaseUrlCache;
  }

  if (apiBaseUrlPromise) {
    return apiBaseUrlPromise;
  }

  apiBaseUrlPromise = (async () => {
    try {
      // Try to get from window first (injected by pages)
      if (typeof window !== "undefined" && (window as any).__API_BASE_URL__) {
        const url = (window as any).__API_BASE_URL__;
        if (url) {
          apiBaseUrlCache = url;
          return url;
        }
      }

      // Try environment variable
      const envUrl = import.meta.env.PUBLIC_API_BASE_URL || "";
      if (envUrl) {
        apiBaseUrlCache = envUrl;
        return envUrl;
      }

      // Fallback: fetch from config endpoint
      if (typeof window !== "undefined") {
        const response = await fetch("/api/config.json");
        if (response.ok) {
          const config = await response.json();
          if (config.baseUrl) {
            apiBaseUrlCache = config.baseUrl;
            return config.baseUrl;
          }
        }
      }

      return "";
    } catch (error) {
      console.error("Error loading API base URL:", error);
      return "";
    } finally {
      apiBaseUrlPromise = null;
    }
  })();

  return apiBaseUrlPromise;
};

const getApiUrl = async (endpoint: string): Promise<string> => {
  const baseUrl = await loadApiBaseUrl();

  if (!baseUrl) {
    return "";
  }

  // Normalize base URL (remove trailing slash) and endpoint (ensure leading slash)
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const normalizedEndpoint = endpoint.startsWith("/")
    ? endpoint
    : `/${endpoint}`;

  // Combine: baseUrl + endpoint
  // e.g., https://xxx.lambda-url...on.aws + /api/admin/auth/login
  return `${normalizedBase}${normalizedEndpoint}`;
};

/**
 * Writes the access token to a cookie, so that the server middleware can read it.
 *
 * Security: Cookie uses SameSite=Strict, Secure flag (HTTPS only), and 1-hour expiration
 * Note: HttpOnly cannot be set via JavaScript - consider server-side token handling for production
 */
const setTokenCookie = (token: string): void => {
  // Cognito access tokens expire in 1 hour by default, so match that
  const expires = new Date(Date.now() + 60 * 60 * 1000);
  const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
  // Use SameSite=Strict for admin routes to prevent CSRF
  // Path restricted to /admin to limit cookie scope
  document.cookie = `cognito_access_token=${token}; expires=${expires.toUTCString()}; path=/admin; SameSite=Strict${secureFlag}`;
};

/**
 * Gets the access token from Amplify session
 * Also sets a cookie for server-side middleware to read
 */
export const getAuthToken = async (): Promise<string | null> => {
  if (typeof window === "undefined") return null;

  try {
    ensureAmplifyConfigured();
    const session = await fetchAuthSession();
    const token = session.tokens?.accessToken.toString();
    if (!token) return null;

    setTokenCookie(token);
    return token;
  } catch (error) {
    console.error("Error getting auth token:", error);
    return null;
  }
};

/**
 * Removes auth tokens (called on logout)
 * Must match the same path and security attributes used when setting the cookie
 */
const removeAuthToken = (): void => {
  if (typeof window === "undefined") return;
  const isSecure = window.location.protocol === "https:";
  const secureFlag = isSecure ? "; Secure" : "";
  // Remove cookie with matching attributes (path, SameSite, Secure)
  document.cookie = `cognito_access_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/admin; SameSite=Strict${secureFlag}`;
};

/**
 * Ensures the access token is valid
 * Amplify automatically handles token refresh, so we just need to get the current session
 * @returns Valid access token or null if not authenticated
 */
const ensureValidToken = async (): Promise<string | null> => {
  try {
    ensureAmplifyConfigured();
    // Amplify automatically refreshes tokens, so we just fetch the current session
    return await getAuthToken();
  } catch (error) {
    console.error("Error ensuring valid token:", error);
    return null;
  }
};

interface ApiResponse<T> {
  data?: T;
  error?: string;
}

const apiRequest = async <T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> => {
  try {
    const url = await getApiUrl(endpoint);

    // Check if URL is empty
    if (!url) {
      if (shouldShowDebugLogs()) {
        console.error(`API URL not configured for endpoint: ${endpoint}`);
      }
      return {
        error: `API URL not configured for ${endpoint}. Please check your deployment and ensure Lambda function URLs are available.`,
      };
    }

    if (shouldShowDebugLogs()) {
      console.log(`Making API request to: ${url}`);
    }

    // Ensure we have a valid token before making the request
    // Amplify automatically handles token refresh
    const token = await ensureValidToken();

    if (!token) {
      return {
        error: "Authentication required. Please log in again.",
      };
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    // Check if response is JSON
    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      if (shouldShowDebugLogs()) {
        const text = await response.text();
        console.error("Non-JSON response received. URL:", url);
        console.error("Response preview:", text.substring(0, 200));
        console.error(
          "This usually means the API URL is pointing to the wrong endpoint (e.g., Astro page instead of Lambda function)",
        );
      }
      return {
        error: `Server returned HTML instead of JSON (${response.status}). The API URL may be incorrect. Check browser console for details.`,
      };
    }

    // Handle 401 Unauthorized - token might be expired
    // Amplify should handle refresh automatically, but if we get 401, try once more
    if (response.status === 401) {
      // Try getting a fresh token (Amplify may have refreshed it)
      const refreshedToken = await ensureValidToken();
      if (refreshedToken) {
        // Retry the request with the refreshed token
        const retryResponse = await fetch(url, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${refreshedToken}`,
            ...options.headers,
          },
        });

        if (!retryResponse.ok) {
          const errorData = await retryResponse
            .json()
            .catch(() => ({ error: "Unknown error" }));
          // If still 401 after refresh, authentication failed
          if (retryResponse.status === 401) {
            removeAuthToken();
            return { error: "Authentication failed. Please log in again." };
          }
          return { error: errorData.error || `HTTP ${retryResponse.status}` };
        }

        // Success after refresh - return the successful response
        const data = await retryResponse.json();
        return { data };
      } else {
        // No token available - clear and return error
        removeAuthToken();
        return { error: "Session expired. Please log in again." };
      }
    }

    if (!response.ok) {
      const errorData = await response
        .json()
        .catch(() => ({ error: "Unknown error" }));
      return { error: errorData.error || `HTTP ${response.status}` };
    }

    const data = await response.json();
    return { data };
  } catch (error: any) {
    console.error("API request error:", error);
    return { error: error.message || "Network error" };
  }
};

/**
 * What the login page must do next.
 * done:         the user is signed in
 * new-password: the user must replace the initial password of the invitation
 * code:         ask for the code of the authenticator app
 * setup:        show the key for the authenticator app, then ask for its code
 */
export type LoginStep =
  | { step: "done" }
  | { step: "new-password" }
  | { step: "code" }
  | { step: "setup"; uri: string; secret: string };

/** expired: the user must start again with the password. */
export type LoginResult = LoginStep | { error: string; expired?: boolean };

const nextLoginStep = ({
  isSignedIn,
  nextStep,
}: SignInOutput): LoginStep | { error: string } => {
  if (isSignedIn) return { step: "done" };

  switch (nextStep.signInStep) {
    case "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED":
      return { step: "new-password" };
    case "CONFIRM_SIGN_IN_WITH_TOTP_CODE":
      return { step: "code" };
    case "CONTINUE_SIGN_IN_WITH_TOTP_SETUP": {
      const { sharedSecret, getSetupUri } = nextStep.totpSetupDetails;
      return {
        step: "setup",
        uri: getSetupUri("GCDR Dashboard").toString(),
        secret: sharedSecret,
      };
    }
    default:
      return {
        error:
          "Sign-in requires additional steps. Please contact administrator.",
      };
  }
};

const LOGIN_EXPIRED = "The login took too long. Please log in again.";

/** The password policy of the user pool (sst.config.ts) */
export const PASSWORD_RULES =
  "The password needs 8 or more characters, with a small letter, a capital letter, a number and a symbol.";

// Auth API
export const authApi = {
  login: async (email: string, password: string): Promise<LoginResult> => {
    try {
      ensureAmplifyConfigured();

      // Use Amplify signIn - email is used as username
      return nextLoginStep(await signIn({ username: email, password }));
    } catch (error: any) {
      console.error("Amplify authentication error:", error);

      // Cognito uses the same error name as for a wrong password
      if (/temporary password has expired/i.test(error.message)) {
        return {
          error:
            "Your initial password is expired. Ask the person who invited you to send the invitation again.",
        };
      }
      // The same text for a wrong email and a wrong password, so that a
      // stranger cannot find out which emails have an account.
      if (
        error.name === "NotAuthorizedException" ||
        error.name === "UserNotFoundException"
      ) {
        return { error: "Incorrect email or password" };
      }
      if (error.name === "UserNotConfirmedException") {
        return { error: "User account is not confirmed" };
      }
      return { error: error.message || "Authentication failed" };
    }
  },

  /** Replaces the initial password of an invitation. */
  setNewPassword: async (password: string): Promise<LoginResult> => {
    try {
      return nextLoginStep(
        await confirmSignIn({ challengeResponse: password }),
      );
    } catch (error: any) {
      console.error("New password error:", error);

      if (error.name === "InvalidPasswordException") {
        return { error: PASSWORD_RULES };
      }
      if (
        error.name === "NotAuthorizedException" ||
        error.name === "SignInException"
      ) {
        return { error: LOGIN_EXPIRED, expired: true };
      }
      return { error: error.message || "Authentication failed" };
    }
  },

  /** Sends the 6-digit code of the authenticator app, also after a setup. */
  confirmCode: async (code: string): Promise<LoginResult> => {
    try {
      return nextLoginStep(await confirmSignIn({ challengeResponse: code }));
    } catch (error: any) {
      console.error("Code error:", error);

      if (
        error.name === "CodeMismatchException" ||
        error.name === "EnableSoftwareTokenMFAException" ||
        error.name === "ExpiredCodeException"
      ) {
        return {
          error: "This code is not correct. Wait for a new code and try again.",
        };
      }
      if (
        error.name === "NotAuthorizedException" ||
        error.name === "SignInException"
      ) {
        return { error: LOGIN_EXPIRED, expired: true };
      }
      return { error: error.message || "Authentication failed" };
    }
  },

  logout: async () => {
    try {
      ensureAmplifyConfigured();

      // Global sign out - revokes tokens on ALL devices and invalidates refresh tokens
      // This ensures that if a token was compromised, it becomes invalid everywhere
      await signOut({ global: true });
    } catch (error) {
      console.error("Logout error:", error);
      // Even if global signOut fails, still try local cleanup
    } finally {
      // Always clear local tokens/cookies
      removeAuthToken();
    }
  },

  /**
   * Reads the stored session and, for an admin, prepares the cookie that the
   * dashboard page needs. Uses the network only when the token must be renewed.
   * For the user interface only. The server makes the real check.
   */
  openAdminSession: async (): Promise<"admin" | "not-admin" | "none"> => {
    try {
      ensureAmplifyConfigured();
      const { tokens } = await fetchAuthSession();
      if (!tokens) return "none";
      if (!isAdminClaims(tokens.accessToken.payload)) return "not-admin";

      setTokenCookie(tokens.accessToken.toString());
      return "admin";
    } catch (error) {
      if (shouldShowDebugLogs()) {
        console.error("openAdminSession:", error);
      }
      return "none";
    }
  },
};

// Blog API
export interface BlogPost {
  id: string;
  // No value: an English post from before the Chinese site
  locale?: "en" | "zh";
  title: string;
  subtitle?: string;
  author: string;
  date: string;
  category: string;
  excerpt: string;
  image?: string;
  featured: boolean;
  pinned: boolean;
  tags: string[];
  publish: boolean;
  seo?: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
  s3Key?: string;
  content?: string;
  createdAt: string;
  updatedAt: string;
}

/** A post in the list: only the fields that the API sends (LIST_FIELDS). */
export type ListedBlog = Pick<
  BlogPost,
  | "id"
  | "locale"
  | "title"
  | "author"
  | "date"
  | "category"
  | "excerpt"
  | "pinned"
  | "tags"
  | "publish"
>;

export const blogApi = {
  list: async (): Promise<ApiResponse<{ blogs: ListedBlog[] }>> => {
    return apiRequest<{ blogs: ListedBlog[] }>("/api/admin/blogs", {
      method: "GET",
    });
  },

  get: async (id: string): Promise<ApiResponse<BlogPost>> => {
    return apiRequest<BlogPost>(`/api/admin/blogs/${id}`, {
      method: "GET",
    });
  },

  create: async (
    blog: Partial<BlogPost> & { content: string },
  ): Promise<ApiResponse<BlogPost>> => {
    return apiRequest<BlogPost>("/api/admin/blogs", {
      method: "POST",
      body: JSON.stringify(blog),
    });
  },

  update: async (
    id: string,
    blog: Partial<BlogPost> & { content?: string },
  ): Promise<ApiResponse<BlogPost>> => {
    return apiRequest<BlogPost>(`/api/admin/blogs/${id}`, {
      method: "PUT",
      body: JSON.stringify(blog),
    });
  },

  delete: async (id: string): Promise<ApiResponse<{ message: string }>> => {
    return apiRequest<{ message: string }>(`/api/admin/blogs/${id}`, {
      method: "DELETE",
    });
  },
};

// The people who can use the dashboard
export const adminUserApi = {
  list: () => apiRequest<{ admins: AdminRow[] }>("/api/admin/admins"),

  invite: (email: string) =>
    apiRequest<AdminRow>("/api/admin/admins", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resend: (id: string) =>
    apiRequest<AdminRow>(`/api/admin/admins/${id}`, { method: "PUT" }),

  /** Selects who gets the emails about waiting members. No id: nobody. */
  selectReviewer: (id?: string) =>
    apiRequest<{ message: string }>("/api/admin/admins/reviewer", {
      method: "PUT",
      body: JSON.stringify({ id }),
    }),

  /** Also cancels an invitation. */
  remove: (id: string) =>
    apiRequest<{ message: string }>(`/api/admin/admins/${id}`, {
      method: "DELETE",
    }),
};

// Members of both sites
export const memberApi = {
  list: () => apiRequest<{ members: MemberRow[] }>("/api/admin/members"),

  activity: (id?: string) =>
    apiRequest<{ activity: ActivityRow[] }>(
      `/api/admin/members/activity${id ? `?member=${encodeURIComponent(id)}` : ""}`,
    ),

  add: (member: { email: string; name: string }) =>
    apiRequest<MemberRow>("/api/admin/members", {
      method: "POST",
      body: JSON.stringify(member),
    }),

  change: (id: string, changes: Partial<Pick<MemberRow, "status" | "name">>) =>
    apiRequest<ChangedMember>(`/api/admin/members/${id}`, {
      method: "PUT",
      body: JSON.stringify(changes),
    }),

  delete: (id: string) =>
    apiRequest<{ message: string }>(`/api/admin/members/${id}`, {
      method: "DELETE",
    }),

  import: (input: ImportInput) =>
    apiRequest<ImportResult>("/api/admin/members/import", {
      method: "POST",
      body: JSON.stringify(input),
    }),
};

// The people of 大悲咒共修 and their numbers
export const mantraApi = {
  list: () => apiRequest<MantraOverview>("/api/admin/mantra"),

  history: (id?: string) =>
    apiRequest<{ history: HistoryRow[] }>(
      `/api/admin/mantra/history${id ? `?person=${encodeURIComponent(id)}` : ""}`,
    ),

  add: (name: string) =>
    apiRequest<AdminPersonRow>("/api/admin/mantra", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),

  change: (
    id: string,
    changes:
      | { total: number; oldTotal: number; reason: string }
      | { auto: { daily: number; until?: string } | null; reason: string }
      | { hidden: boolean }
      | { memberId: string },
  ) =>
    apiRequest<AdminPersonRow>(`/api/admin/mantra/${id}`, {
      method: "PUT",
      body: JSON.stringify(changes),
    }),
};

// Media API
export interface MediaAsset {
  id: string;
  filename: string;
  s3Key: string;
  url: string;
  type: "image" | "video";
  size: number;
  uploadedAt: string;
}

export const mediaApi = {
  list: async (): Promise<ApiResponse<{ media: MediaAsset[] }>> => {
    return apiRequest<{ media: MediaAsset[] }>("/api/admin/media", {
      method: "GET",
    });
  },

  upload: async (
    filename: string,
    size: number,
  ): Promise<
    ApiResponse<{ uploadUrl: string; contentType: string; media: MediaAsset }>
  > => {
    return apiRequest<{
      uploadUrl: string;
      contentType: string;
      media: MediaAsset;
    }>("/api/admin/media", {
      method: "POST",
      body: JSON.stringify({ filename, size }),
    });
  },

  delete: async (id: string): Promise<ApiResponse<{ message: string }>> => {
    return apiRequest<{ message: string }>(`/api/admin/media/${id}`, {
      method: "DELETE",
    });
  },
};

// Types are already exported as interfaces above
