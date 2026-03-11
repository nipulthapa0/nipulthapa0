import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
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

import { getChatMessages, postChatMessage } from "../../src/services/api";
import type { ChatMessage } from "../../src/types";

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [name, setName] = useState("Guest");
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const load = async () => {
    if (!id) return;
    const data = await getChatMessages(id);
    setMessages(data);
  };

  useEffect(() => {
    load();
  }, [id]);

  const send = async () => {
    if (!id || !message.trim()) return;

    await postChatMessage(id, {
      sender_name: name || "Guest",
      sender_type: "customer",
      message: message.trim(),
    });

    await postChatMessage(id, {
      sender_name: "Worker",
      sender_type: "worker",
      message: "Thanks! I will review and call you shortly.",
    });

    setMessage("");
    await load();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.header}>
          <Pressable
            testID="inline-back-chat"
            style={styles.inlineBackBtn}
            onPress={() => router.back()}
          >
            <MaterialCommunityIcons name="chevron-left" size={18} color="#0F172A" />
            <Text style={styles.inlineBackText}>Back</Text>
          </Pressable>

          <Text style={styles.title}>In-app Chat</Text>
          <TextInput
            testID="chat-name"
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor="#94A3B8"
            style={styles.nameInput}
          />
        </View>

        <ScrollView contentContainerStyle={styles.chatWrap}>
          {messages.map((msg) => (
            <View
              key={msg.id}
              style={[
                styles.bubble,
                msg.sender_type === "customer" ? styles.customerBubble : styles.workerBubble,
              ]}
            >
              <Text style={styles.sender}>{msg.sender_name}</Text>
              <Text
                style={[
                  styles.text,
                  msg.sender_type === "customer" ? styles.customerText : styles.workerText,
                ]}
              >
                {msg.message}
              </Text>
            </View>
          ))}
        </ScrollView>

        <View style={styles.bottom}>
          <TextInput
            testID="chat-message"
            value={message}
            onChangeText={setMessage}
            placeholder="Write your message"
            placeholderTextColor="#94A3B8"
            style={styles.messageInput}
          />
          <Pressable testID="chat-send" style={styles.sendBtn} onPress={send}>
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8FAFC" },
  header: { paddingHorizontal: 16, paddingTop: 16, gap: 10 },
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
  nameInput: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    color: "#0F172A",
  },
  chatWrap: { padding: 16, gap: 10, paddingBottom: 100 },
  bubble: { maxWidth: "86%", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, gap: 4 },
  customerBubble: { backgroundColor: "#0F172A", alignSelf: "flex-end" },
  workerBubble: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0", alignSelf: "flex-start" },
  sender: { fontSize: 12, fontWeight: "700", color: "#94A3B8" },
  text: { fontSize: 15, fontWeight: "500" },
  customerText: { color: "#FFFFFF" },
  workerText: { color: "#0F172A" },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    gap: 8,
  },
  messageInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    paddingHorizontal: 14,
    color: "#0F172A",
  },
  sendBtn: {
    minWidth: 84,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
  },
  sendText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
});
