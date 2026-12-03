import { ToastAndroid } from "react-native";

export function showAndroidToast(message: string, durationMs: number | null): void {
  const duration =
    durationMs !== null && durationMs <= 2500 ? ToastAndroid.SHORT : ToastAndroid.LONG;
  ToastAndroid.showWithGravity(message, duration, ToastAndroid.TOP);
}
