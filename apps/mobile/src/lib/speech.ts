import * as Speech from 'expo-speech';

/** Reads Chinese aloud with the device voice (zh-CN). */
export function speak(text: string, rate = 0.85) {
  Speech.stop();
  Speech.speak(text, { language: 'zh-CN', rate });
}
