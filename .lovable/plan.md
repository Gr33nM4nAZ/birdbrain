

# Update ElevenLabs API Key and Test TTS

## Steps

1. Use the `add_secret` tool to prompt you for the new `ELEVENLABS_API_KEY` value (this overwrites the existing one)
2. Redeploy the `elevenlabs-tts` edge function to ensure it picks up the updated secret
3. Call the edge function directly with a test phrase (e.g., "We got 3 blue eggs from the coop") to verify it returns audio successfully
4. Check edge function logs to confirm no permission errors

## No Code Changes Required

This is purely a secret update and verification -- no files need to be modified.

