import { Image } from 'expo-image';

const SOURCE = require('@/assets/brand-duck.png');

/** The app icon's duck. Decorative. `round` crops it to a disc (the fasting ring's marker). */
export function BrandDuck({ size = 40, round }: { size?: number; round?: boolean }) {
  return (
    <Image
      source={SOURCE}
      style={{ width: size, height: size, borderRadius: round ? size / 2 : size * 0.28 }}
      accessible={false}
      contentFit="cover"
    />
  );
}
