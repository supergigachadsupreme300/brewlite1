import './globals.css'
import React from 'react'

import {
  CartBadge,
  CartProvider,
} from '../features/cart'

import { AuthGuard } from '../components/common/AuthGuard'

export const metadata = {
  title: 'BrewLite',
  description: 'BrewLite frontend scaffold',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="vi">
      <body>
        <CartProvider>
          <AuthGuard>
            <CartBadge />

            <main className="min-h-screen bg-gray-50 text-gray-900">
              {children}
            </main>
          </AuthGuard>
        </CartProvider>
      </body>
    </html>
  )
}
