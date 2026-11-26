import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import { Providers } from './providers'
import { Toaster } from 'react-hot-toast'
import CryptoTicker from './components/CryptoTicker' 
import TawkChat from '@/components/TawkChat'
import WhatsAppChatWidget from '@/components/WhatsAppChatWidget'

const inter = localFont({
  src: './fonts/Inter-Variable.ttf',
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'APXFUND',
  description: 'Investment Platform',
  icons: {
    icon: '/logo.png',
  },
}

const whatsappChatEnabled = process.env.NEXT_PUBLIC_WHATSAPP_CHAT_ENABLED === 'true'
  && Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN
    && process.env.WHATSAPP_PHONE_NUMBER_ID
    && process.env.ADMIN_WHATSAPP_NUMBER
  )

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>
          {children}
          
          {/* This renders your custom component with the correct initialization key */}
      <TawkChat />
          {whatsappChatEnabled && <WhatsAppChatWidget />}
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: '#1a1a2e',
                color: '#fff',
                border: '1px solid #c9a84c',
              },
            }}
          />
        </Providers>
      </body>
    </html>
  )
}
