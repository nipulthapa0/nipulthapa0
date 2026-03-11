import { BlurView } from "expo-blur";
import { Tabs } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";

const HomeIcon = ({ color, size }: { color: string; size: number }) => (
  <MaterialCommunityIcons name="home-search" color={color} size={size} />
);

const TrustedIcon = ({ color, size }: { color: string; size: number }) => (
  <MaterialCommunityIcons name="shield-check" color={color} size={size} />
);

const RequestsIcon = ({ color, size }: { color: string; size: number }) => (
  <MaterialCommunityIcons name="clipboard-list" color={color} size={size} />
);

const TabBackground = () => <BlurView intensity={45} style={{ flex: 1 }} />;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#0F172A",
        tabBarInactiveTintColor: "#64748B",
        tabBarStyle: {
          position: "absolute",
          backgroundColor: "rgba(255,255,255,0.8)",
          borderTopWidth: 0,
          height: 72,
          paddingTop: 8,
          paddingBottom: 12,
        },
        tabBarBackground: TabBackground,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Discover",
          tabBarIcon: HomeIcon,
          tabBarButtonTestID: "tab-discover",
          tabBarAccessibilityLabel: "tab-discover",
        }}
      />
      <Tabs.Screen
        name="trusted"
        options={{
          title: "Trusted",
          tabBarIcon: TrustedIcon,
          tabBarButtonTestID: "tab-trusted",
          tabBarAccessibilityLabel: "tab-trusted",
        }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: "Requests",
          tabBarIcon: RequestsIcon,
          tabBarButtonTestID: "tab-requests",
          tabBarAccessibilityLabel: "tab-requests",
        }}
      />
    </Tabs>
  );
}
