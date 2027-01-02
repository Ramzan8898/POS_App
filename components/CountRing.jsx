import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

export default function CountRing({ value, percent, color, track, textColor, mutedColor, label }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const progress = (percent ?? 0) / 100;
  return (
    <View style={styles.ringWrap}>
      <Svg width={124} height={124} viewBox="0 0 124 124" accessible={false}>
        <Circle cx={62} cy={62} r={radius} stroke={track} strokeWidth={8} fill="none" />
        {progress > 0 && <Circle
          cx={62} cy={62} r={radius} stroke={color} strokeWidth={8} fill="none"
          strokeLinecap="round" strokeDasharray={[circumference, circumference]}
          strokeDashoffset={circumference * (1 - progress)} transform="rotate(-90 62 62)"
        />}
      </Svg>
      <View style={styles.ringCenter} pointerEvents="none">
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.value, { color: textColor }]}>
          {value === null ? '—' : value.toLocaleString()}
        </Text>
        <Text numberOfLines={1} style={[styles.label, { color: mutedColor }]}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ringWrap: { width: 124, height: 124, justifyContent: 'center', alignItems: 'center' },
  ringCenter: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13 },
  value: { fontSize: 24, fontWeight: '800', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  label: { fontSize: 13, fontWeight: '700', marginTop: 2 },
});
