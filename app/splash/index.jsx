import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import {
  CenterCircleLayer,
  LeftLeafLayer,
  RightLeafLayer,
} from "../../components/BrandEmblem";
import { firebaseAuth, firebaseConfigured } from "../../lib/firebase";
import { useAppTheme } from "../../lib/theme";

const LOGO_SIZE = 196;

export default function SplashScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();

  const [leftAnim] = useState(() => new Animated.Value(0));
  const [rightAnim] = useState(() => new Animated.Value(0));
  const [circleAnim] = useState(() => new Animated.Value(0));
  const [titleAnim] = useState(() => new Animated.Value(0));
  const [exitAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let mounted = true;
    const authCheckPromise = (async () => {
      const token = await AsyncStorage.getItem("token");
      const session = firebaseConfigured ? await AsyncStorage.getItem("cloud-session") : null;
      if (firebaseConfigured && firebaseAuth) await firebaseAuth.authStateReady();
      return firebaseConfigured ? Boolean(session && firebaseAuth?.currentUser) : Boolean(token);
    })();

    const sequence = Animated.sequence([
      // 1. Left & right leaves slide in simultaneously
      Animated.parallel([
        Animated.timing(leftAnim, {
          toValue: 1,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rightAnim, {
          toValue: 1,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      // 2. Rounded golden circle drops in from top with gentle bounce
      Animated.spring(circleAnim, {
        toValue: 1,
        speed: 9,
        bounciness: 11,
        useNativeDriver: true,
      }),
      // 3. "Wholesale & Retail" fades and rises smoothly
      Animated.timing(titleAnim, {
        toValue: 1,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      // Brief pause on the finished logo
      Animated.delay(550),
    ]);

    sequence.start(async ({ finished }) => {
      if (!finished || !mounted) return;
      const signedIn = await authCheckPromise;
      if (!mounted) return;
      Animated.timing(exitAnim, {
        toValue: 0,
        duration: 280,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished: exitDone }) => {
        if (!exitDone || !mounted) return;
        router.replace(signedIn ? "/(tabs)" : "/login");
      });
    });

    return () => {
      mounted = false;
      sequence.stop();
      exitAnim.stopAnimation();
    };
  }, [circleAnim, exitAnim, leftAnim, rightAnim, router, titleAnim]);

  const leftTranslateX = leftAnim.interpolate({ inputRange: [0, 1], outputRange: [-150, 0] });
  const leftRotate = leftAnim.interpolate({ inputRange: [0, 1], outputRange: ["-12deg", "0deg"] });

  const rightTranslateX = rightAnim.interpolate({ inputRange: [0, 1], outputRange: [150, 0] });
  const rightRotate = rightAnim.interpolate({ inputRange: [0, 1], outputRange: ["12deg", "0deg"] });

  const circleTranslateY = circleAnim.interpolate({ inputRange: [0, 1], outputRange: [-130, 0] });
  const circleScale = circleAnim.interpolate({ inputRange: [0, 1], outputRange: [0.68, 1] });

  const titleTranslateY = titleAnim.interpolate({ inputRange: [0, 1], outputRange: [22, 0] });

  const navyColor = isDark ? "#23498C" : "#0F2B5B";
  const curveColor = isDark ? "#2D5294" : "#262D40";

  return (
    <Animated.View
      style={[
        styles.page,
        { backgroundColor: colors.canvas, opacity: exitAnim },
      ]}
    >
      <View style={styles.center}>
        <View style={styles.logoStack}>
          <Animated.View
            style={[
              styles.layer,
              {
                opacity: rightAnim,
                transform: [{ translateX: rightTranslateX }, { rotate: rightRotate }],
              },
            ]}
          >
            <RightLeafLayer size={LOGO_SIZE} curveColor={curveColor} />
          </Animated.View>

          <Animated.View
            style={[
              styles.layer,
              {
                opacity: leftAnim,
                transform: [{ translateX: leftTranslateX }, { rotate: leftRotate }],
              },
            ]}
          >
            <LeftLeafLayer size={LOGO_SIZE} navyColor={navyColor} />
          </Animated.View>

          <Animated.View
            style={[
              styles.layer,
              {
                opacity: circleAnim.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 1] }),
                transform: [{ translateY: circleTranslateY }, { scale: circleScale }],
              },
            ]}
          >
            <CenterCircleLayer size={LOGO_SIZE} />
          </Animated.View>
        </View>

        <Animated.Text
          style={[
            styles.title,
            {
              color: colors.text,
              opacity: titleAnim,
              transform: [{ translateY: titleTranslateY }],
            },
          ]}
        >
          Wholesale &amp; Retail
        </Animated.Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  logoStack: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
  },
  layer: {
    position: "absolute",
    top: 0,
    left: 0,
    width: LOGO_SIZE,
    height: LOGO_SIZE,
  },
  title: {
    marginTop: 22,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.6,
    textAlign: "center",
  },
});
