'use client';
/** Reads Chinese aloud with the browser voice (zh-CN). Recorded native audio replaces this later. */
export function speak(text: string, rate = 0.8) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = rate;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* speech not available */
  }
}
