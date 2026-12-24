import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { theme } from '@spinema/shared';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Icon } from './Icon';
import type { IconName } from './icons';

export interface TicketMessage {
  /** Changes for every new message. */
  id: number;
  icon: IconName;
  text: string;
  undo?: () => void;
}

/** How long it stays: the phone gives more time to those who asked for it. */
const LIFE = 6000;
const NOTCH = 10;

/** A cinema ticket: straight edges, with half a hole bitten out of both sides. */
const shape = (w: number, h: number) =>
  `M0 0H${w}V${h / 2 - NOTCH}A${NOTCH} ${NOTCH} 0 0 0 ${w} ${h / 2 + NOTCH}V${h}H0V${h / 2 + NOTCH}A${NOTCH} ${NOTCH} 0 0 0 0 ${h / 2 - NOTCH}Z`;

/**
 * What just happened, printed on a ticket at the bottom of the page, with « Annuler » on its
 * stub. It covers nothing for long: it leaves by itself, or with the next one.
 */
export function Ticket({ message, onGone }: { message: TicketMessage; onGone: () => void }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const still = useReduceMotion();
  const rise = useRef(new Animated.Value(0)).current;
  const gone = useRef(onGone);
  gone.current = onGone;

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
    void AccessibilityInfo.getRecommendedTimeoutMillis(LIFE)
      .catch(() => LIFE)
      .then((ms) => {
        if (!left) timer = setTimeout(() => gone.current(), ms);
      });
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [message.id]);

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
      <View style={styles.words} accessible accessibilityLiveRegion="polite">
        <Icon name={message.icon} size={30} color={theme.colors.feutre} />
        <Text style={styles.text}>{message.text}</Text>
      </View>
      {message.undo ? (
        <>
          {/* Out of the flow: a line as tall as the ticket must not make it taller. */}
          <View style={styles.cut}>
            <Svg width={3} height="100%" style={StyleSheet.absoluteFill}>
              <Line
                x1={1.5}
                y1={2}
                x2={1.5}
                y2="100%"
                stroke={theme.colors.feutre}
                strokeOpacity={0.55}
                strokeWidth={3}
                strokeDasharray="7 5"
              />
            </Svg>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Annuler"
            accessibilityHint={`Revient sur : ${message.text}`}
            onPress={message.undo}
            style={styles.undo}
          >
            <Icon name="annuler" size={22} color={theme.colors.feutre} />
            <Text style={styles.undoText}>Annuler</Text>
          </Pressable>
        </>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ticket: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    // Lifts the ticket off the page, holes included (phones before Android 12 go without).
    filter: [{ dropShadow: { offsetX: 0, offsetY: 6, standardDeviation: 5, color: '#00000099' } }],
  },
  words: {
    flex: 1,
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
  undoText: { fontFamily: theme.fonts.texteFort, fontSize: 16, color: theme.colors.feutre },
});
