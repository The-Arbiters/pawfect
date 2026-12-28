"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";

interface RejectModalProps {
  title: string;
  busy: boolean;
  onClose: () => void;
  onReject: (reason: string) => void;
}

/** Render it only while rejecting, so the reason starts empty each time. */
export default function RejectModal({ title, busy, onClose, onReject }: RejectModalProps) {
  const [reason, setReason] = useState("");
  return (
    <Modal open onClose={onClose} title={title}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onReject(reason.trim());
        }}
      >
        <label htmlFor="reject-reason" className="text-xs font-bold text-oxford block">
          Reason * (the user will see this)
        </label>
        <textarea
          id="reject-reason"
          required
          rows={4}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
        />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" size="sm" disabled={busy || !reason.trim()}>
            {title}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
