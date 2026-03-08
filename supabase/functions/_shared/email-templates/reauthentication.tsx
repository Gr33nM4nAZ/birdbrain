/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your BirdBrain verification code</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img
          src="https://wkejamocxfgqqtqwgpby.supabase.co/storage/v1/object/public/email-assets/birdbrain-logo.png"
          alt="BirdBrain Logo"
          width="64"
          height="64"
          style={logo}
        />
        <Heading style={h1}>Confirm it's you</Heading>
        <Text style={text}>Use this code to verify your identity:</Text>
        <Text style={codeStyle}>{token}</Text>
        <Text style={footer}>
          This code expires shortly. If you didn't request it, you can safely ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ReauthenticationEmail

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
const codeStyle = {
  fontFamily: "'Courier New', Courier, monospace",
  fontSize: '28px',
  fontWeight: 'bold' as const,
  color: '#275C3B',
  letterSpacing: '4px',
  margin: '0 0 32px',
}
const footer = { fontSize: '12px', color: '#a39888', margin: '32px 0 0' }
