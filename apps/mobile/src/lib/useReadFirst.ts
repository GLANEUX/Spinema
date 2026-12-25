import { useEffect, useRef } from 'react';
import { AccessibilityInfo, type HostInstance } from 'react-native';

/** Time for what has just been drawn to exist for TalkBack too. */
const DRAWN = 150;

/** `ref` of what TalkBack reads first when something new covers the page, each time `when` changes. */
export function useReadFirst<T extends HostInstance>(when: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
    }, DRAWN);
    return () => clearTimeout(timer);
  }, [when]);
  return ref;
}
