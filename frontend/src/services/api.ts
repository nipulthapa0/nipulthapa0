import Constants from "expo-constants";

import type {
  Category,
  ChatMessage,
  JobRequest,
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

async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
    ...options,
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
}) {
  return apiRequest<JobRequest>("/job-requests", {
    method: "POST",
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
