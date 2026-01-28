

## Plan: Update ElevenLabs API Key Secret

### What Happened
The previous API key was missing the "Speech to Text" permission, causing the 401 error. You've now created a new key with the correct permission enabled.

### Action Required
Update the `ELEVENLABS_API_KEY` secret with your newly generated API key.

### Steps
1. I'll prompt you to update the secret value
2. Paste your new ElevenLabs API key (the one you just created with Speech to Text access)
3. The edge function will automatically use the new key
4. Test the voice input on a QR scan duty

### After Update
The voice transcription should work immediately - no code changes needed since the integration is already in place.

