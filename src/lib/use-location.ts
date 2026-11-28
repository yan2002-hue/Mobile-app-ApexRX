/** The phone's position, asked only when the person taps "Use my location". */
import * as Location from 'expo-location';
import { useCallback, useState } from 'react';

export type Coords = { lat: number; lng: number };
type State = { coords: Coords | null; status: 'idle' | 'locating' | 'ready' | 'denied' | 'failed' };

let lastKnown: Coords | null = null; // shared across screens for this run of the app

export function useDeviceLocation() {
  const [state, setState] = useState<State>({ coords: lastKnown, status: lastKnown ? 'ready' : 'idle' });

  const locate = useCallback(async (): Promise<Coords | null> => {
    setState((s) => ({ ...s, status: 'locating' }));
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setState({ coords: null, status: 'denied' });
        return null;
      }
      const quick = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
      const position = quick ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      lastKnown = { lat: position.coords.latitude, lng: position.coords.longitude };
      setState({ coords: lastKnown, status: 'ready' });
      return lastKnown;
    } catch {
      setState({ coords: null, status: 'failed' });
      return null;
    }
  }, []);

  return { ...state, locate };
}
