function formatCoordinates(location) {
  if (!location) return "Unavailable";
  return `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`;
}

function ResultRow({ label, value }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-t border-slate-200 py-2 first:border-t-0">
      <dt className="text-slate-600">{label}</dt>
      <dd className="break-all text-right font-semibold text-slate-800">{value}</dd>
    </div>
  );
}

export default function AttendanceDebugPanel({ debugInfo }) {
  if (!debugInfo) return null;

  return (
    <section
      aria-label="Temporary attendance debugging information"
      aria-live="polite"
      className="mt-4 rounded-lg border border-slate-200 bg-white p-3 text-[12px] text-slate-800 shadow-sm"
      role="status"
    >
      <h3 className="mb-2 text-[13px] font-bold text-slate-900">
        Temporary attendance debugging
      </h3>
      <dl>
        <ResultRow
          label="Your GPS location"
          value={formatCoordinates(debugInfo.location)}
        />
        <ResultRow
          label="GPS accuracy"
          value={Number.isFinite(debugInfo.location?.accuracy)
            ? `±${Math.round(debugInfo.location.accuracy)} m`
            : "Unavailable"}
        />
        <ResultRow
          label="GPS matches office"
          value={debugInfo.gpsMatched ? "Yes" : "No"}
        />
        <ResultRow
          label="Distance from office"
          value={Number.isFinite(debugInfo.distanceMeters)
            ? `${Math.round(debugInfo.distanceMeters)} m (radius ${debugInfo.officeRadiusMeters} m)`
            : "Unavailable"}
        />
        <ResultRow
          label="IP checked by server"
          value={debugInfo.serverObservedIp || "Unavailable"}
        />
        <ResultRow
          label="IP matches office"
          value={debugInfo.networkMatched ? "Yes" : "No"}
        />
      </dl>
    </section>
  );
}
