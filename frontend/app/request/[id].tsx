import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { getCustomerSession } from "../../src/auth/session";
import { postJobRequest } from "../../src/services/api";
import type { CustomerAuthSession } from "../../src/types";

type FormState = {
  customer_name: string;
  phone: string;
  city: string;
  address: string;
  job_details: string;
  preferred_date: string;
  budget: string;
};

export default function JobRequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workerId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [session, setSession] = useState<CustomerAuthSession | null>(null);
  const [form, setForm] = useState<FormState>({
    customer_name: "",
    phone: "",
    city: "",
    address: "",
    job_details: "",
    preferred_date: "",
    budget: "",
  });

  const canContinue = useMemo(() => {
    if (step === 1) return form.customer_name && form.phone;
    if (step === 2) return form.city && form.address && form.job_details;
    return form.preferred_date && form.budget;
  }, [form, step]);

  const update = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    const loadSession = async () => {
      const value = await getCustomerSession();
      setSession(value);
      if (value) {
        setForm((prev) => ({
          ...prev,
          customer_name: prev.customer_name || value.customer.name,
          phone: prev.phone || value.customer.phone,
        }));
      }
    };
    loadSession();
  }, []);

  const submit = async () => {
    if (!workerId) return;
    setSubmitting(true);
    try {
      await postJobRequest({ worker_id: workerId, ...form }, session?.token);
      Alert.alert("Request submitted", "Worker will contact you soon.", [
        { text: "OK", onPress: () => router.replace("/(tabs)/requests" as never) },
      ]);
    } catch {
      Alert.alert("Error", "Could not submit request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable
            testID="inline-back-request"
            style={styles.inlineBackBtn}
            onPress={() => router.back()}
          >
            <MaterialCommunityIcons name="chevron-left" size={18} color="#0F172A" />
            <Text style={styles.inlineBackText}>Back</Text>
          </Pressable>

          <Text style={styles.title}>Job Request Wizard</Text>
          <Text style={styles.subtitle}>Step {step} of 3</Text>

          <View style={styles.progressWrap}>
            {[1, 2, 3].map((dot) => (
              <View key={dot} style={[styles.progressDot, step >= dot && styles.progressDotActive]} />
            ))}
          </View>

          {step === 1 && (
            <View style={styles.group}>
              <TextInput
                testID="req-name"
                style={styles.input}
                value={form.customer_name}
                onChangeText={(value) => update("customer_name", value)}
                placeholder="Your name"
                placeholderTextColor="#94A3B8"
              />
              <TextInput
                testID="req-phone"
                style={styles.input}
                keyboardType="phone-pad"
                value={form.phone}
                onChangeText={(value) => update("phone", value)}
                placeholder="Phone"
                placeholderTextColor="#94A3B8"
              />
            </View>
          )}

          {step === 2 && (
            <View style={styles.group}>
              <TextInput
                testID="req-city"
                style={styles.input}
                value={form.city}
                onChangeText={(value) => update("city", value)}
                placeholder="City"
                placeholderTextColor="#94A3B8"
              />
              <TextInput
                testID="req-address"
                style={styles.input}
                value={form.address}
                onChangeText={(value) => update("address", value)}
                placeholder="Address"
                placeholderTextColor="#94A3B8"
              />
              <TextInput
                testID="req-work"
                style={[styles.input, styles.textArea]}
                multiline
                value={form.job_details}
                onChangeText={(value) => update("job_details", value)}
                placeholder="Describe your work"
                placeholderTextColor="#94A3B8"
              />
            </View>
          )}

          {step === 3 && (
            <View style={styles.group}>
              <TextInput
                testID="req-date"
                style={styles.input}
                value={form.preferred_date}
                onChangeText={(value) => update("preferred_date", value)}
                placeholder="Preferred date (e.g. 2026-03-12)"
                placeholderTextColor="#94A3B8"
              />
              <TextInput
                testID="req-budget"
                style={styles.input}
                value={form.budget}
                onChangeText={(value) => update("budget", value)}
                placeholder="Budget (e.g. ₹5000)"
                placeholderTextColor="#94A3B8"
              />
            </View>
          )}

          <View style={styles.actions}>
            {step > 1 && (
              <Pressable testID="req-prev" style={[styles.btn, styles.lightBtn]} onPress={() => setStep(step - 1)}>
                <Text style={styles.lightBtnText}>Back</Text>
              </Pressable>
            )}

            {step < 3 ? (
              <Pressable
                testID="req-next"
                style={[styles.btn, styles.darkBtn, !canContinue && styles.disabledBtn]}
                onPress={() => setStep(step + 1)}
                disabled={!canContinue}
              >
                <Text style={styles.darkBtnText}>Continue</Text>
              </Pressable>
            ) : (
              <Pressable
                testID="req-submit"
                style={[styles.btn, styles.orangeBtn, (submitting || !canContinue) && styles.disabledBtn]}
                onPress={submit}
                disabled={submitting || !canContinue}
              >
                <Text style={styles.darkBtnText}>{submitting ? "Submitting..." : "Submit Request"}</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 70, gap: 14 },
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
  title: { fontSize: 30, fontWeight: "800", color: "#020617" },
  subtitle: { fontSize: 15, color: "#475569", fontWeight: "600" },
  progressWrap: { flexDirection: "row", gap: 8, marginBottom: 6 },
  progressDot: { flex: 1, height: 8, borderRadius: 999, backgroundColor: "#CBD5E1" },
  progressDotActive: { backgroundColor: "#0F172A" },
  group: { backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#E2E8F0", padding: 12, gap: 10 },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    paddingHorizontal: 12,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  textArea: { minHeight: 96, textAlignVertical: "top", paddingTop: 12 },
  actions: { flexDirection: "row", gap: 10, marginTop: 8 },
  btn: { flex: 1, minHeight: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  darkBtn: { backgroundColor: "#0F172A" },
  orangeBtn: { backgroundColor: "#F97316" },
  lightBtn: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#CBD5E1" },
  darkBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  lightBtnText: { color: "#0F172A", fontSize: 15, fontWeight: "800" },
  disabledBtn: { opacity: 0.5 },
});
