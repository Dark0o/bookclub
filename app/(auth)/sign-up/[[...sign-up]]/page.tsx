import { SignUp } from '@clerk/nextjs'

const clerkAppearance = {
  variables: {
    colorPrimary: 'oklch(0.205 0 0)',
    colorBackground: 'oklch(1 0 0)',
    colorText: 'oklch(0.145 0 0)',
    colorTextSecondary: 'oklch(0.556 0 0)',
    colorInputBackground: 'oklch(1 0 0)',
    colorInputText: 'oklch(0.145 0 0)',
    borderRadius: '0rem',
    fontFamily: 'var(--font-geist-sans), sans-serif',
    fontFamilyButtons: 'var(--font-mono), monospace',
  },
} as const

export default function SignUpPage() {
  return <SignUp appearance={clerkAppearance} />
}
