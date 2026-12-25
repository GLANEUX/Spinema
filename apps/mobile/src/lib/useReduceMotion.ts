import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useComfort } from './comfort';

/** « Moins d'animations » in « Réglages », or the phone's own « Supprimer les animations ». */
export function useReduceMotion(): boolean {
  const calm = useComfort('calm');
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduce)
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => subscription.remove();
  }, []);
  return calm || reduce;
}
