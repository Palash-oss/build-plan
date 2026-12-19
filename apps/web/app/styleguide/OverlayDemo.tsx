"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { ToastProvider, useToast } from "@/components/ui/Toast";

type Labels = {
  open: string;
  title: string;
  field: string;
  ok: string;
  toast: string;
  done: string;
  undone: string;
};

function Inner({ l }: { l: Labels }) {
  const [open, setOpen] = useState(false);
  const [undone, setUndone] = useState(false);
  const toast = useToast();
  return (
    <div className="row" data-testid="overlays">
      <Button onClick={() => setOpen(true)}>{l.open}</Button>
      <Button onClick={() => toast(l.done, () => setUndone(true))}>{l.toast}</Button>
      {undone && <span data-testid="undone">{l.undone}</span>}
      {open && (
        <Modal label={l.title} onClose={() => setOpen(false)}>
          <h3>{l.title}</h3>
          <Field label={l.field} />
          <div className="row">
            <Button variant="pri" onClick={() => setOpen(false)}>
              {l.ok}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Modal and toast, for the styleguide and their tests. */
export function OverlayDemo(l: Labels) {
  return (
    <ToastProvider>
      <Inner l={l} />
    </ToastProvider>
  );
}
