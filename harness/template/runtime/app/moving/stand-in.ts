/**
 * For practice builds only. Their screens cannot tell from the data which mode of the sheet they are in, so a starting
 * state may say it in the address. A screen a model wrote takes its mode from its data and never asks this.
 */
import { useLocalSearchParams } from 'expo-router';

export function useStandInMode(): string | null {
  const asked = useLocalSearchParams()['stand_in_mode'];
  return typeof asked === 'string' ? asked : null;
}
