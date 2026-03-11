import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { getWorkers } from "../../src/services/api";
import type { Worker } from "../../src/types";

export default function TrustedScreen() {
  const router = useRouter();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await getWorkers({ verified_only: true });
        setWorkers(data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Top Trusted Professionals</Text>
        <Text style={styles.subtitle}>Verified workers with strong ratings and completed jobs.</Text>

        {loading ? (
          <ActivityIndicator size="large" color="#0F172A" style={styles.loader} />
        ) : (
          workers.map((worker) => (
            <Pressable
              key={worker.id}
              testID={`trusted-${worker.id}`}
              style={styles.card}
              onPress={() => router.push(`/worker/${worker.id}` as never)}
            >
              <View style={styles.header}>
                <Text style={styles.name}>{worker.name}</Text>
                <View style={styles.badge}>
                  <MaterialCommunityIcons name="shield-check" color="#1D4ED8" size={16} />
                  <Text style={styles.badgeText}>Trusted</Text>
                </View>
              </View>
              <Text style={styles.meta}>{worker.category.toUpperCase()} • {worker.city}</Text>
              <View style={styles.metaRow}>
                <MaterialCommunityIcons name="star" size={14} color="#EAB308" />
                <Text style={styles.meta}>{worker.rating} from {worker.reviews_count} reviews</Text>
              </View>
              <Text style={styles.meta}>{worker.completed_jobs} completed jobs</Text>
            </Pressable>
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
  subtitle: { fontSize: 15, color: "#334155", fontWeight: "500", marginBottom: 6 },
  loader: { marginTop: 20 },
  card: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 18,
    padding: 14,
    gap: 6,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 19, fontWeight: "800", color: "#020617", flex: 1 },
  badge: {
    backgroundColor: "#DBEAFE",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  badgeText: { fontSize: 12, fontWeight: "700", color: "#1E3A8A" },
  meta: { fontSize: 14, fontWeight: "500", color: "#334155" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
});
