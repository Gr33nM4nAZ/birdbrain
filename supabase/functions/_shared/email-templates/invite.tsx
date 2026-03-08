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
  Link,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
}

export const InviteEmail = ({
  siteName,
  siteUrl,
  confirmationUrl,
}: InviteEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>You've been invited to join a farm on BirdBrain</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img
          src="https://wkejamocxfgqqtqwgpby.supabase.co/storage/v1/object/public/email-assets/birdbrain-logo.png"
          alt="BirdBrain Logo"
          width="64"
          height="64"
          style={logo}
        />
        <Heading style={h1}>You're invited! 🎉</Heading>
        <Text style={text}>
          Someone on{' '}
          <Link href={siteUrl} style={link}>
            <strong>BirdBrain</strong>
          </Link>{' '}
          wants you on their farm team. Tap below to accept and create your account.
        </Text>
        <Button style={button} href={confirmationUrl}>
          Accept Invitation
        </Button>
        <Text style={footer}>
          Wasn't expecting this? You can safely ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default InviteEmail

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
const link = { color: '#275C3B', textDecoration: 'underline' }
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
