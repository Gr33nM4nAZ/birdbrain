/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

interface MagicLinkEmailProps {
  siteName: string
  confirmationUrl: string
}

export const MagicLinkEmail = ({
  siteName,
  confirmationUrl,
}: MagicLinkEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your BirdBrain sign-in link is ready</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img
          src="https://wkejamocxfgqqtqwgpby.supabase.co/storage/v1/object/public/email-assets/birdbrain-logo.png"
          alt="BirdBrain Logo"
          width="64"
          height="64"
          style={logo}
        />
        <Heading style={h1}>Your sign-in link</Heading>
        <Text style={text}>
          Tap the button below to sign in to BirdBrain. This link expires shortly, so don't wait too long!
        </Text>
        <Button style={button} href={confirmationUrl}>
          Sign In to BirdBrain
        </Button>
        <Text style={footer}>
          If you didn't request this link, you can safely ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default MagicLinkEmail

const main = { backgroundColor: '#ffffff', fontFamily: "'Georgia', 'Times New Roman', serif" }
const container = { padding: '32px 28px', maxWidth: '480px', margin: '0 auto' }
const logo = { margin: '0 0 20px' }
const h1 = {
  fontSize: '24px',
  fontWeight: 'bold' as const,
  color: '#312318',
  margin: '0 0 20px',
}
const text = {
  fontSize: '15px',
  color: '#847162',
  lineHeight: '1.6',
  margin: '0 0 24px',
}
const button = {
  backgroundColor: '#275C3B',
  color: '#FDFAF5',
  fontSize: '15px',
  fontWeight: '600' as const,
  borderRadius: '8px',
  padding: '14px 24px',
  textDecoration: 'none',
}
const footer = { fontSize: '12px', color: '#a39888', margin: '32px 0 0' }
