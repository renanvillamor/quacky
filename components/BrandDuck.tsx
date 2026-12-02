import { Image } from 'expo-image';

const SOURCE = require('@/assets/brand-duck.png');

/** The app icon's duck, for welcome and celebration moments. Decorative. */
export function BrandDuck({ size = 40 }: { size?: number }) {
  return (
    <Image
      source={SOURCE}
      style={{ width: size, height: size, borderRadius: size * 0.28 }}
      accessible={false}
      contentFit="cover"
    />
  );
}
