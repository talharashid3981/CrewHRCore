export const effectiveAttendanceStatus = (attendance) => {
  if (attendance?.attendanceApprovalStatus === "pending") return "pending";
  if (attendance?.attendanceApprovalStatus === "rejected") return "absent";
  return attendance?.status;
};
