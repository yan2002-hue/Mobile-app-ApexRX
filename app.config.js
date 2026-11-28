/**
 * Extends app.json. Android store builds show maps with Google Maps, which
 * needs an API key ("Maps SDK for Android", restricted to the package
 * rw.apexrx.patient and the signing certificate). Set it when building, never
 * in the repository:
 *
 *   GOOGLE_MAPS_API_KEY=... npx eas-cli@latest build -p android
 *
 * (or as an EAS environment variable). Expo Go and iOS (Apple Maps) need no key.
 */
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return config;
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey: key }]],
  };
};
