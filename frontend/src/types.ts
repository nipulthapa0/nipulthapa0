export type Category = {
  id: string;
  label: string;
};

export type Worker = {
  id: string;
  name: string;
  category: string;
  city: string;
  latitude: number;
  longitude: number;
  verified: boolean;
  rating: number;
  reviews_count: number;
  completed_jobs: number;
  phone: string;
  whatsapp: string;
  experience_years: number;
  hourly_rate: number;
  bio: string;
  distance_km?: number;
};

export type Review = {
  id: string;
  worker_id: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: string;
};

export type JobRequest = {
  id: string;
  worker_id: string;
  customer_name: string;
  phone: string;
  city: string;
  address: string;
  job_details: string;
  preferred_date: string;
  budget: string;
  status: "pending" | "accepted" | "completed";
  created_at: string;
};

export type ChatMessage = {
  id: string;
  worker_id: string;
  sender_name: string;
  sender_type: "customer" | "worker";
  message: string;
  created_at: string;
};
