import type { ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

/** A button that asks "are you sure?" before running a risky admin action. */
export function ConfirmButton({ title, description, confirmLabel, onConfirm, disabled, className, children }: {
  title: string; description: string; confirmLabel: string; onConfirm: () => void; disabled?: boolean; className?: string; children: ReactNode;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><button type="button" disabled={disabled} className={className}>{children}</button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{confirmLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
