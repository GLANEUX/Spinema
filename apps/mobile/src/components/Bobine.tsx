import Svg, { Circle, Ellipse, G, Path, Rect, Text } from 'react-native-svg';
import { theme } from '@spinema/shared';

export type Mood = 'salut' | 'content' | 'pointe' | 'cherche' | 'dort' | 'tourne';

const c = theme.colors;
const CREAM = c.etiquette;
const INK = c.feutre;
const STRIPES = [c.rouge, c.orange, c.moutarde, c.bleuVert];
const EYES = [67, 133];
const SPOKES = [0, 60, 120, 180, 240, 300];

const ARMS: Record<Mood, string> = {
  salut: 'M34 128Q14 136 12 152M166 128Q188 116 184 84',
  content: 'M34 126Q12 112 14 86M166 126Q188 112 186 86',
  pointe: 'M34 128Q14 136 14 152M166 128Q182 124 198 108',
  cherche: 'M34 128Q14 136 14 152M166 130Q180 140 184 124',
  dort: 'M34 132Q20 144 24 158M166 132Q180 144 176 158',
  tourne: 'M34 128Q10 126 6 110M166 128Q190 126 194 110',
};
/** Where the eyes look, when they are open. */
const LOOK: Partial<Record<Mood, [number, number]>> = {
  salut: [2, -2],
  pointe: [5, -2],
  cherche: [4, 2],
};
const MOUTH: Partial<Record<Mood, string>> = {
  salut: 'M91 138q9 11 18 0',
  content: 'M91 138q9 11 18 0',
  pointe: 'M91 138q9 11 18 0',
  cherche: 'M94 143h12',
  dort: 'M95 142q5 4 10 0',
};

/**
 * Bobine, the mascot: the cassette of the app icon, with arms and legs. A drawing beside words,
 * so TalkBack skips it.
 */
export function Bobine({
  mood = 'salut',
  size = 160,
  ink = false,
}: {
  mood?: Mood;
  size?: number;
  /** On something light, where cream arms would not show. */
  ink?: boolean;
}) {
  const line = ink ? INK : CREAM;
  return (
    <Svg
      width={size}
      height={Math.round((size * 190) / 216)}
      viewBox="-6 0 216 190"
      importantForAccessibility="no-hide-descendants"
      testID={`bobine-${mood}`}
    >
      <G stroke={line} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <Path d="M78 158V180H68M122 158V180H132" />
        <Path d={ARMS[mood]} />
      </G>
      <Rect x={34} y={30} width={132} height={62} rx={5} fill={CREAM} />
      {STRIPES.map((stripe, i) => (
        <Rect key={stripe} x={34} y={66 + i * 6.5} width={132} height={6.6} fill={stripe} />
      ))}
      <Rect
        x={34}
        y={30}
        width={132}
        height={62}
        rx={5}
        fill="none"
        stroke={line}
        strokeWidth={3}
      />
      <Rect
        x={34}
        y={97}
        width={132}
        height={62}
        rx={8}
        fill="#0D0B0A"
        stroke={line}
        strokeWidth={3}
      />
      {EYES.map((x) => (
        <G key={x}>
          <Circle cx={x} cy={126} r={19} fill="#6B625B" />
          <Circle cx={x} cy={126} r={14.5} fill={CREAM} />
          <Eye mood={mood} x={x} />
        </G>
      ))}
      {MOUTH[mood] ? (
        <Path d={MOUTH[mood]} stroke={CREAM} strokeWidth={4} strokeLinecap="round" fill="none" />
      ) : (
        <Ellipse cx={100} cy={142} rx={5} ry={6} fill={CREAM} />
      )}
      {mood === 'cherche' ? (
        <>
          <Path d="M182 120L176 136" stroke={c.moutarde} strokeWidth={8} strokeLinecap="round" />
          <Circle
            cx={188}
            cy={104}
            r={17}
            fill={c.bleuVert}
            fillOpacity={0.45}
            stroke={c.moutarde}
            strokeWidth={6}
          />
        </>
      ) : null}
      {mood === 'dort' ? (
        <>
          <Text x={168} y={34} fontFamily={theme.fonts.feutre} fontSize={24} fill={CREAM}>
            z
          </Text>
          <Text x={184} y={18} fontFamily={theme.fonts.feutre} fontSize={17} fill={CREAM}>
            z
          </Text>
        </>
      ) : null}
    </Svg>
  );
}

/** Its face alone, where there is no room for the rest. */
export const BobineFace = ({ size = 30 }: { size?: number }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    importantForAccessibility="no-hide-descendants"
    testID="bobine-face"
  >
    <Rect x={6} y={10} width={88} height={43} rx={4} fill={CREAM} />
    {STRIPES.map((stripe, i) => (
      <Rect key={stripe} x={6} y={34 + i * 4.6} width={88} height={4.7} fill={stripe} />
    ))}
    <Rect x={6} y={56} width={88} height={40} rx={6} fill="#0D0B0A" />
    {[28, 72].map((x) => (
      <G key={x}>
        <Circle cx={x} cy={76} r={13} fill="#6B625B" />
        <Circle cx={x} cy={76} r={9.6} fill={CREAM} />
        <Circle cx={x + 1} cy={75} r={4.6} fill={INK} />
      </G>
    ))}
    <Path d="M44 85q6 7 12 0" stroke={CREAM} strokeWidth={3} strokeLinecap="round" fill="none" />
  </Svg>
);

/** One reel of the cassette, drawn as an eye. */
function Eye({ mood, x }: { mood: Mood; x: number }) {
  if (mood === 'dort' || mood === 'content')
    return (
      <Path
        d={mood === 'dort' ? `M${x - 9} 126q9 8 18 0` : `M${x - 8} 129q8 -11 16 0`}
        stroke={INK}
        strokeWidth={4.2}
        strokeLinecap="round"
        fill="none"
      />
    );
  if (mood === 'tourne')
    return (
      <>
        {SPOKES.map((angle) => (
          <Rect
            key={angle}
            x={x - 2}
            y={113}
            width={4}
            height={7}
            fill={INK}
            transform={`rotate(${angle} ${x} 126)`}
          />
        ))}
        <Circle cx={x} cy={126} r={4} fill={INK} />
      </>
    );
  const [dx, dy] = LOOK[mood] as [number, number];
  return (
    <>
      <Circle cx={x + dx} cy={126 + dy} r={7.5} fill={INK} />
      <Circle cx={x + dx + 2.5} cy={123 + dy} r={2.4} fill="#FFFFFF" />
    </>
  );
}
