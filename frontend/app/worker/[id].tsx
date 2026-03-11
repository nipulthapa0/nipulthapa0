import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { heroImageBase64 } from "../../src/data/images";
import { getReviews, getWorker } from "../../src/services/api";
import type { Review, Worker } from "../../src/types";

export default function WorkerDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [worker, setWorker] = useState<Worker | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setLoading(true);
      try {
        const [workerData, reviewData] = await Promise.all([getWorker(id), getReviews(id)]);
        setWorker(workerData);
        setReviews(reviewData);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeCenter}>
        <ActivityIndicator size="large" color="#0F172A" />
      </SafeAreaView>
    );
  }

  if (!worker) {
    return (
      <SafeAreaView style={styles.safeCenter}>
        <Text style={styles.empty}>Worker not found.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.inlineBackWrap}>
          <Pressable
            testID="inline-back-worker"
            style={styles.inlineBackBtn}
            onPress={() => router.back()}
          >
            <MaterialCommunityIcons name="chevron-left" size={18} color="#0F172A" />
            <Text style={styles.inlineBackText}>Back</Text>
          </Pressable>
        </View>

        <Image source={{ uri: heroImageBase64 }} style={styles.cover} />
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.name}>{worker.name}</Text>
            {worker.verified && (
              <View style={styles.badge}>
                <MaterialCommunityIcons name="shield-check" size={16} color="#1D4ED8" />
                <Text style={styles.badgeText}>Verified</Text>
              </View>
            )}
          </View>

          <Text style={styles.meta}>{worker.category.toUpperCase()} • {worker.city}</Text>
          <View style={styles.ratingRow}>
            <MaterialCommunityIcons name="star" size={15} color="#EAB308" />
            <Text style={styles.meta}>{worker.rating} ({worker.reviews_count} reviews)</Text>
          </View>
          <Text style={styles.meta}>{worker.completed_jobs} completed jobs • {worker.experience_years} years exp</Text>
          <Text style={styles.bio}>{worker.bio}</Text>
          <Text style={styles.rate}>₹{worker.hourly_rate}/hour</Text>

          <Pressable
            testID="open-request-form"
            style={styles.bookBtn}
            onPress={() => router.push(`/request/${worker.id}` as never)}
          >
            <Text style={styles.bookText}>Request This Worker</Text>
          </Pressable>
        </View>

        <View style={styles.reviewWrap}>
          <Text style={styles.reviewTitle}>Ratings & Reviews</Text>
          {reviews.length === 0 ? (
            <Text style={styles.reviewText}>No reviews yet.</Text>
          ) : (
            reviews.map((review) => (
              <View key={review.id} style={styles.reviewCard}>
                <Text style={styles.reviewName}>{review.reviewer_name}</Text>
                <View style={styles.ratingRow}>
                  <MaterialCommunityIcons name="star" size={14} color="#EAB308" />
                  <Text style={styles.reviewText}>{review.rating} • {review.comment}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <Pressable
          testID="detail-call"
          style={[styles.bottomBtn, styles.darkBtn]}
          onPress={() => Linking.openURL(`tel:${worker.phone}`)}
        >
          <Text style={styles.darkBtnText}>Call Now</Text>
        </Pressable>
        <Pressable
          testID="detail-message"
          style={[styles.bottomBtn, styles.orangeBtn]}
          onPress={() => router.push(`/chat/${worker.id}` as never)}
        >
          <Text style={styles.darkBtnText}>Message</Text>
        </Pressable>
        <Pressable
          testID="detail-whatsapp"
          style={[styles.bottomBtn, styles.lightBtn]}
          onPress={() => Linking.openURL(`https://wa.me/${worker.whatsapp}`)}
        >
          <Text style={styles.lightBtnText}>WhatsApp</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8FAFC" },
  safeCenter: { flex: 1, backgroundColor: "#F8FAFC", alignItems: "center", justifyContent: "center" },
  empty: { color: "#475569", fontSize: 16, fontWeight: "600" },
  content: { paddingBottom: 130 },
  inlineBackWrap: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8 },
  inlineBackBtn: {
    alignSelf: "flex-start",
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  inlineBackText: { color: "#0F172A", fontSize: 14, fontWeight: "700" },
  cover: { width: "100%", height: 220 },
  card: {
    marginTop: -26,
    marginHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 24, color: "#020617", fontWeight: "800", flex: 1, paddingRight: 8 },
  badge: {
    backgroundColor: "#DBEAFE",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  badgeText: { color: "#1E3A8A", fontWeight: "700", fontSize: 12 },
  meta: { color: "#334155", fontSize: 14, fontWeight: "500" },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  bio: { color: "#0F172A", fontSize: 15, lineHeight: 22, marginTop: 4 },
  rate: { color: "#EA580C", fontSize: 16, fontWeight: "800" },
  bookBtn: {
    marginTop: 8,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  bookText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  reviewWrap: { marginTop: 14, marginHorizontal: 16, gap: 10 },
  reviewTitle: { fontSize: 21, fontWeight: "800", color: "#020617" },
  reviewCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 12,
    gap: 4,
  },
  reviewName: { color: "#020617", fontSize: 15, fontWeight: "700" },
  reviewText: { color: "#334155", fontSize: 14, fontWeight: "500" },
  bottomBar: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    padding: 8,
    gap: 8,
  },
  bottomBtn: { flex: 1, minHeight: 44, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  darkBtn: { backgroundColor: "#0F172A" },
  orangeBtn: { backgroundColor: "#F97316" },
  lightBtn: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#CBD5E1" },
  darkBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 },
  lightBtnText: { color: "#0F172A", fontWeight: "800", fontSize: 12 },
});
