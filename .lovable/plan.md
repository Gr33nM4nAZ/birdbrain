

## Plan: BirdBrain Mobile App Setup with Capacitor

### Overview

Set up Capacitor to wrap the existing BirdBrain web app as a native mobile app for both iOS and Android app stores, while also enabling PWA functionality for users who prefer browser installation.

---

### Phase 1: PWA Configuration

Add Progressive Web App support so users can install directly from their browser.

**Changes:**
1. Install `vite-plugin-pwa` package
2. Configure PWA manifest in `vite.config.ts` with app name, icons, theme colors
3. Add mobile-optimized meta tags to `index.html`
4. Create PWA icons in `/public` folder (multiple sizes)
5. Create optional `/install` page with install instructions

**Result:** Users visiting birdbrain.site on mobile can "Add to Home Screen" for an app-like experience.

---

### Phase 2: Capacitor Setup

Initialize Capacitor for native iOS and Android builds.

**Install Dependencies:**
```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
```

**Initialize Capacitor:**
```bash
npx cap init
```

**Configuration (`capacitor.config.ts`):**
```typescript
{
  appId: 'app.lovable.8a6421c067da4412a7e72f4c83ebcaeb',
  appName: 'birdybrain',
  webDir: 'dist',
  server: {
    url: 'https://8a6421c0-67da-4412-a7e7-2f4c83ebcaeb.lovableproject.com?forceHideBadge=true',
    cleartext: true
  }
}
```

The `server.url` enables **hot-reload** during development - changes you make in Lovable will instantly appear on your phone!

---

### Phase 3: Native Platform Setup (Your Computer)

After exporting to GitHub and cloning locally:

**For iOS (requires Mac with Xcode):**
```bash
npm install
npx cap add ios
npx cap update ios
npm run build
npx cap sync
npx cap run ios
```

**For Android (requires Android Studio):**
```bash
npm install
npx cap add android
npx cap update android
npm run build
npx cap sync
npx cap run android
```

---

### Phase 4: Mobile-Specific Optimizations

**Files to update:**

| File | Change |
|------|--------|
| `vite.config.ts` | Add PWA plugin with manifest configuration |
| `index.html` | Add mobile meta tags, apple-touch-icon, theme-color |
| `capacitor.config.ts` | **NEW** - Capacitor configuration with hot-reload |
| `public/manifest.json` | **NEW** - PWA manifest with icons and app info |
| `public/icons/` | **NEW** - App icons in multiple sizes (192x192, 512x512) |

---

### Phase 5: Your Local Setup Steps

After I make the code changes, you'll need to:

1. **Export to GitHub** via Settings → GitHub → Export
2. **Clone the repo** to your local machine
3. **Install dependencies**: `npm install`
4. **Add platforms**: `npx cap add ios` and/or `npx cap add android`
5. **Build and sync**: `npm run build && npx cap sync`
6. **Run on device**: `npx cap run ios` or `npx cap run android`

For iOS, you'll need a Mac with Xcode. For Android, you need Android Studio installed.

---

### App Store Publishing (Future)

Once the app is working on your device:

**iOS App Store:**
- Requires Apple Developer account ($99/year)
- Build archive in Xcode → Upload to App Store Connect
- App review typically takes 1-3 days

**Google Play Store:**
- Requires Google Play Developer account ($25 one-time)
- Build signed APK/AAB in Android Studio
- Upload to Google Play Console

---

### What Works in Native App

All existing features will work:
- Voice-first egg collection with ElevenLabs
- QR code scanning and generation
- Audio feedback tones
- All dashboard and management screens
- Push notifications (with additional Capacitor plugin)

---

### Summary

| Deployment | How Users Access |
|------------|------------------|
| Web | birdbrain.site in browser |
| PWA | "Add to Home Screen" from browser |
| iOS | Download from App Store |
| Android | Download from Google Play |

All four share the same codebase - build once, deploy everywhere.

