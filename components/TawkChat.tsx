'use client'
import { useEffect } from 'react'

export default function TawkChat() {
  useEffect(() => {
    if (document.querySelector('script[src*="tawk.to"]')) return
    ;(window as any).Tawk_API = (window as any).Tawk_API || {}
    ;(window as any).Tawk_LoadStart = new Date()
    const script = document.createElement('script')
    script.async = true
    script.src = 'https://embed.tawk.to/6a39a58b452f781d473b5022/1jroitarb'
    script.charset = 'UTF-8'
    script.setAttribute('crossorigin', '*')
    document.head.appendChild(script)
  }, [])
  return null
}
