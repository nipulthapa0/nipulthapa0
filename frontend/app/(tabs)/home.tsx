import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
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
import {
  addFavorite,
  getCategories,
  getFavorites,
  getWorkers,
  loginCustomerPassword,
  registerCustomer,
  requestCustomerOtp,
  removeFavorite,
  signupEmployee,
  verifyCustomerOtp,
} from "../../src/services/api";
import { clearCustomerSession, getCustomerSession, saveCustomerSession } from "../../src/auth/session";
import type { Category, CustomerAuthSession, EmployeeSignupPayload, Worker } from "../../src/types";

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
  const [customerSession, setCustomerSession] = useState<CustomerAuthSession | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const [customerModalVisible, setCustomerModalVisible] = useState(false);
  const [employeeModalVisible, setEmployeeModalVisible] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [customerAuthMode, setCustomerAuthMode] = useState<"login" | "register" | "otp">("login");
  const [otpPreview, setOtpPreview] = useState("");
  const [customerForm, setCustomerForm] = useState({
    name: "",
    email: "",
    phone: "",
    identifier: "",
    password: "",
    otp: "",
  });
  const [employeeForm, setEmployeeForm] = useState({
    full_name: "",
    email: "",
    password: "",
    phone: "",
    category: "carpenter",
    city: "",
    experience_years: "",
    id_proof_number: "",
    profile_photo_base64: "",
    skills: "",
    hourly_rate: "",
    service_area: "",
  });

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

  const loadFavorites = useCallback(async (token: string) => {
    const favorites = await getFavorites(token);
    setFavoriteIds(new Set(favorites.map((item) => item.id)));
  }, []);

  useEffect(() => {
    const bootstrapAuth = async () => {
      const session = await getCustomerSession();
      if (!session) {
        return;
      }
      setCustomerSession(session);
      try {
        await loadFavorites(session.token);
      } catch {
        await clearCustomerSession();
        setCustomerSession(null);
      }
    };
    bootstrapAuth();
  }, [loadFavorites]);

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

  const handleCustomerAuth = async () => {
    setAuthLoading(true);
    try {
      if (customerAuthMode === "login") {
        const session = await loginCustomerPassword({
          identifier: customerForm.identifier,
          password: customerForm.password,
        });
        await saveCustomerSession(session);
        setCustomerSession(session);
        await loadFavorites(session.token);
        setCustomerModalVisible(false);
        return;
      }

      if (customerAuthMode === "register") {
        const session = await registerCustomer({
          name: customerForm.name,
          email: customerForm.email,
          phone: customerForm.phone,
          password: customerForm.password,
        });
        await saveCustomerSession(session);
        setCustomerSession(session);
        await loadFavorites(session.token);
        setCustomerModalVisible(false);
        return;
      }

      if (!customerForm.phone.trim()) {
        Alert.alert("Phone required", "Enter phone number to request OTP.");
        return;
      }
      const otp = await requestCustomerOtp(customerForm.phone.trim());
      setOtpPreview(otp.otp_preview);
      Alert.alert("OTP generated", `Use this OTP for now: ${otp.otp_preview}`);
    } catch (error: any) {
      Alert.alert("Auth failed", error?.message || "Please try again");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!customerForm.phone.trim() || !customerForm.otp.trim()) {
      Alert.alert("Missing fields", "Enter phone and OTP");
      return;
    }
    setAuthLoading(true);
    try {
      const session = await verifyCustomerOtp({
        phone: customerForm.phone.trim(),
        otp: customerForm.otp.trim(),
      });
      await saveCustomerSession(session);
      setCustomerSession(session);
      await loadFavorites(session.token);
      setCustomerModalVisible(false);
      setOtpPreview("");
    } catch (error: any) {
      Alert.alert("OTP verification failed", error?.message || "Please try again");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmployeeSignup = async () => {
    if (!employeeForm.profile_photo_base64.trim()) {
      Alert.alert("Profile photo required", "Paste profile photo data URI/base64 string.");
      return;
    }

    setAuthLoading(true);
    try {
      const payload: EmployeeSignupPayload = {
        full_name: employeeForm.full_name,
        email: employeeForm.email,
        password: employeeForm.password,
        phone: employeeForm.phone,
        category: employeeForm.category,
        city: employeeForm.city,
        experience_years: Number(employeeForm.experience_years || 0),
        id_proof_number: employeeForm.id_proof_number,
        profile_photo_base64: employeeForm.profile_photo_base64,
        skills: employeeForm.skills
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        hourly_rate: Number(employeeForm.hourly_rate || 0),
        service_area: employeeForm.service_area,
      };

      const response: any = await signupEmployee(payload);
      Alert.alert(
        "Signup submitted",
        `Status: ${response?.status || "pending_approval"}. Verification badge: ${response?.verification_badge || "unverified"}`,
      );
      setEmployeeModalVisible(false);
    } catch (error: any) {
      Alert.alert("Signup failed", error?.message || "Please try again");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await clearCustomerSession();
    setCustomerSession(null);
    setFavoriteIds(new Set());
  };

  const toggleFavorite = async (workerId: string) => {
    if (!customerSession) {
      Alert.alert("Login needed", "Please login as customer to save favorites.");
      setCustomerModalVisible(true);
      return;
    }

    const alreadyFavorite = favoriteIds.has(workerId);
    try {
      if (alreadyFavorite) {
        await removeFavorite(workerId, customerSession.token);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(workerId);
          return next;
        });
      } else {
        await addFavorite(workerId, customerSession.token);
        setFavoriteIds((prev) => new Set([...prev, workerId]));
      }
    } catch {
      Alert.alert("Could not update favorites", "Please try again.");
    }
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

        <View style={styles.authRow}>
          <View style={styles.authCard}>
            <Text style={styles.authTitle}>Customer Login</Text>
            <Text style={styles.authSubtitle}>
              {customerSession
                ? `Welcome, ${customerSession.customer.name}`
                : "Login to track requests + save favorites"}
            </Text>
            {customerSession ? (
              <View style={styles.authActionsRow}>
                <Pressable style={[styles.authBtn, styles.darkBtn]} onPress={() => router.push("/requests" as never)}>
                  <Text style={styles.darkBtnText}>My Requests</Text>
                </Pressable>
                <Pressable style={[styles.authBtn, styles.lightBtn]} onPress={handleLogout}>
                  <Text style={styles.lightBtnText}>Logout</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                testID="open-customer-login"
                style={[styles.authBtn, styles.darkBtn]}
                onPress={() => setCustomerModalVisible(true)}
              >
                <Text style={styles.darkBtnText}>Open Login</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.authCard}>
            <Text style={styles.authTitle}>Employee Signup</Text>
            <Text style={styles.authSubtitle}>Submit profile for admin review and unverified badge.</Text>
            <Pressable
              testID="open-employee-signup"
              style={[styles.authBtn, styles.orangeBtn]}
              onPress={() => setEmployeeModalVisible(true)}
            >
              <Text style={styles.darkBtnText}>Signup Now</Text>
            </Pressable>
          </View>
        </View>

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
                  <View style={styles.workerTopRight}>
                    <Pressable
                      testID={`favorite-${worker.id}`}
                      style={styles.favoriteBtn}
                      onPress={() => toggleFavorite(worker.id)}
                    >
                      <MaterialCommunityIcons
                        name={favoriteIds.has(worker.id) ? "heart" : "heart-outline"}
                        size={18}
                        color={favoriteIds.has(worker.id) ? "#DC2626" : "#334155"}
                      />
                    </Pressable>
                    {worker.verified && (
                      <View style={styles.badge}>
                        <MaterialCommunityIcons name="shield-check" color="#2563EB" size={16} />
                        <Text style={styles.badgeText}>Verified</Text>
                      </View>
                    )}
                  </View>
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

      <Modal visible={customerModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Customer Access</Text>
              <Pressable testID="customer-modal-close" onPress={() => setCustomerModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={22} color="#0F172A" />
              </Pressable>
            </View>

            <View style={styles.modeRow}>
              {[
                { key: "login", label: "Login" },
                { key: "register", label: "Register" },
                { key: "otp", label: "Phone OTP" },
              ].map((mode) => (
                <Pressable
                  key={mode.key}
                  testID={`customer-mode-${mode.key}`}
                  style={[styles.modeChip, customerAuthMode === mode.key && styles.modeChipActive]}
                  onPress={() => setCustomerAuthMode(mode.key as "login" | "register" | "otp")}
                >
                  <Text style={[styles.modeText, customerAuthMode === mode.key && styles.modeTextActive]}>
                    {mode.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {customerAuthMode === "login" && (
              <View style={styles.modalFormWrap}>
                <TextInput
                  testID="customer-login-identifier"
                  value={customerForm.identifier}
                  onChangeText={(value) => setCustomerForm((prev) => ({ ...prev, identifier: value }))}
                  placeholder="Email or phone"
                  placeholderTextColor="#94A3B8"
                  style={styles.modalInput}
                />
                <TextInput
                  testID="customer-login-password"
                  value={customerForm.password}
                  onChangeText={(value) => setCustomerForm((prev) => ({ ...prev, password: value }))}
                  placeholder="Password"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry
                  style={styles.modalInput}
                />
              </View>
            )}

            {customerAuthMode === "register" && (
              <View style={styles.modalFormWrap}>
                <TextInput
                  testID="customer-register-name"
                  value={customerForm.name}
                  onChangeText={(value) => setCustomerForm((prev) => ({ ...prev, name: value }))}
                  placeholder="Full name"
                  placeholderTextColor="#94A3B8"
                  style={styles.modalInput}
                />
                <TextInput
                  testID="customer-register-email"
                  value={customerForm.email}
                  onChangeText={(value) => setCustomerForm((prev) => ({ ...prev, email: value }))}
                  placeholder="Email"
                  placeholderTextColor="#94A3B8"
                  style={styles.modalInput}
                />
                <TextInput
                  testID="customer-register-phone"
                  value={customerForm.phone}
                  onChangeText={(value) => setCustomerForm((prev) => ({ ...prev, phone: value }))}
                  placeholder="Phone"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                  style={styles.modalInput}
                />
                <TextInput
                  testID="customer-register-password"
                  value={customerForm.password}
                  onChangeText={(value) => setCustomerForm((prev) => ({ ...prev, password: value }))}
                  placeholder="Password"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry
                  style={styles.modalInput}
                />
              </View>
            )}

            {customerAuthMode === "otp" && (
              <View style={styles.modalFormWrap}>
                <TextInput
                  testID="customer-otp-phone"
                  value={customerForm.phone}
                  onChangeText={(value) => setCustomerForm((prev) => ({ ...prev, phone: value }))}
                  placeholder="Phone"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                  style={styles.modalInput}
                />
                <TextInput
                  testID="customer-otp-code"
                  value={customerForm.otp}
                  onChangeText={(value) => setCustomerForm((prev) => ({ ...prev, otp: value }))}
                  placeholder="Enter OTP"
                  placeholderTextColor="#94A3B8"
                  keyboardType="number-pad"
                  style={styles.modalInput}
                />
                {!!otpPreview && <Text style={styles.otpPreview}>Current OTP (build mode): {otpPreview}</Text>}
              </View>
            )}

            <View style={styles.modalActionsRow}>
              <Pressable testID="customer-auth-cancel" style={[styles.authBtn, styles.lightBtn]} onPress={() => setCustomerModalVisible(false)}>
                <Text style={styles.lightBtnText}>Cancel</Text>
              </Pressable>
              {customerAuthMode === "otp" ? (
                <>
                  <Pressable
                    testID="customer-send-otp"
                    style={[styles.authBtn, styles.darkBtn]}
                    disabled={authLoading}
                    onPress={handleCustomerAuth}
                  >
                    <Text style={styles.darkBtnText}>{authLoading ? "Sending" : "Send OTP"}</Text>
                  </Pressable>
                  <Pressable
                    testID="customer-verify-otp"
                    style={[styles.authBtn, styles.orangeBtn]}
                    disabled={authLoading}
                    onPress={handleVerifyOtp}
                  >
                    <Text style={styles.darkBtnText}>{authLoading ? "Verifying" : "Verify"}</Text>
                  </Pressable>
                </>
              ) : (
                <Pressable
                  testID="customer-auth-continue"
                  style={[styles.authBtn, styles.darkBtn]}
                  disabled={authLoading}
                  onPress={handleCustomerAuth}
                >
                  <Text style={styles.darkBtnText}>{authLoading ? "Please wait" : "Continue"}</Text>
                </Pressable>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={employeeModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCardLarge}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Employee Signup</Text>
              <Pressable testID="employee-modal-close" onPress={() => setEmployeeModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={22} color="#0F172A" />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalFormWrap}>
              {[
                ["full_name", "Full name"],
                ["email", "Email"],
                ["password", "Password"],
                ["phone", "Phone"],
                ["category", "Category (carpenter/plumber/electrician/painter/mason/laborer)"],
                ["city", "City"],
                ["experience_years", "Experience years"],
                ["id_proof_number", "ID proof number"],
                ["skills", "Skills (comma separated)"],
                ["hourly_rate", "Hourly rate"],
                ["service_area", "Service area"],
              ].map(([key, label]) => (
                <TextInput
                  key={key}
                  testID={`employee-${key}`}
                  value={(employeeForm as any)[key]}
                  onChangeText={(value) => setEmployeeForm((prev) => ({ ...prev, [key]: value }))}
                  placeholder={label}
                  placeholderTextColor="#94A3B8"
                  secureTextEntry={key === "password"}
                  keyboardType={
                    key === "hourly_rate" || key === "experience_years"
                      ? "number-pad"
                      : key === "phone"
                        ? "phone-pad"
                        : "default"
                  }
                  style={styles.modalInput}
                />
              ))}

              <TextInput
                testID="employee-profile-photo"
                value={employeeForm.profile_photo_base64}
                onChangeText={(value) =>
                  setEmployeeForm((prev) => ({ ...prev, profile_photo_base64: value }))
                }
                placeholder="Profile photo as base64 data URI"
                placeholderTextColor="#94A3B8"
                multiline
                style={[styles.modalInput, styles.profilePhotoInput]}
              />

              <Text style={styles.pendingHint}>
                Note: Signup status will be PENDING APPROVAL with UNVERIFIED badge.
              </Text>
            </ScrollView>

            <View style={styles.modalActionsRow}>
              <Pressable testID="employee-cancel" style={[styles.authBtn, styles.lightBtn]} onPress={() => setEmployeeModalVisible(false)}>
                <Text style={styles.lightBtnText}>Cancel</Text>
              </Pressable>
              <Pressable testID="employee-submit" style={[styles.authBtn, styles.orangeBtn]} onPress={handleEmployeeSignup}>
                <Text style={styles.darkBtnText}>{authLoading ? "Submitting" : "Submit"}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  authRow: { flexDirection: "row", gap: 10 },
  authCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  authTitle: { fontSize: 16, fontWeight: "800", color: "#0F172A" },
  authSubtitle: { fontSize: 12, color: "#475569", minHeight: 34 },
  authBtn: { flex: 1, minHeight: 42, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  authActionsRow: { flexDirection: "row", gap: 8 },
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
  workerTopRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  favoriteBtn: {
    minHeight: 32,
    minWidth: 32,
    borderRadius: 999,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
    gap: 12,
  },
  modalCardLarge: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: "88%",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
    gap: 12,
  },
  modalHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalTitle: { fontSize: 22, fontWeight: "800", color: "#020617" },
  modeRow: { flexDirection: "row", gap: 8 },
  modeChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  modeChipActive: { backgroundColor: "#0F172A", borderColor: "#0F172A" },
  modeText: { color: "#334155", fontSize: 12, fontWeight: "700" },
  modeTextActive: { color: "#FFFFFF" },
  modalFormWrap: { gap: 10, paddingBottom: 10 },
  modalInput: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    paddingHorizontal: 12,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  profilePhotoInput: { minHeight: 90, textAlignVertical: "top", paddingTop: 10 },
  modalActionsRow: { flexDirection: "row", gap: 8 },
  otpPreview: { fontSize: 13, fontWeight: "700", color: "#1E3A8A" },
  pendingHint: { fontSize: 12, color: "#475569", fontWeight: "600" },
});
