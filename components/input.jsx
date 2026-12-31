import { useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";

export default function InputField({
  label,
  required = false,
  placeholder,
  secure = false,
  iconLeft,
  multiline = false,
  style,
  ...props
}) {
  const { colors, isDark } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <View style={[styles.fieldWrapper, style]}>
      {label ? (
        <Text style={[styles.label, { color: colors.text }]}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}

      <View
        style={[
          styles.inputContainer,
          multiline && styles.multilineContainer,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: focused
              ? isDark
                ? colors.gold
                : colors.primary
              : colors.border,
          },
        ]}
      >
        {iconLeft ? <View style={styles.leftIcon}>{iconLeft}</View> : null}

        <TextInput
          style={[
            styles.input,
            multiline && styles.multilineInput,
            { color: colors.text },
          ]}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          secureTextEntry={secure && !showPassword}
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...props}
        />

        {secure ? (
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} hitSlop={8}>
            <AppIcon
              name={showPassword ? "eye-off-outline" : "eye-outline"}
              size={18}
              color={colors.muted}
            />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldWrapper: {
    marginBottom: 14,
    paddingHorizontal: 20,
  },
  label: {
    marginBottom: 6,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 2,
  },
  required: { color: "#DC2626", fontWeight: "800" },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 50,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    gap: 10,
  },
  multilineContainer: {
    alignItems: "flex-start",
    paddingVertical: 12,
    minHeight: 84,
  },
  leftIcon: {
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    paddingVertical: 0,
  },
  multilineInput: {
    minHeight: 60,
  },
});
