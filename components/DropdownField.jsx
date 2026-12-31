import { useState } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";

export default function DropdownField({
  label = "",
  required = false,
  value,
  onChange,
  options = [],
}) {
  const [open, setOpen] = useState(false);
  const { colors, isDark, shadow } = useAppTheme();

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Text style={[styles.label, { color: colors.text }]}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}

      <TouchableOpacity
        style={[
          styles.input,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: open ? (isDark ? colors.gold : colors.primary) : colors.border,
          },
        ]}
        onPress={() => setOpen(!open)}
        activeOpacity={0.78}
      >
        <AppIcon name="category" size={18} color={colors.muted} />
        <Text style={[styles.valueText, { color: value ? colors.text : colors.muted }]}>
          {value || label || "Select option"}
        </Text>
        <AppIcon
          name={open ? "keyboard-arrow-up" : "keyboard-arrow-down"}
          size={18}
          color={colors.muted}
        />
      </TouchableOpacity>

      {open && (
        <View
          style={[
            styles.dropdownBox,
            shadow.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <FlatList
            data={options}
            scrollEnabled={options.length > 4}
            keyExtractor={(item) => item}
            renderItem={({ item, index }) => {
              const selected = value === item;
              return (
                <TouchableOpacity
                  style={[
                    styles.option,
                    index < options.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    },
                    selected && { backgroundColor: colors.primarySoft },
                  ]}
                  onPress={() => {
                    onChange(item);
                    setOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.optionText,
                      {
                        color: selected ? colors.primary : colors.text,
                        fontWeight: selected ? "700" : "500",
                      },
                    ]}
                  >
                    {item}
                  </Text>
                  {selected && <AppIcon name="check" size={16} color={colors.primary} />}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
    paddingHorizontal: 20,
    marginBottom: 14,
    zIndex: 100,
  },
  label: {
    marginBottom: 6,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 2,
  },
  required: { color: "#DC2626", fontWeight: "800" },
  input: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 50,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    borderRadius: 14,
    gap: 10,
  },
  valueText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
  },
  dropdownBox: {
    marginTop: 6,
    borderRadius: 14,
    borderWidth: 1,
    maxHeight: 180,
    overflow: "hidden",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    paddingHorizontal: 15,
  },
  optionText: {
    fontSize: 14,
  },
});
