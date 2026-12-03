export const decideAttendanceVerification = ({
  officeNetwork,
  gpsMatched,
  remoteWorkConfirmed = false,
}) => {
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
