import { create } from 'zustand'
import { AlertTriangle, Check, Info } from 'lucide-react'

export type ToastTone = 'success' | 'info' | 'danger'

interface ToastEntry {
  id: number
  message: string
  tone: ToastTone
}

interface ToastState {
  toasts: ToastEntry[]
  push: (message: string, tone?: ToastTone) => void
  dismiss: (id: number) => void
}

let counter = 0

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (message, tone = 'success') => {
    const id = (counter += 1)
    set((state) => ({ toasts: [...state.toasts.slice(-2), { id, message, tone }] }))
    window.setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
    }, 3200)
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}))

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts)
  return (
    <div className="toast-stack" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div className="toast" key={toast.id} data-tone={toast.tone}>
          <span className="toast__icon">
            {toast.tone === 'danger' ? (
              <AlertTriangle size={12} aria-hidden="true" />
            ) : toast.tone === 'info' ? (
              <Info size={12} aria-hidden="true" />
            ) : (
              <Check size={12} aria-hidden="true" />
            )}
          </span>
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  )
}

export const toast = (message: string, tone: ToastTone = 'success') =>
  useToastStore.getState().push(message, tone)
