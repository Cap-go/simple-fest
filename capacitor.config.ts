import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'ee.forgr.festivalscan',
  appName: 'Simple Fest',
  webDir: 'dist',
  // Ionic scrolls inside ion-content; the page itself should not bounce like a website.
  // No long-press link previews on the About links: native apps do not peek into web pages.
  // No global backgroundColor: the default iOS web view background already follows light and dark mode,
  // and the camera preview needs the web view to stay transparent while scanning.
  ios: { scrollEnabled: false, allowsLinkPreview: false },
  plugins: {
    CameraPreview: {
      disableAudio: true,
    },
    CapacitorUpdater: {
      autoUpdate: true,
    },
    SplashScreen: {
      // Hidden from main.ts once Vue has mounted.
      launchAutoHide: false,
      backgroundColor: '#000000',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      // Capacitor 9 changed the Android default to 0; keep the Capacitor 8 fade.
      launchFadeOutDuration: 200,
    },
    NativeAudio: {
      // Only short local scan sounds; skip the HLS player.
      hls: false,
    },
    Keyboard: {
      resizeOnFullScreen: true,
    },
    SystemBars: {
      // Capacitor 9 defaults Android to 'native'; keep the Capacitor 8 behavior the safe-area CSS relies on.
      insetsHandling: 'css',
    },
  },
}

export default config
