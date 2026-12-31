import { View } from "react-native";
import { PrimaryButton } from "./ui";

export default function ButtonText({ title, onPress, icon, loading = false, disabled = false, style }) {
  return (
    <View style={[{ marginVertical: 14, paddingHorizontal: 20 }, style]}>
      <PrimaryButton
        title={title}
        onPress={onPress}
        icon={icon}
        loading={loading}
        disabled={disabled}
        variant="gradient"
        size="lg"
      />
    </View>
  );
}
