import { APP_CONFIG } from '@/config/app'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: {
    default: `Entrar | ${APP_CONFIG.name}`,
    template: `%s | ${APP_CONFIG.name}`,
  },
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen flex">
      {/* Left side - brand visual */}
      <div className="hidden lg:flex lg:w-1/2 bg-brand-gradient relative overflow-hidden items-center justify-center">
        <div className="absolute inset-0 bg-black/20" />
        <div className="relative z-10 text-center text-white p-12 animate-fade-in">
          <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-brand-lg">
            <svg className="w-10 h-10 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/>
            </svg>
          </div>
          <h1 className="text-5xl font-bold mb-4 tracking-tight">{APP_CONFIG.name}</h1>
          <p className="text-xl text-white/80 max-w-md leading-relaxed">{APP_CONFIG.tagline}</p>
          
          {/* Decorative circles */}
          <div className="absolute top-20 left-10 w-32 h-32 bg-white/10 rounded-full blur-xl" />
          <div className="absolute bottom-20 right-10 w-48 h-48 bg-white/10 rounded-full blur-xl" />
          <div className="absolute top-1/2 left-1/4 w-24 h-24 bg-white/5 rounded-full blur-lg" />
          
          {/* Feature highlights */}
          <div className="mt-12 grid grid-cols-1 gap-4 max-w-sm mx-auto">
            {[
              { icon: '📸', text: 'Partilha fotos e vídeos' },
              { icon: '🌍', text: 'Conecta-te com o mundo' },
              { icon: '⚡', text: 'Stories em tempo real' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-2xl px-4 py-3 text-left">
                <span className="text-2xl">{item.icon}</span>
                <span className="text-sm font-medium text-white/90">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right side - auth forms */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden text-center mb-8 animate-fade-in">
            <div className="w-16 h-16 bg-brand-gradient rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-brand">
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/>
              </svg>
            </div>
            <h1 className="text-3xl font-bold text-gradient">{APP_CONFIG.name}</h1>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
