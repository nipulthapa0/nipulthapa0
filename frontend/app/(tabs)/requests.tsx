import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { getCustomerSession } from "../../src/auth/session";
import { getJobRequests, getMyJobRequests } from "../../src/services/api";
import type { CustomerAuthSession, JobRequest } from "../../src/types";

export default function RequestsScreen() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState<JobRequest[]>([]);
  const [session, setSession] = useState<CustomerAuthSession | null>(null);

  useEffect(() => {
    const loadSession = async () => {
      const value = await getCustomerSession();
      setSession(value);
      if (value) {
        setLoading(true);
        try {
          const data = await getMyJobRequests(value.token);
          setRequests(data);
        } finally {
          setLoading(false);
        }
      }
    };
    loadSession();
  }, []);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = session ? await getMyJobRequests(session.token) : await getJobRequests(phone.trim());
      setRequests(data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Track Your Job Requests</Text>
        <Text style={styles.subtitle}>
          {session
            ? `Logged in as ${session.customer.name}. Fetching your account requests.`
            : "Enter your phone number used during booking or login from Home for account tracking."}
        </Text>

        {!session && (
          <TextInput
            testID="request-phone"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="Phone number"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
        )}

        <Pressable
          testID="fetch-requests"
          style={styles.button}
          onPress={fetchRequests}
          disabled={!session && !phone.trim()}
        >
          <Text style={styles.buttonText}>Fetch Requests</Text>
        </Pressable>

        {loading && <ActivityIndicator size="large" color="#0F172A" style={styles.loader} />}

        {!loading && requests.length === 0 ? (
          <Text style={styles.empty}>No requests found yet.</Text>
        ) : (
          requests.map((item) => (
            <View key={item.id} style={styles.card}>
              <Text style={styles.cardTitle}>{item.city}</Text>
              <Text style={styles.cardMeta}>{item.job_details}</Text>
              <Text style={styles.cardMeta}>Preferred: {item.preferred_date}</Text>
              <Text style={styles.cardMeta}>Budget: {item.budget}</Text>
              <Text style={styles.status}>Status: {item.status.toUpperCase()}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 120, gap: 14 },
  title: { fontSize: 30, fontWeight: "800", color: "#020617" },
  subtitle: { fontSize: 15, color: "#334155", fontWeight: "500" },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 12,
    color: "#0F172A",
  },
  button: {
    minHeight: 46,
    borderRadius: 23,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  loader: { marginTop: 10 },
  empty: { color: "#64748B", fontSize: 14, fontWeight: "600", marginTop: 8 },
  card: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  cardTitle: { fontSize: 17, fontWeight: "800", color: "#020617" },
  cardMeta: { fontSize: 14, color: "#334155", fontWeight: "500" },
  status: { marginTop: 6, fontSize: 13, color: "#1E3A8A", fontWeight: "800" },
});
