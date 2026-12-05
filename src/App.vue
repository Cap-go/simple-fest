<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { App as CapApp } from '@capacitor/app'
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
import { IonApp, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonPage, IonTitle, IonToolbar } from '@ionic/vue'
import { qrCode, qrCodeOutline, settings, settingsOutline, sync as syncIcon, syncOutline } from 'ionicons/icons'
import CameraScreen from './components/CameraScreen.vue'
import ImportModal from './components/ImportModal.vue'
import OnboardingView from './components/OnboardingView.vue'
import ScanTab from './components/ScanTab.vue'
import SetupTab from './components/SetupTab.vue'
import SyncTab from './components/SyncTab.vue'
import { useFestival } from './composables/useFestival'
import { tapFeedback } from './native/device'
import { nativeChrome, useNativeChrome } from './native/navigation'

type Tab = 'scan' | 'sync' | 'event'

const { db, syncStatus } = useFestival()
const tab = ref<Tab>('scan')
const camera = ref<'scan' | 'join' | null>(null)
const importOpen = ref(false)

const tabs = [
  { id: 'scan' as const, label: 'Scan', icon: qrCodeOutline, activeIcon: qrCode },
  { id: 'sync' as const, label: 'Devices', icon: syncOutline, activeIcon: syncIcon },
  { id: 'event' as const, label: 'Event', icon: settingsOutline, activeIcon: settings },
]
const title = computed(() => (tab.value === 'scan' ? (db.value?.name ?? 'Simple Fest') : tab.value === 'sync' ? 'Devices' : 'Event'))
const syncOn = computed(() => syncStatus.value.mode === 'hosting' || syncStatus.value.mode === 'connected')
const syncLabel = computed(() => {
  if (syncOn.value) return syncStatus.value.peers > 0 ? `${syncStatus.value.peers + 1} devices` : 'Live'
  // Sync off is normal: scans are saved on the phone, so do not call it "Offline".
  return syncStatus.value.mode === 'reconnecting' || syncStatus.value.mode === 'paused' ? 'Reconnecting' : 'This phone'
})

// iOS large titles: big at the top of a page, collapsing to the small centered title on scroll.
const largeTitles = nativeChrome && Capacitor.getPlatform() === 'ios'
const collapsed = ref(false)
watch(tab, () => (collapsed.value = false))

useNativeChrome(
  { visible: computed(() => Boolean(db.value) && !camera.value), title, tab, syncLabel, syncOn, collapsed },
  (next) => selectTab(next),
)

watch(db, (value, previous) => {
  if (!value) {
    camera.value = null
    tab.value = 'scan'
  } else if (!previous) {
    tab.value = 'scan'
  }
})

function onImported() {
  importOpen.value = false
  tab.value = 'scan'
}

const content = ref<InstanceType<typeof IonContent> | null>(null)

function selectTab(next: Tab) {
  // Tapping the tab you are on scrolls it back to the top, like native tab bars.
  if (next === tab.value) {
    void content.value?.$el.scrollToTop(300)
    return
  }
  tab.value = next
  void tapFeedback()
}

// Android back: close the scanner, then return to the Scan tab, then send the app to the background.
// Without a backButton listener Capacitor ignores the gesture entirely; with one, Ionic also
// dismisses open sheets, alerts and the import modal (priority 100) before these handlers run.
function onIonBackButton(event: Event) {
  const { register } = (event as CustomEvent<{ register: (priority: number, handler: () => void) => void }>).detail
  register(10, () => {
    if (camera.value) {
      camera.value = null
    } else if (db.value && tab.value !== 'scan') {
      tab.value = 'scan'
    } else {
      void CapApp.minimizeApp()
    }
  })
}

let backListener: PluginListenerHandle | undefined
onMounted(async () => {
  if (Capacitor.getPlatform() !== 'android') return
  document.addEventListener('ionBackButton', onIonBackButton)
  backListener = await CapApp.addListener('backButton', () => undefined)
})
onBeforeUnmount(() => {
  document.removeEventListener('ionBackButton', onIonBackButton)
  void backListener?.remove()
})
</script>

