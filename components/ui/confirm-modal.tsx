"use client"

import { useEffect, useId } from "react"
import { createPortal } from "react-dom"
import { Button } from "@/components/ui/button"
import { AlertCircle } from "lucide-react"

interface ConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    description: string;
    confirmText?: string;
    isLoading?: boolean;
}

export function ConfirmModal({ 
    isOpen, 
    onClose, 
    onConfirm, 
    title, 
    description, 
    confirmText = "Confirm", 
    isLoading = false 
}: ConfirmModalProps) {
    const titleId = useId()

    useEffect(() => {
        if (!isOpen || isLoading) return
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose()
            }
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [isOpen, isLoading, onClose])

    if (!isOpen || typeof document === "undefined") return null;

    return createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="bg-card border shadow-lg dark:shadow-none rounded-xl max-w-sm w-full p-6 space-y-6"
            >
                <div className="flex flex-col items-center text-center space-y-3">
                    <div className="p-3 bg-destructive/15 text-destructive rounded-lg">
                        <AlertCircle className="w-5 h-5" />
                    </div>
                    <h3 id={titleId} className="text-lg font-medium">{title}</h3>
                    <p className="text-muted-foreground text-sm">
                        {description}
                    </p>
                </div>
                <div className="flex gap-3 justify-center w-full pt-2">
                    <Button 
                        type="button"
                        variant="outline" 
                        onClick={onClose}
                        disabled={isLoading}
                        className="flex-1"
                    >
                        Cancel
                    </Button>
                    <Button 
                        type="button"
                        variant="destructive" 
                        onClick={onConfirm}
                        disabled={isLoading}
                        className="flex-1"
                    >
                        {isLoading ? "Processing..." : confirmText}
                    </Button>
                </div>
            </div>
        </div>,
        document.body
    )
}
