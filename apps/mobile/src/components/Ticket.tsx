import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { theme } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Icon } from './Icon';
import { Opinion, QUESTION } from './Opinion';
import type { IconName } from './icons';
import { Text } from './Text';

export interface TicketMessage {
  /** Changes for every new message. */
  id: number;
  icon: IconName;
  text: string;
  undo?: () => void;
  /** Asks « Tu l'as aimé ? » under the message. */
  onOpinion?: (liked: boolean) => void;
}

/** How long it stays: the phone gives more time to those who asked for it. */
const LIFE = 6000;
/** Longer with a question on it. */
const ASKING = 12_000;
const NOTCH = 10;

/** A cinema ticket: straight edges, with half a hole bitten out of both sides. */
const shape = (w: number, h: number) =>
  `M0 0H${w}V${h / 2 - NOTCH}A${NOTCH} ${NOTCH} 0 0 0 ${w} ${h / 2 + NOTCH}V${h}H0V${h / 2 + NOTCH}A${NOTCH} ${NOTCH} 0 0 0 0 ${h / 2 - NOTCH}Z`;

/**
 * What just happened, printed on a ticket over the page, with « Annuler » on its
 * stub. It covers nothing for long: it leaves by itself, or with the next one.
 */
export function Ticket({ message, onGone }: { message: TicketMessage; onGone: () => void }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const still = useReduceMotion();
  // « Annuler » then goes under the message, which keeps the whole width.
  const large = useLargeText();
  const rise = useRef(new Animated.Value(0)).current;
  const gone = useRef(onGone);
  gone.current = onGone;
  const { onOpinion } = message;
  const life = onOpinion ? ASKING : LIFE;

  useEffect(() => {
    rise.setValue(0);
    Animated.timing(rise, {
      toValue: 1,
      duration: still ? 0 : 220,
      useNativeDriver: true,
    }).start();
  }, [message.id, rise, still]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let left = false;
    void AccessibilityInfo.getRecommendedTimeoutMillis(life)
      .catch(() => life)
      .then((ms) => {
        if (!left) timer = setTimeout(() => gone.current(), ms);
      });
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [message.id, life]);

  return (
    <Animated.View
      style={[
        styles.ticket,
        {
          opacity: rise,
          transform: [
            { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) },
          ],
        },
      ]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      testID="ticket"
    >
      {size ? (
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
          <Path d={shape(size.w, size.h)} fill={theme.colors.moutarde} />
        </Svg>
      ) : null}
      <View style={[styles.row, large && styles.stacked]}>
        <View
          style={[styles.words, !large && styles.beside]}
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={onOpinion ? `${message.text}. ${QUESTION}` : message.text}
        >
          <Icon name={message.icon} size={30} color={theme.colors.feutre} />
          <Text style={styles.text}>{message.text}</Text>
        </View>
        {message.undo ? (
          <>
            {onOpinion || large ? null : (
              // Out of the flow: a line as tall as the ticket must not make it taller.
              <View style={styles.cut}>
                <Svg width={3} height="100%" style={StyleSheet.absoluteFill}>
                  <Line x1={1.5} y1={2} x2={1.5} y2="100%" {...DASHES} />
                </Svg>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Annuler"
              accessibilityHint={`Revient sur : ${message.text}`}
              onPress={message.undo}
              style={[styles.undo, large && styles.under]}
            >
              <Icon name="annuler" size={22} color={theme.colors.feutre} />
              <Text style={styles.undoText}>Annuler</Text>
            </Pressable>
          </>
        ) : null}
      </View>
      {onOpinion ? (
        <View style={styles.asks}>
          <Svg width="100%" height={3}>
            <Line x1={0} y1={1.5} x2="100%" y2={1.5} {...DASHES} />
          </Svg>
          <Opinion onPick={onOpinion} />
        </View>
      ) : null}
    </Animated.View>
  );
}

const DASHES = {
  stroke: theme.colors.feutre,
  strokeOpacity: 0.55,
  strokeWidth: 3,
  strokeDasharray: '7 5',
};
const styles = StyleSheet.create({
  ticket: {
    // Lifts the ticket off the page, holes included (phones before Android 12 go without).
    filter: [{ dropShadow: { offsetX: 0, offsetY: 6, standardDeviation: 5, color: '#00000099' } }],
  },
  row: { minHeight: 76, flexDirection: 'row', alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  asks: { gap: 9, paddingHorizontal: 24, paddingBottom: 14 },
  beside: { flex: 1 },
  words: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 24,
    paddingRight: 10,
    paddingVertical: 12,
  },
  text: {
    flex: 1,
    fontFamily: theme.fonts.texteFort,
    fontSize: 17,
    lineHeight: 22,
    color: theme.colors.feutre,
  },
  cut: { width: 3, alignSelf: 'stretch' },
  undo: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 12,
    paddingRight: 20,
  },
  under: { alignSelf: 'flex-end' },
  undoText: { fontFamily: theme.fonts.texteFort, fontSize: 16, color: theme.colors.feutre },
});
