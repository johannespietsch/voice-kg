import { Tabs } from 'expo-router';
import { View, StyleSheet } from 'react-native';

function MicTabIcon({ focused }: { focused: boolean }) {
  return (
    <View style={[styles.icon, focused && styles.iconActive]}>
      <View style={[styles.micBody, focused && styles.activeColor]} />
    </View>
  );
}

function GraphTabIcon({ focused }: { focused: boolean }) {
  return (
    <View style={styles.icon}>
      <View style={[styles.node, focused && styles.nodeActive]} />
      <View style={[styles.nodeSm, focused && styles.nodeActive, { top: 4, right: 2 }]} />
      <View style={[styles.nodeSm, focused && styles.nodeActive, { bottom: 2, left: 2 }]} />
    </View>
  );
}

function SettingsTabIcon({ focused }: { focused: boolean }) {
  return (
    <View style={styles.icon}>
      <View style={[styles.gear, focused && styles.nodeActive]} />
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarStyle: {
          backgroundColor: '#111827',
          borderTopColor: '#1f2937',
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: '#6366f1',
        tabBarInactiveTintColor: '#4b5563',
        headerStyle: { backgroundColor: '#0a0a0a' },
        headerTintColor: '#f9fafb',
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Record',
          headerShown: false,
          tabBarIcon: ({ focused }) => <MicTabIcon focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="graph"
        options={{
          title: 'Graph',
          tabBarIcon: ({ focused }) => <GraphTabIcon focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ focused }) => <SettingsTabIcon focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  iconActive: {},
  micBody: { width: 10, height: 14, borderRadius: 5, backgroundColor: '#4b5563' },
  activeColor: { backgroundColor: '#6366f1' },
  node: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#4b5563' },
  nodeActive: { backgroundColor: '#6366f1' },
  nodeSm: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: '#4b5563' },
  gear: { width: 12, height: 12, borderRadius: 6, borderWidth: 2.5, borderColor: '#4b5563' },
});