<template>
  <IonApp>
    <CameraScreen v-if="camera" :mode="camera" @close="camera = null" />

    <OnboardingView v-else-if="!db" @import="importOpen = true" @join="camera = 'join'" />

    <IonPage v-else>
      <IonHeader v-if="!nativeChrome" class="ion-no-border">
        <IonToolbar>
          <IonTitle>{{ title }}</IonTitle>
          <IonButtons slot="end">
            <IonButton
              :class="['sync-chip', { on: syncOn }]"
              :aria-label="`Device sync: ${syncStatus.message}`"
              @click="selectTab('sync')"
            >
              <span class="dot" aria-hidden="true" />
              {{ syncLabel }}
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <!-- Web content scrolls in its own view, so iOS cannot draw its scroll-edge effect under native bars. -->
      <div v-if="nativeChrome" class="native-edge top" aria-hidden="true" />
      <IonContent
        ref="content"
        :class="{ 'native-insets': nativeChrome, 'large-titles': largeTitles }"
        :scroll-y="tab !== 'scan'"
        :scroll-events="nativeChrome"
        @ion-scroll="collapsed = $event.detail.scrollTop > 36"
      >
        <ScanTab v-if="tab === 'scan'" @scan="camera = 'scan'" />
        <SyncTab v-else-if="tab === 'sync'" @scan-invite="camera = 'join'" />
        <SetupTab v-else @import="importOpen = true" />
      </IonContent>

      <IonFooter v-if="!nativeChrome" class="tab-footer">
        <nav class="tab-bar" aria-label="Sections">
          <button
            v-for="item in tabs"
            :key="item.id"
            type="button"
            :class="['pressable', { selected: tab === item.id }]"
            :aria-current="tab === item.id ? 'page' : undefined"
            @click="selectTab(item.id)"
          >
            <IonIcon :icon="tab === item.id ? item.activeIcon : item.icon" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </button>
        </nav>
      </IonFooter>
    </IonPage>

    <ImportModal :open="importOpen" @close="importOpen = false" @imported="onImported" />
  </IonApp>
</template>

<style scoped>
ion-title {
  font-weight: 800;
}

.native-edge {
  position: fixed;
  left: 0;
  right: 0;
  z-index: 20;
  pointer-events: none;
}

.native-edge.top {
  top: 0;
  height: calc(max(var(--cap-native-navigation-top, 0px), env(safe-area-inset-top)) + 12px);
  background: linear-gradient(var(--ion-background-color) 70%, rgba(var(--ion-background-color-rgb), 0));
}

/* Native bars sit over the WebView. The plugin publishes their sizes as CSS vars; when iOS hosts the
   WebView in its own tab controller the bar height arrives as safe area instead, so take the larger.
   On iOS the top padding stays at the large-title height (96pt) so content does not jump when it collapses. */
.native-insets {
  --padding-top: max(var(--cap-native-navigation-top, 0px), env(safe-area-inset-top));
  --padding-bottom: calc(max(var(--cap-native-navigation-bottom, 0px), env(safe-area-inset-bottom)) + 16px);
  --padding-start: max(var(--cap-native-navigation-left, 0px), env(safe-area-inset-left));
  --padding-end: max(var(--cap-native-navigation-right, 0px), env(safe-area-inset-right));
}

.native-insets.large-titles {
  --padding-top: max(var(--cap-native-navigation-top, 0px), calc(env(safe-area-inset-top) + 96px));
}

.sync-chip {
  --padding-start: 12px;
  --padding-end: 12px;
  --border-radius: 99px;
  --background: var(--app-surface-2);
  --color: var(--app-muted);
  height: 32px;
  font-size: 0.85rem;
  font-weight: 600;
}

.sync-chip .dot {
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: 50%;
  background: var(--ion-color-medium);
}

.sync-chip.on {
  --background: rgba(var(--ion-color-success-rgb), 0.14);
  --color: var(--ion-color-success);
}

.sync-chip.on .dot {
  background: var(--ion-color-success);
}

.tab-footer {
  border-top: 1px solid var(--app-line);
  background: var(--ion-tab-bar-background);
  backdrop-filter: saturate(180%) blur(20px);
}

.tab-bar {
  display: flex;
  max-width: var(--app-max);
  margin: 0 auto;
  padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
}

.tab-bar button {
  flex: 1;
  display: grid;
  justify-items: center;
  gap: 2px;
  min-height: 56px;
  padding: 8px 0 6px;
  border: 0;
  background: transparent;
  color: var(--app-muted);
  font: inherit;
  font-size: 0.72rem;
  font-weight: 600;
}

.tab-bar ion-icon {
  font-size: 1.5rem;
}

.tab-bar button.selected {
  color: var(--ion-color-primary);
}
</style>
