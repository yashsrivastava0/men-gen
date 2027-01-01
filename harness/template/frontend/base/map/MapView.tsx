/**
 * Places on the phone's own map, with a pin for each. A phone that cannot draw one (no pins to centre on, or Android
 * without a Google Maps key, which would stop the app) gets the drawn map.
 */
import Constants from 'expo-constants';
import { Platform, View } from 'react-native';
import { useTheme } from '@theme';
import { BEHIND } from '../effects/behind';
import { Txt } from '../layout/Txt';
import { Press } from '../press/Press';
import { DrawnMap } from './DrawnMap';
import type { MapPin, MapViewProps } from './pins';

export type { MapPin, MapViewProps } from './pins';

/** All pins in view with some room around them; never closer than a few streets. */
function regionOf(pins: MapPin[]) {
  const [lats, lons] = [pins.map((pin) => pin.latitude), pins.map((pin) => pin.longitude)];
  const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
  return { latitude: (south + north) / 2, longitude: (west + east) / 2, latitudeDelta: Math.max(0.01, (north - south) * 1.6), longitudeDelta: Math.max(0.01, (east - west) * 1.6) };
}

export function MapView(props: MapViewProps) {
  const theme = useTheme();
  const { testID, label, pins, onPin, selected = null, height = 240 } = props;
  if (!pins.length || (Platform.OS === 'android' && !Constants.expoConfig?.android?.config?.googleMaps?.apiKey)) return <DrawnMap {...props} />;
  // Asked for only here: a build without the map library breaks this one part and nothing else.
  const { default: Maps, Marker } = require('react-native-maps') as typeof import('react-native-maps');
  return (
    <View testID={testID} style={{ height, overflow: 'hidden', borderRadius: theme.radius.l, backgroundColor: theme.tone.card }}>
      {/* The pins as a plain list behind the map, for a screen reader. */}
      <View role="list" aria-label={label} style={BEHIND}>
        {pins.map((pin) => (
          <Press key={pin.id} testID={`${testID}:${pin.id}`} label={pin.label} onPress={() => onPin?.(pin.id)} selected={pin.id === selected}>
            <Txt role="note">{pin.label}</Txt>
          </Press>
        ))}
      </View>
      <Maps key={pins.map((pin) => pin.id).join()} style={BEHIND} initialRegion={regionOf(pins)} userInterfaceStyle={theme.dark ? 'dark' : 'light'} toolbarEnabled={false}>
        {pins.map((pin) => (
          <Marker key={pin.id} identifier={pin.id} coordinate={{ latitude: pin.latitude, longitude: pin.longitude }} title={pin.label} titleVisibility="visible"
            pinColor={pin.id === selected ? theme.tone.main : theme.tone.second} onPress={() => onPin?.(pin.id)} />
        ))}
      </Maps>
    </View>
  );
}
