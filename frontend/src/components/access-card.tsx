import type { ReactNode } from 'react'
import logo from '@/assets/brand/belle-clinique-logo.png'
import { Card, CardContent } from '@/components/ui/card'

export function AccessCard({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="grid gap-6">
          <div className="flex justify-center">
            <img src={logo} alt="Belle Clinique" style={{ width: 219 }} className="h-auto shrink-0" />
          </div>
          {children}
        </CardContent>
      </Card>
    </main>
  )
}
