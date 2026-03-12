import AsyncStorage from "@react-native-async-storage/async-storage";

import type { CustomerAuthSession } from "../types";

const STORAGE_KEY = "trusted_workers_customer_session";

export async function saveCustomerSession(session: CustomerAuthSession) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export async function getCustomerSession() {
  const value = await AsyncStorage.getItem(STORAGE_KEY);
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as CustomerAuthSession;
  } catch {
    return null;
  }
}

export async function clearCustomerSession() {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
