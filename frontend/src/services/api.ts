import Constants from "expo-constants";

import type {
  Category,
  Customer,
  CustomerAuthSession,
  EmployeeSignupPayload,
  ChatMessage,
  JobRequest,
  OtpRequestResponse,
  Review,
  Worker,
} from "../types";

const configUrl =
  (Constants.expoConfig?.extra?.EXPO_BACKEND_URL as string | undefined) ||
  (Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL as string | undefined) ||
  process.env.EXPO_BACKEND_URL ||
  process.env.EXPO_PUBLIC_BACKEND_URL ||
  "";

const API_BASE = `${configUrl.replace(/\/$/, "")}/api`;

function authHeaders(token?: string) {
  if (!token) {
    return {} as Record<string, string>;
  }
  return { Authorization: `Bearer ${token}` } as Record<string, string>;
}

async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const mergedHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options?.headers as Record<string, string> | undefined) || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: mergedHeaders,
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

export async function getCategories(): Promise<Category[]> {
  return apiRequest<Category[]>("/categories");
}

export async function getWorkers(params: {
  category?: string;
  city?: string;
  search?: string;
  lat?: number;
  lng?: number;
  radius_km?: number;
  verified_only?: boolean;
}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      query.set(key, String(value));
    }
  });
  return apiRequest<Worker[]>(`/workers?${query.toString()}`);
}

export async function getWorker(workerId: string): Promise<Worker> {
  return apiRequest<Worker>(`/workers/${workerId}`);
}

export async function getReviews(workerId: string): Promise<Review[]> {
  return apiRequest<Review[]>(`/workers/${workerId}/reviews`);
}

export async function postJobRequest(payload: {
  worker_id: string;
  customer_name: string;
  phone: string;
  city: string;
  address: string;
  job_details: string;
  preferred_date: string;
  budget: string;
}, token?: string) {
  return apiRequest<JobRequest>("/job-requests", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function getJobRequests(phone: string) {
  const query = new URLSearchParams();
  if (phone) {
    query.set("phone", phone);
  }
  return apiRequest<JobRequest[]>(`/job-requests?${query.toString()}`);
}

export async function getMyJobRequests(token: string) {
  return apiRequest<JobRequest[]>("/job-requests", {
    headers: authHeaders(token),
  });
}

export async function getChatMessages(workerId: string) {
  return apiRequest<ChatMessage[]>(`/workers/${workerId}/chat`);
}

export async function postChatMessage(
  workerId: string,
  payload: { sender_name: string; sender_type: "customer" | "worker"; message: string },
) {
  return apiRequest<ChatMessage>(`/workers/${workerId}/chat`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function registerCustomer(payload: {
  name: string;
  email: string;
  phone: string;
  password: string;
}) {
  return apiRequest<CustomerAuthSession>("/auth/customer/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function loginCustomerPassword(payload: { identifier: string; password: string }) {
  return apiRequest<CustomerAuthSession>("/auth/customer/login/password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function requestCustomerOtp(phone: string) {
  return apiRequest<OtpRequestResponse>("/auth/customer/request-otp", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
}

export async function verifyCustomerOtp(payload: { phone: string; otp: string }) {
  return apiRequest<CustomerAuthSession>("/auth/customer/verify-otp", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getCustomerMe(token: string) {
  return apiRequest<Customer>("/auth/customer/me", {
    headers: authHeaders(token),
  });
}

export async function signupEmployee(payload: EmployeeSignupPayload) {
  return apiRequest("/employee-signup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function addFavorite(workerId: string, token: string) {
  return apiRequest<{ message: string }>(`/favorites/${workerId}`, {
    method: "POST",
    headers: authHeaders(token),
  });
}

export async function removeFavorite(workerId: string, token: string) {
  return apiRequest<{ message: string }>(`/favorites/${workerId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
}

export async function getFavorites(token: string) {
  return apiRequest<Worker[]>("/favorites", {
    headers: authHeaders(token),
  });
}
