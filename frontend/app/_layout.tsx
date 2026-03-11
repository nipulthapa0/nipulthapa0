import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="worker/[id]"
        options={{
          presentation: "card",
          headerShown: true,
          title: "Worker Profile",
        }}
      />
      <Stack.Screen
        name="request/[id]"
        options={{
          presentation: "modal",
          headerShown: true,
          title: "Request Service",
        }}
      />
      <Stack.Screen
        name="chat/[id]"
        options={{
          presentation: "card",
          headerShown: true,
          title: "Chat",
        }}
      />
    </Stack>
  );
}
