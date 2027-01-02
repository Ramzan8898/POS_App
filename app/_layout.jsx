import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { ThemeProvider, useAppTheme } from "../lib/theme";

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    JameelNooriNastaliq: require("../assets/fonts/JameelNooriNastaliq.ttf"),
  });
  if (!fontsLoaded && !fontError) return null;
  return (
    <ThemeProvider>
      <AppNavigator />
    </ThemeProvider>
  );
}

function AppNavigator() {
  const { mode, colors } = useAppTheme();

  return (
    <>
      <StatusBar style={mode === "dark" ? "light" : "dark"} backgroundColor={colors.canvas} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade",
          contentStyle: { backgroundColor: colors.canvas },
        }}
        initialRouteName="splash/index"
      >
        <Stack.Screen name="splash/index" />
        <Stack.Screen name="login/index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="products/index" />
        <Stack.Screen name="products/detail" />
        <Stack.Screen name="employees/index" />
        <Stack.Screen name="employees/edit/[id]" />
        <Stack.Screen name="customers/index" />
        <Stack.Screen name="customers/edit/[id]" />
        <Stack.Screen name="suppliers/index" />
        <Stack.Screen name="suppliers/edit/[id]" />
        <Stack.Screen name="salary/index" />
        <Stack.Screen name="attendence/index" />
        <Stack.Screen name="roles/index" />
        <Stack.Screen name="users/index" />
        <Stack.Screen name="settings/index" />
        <Stack.Screen name="orders/index" />
        <Stack.Screen name="receipt/index" />
        <Stack.Screen name="databasebackup/index" />
      </Stack>
    </>
  );
}
