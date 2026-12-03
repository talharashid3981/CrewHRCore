import { useEffect, useRef } from "react";

export default function RemoteAttendanceDialog({
  remoteConfirmationReason = "unverified_remote",
  onCancel,
  onConfirm,
}) {
  const cancelButtonRef = useRef(null);

  useEffect(() => {
    cancelButtonRef.current?.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/55 p-4">
      <section
        aria-describedby="remote-attendance-description"
        aria-labelledby="remote-attendance-title"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        onKeyDown={(event) => {
          if (event.key === "Escape") onCancel();
        }}
        role="alertdialog"
        tabIndex={-1}
      >
        <h2
          className="font-['Poppins',sans-serif] text-lg font-semibold text-slate-900"
          id="remote-attendance-title"
        >
          Confirm remote work
        </h2>
        <p
          className="mt-2 text-sm leading-6 text-slate-600"
          id="remote-attendance-description"
        >
          {remoteConfirmationReason === "outside_office_radius"
            ? "Your GPS location is outside the configured office radius. Are you working remotely?"
            : "Neither your office network nor GPS location matched the office requirements. Are you working remotely?"} If you continue, this
          attendance will be sent for administrator approval and will not count
          in final totals until approved.
        </p>
        <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <button
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
            onClick={onCancel}
            ref={cancelButtonRef}
            type="button"
          >
            No, cancel
          </button>
          <button
            className="rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
            onClick={onConfirm}
            type="button"
          >
            Yes, submit remote attendance
          </button>
        </div>
      </section>
    </div>
  );
}
