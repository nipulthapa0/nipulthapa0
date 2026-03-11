import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { categoryMeta } from "../../src/data/images";
import { portraitSlides, workerPortraits } from "../../src/data/portraits";
import { getCategories, getWorkers } from "../../src/services/api";
import type { Category, Worker } from "../../src/types";

const CONTAIN_IMAGE_KEYS = new Set([
  "electrician",
  "plumber",
  "illustration_electrician",
  "illustration_plumber",
]);

export default function HomeScreen() {
  const router = useRouter();
  const sliderRef = useRef<ScrollView>(null);
  const { width } = useWindowDimensions();
  const heroWidth = width - 32;

  const [categories, setCategories] = useState<Category[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [city, setCity] = useState("Bengaluru");
  const [search, setSearch] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);

  const fetchWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, workerList] = await Promise.all([
        getCategories(),
        getWorkers({
          category: selectedCategory,
          city,
          search,
          lat: coords?.lat,
          lng: coords?.lng,
          radius_km: 25,
        }),
      ]);
      setCategories([{ id: "all", label: "All" }, ...cats]);
      setWorkers(workerList);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, city, search, coords?.lat, coords?.lng]);

  useEffect(() => {
    fetchWorkers();
  }, [fetchWorkers]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => {
        const next = (prev + 1) % portraitSlides.length;
        sliderRef.current?.scrollTo({ x: heroWidth * next, animated: true });
        return next;
      });
    }, 3200);

    return () => clearInterval(interval);
  }, [heroWidth]);

  const onHeroScrollEnd = (event: any) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / heroWidth);
    setCurrentSlide(index);
  };

  const useGps = async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      return;
    }
    const position = await Location.getCurrentPositionAsync({});
    setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(500)} style={styles.hero}>
          <ScrollView
            ref={sliderRef}
            horizontal
            pagingEnabled
            onMomentumScrollEnd={onHeroScrollEnd}
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
          >
            {portraitSlides.map((slide, slideIndex) => (
              <View key={`slide-${slideIndex}`} style={[styles.heroSlide, { width: heroWidth }]}>
                <View style={styles.collageGrid}>
                  {slide.map((key, index) => (
                    <View key={`${key}-${index}`} style={styles.collageCell}>
                      <Image
                        source={{ uri: workerPortraits[key] }}
                        style={
                          CONTAIN_IMAGE_KEYS.has(key)
                            ? styles.collageImageContain
                            : styles.collageImageCover
                        }
                      />
                    </View>
                  ))}
                </View>
                <View style={styles.heroOverlay}>
                  <Text style={styles.heroTitle}>Find trusted workers in {city}</Text>
                  <Text style={styles.heroSubtitle}>Real workers. Fast booking. Verified trust signals.</Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.heroDots}>
            {portraitSlides.map((_, index) => (
              <View
                key={`dot-${index}`}
                style={[styles.heroDot, index === currentSlide && styles.heroDotActive]}
              />
            ))}
          </View>
        </Animated.View>

        <View style={styles.searchRow}>
          <TextInput
            testID="search-workers"
            value={search}
            onChangeText={setSearch}
            placeholder="Search worker name"
            placeholderTextColor="#94A3B8"
            style={[styles.input, styles.inputLarge]}
          />
          <TextInput
            testID="city-filter"
            value={city}
            onChangeText={setCity}
            placeholder="City"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
        </View>

        <Pressable testID="use-gps" style={styles.gpsButton} onPress={useGps}>
          <MaterialCommunityIcons name="crosshairs-gps" size={18} color="#0F172A" />
          <Text style={styles.gpsText}>Use GPS nearby filter</Text>
        </Pressable>

        <View style={styles.categoryGrid}>
          {categories.map((item) => {
            const meta = categoryMeta[item.id] || { color: "#0F172A", icon: "tools" };
            return (
              <Pressable
                key={item.id}
                testID={`category-${item.id}`}
                style={[
                  styles.categoryCard,
                  { backgroundColor: item.id === selectedCategory ? meta.color : "#FFFFFF" },
                ]}
                onPress={() => setSelectedCategory(item.id)}
              >
                <MaterialCommunityIcons
                  name={meta.icon as never}
                  size={24}
                  color={item.id === selectedCategory ? "#FFFFFF" : "#0F172A"}
                />
                <Text
                  style={[
                    styles.categoryText,
                    { color: item.id === selectedCategory ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#0F172A" style={styles.loader} />
        ) : (
          workers.map((worker, index) => (
            <Animated.View
              entering={FadeInDown.delay(index * 80).duration(450)}
              key={worker.id}
              style={styles.workerCard}
            >
              <Pressable
                testID={`worker-${worker.id}`}
                onPress={() => router.push(`/worker/${worker.id}` as never)}
              >
                <View style={styles.workerTop}>
                  <Text style={styles.workerName}>{worker.name}</Text>
                  {worker.verified && (
                    <View style={styles.badge}>
                      <MaterialCommunityIcons name="shield-check" color="#2563EB" size={16} />
                      <Text style={styles.badgeText}>Verified</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.workerMeta}>
                  {worker.category.toUpperCase()} • {worker.completed_jobs} jobs
                </Text>
                <View style={styles.metaRow}>
                  <MaterialCommunityIcons name="star" size={14} color="#EAB308" />
                  <Text style={styles.workerMeta}>{worker.rating} ({worker.reviews_count})</Text>
                  <MaterialCommunityIcons name="map-marker" size={14} color="#0F172A" />
                  <Text style={styles.workerMeta}>{worker.city}</Text>
                </View>
                <Text style={styles.workerMeta}>₹{worker.hourly_rate}/hr</Text>

                <View style={styles.actionRow}>
                  <Pressable
                    testID={`call-${worker.id}`}
                    style={[styles.actionBtn, styles.darkBtn]}
                    onPress={() => Linking.openURL(`tel:${worker.phone}`)}
                  >
                    <Text style={styles.darkBtnText}>Call</Text>
                  </Pressable>
                  <Pressable
                    testID={`chat-${worker.id}`}
                    style={[styles.actionBtn, styles.lightBtn]}
                    onPress={() => router.push(`/chat/${worker.id}` as never)}
                  >
                    <Text style={styles.lightBtnText}>Chat</Text>
                  </Pressable>
                  <Pressable
                    testID={`book-${worker.id}`}
                    style={[styles.actionBtn, styles.orangeBtn]}
                    onPress={() => router.push(`/request/${worker.id}` as never)}
                  >
                    <Text style={styles.darkBtnText}>Book</Text>
                  </Pressable>
                </View>
              </Pressable>
            </Animated.View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 120, gap: 16 },
  hero: { borderRadius: 18, overflow: "hidden", position: "relative" },
  heroSlide: { height: 190, position: "relative" },
  collageGrid: { flex: 1, flexDirection: "row", flexWrap: "wrap" },
  collageCell: { width: "50%", height: "50%", backgroundColor: "#E2E8F0" },
  collageImageCover: { width: "100%", height: "100%", resizeMode: "cover" },
  collageImageContain: {
    width: "100%",
    height: "100%",
    resizeMode: "contain",
    backgroundColor: "#F8FAFC",
    padding: 4,
  },
  heroOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: "rgba(2, 6, 23, 0.58)",
    gap: 4,
  },
  heroTitle: { color: "white", fontSize: 26, fontWeight: "800" },
  heroSubtitle: { color: "#E2E8F0", fontSize: 14, fontWeight: "500" },
  heroDots: {
    position: "absolute",
    top: 10,
    right: 10,
    flexDirection: "row",
    gap: 6,
    backgroundColor: "rgba(2,6,23,0.35)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  heroDot: { width: 6, height: 6, borderRadius: 999, backgroundColor: "#94A3B8" },
  heroDotActive: { backgroundColor: "#FFFFFF", width: 16 },
  searchRow: { flexDirection: "row", gap: 10 },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 12,
    color: "#0F172A",
    flex: 1,
  },
  inputLarge: { flex: 1.4 },
  gpsButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  gpsText: { color: "#0F172A", fontWeight: "700" },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 },
  categoryCard: {
    width: "48.5%",
    minHeight: 72,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  categoryText: { fontSize: 14, fontWeight: "700" },
  loader: { marginTop: 24 },
  workerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
    gap: 8,
  },
  workerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  workerName: { fontSize: 20, fontWeight: "800", color: "#020617", flex: 1, paddingRight: 8 },
  badge: {
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  badgeText: { color: "#1E3A8A", fontWeight: "700", fontSize: 12 },
  workerMeta: { color: "#334155", fontSize: 14, fontWeight: "500", marginTop: 2 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  actionBtn: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  darkBtn: { backgroundColor: "#0F172A" },
  lightBtn: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#CBD5E1" },
  orangeBtn: { backgroundColor: "#F97316" },
  darkBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
  lightBtnText: { color: "#0F172A", fontWeight: "800", fontSize: 13 },
});
