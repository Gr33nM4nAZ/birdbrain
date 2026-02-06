

# Plan: Update Cookie Consent, Terms of Service, and Privacy Policy

## Overview

The legal documents need to be updated to reflect several features that have been implemented but are not fully covered:

| Feature | Current Coverage | Needs Update |
|---------|-----------------|--------------|
| Google OAuth | Not mentioned | Yes - Third-party authentication |
| Voice Commands (ElevenLabs) | Not mentioned | Yes - Microphone access, audio data |
| AI Processing (Gemini) | Partially in Privacy | Yes - More details needed |
| QR Code Scanning | Not mentioned | Yes - Camera access |
| Farm Team/Roles | Partially covered | Minor update |
| Referral System | Not mentioned | Yes |
| Credits System | Not mentioned | Yes |
| PWA/Offline Mode | Not mentioned | Yes - Local storage |

## File Changes

### 1. Cookie Consent (`src/components/CookieConsent.tsx`)

**Current Issue:** The cookie consent is too generic and doesn't mention:
- Third-party services (Google OAuth, ElevenLabs)
- Session management cookies
- Offline data caching

**Updates:**
- Add mention of third-party authentication providers
- Mention audio/voice data handling
- Clarify offline data storage

```typescript
// Update the consent text to be more comprehensive:
<p className="text-sm text-foreground">
  We use cookies and local storage to: keep you signed in, enable offline mode, 
  remember your preferences, and connect to third-party services (Google Sign-In, 
  ElevenLabs voice). By continuing, you accept our{" "}
  <Link to="/privacy">Privacy Policy</Link> and{" "}
  <Link to="/terms">Terms of Service</Link>.
</p>
```

### 2. Terms of Service (`src/pages/Terms.tsx`)

**New Sections to Add:**

**Section: Third-Party Authentication**
```text
- Google Sign-In integration
- User data received from providers (email, name, profile picture)
- OAuth token handling
```

**Section: Voice & Audio Features**
```text
- Microphone access for egg collection commands
- ElevenLabs transcription service (third-party processor)
- No permanent audio storage (transcripts only)
- Voice data is processed in real-time
```

**Section: AI-Powered Features**
```text
- Natural language processing for voice commands
- AI uses Lovable AI (Gemini) for parsing
- No personally identifiable information sent to AI
- Context-limited to farm colors and nesting box names
```

**Section: Camera & QR Code Features**
```text
- QR code scanning for duty workflows
- Camera access on-demand (not persistent)
- QR data links to farm duties only
```

**Section: Credits & Referral System**
```text
- How credits are earned
- Referral code tracking
- Reward distribution
```

**Section: Offline Mode & Local Storage**
```text
- Data syncs when online
- What is stored locally
- PWA installation consent
```

**Updates to Existing Sections:**
- Update "Description of Service" to mention voice control, AI, QR codes
- Update "User Content" to include voice transcripts and audio permissions

### 3. Privacy Policy (`src/pages/Privacy.tsx`)

**New Sections to Add:**

**Section: Third-Party Services**
```text
- Google (OAuth authentication)
- ElevenLabs (voice transcription)
- Lovable AI/Gemini (command parsing)
- Data shared with each service
- Links to their privacy policies
```

**Section: Voice & Audio Data**
```text
- Microphone permission required for voice commands
- Audio is streamed to ElevenLabs for transcription
- We do not permanently store audio recordings
- Only text transcripts may be logged for debugging
- You control when the microphone is active
```

**Section: Camera Access**
```text
- Camera used for QR code scanning
- No images are stored or transmitted
- Permission is requested on-demand
```

**Section: Offline Data & PWA**
```text
- Service worker caching
- IndexedDB for offline egg collection
- Data syncs when connectivity restored
- How to clear cached data
```

**Section: Credits & Referral Data**
```text
- How referral codes are tracked
- Credit earning and usage data
- No sharing of referral data with third parties
```

**Updates to Existing Sections:**
- Expand "Information We Collect" to include voice transcripts, camera permissions
- Expand "How We Use Your Information" to include AI processing
- Update "Cookies and Tracking" to be more specific about localStorage usage

### 4. Discoverability TOS Dialog (`src/components/DiscoverabilityTOSDialog.tsx`)

**Minor Update:**
- Add note that discoverable profiles may appear in AI training datasets
- Clarify that voice recordings are NOT shared publicly

## Implementation Summary

| File | Type of Change |
|------|----------------|
| `src/components/CookieConsent.tsx` | Update consent text |
| `src/pages/Terms.tsx` | Add 6 new sections, update 2 existing |
| `src/pages/Privacy.tsx` | Add 5 new sections, update 4 existing |
| `src/components/DiscoverabilityTOSDialog.tsx` | Minor text update |

## Technical Details

### Cookie Consent Update

The cookie banner text needs to clearly indicate:
1. Authentication cookies (sessions)
2. Preference cookies (theme, settings)
3. Offline storage (IndexedDB, localStorage)
4. Third-party connections (Google, ElevenLabs)

### Terms of Service Additions

Add after Section 7 (Founding Member Program):

**Section 8: Third-Party Authentication**
- When you sign in with Google, we receive your email, name, and profile picture
- We use this to create/link your BirdBrain account
- Google's terms apply to data they collect

**Section 9: Voice & Audio Features**
- Voice commands require microphone permission
- Audio is processed by ElevenLabs for transcription
- No audio is stored permanently
- Transcripts may be logged temporarily for debugging
- You can disable voice at any time

**Section 10: AI-Powered Features**
- Voice commands are parsed using AI (Gemini via Lovable AI)
- Only command text is sent (no personal info)
- AI responses are used to interpret your intent

**Section 11: Camera & QR Codes**
- QR scanning requires camera permission
- No images are stored or transmitted
- QR codes link to your farm's duties

**Section 12: Credits & Referrals**
- Credits are earned for contributions (breed images, etc.)
- Referral codes track who invited whom
- Rewards are granted per our discretion

**Section 13: Offline Mode**
- The app can work offline using cached data
- Data syncs when you're back online
- You can install as a PWA for full offline support

Renumber existing sections 8-10 to 14-16.

### Privacy Policy Additions

Add after Section 6 (Cookies and Tracking):

**Section 7: Third-Party Services**
We integrate with the following services:
- **Google Sign-In**: Email, name, profile picture for authentication
- **ElevenLabs**: Audio streams for voice transcription
- **Lovable AI (Gemini)**: Text commands for parsing

Each service has its own privacy policy.

**Section 8: Voice & Audio Data**
- Voice features require microphone permission
- Audio is streamed in real-time to ElevenLabs
- We do NOT store audio recordings
- Text transcripts may be logged temporarily
- You control the microphone button

**Section 9: Camera Access**
- QR scanning requires camera permission
- No images are saved or uploaded
- Permission is only requested when needed

**Section 10: Offline Storage**
- We use IndexedDB and localStorage for offline mode
- This includes cached duty data, egg collections
- Data syncs automatically when online
- Clear browser data to remove cached content

Renumber remaining sections accordingly.

## Result After Implementation

1. **Legal Compliance**: Full disclosure of all data collection and third-party services
2. **User Trust**: Transparent about voice/audio handling (no permanent storage)
3. **Feature Coverage**: All current features documented
4. **GDPR/CCPA Ready**: Clear explanation of data rights and controls

