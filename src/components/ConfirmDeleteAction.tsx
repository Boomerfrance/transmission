import { useEffect, useRef, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'

interface ConfirmDeleteActionProps {
  itemName: string
  description: string
  onConfirm: () => Promise<boolean>
  disabled?: boolean
  busy?: boolean
  buttonLabel?: string
  className?: string
}

export default function ConfirmDeleteAction({
  itemName,
  description,
  onConfirm,
  disabled = false,
  busy = false,
  buttonLabel = `Supprimer ${itemName}`,
  className = '',
}: ConfirmDeleteActionProps) {
  const [confirming, setConfirming] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!confirming) return
    cancelRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        setConfirming(false)
        triggerRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [confirming, busy])

  async function confirmDelete() {
    if (busy) return
    const deleted = await onConfirm()
    if (deleted) setConfirming(false)
  }

  if (!confirming) {
    return (
      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          setConfirming(true)
        }}
        disabled={disabled || busy}
        aria-label={buttonLabel}
        className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-navy-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-wait disabled:opacity-50 ${className}`}
      >
        {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Trash2 size={14} aria-hidden="true" />}
      </button>
    )
  }

  return (
    <div
      role="group"
      aria-label={`Confirmation de suppression de ${itemName}`}
      className={`min-w-[220px] rounded-lg border border-red-200 bg-red-50 p-3 ${className}`}
    >
      <p className="text-xs font-semibold text-red-900">Supprimer « {itemName} » ?</p>
      <p className="mt-1 text-xs leading-relaxed text-red-800">{description}</p>
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        <button
          ref={cancelRef}
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            setConfirming(false)
            triggerRef.current?.focus()
          }}
          disabled={disabled || busy}
          className="min-h-11 rounded-lg border border-navy-200 bg-white px-3 text-xs font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-50"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            void confirmDelete()
          }}
          disabled={disabled || busy}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-red-700 px-3 text-xs font-semibold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800 disabled:cursor-wait disabled:opacity-60"
        >
          {busy && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
          {busy ? 'Suppression…' : 'Supprimer'}
        </button>
      </div>
    </div>
  )
}
