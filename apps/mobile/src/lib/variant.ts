import Constants from 'expo-constants';

export type Variant = 'development' | 'preview' | 'refonte' | 'production';

/** Which build is running (see app.config.ts). */
export const variant: Variant =
  (Constants.expoConfig?.extra?.variant as Variant | undefined) ?? 'development';

/** Scotch label shown on non-production builds, so préprod is never mistaken for the real app. */
export const variantLabel: string | null = {
  development: 'dev',
  preview: 'préprod',
  refonte: 'refonte',
  production: null,
}[variant];

/** A version as people read it: 0.2.0 → V0.2, 1.0.0 → V1, 1.2.53 → V1.2.53 (docs/deploiement.md). */
export const versionLabel = (version: string) => `V${version.replace(/(\.0){1,2}$/, '')}`;

export const versionName = versionLabel(Constants.expoConfig?.version ?? '0.0.0');
