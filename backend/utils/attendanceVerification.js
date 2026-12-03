export const decideAttendanceVerification = ({
  networkVerificationEnabled = true,
  officeNetwork,
  gpsMatched,
  remoteWorkConfirmed = false,
}) => {
  if (!networkVerificationEnabled) {
    if (gpsMatched) return { allowed: true, remote: false };
    return remoteWorkConfirmed
      ? { allowed: true, remote: true }
      : { allowed: false, confirmationRequired: true };
  }
  if (officeNetwork && gpsMatched) return { allowed: true, remote: false };
  if (!officeNetwork && !gpsMatched) {
    return remoteWorkConfirmed
      ? { allowed: true, remote: true }
      : { allowed: false, confirmationRequired: true };
  }
  return {
    allowed: false,
    mismatch: officeNetwork ? "gps" : "network",
  };
};
