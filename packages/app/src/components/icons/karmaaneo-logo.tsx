import Svg, { Path, Text } from "react-native-svg";
import { withUnistyles } from "react-native-unistyles";

export const KARMAANEO_LOGO_VIEW_BOX = "0 0 128 128";
export const KARMAANEO_LOGO_PATH = `M15 58C12 43 12 17 17 8Q20 3 26 9L47 34Q64 29 81 34L102 9Q108 3 111 8C116 17 116 43 113 58C124 83 103 112 64 119C25 112 4 83 15 58Z
M22 18L39 38L24 49Q20 33 22 18Z
M106 18L89 38L104 49Q108 33 106 18Z
M45 44L56 48L64 42L72 48L83 44L73 61L64 54L55 61Z
M27 65Q47 60 55 78Q34 85 27 65Z
M101 65Q81 60 73 78Q94 85 101 65Z
M64 80C70 91 83 88 88 96Q79 107 64 112Q49 107 40 96C45 88 58 91 64 80Z
M58 95Q64 92 70 95L64 101Z`;

const ThemedPath = withUnistyles(Path, (theme) => ({ fill: theme.colors.foreground }));

export function KarmaanEOLogo({ size = 64, color }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox={KARMAANEO_LOGO_VIEW_BOX}>
      {color === undefined ? (
        <ThemedPath d={KARMAANEO_LOGO_PATH} fillRule="evenodd" />
      ) : (
        <Path d={KARMAANEO_LOGO_PATH} fill={color} fillRule="evenodd" />
      )}
    </Svg>
  );
}

const ThemedText = withUnistyles(Text, (theme) => ({ fill: theme.colors.foreground }));

export function KarmaanEOLockup({ height = 22, color }: { height?: number; color?: string }) {
  const textProps = { x: 146, y: 94, fontSize: 86, fontWeight: "700" as const };
  return (
    <Svg width={height * 6.2} height={height} viewBox="0 0 794 128">
      {color === undefined ? (
        <>
          <ThemedPath d={KARMAANEO_LOGO_PATH} fillRule="evenodd" />
          <ThemedText {...textProps}>KarmaanEO</ThemedText>
        </>
      ) : (
        <>
          <Path d={KARMAANEO_LOGO_PATH} fill={color} fillRule="evenodd" />
          <Text {...textProps} fill={color}>
            KarmaanEO
          </Text>
        </>
      )}
    </Svg>
  );
}
