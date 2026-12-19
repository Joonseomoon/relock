"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      className="toaster group"
      style={
        {
          "--normal-bg": "rgba(255, 255, 255, 0.96)",
          "--normal-text": "rgb(15 23 42)",
          "--normal-border": "rgb(226 232 240)",
          "--border-radius": "0.75rem",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "!shadow-[0_8px_30px_rgba(15,23,42,0.10)] backdrop-blur-md",
          title: "!text-sm !font-medium",
          description: "!text-xs !text-slate-500",
          actionButton: "!bg-slate-900 !text-white !rounded-md !text-xs !font-medium",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
