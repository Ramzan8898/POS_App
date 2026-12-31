import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppIcon from "./AppIcon";
import { getInitials, resolveMediaUrl, useAppTheme } from "../lib/theme";

export function SurfaceCard({ children, style, padded = true, elevated = true }) {
  const { colors, shadow } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          padding: padded ? 16 : 0,
        },
        elevated && shadow.sm,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionHeader({ title, meta, actionLabel, onAction, style }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.sectionHeader, style]}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={[styles.sectionAction, { color: colors.goldText }]}>{actionLabel}</Text>
        </Pressable>
      ) : meta ? (
        <Text style={[styles.sectionMeta, { color: colors.muted }]}>{meta}</Text>
      ) : null}
    </View>
  );
}

export function StatusBadge({ label, tone = "neutral", icon, compact = false, style }) {
  const { colors } = useAppTheme();
  const map = {
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    info: { bg: colors.infoSoft, fg: colors.info },
    gold: { bg: colors.goldSoft, fg: colors.goldText },
    primary: { bg: colors.primarySoft, fg: colors.primary },
    neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary },
  };
  const palette = map[tone] || map.neutral;
  return (
    <View
      style={[
        styles.badge,
        compact && styles.badgeCompact,
        { backgroundColor: palette.bg },
        style,
      ]}
    >
      {icon && <AppIcon name={icon} size={compact ? 11 : 12} color={palette.fg} strokeWidth={2.2} />}
      <Text
        numberOfLines={1}
        style={[
          styles.badgeText,
          compact && styles.badgeTextCompact,
          { color: palette.fg },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export function Avatar({ uri, name, size = 48, rounded = 16, ring = false }) {
  const { colors } = useAppTheme();
  const resolved = resolveMediaUrl(uri);
  const initials = getInitials(name, "•");

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: rounded,
          backgroundColor: colors.primarySoft,
          borderColor: ring ? colors.goldBorder : colors.border,
          borderWidth: ring ? 1.5 : 1,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        },
      ]}
    >
      {resolved ? (
        <Image source={{ uri: resolved }} style={{ width: size, height: size }} resizeMode="cover" />
      ) : (
        <Text
          style={{
            color: colors.primary,
            fontSize: Math.max(12, Math.round(size * 0.34)),
            fontWeight: "800",
            letterSpacing: 0.4,
          }}
        >
          {initials}
        </Text>
      )}
    </View>
  );
}

export function SearchBar({ value, onChangeText, placeholder = "Search...", style }) {
  const { colors, shadow } = useAppTheme();
  return (
    <View
      style={[
        styles.searchBar,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        shadow.sm,
        style,
      ]}
    >
      <AppIcon name="magnify" size={18} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={[styles.searchInput, { color: colors.text }]}
        returnKeyType="search"
      />
      {value?.length > 0 && (
        <TouchableOpacity onPress={() => onChangeText("")} hitSlop={8}>
          <AppIcon name="close-circle" size={18} color={colors.muted} />
        </TouchableOpacity>
      )}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  icon,
  trailingIcon,
  loading = false,
  disabled = false,
  variant = "primary",
  style,
  textStyle,
  size = "md",
}) {
  const { colors, isDark, shadow } = useAppTheme();
  const isDisabled = disabled || loading;
  const height = size === "sm" ? 42 : size === "lg" ? 56 : 50;

  if (variant === "gradient") {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        style={({ pressed }) => [
          styles.btnWrap,
          shadow.md,
          pressed && styles.pressed,
          isDisabled && styles.disabled,
          style,
        ]}
      >
        <LinearGradient
          colors={isDark ? [colors.goldStrong, colors.gold] : [colors.heroMid, colors.primaryDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.btnInner, { height, borderRadius: 15 }]}
        >
          {loading ? (
            <ActivityIndicator color={isDark ? "#081124" : "#FFFFFF"} />
          ) : (
            <>
              {icon && <AppIcon name={icon} size={18} color={isDark ? "#081124" : "#FFFFFF"} />}
              <Text style={[styles.btnText, { color: isDark ? "#081124" : "#FFFFFF" }, textStyle]}>
                {title}
              </Text>
              {trailingIcon && (
                <AppIcon name={trailingIcon} size={18} color={isDark ? "#081124" : "#FFFFFF"} />
              )}
            </>
          )}
        </LinearGradient>
      </Pressable>
    );
  }

  const stylesByVariant = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: "transparent" },
    secondary: { bg: colors.surfaceAlt, fg: colors.text, border: colors.border },
    outline: { bg: "transparent", fg: colors.primary, border: colors.borderStrong },
    danger: { bg: colors.danger, fg: "#FFFFFF", border: "transparent" },
    dangerSoft: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerBorder },
    gold: { bg: colors.goldSoft, fg: colors.goldText, border: colors.goldBorder },
    success: { bg: colors.success, fg: "#FFFFFF", border: "transparent" },
  };
  const v = stylesByVariant[variant] || stylesByVariant.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.btnInner,
        {
          height,
          borderRadius: 14,
          backgroundColor: v.bg,
          borderWidth: v.border === "transparent" ? 0 : 1,
          borderColor: v.border,
        },
        variant === "primary" && shadow.sm,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon && <AppIcon name={icon} size={18} color={v.fg} />}
          <Text style={[styles.btnText, { color: v.fg }, textStyle]}>{title}</Text>
          {trailingIcon && <AppIcon name={trailingIcon} size={18} color={v.fg} />}
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, tone = "neutral", size = 36, iconSize = 17, style }) {
  const { colors } = useAppTheme();
  const tones = {
    neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary, border: colors.border },
    primary: { bg: colors.primarySoft, fg: colors.primary, border: "transparent" },
    gold: { bg: colors.goldSoft, fg: colors.goldText, border: colors.goldBorder },
    danger: { bg: colors.dangerSoft, fg: colors.danger, border: "transparent" },
    success: { bg: colors.successSoft, fg: colors.success, border: "transparent" },
  };
  const t = tones[tone] || tones.neutral;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.34),
          backgroundColor: t.bg,
          borderColor: t.border,
          borderWidth: t.border === "transparent" ? 0 : 1,
          alignItems: "center",
          justifyContent: "center",
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      <AppIcon name={icon} size={iconSize} color={t.fg} />
    </Pressable>
  );
}

export function EmptyState({ icon = "package-variant", title, message, actionLabel, onAction }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.emptyWrap}>
      <View
        style={[
          styles.emptyIcon,
          { backgroundColor: colors.primarySoft, borderColor: colors.border },
        ]}
      >
        <AppIcon name={icon} size={28} color={colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {message ? (
        <Text style={[styles.emptyMsg, { color: colors.textSecondary }]}>{message}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <PrimaryButton
          title={actionLabel}
          onPress={onAction}
          size="sm"
          style={{ marginTop: 18, paddingHorizontal: 22 }}
        />
      ) : null}
    </View>
  );
}

export function LoadingState({ label = "Loading..." }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.loadingWrap, { backgroundColor: colors.canvas }]}>
      <View style={[styles.loadingBadge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.25,
  },
  sectionMeta: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  sectionAction: {
    fontSize: 12,
    fontWeight: "700",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeCompact: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    gap: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.15,
  },
  badgeTextCompact: {
    fontSize: 10,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    height: "100%",
  },
  btnWrap: {
    borderRadius: 15,
  },
  btnInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
  },
  btnText: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.1,
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.55,
  },
  emptyWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 56,
    paddingHorizontal: 28,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyMsg: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 6,
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: "600",
  },
});
