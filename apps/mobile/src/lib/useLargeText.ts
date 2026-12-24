import { useWindowDimensions } from 'react-native';

/** Text made much larger in the phone's settings: what sits side by side goes one under the other. */
export const useLargeText = () => useWindowDimensions().fontScale > 1.3;
