"use client"

import { useEffect, useId, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Camera, CameraOff } from "lucide-react"

type ScanMode = "barcode" | "qr"

interface CodeScannerProps {
  mode: ScanMode
  onScan: (value: string) => void
  active?: boolean
}

export default function CodeScanner({ mode, onScan, active = true }: CodeScannerProps) {
  const containerId = useId().replace(/:/g, "")
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scannerRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null)
  const lastScanRef = useRef<string>("")

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop()
        scannerRef.current.clear()
      } catch {
        // ignore
      }
      scannerRef.current = null
    }
    setRunning(false)
  }

  const startScanner = async () => {
    setError(null)
    try {
      const { Html5Qrcode } = await import("html5-qrcode")
      await stopScanner()

      const scanner = new Html5Qrcode(containerId, { verbose: false })
      scannerRef.current = scanner

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 280, height: 160 } },
        (decoded) => {
          const value = decoded.trim()
          if (value === lastScanRef.current) return
          lastScanRef.current = value
          onScan(value)
          setTimeout(() => {
            lastScanRef.current = ""
          }, 2000)
        },
        () => {}
      )
      setRunning(true)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Não foi possível acessar a câmera. Verifique as permissões do navegador."
      )
    }
  }

  useEffect(() => {
    if (active) startScanner()
    else stopScanner()
    return () => {
      stopScanner()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, mode])

  return (
    <div className="space-y-3">
      <div
        id={containerId}
        className="w-full overflow-hidden rounded-lg border bg-black/5 min-h-[220px]"
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        {running ? (
          <Button type="button" variant="outline" size="sm" onClick={stopScanner}>
            <CameraOff className="h-4 w-4" />
            Parar câmera
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={startScanner}>
            <Camera className="h-4 w-4" />
            Iniciar câmera
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {mode === "qr"
          ? "Aponte para o QR Code do cupom fiscal (NFC-e)."
          : "Aponte para o código de barras do produto (EAN, etc.)."}
      </p>
    </div>
  )
}
