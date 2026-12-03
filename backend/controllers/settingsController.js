import mongoose from "mongoose";
import { z } from "zod";
import officeSettingsModel from "../models/OfficeSettings.js";
import userModel from "../models/User.js";
import holidayModel from "../models/Holiday.js";
import { getKarachiDateString, isValidCalendarDate } from "../utils/calendar.js";
import { holidayEnd, holidayRangeQuery, holidayStart } from "../utils/holidayCalendar.js";
import { shiftSchedulesFrom } from "../utils/shiftSchedules.js";
import { isValidOfficeNetworkRange } from "../utils/attendanceNetwork.js";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const weekendDaysSchema = z.array(z.number().int().min(0).max(6)).max(7).refine(
  (days) => new Set(days).size === days.length,
  "Weekend days must be unique",
);
const departmentsSchema = z.array(z.string().trim().min(1, "Department name is required").max(100))
  .max(100, "A maximum of 100 departments can be configured")
  .refine(
    (departments) => new Set(departments.map((department) => department.toLocaleLowerCase())).size === departments.length,
    "Department names must be unique",
  );
const attendanceAllowedIpsSchema = z.array(z.string().trim().min(1).max(50))
  .max(50, "A maximum of 50 office IP ranges can be configured")
  .refine((ranges) => ranges.every(isValidOfficeNetworkRange), "Office IP ranges must be valid IPv4 or IPv6 addresses or CIDR ranges")
  .refine((ranges) => new Set(ranges).size === ranges.length, "Office IP ranges must be unique");

const officeUpdateSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  radiusMeters: z.number().int().min(20).max(1000).optional(),
  attendanceAllowedIps: attendanceAllowedIpsSchema.optional(),
  attendanceNetworkVerificationEnabled: z.boolean().optional(),
  graceMinutes: z.number().int().min(0).max(120).optional(),
  amShiftStart: z.string().regex(timeRegex).optional(),
  amShiftEnd: z.string().regex(timeRegex).optional(),
  pmShiftStart: z.string().regex(timeRegex).optional(),
  pmShiftEnd: z.string().regex(timeRegex).optional(),
  weekendDays: weekendDaysSchema.optional(),
  departments: departmentsSchema.optional(),
  revision: z.number().int().nonnegative().optional(),
}).strict();

const holidaySchema = z.object({
  name: z.string().trim().min(1, "Holiday name is required").max(150),
  date: z.string().refine(isValidCalendarDate, "Date must be a valid YYYY-MM-DD date").optional(),
  from: z.string().refine(isValidCalendarDate, "From date must be a valid YYYY-MM-DD date").optional(),
  to: z.string().refine(isValidCalendarDate, "To date must be a valid YYYY-MM-DD date").optional(),
  description: z.string().trim().max(500).optional(),
}).strict();
const holidayUpdateSchema = holidaySchema.partial().strict();

const validationError = (res, parsed) => res.status(400).json({
  success: false,
  message: parsed.error.issues[0]?.message || "Invalid request data",
});

const notFound = (res, message = "Holiday not found") => res.status(404).json({
  success: false,
  message,
});

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const normalizedHoliday = (holiday) => {
  const date = holiday.from || holiday.date;
  const result = { name: holiday.name, date };
  const to = holiday.to || date;
  if (to !== date) result.to = to;
  if (holiday.description !== undefined) result.description = holiday.description;
  return result;
};
const holidayRangeError = (from, to, earliestStart) => {
  if (!from) return "Holiday start date is required";
  if (!isValidCalendarDate(from) || !isValidCalendarDate(to)) return "Holiday dates must be valid YYYY-MM-DD dates";
  if (earliestStart && from < earliestStart) return "A holiday cannot start before today";
  if (from > to) return "To date cannot be before from date";
  if ((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000 > 365) {
    return "A holiday range cannot exceed 366 days";
  }
  return null;
};
const findHolidayConflicts = async (from, to, excludeId) => {
  const conflicts = await holidayModel.find({
    ...holidayRangeQuery(from, to),
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).select("date to name").lean();
  const overlappingDates = new Set();
  for (const holiday of conflicts) {
    const start = holidayStart(holiday) < from ? from : holidayStart(holiday);
    const end = holidayEnd(holiday) > to ? to : holidayEnd(holiday);
    for (let date = start; date <= end;) {
      overlappingDates.add(date);
      const [year, month, day] = date.split("-").map(Number);
      date = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
    }
  }
  return [...overlappingDates].sort();
};

const officeResponse = (settings, includeCoordinates) => {
  const shifts = shiftSchedulesFrom(settings);
  const response = {
    id: settings?._id,
    name: settings?.name || "Main Office",
    radiusMeters: settings?.radiusMeters ?? 100,
    graceMinutes: settings?.graceMinutes ?? 15,
    amShiftStart: shifts.AM.shiftStart,
    amShiftEnd: shifts.AM.shiftEnd,
    pmShiftStart: shifts.PM.shiftStart,
    pmShiftEnd: shifts.PM.shiftEnd,
    weekendDays: settings?.weekendDays || [0, 6],
    departments: settings?.departments || [],
    isConfigured: Number.isFinite(settings?.latitude) && Number.isFinite(settings?.longitude),
    updatedAt: settings?.updatedAt,
  };
  if (includeCoordinates) {
    response.latitude = settings?.latitude ?? null;
    response.longitude = settings?.longitude ?? null;
    response.attendanceAllowedIps = settings?.attendanceAllowedIps || [];
    response.attendanceNetworkVerificationEnabled = settings?.attendanceNetworkVerificationEnabled !== false;
    response.updatedBy = settings?.updatedBy?.name || null;
    response.revision = settings?.__v ?? 0;
  }
  return response;
};

export const getOnboardingShiftTimes = async (req, res) => {
  if (req.user.role !== "employee") {
    return res.status(403).json({ success: false, message: "Only employees can access onboarding shift times" });
  }
  try {
    const settings = await officeSettingsModel.findOne({ key: "default" })
      .select("amShiftStart amShiftEnd pmShiftStart pmShiftEnd departments")
      .lean();
    return res.status(200).json({
      success: true,
      shifts: shiftSchedulesFrom(settings),
      departments: settings?.departments || [],
    });
  } catch (error) {
    console.error("Get onboarding shift times failed:", error);
    return res.status(500).json({ success: false, message: "Unable to load current shift times" });
  }
};

const getSettings = (includeAudit = false) => {
  const query = officeSettingsModel.findOne({ key: "default" });
  return includeAudit ? query.populate("updatedBy", "name") : query;
};

export const getOfficeSettings = async (req, res) => {
  try {
    const settings = await getSettings(req.user.role === "admin");
    return res.status(200).json({
      success: true,
      settings: officeResponse(settings, req.user.role === "admin"),
    });
  } catch (error) {
    console.error("Get office settings failed:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const updateOfficeSettings = async (req, res) => {
  try {
    const parsed = officeUpdateSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed);
    const { revision, ...officeFields } = parsed.data;

    const coordinatesChanged = hasOwn(parsed.data, "latitude") || hasOwn(parsed.data, "longitude");
    if (coordinatesChanged && (!hasOwn(parsed.data, "latitude") || !hasOwn(parsed.data, "longitude"))) {
      return res.status(400).json({
        success: false,
        message: "Latitude and longitude must be updated together",
      });
    }
    if (coordinatesChanged && ((parsed.data.latitude === null) !== (parsed.data.longitude === null))) {
      return res.status(400).json({
        success: false,
        message: "Latitude and longitude must both be set or both be null",
      });
    }

    let settings = await getSettings(true);
    if (revision !== undefined && revision !== (settings?.__v ?? 0)) {
      return res.status(409).json({
        success: false,
        message: "Office settings were changed by another administrator. Reload the latest settings before saving.",
      });
    }
    if (parsed.data.departments && settings?.departments?.length) {
      const configuredDepartments = new Set(parsed.data.departments.map((department) => department.toLocaleLowerCase()));
      const removedDepartments = settings.departments.filter(
        (department) => !configuredDepartments.has(department.toLocaleLowerCase()),
      );
      if (removedDepartments.length) {
        const assignedDepartment = await userModel.findOne({
          role: "employee",
          department: { $in: removedDepartments },
        }).select("department").lean();
        if (assignedDepartment) {
          return res.status(409).json({
            success: false,
            message: `Cannot remove ${assignedDepartment.department} while employees are assigned to it. Reassign those employees first.`,
          });
        }
      }
    }
    const shifts = shiftSchedulesFrom({
      amShiftStart: officeFields.amShiftStart ?? settings?.amShiftStart,
      amShiftEnd: officeFields.amShiftEnd ?? settings?.amShiftEnd,
      pmShiftStart: officeFields.pmShiftStart ?? settings?.pmShiftStart,
      pmShiftEnd: officeFields.pmShiftEnd ?? settings?.pmShiftEnd,
    });
    if (shifts.AM.shiftStart >= shifts.AM.shiftEnd) {
      return res.status(400).json({ success: false, message: "AM shift end time must be later than its start time" });
    }
    if (shifts.PM.shiftStart >= shifts.PM.shiftEnd) {
      return res.status(400).json({ success: false, message: "PM shift end time must be later than its start time" });
    }
    if (!settings) settings = new officeSettingsModel({ key: "default" });
    Object.assign(settings, officeFields);
    settings.updatedBy = req.user._id;
    await settings.save();
    await settings.populate("updatedBy", "name");

    return res.status(200).json({
      success: true,
      message: "Office settings updated",
      settings: officeResponse(settings, true),
    });
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) {
      return res.status(409).json({
        success: false,
        message: "Office settings were changed by another administrator. Reload the latest settings before saving.",
      });
    }
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Office settings were created by another administrator. Reload the latest settings before saving.",
      });
    }
    console.error("Update office settings failed:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const listHolidays = async (req, res) => {
  try {
    const from = req.query.from || getKarachiDateString();
    const to = req.query.to;
    if (!isValidCalendarDate(from) || (to && !isValidCalendarDate(to))) {
      return res.status(400).json({ success: false, message: "from and to must be valid YYYY-MM-DD dates" });
    }
    if (to && from > to) {
      return res.status(400).json({ success: false, message: "from cannot be later than to" });
    }

    const holidays = await holidayModel.find(holidayRangeQuery(from, to || "2200-12-31")).sort({ date: 1 });
    return res.status(200).json({ success: true, holidays });
  } catch (error) {
    console.error("List holidays failed:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const createHoliday = async (req, res) => {
  try {
    const parsed = holidaySchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed);
    const holidayData = normalizedHoliday(parsed.data);
    const rangeError = holidayRangeError(
      holidayData.date,
      holidayData.to || holidayData.date,
      getKarachiDateString(),
    );
    if (rangeError) return res.status(400).json({ success: false, message: rangeError });
    const conflicts = await findHolidayConflicts(holidayData.date, holidayData.to || holidayData.date);
    if (conflicts.length) {
      return res.status(409).json({
        success: false,
        message: "This range overlaps with holidays already on the calendar",
        conflictingDates: conflicts,
      });
    }
    const holiday = await holidayModel.create(holidayData);
    return res.status(201).json({ success: true, message: "Holiday added to the calendar", holiday });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "This holiday start date already exists on the calendar" });
    console.error("Create holiday failed:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const updateHoliday = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return notFound(res);
    const parsed = holidayUpdateSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed);
    const holiday = await holidayModel.findById(req.params.id);
    if (!holiday) return notFound(res);
    const normalized = normalizedHoliday({
      name: parsed.data.name ?? holiday.name,
      date: parsed.data.date ?? holiday.date,
      from: parsed.data.from,
      to: parsed.data.to ?? holiday.to,
      description: parsed.data.description ?? holiday.description,
    });
    const rangeChanged = normalized.date !== holiday.date
      || (normalized.to || normalized.date) !== (holiday.to || holiday.date);
    const rangeError = holidayRangeError(
      normalized.date,
      normalized.to || normalized.date,
      rangeChanged ? getKarachiDateString() : undefined,
    );
    if (rangeError) return res.status(400).json({ success: false, message: rangeError });
    const conflicts = await findHolidayConflicts(normalized.date, normalized.to || normalized.date, holiday._id);
    if (conflicts.length) {
      return res.status(409).json({
        success: false,
        message: "This range overlaps with other holidays on the calendar",
        conflictingDates: conflicts,
      });
    }
    holiday.name = normalized.name;
    holiday.date = normalized.date;
    holiday.to = normalized.to;
    holiday.description = normalized.description;
    await holiday.save();
    return res.status(200).json({ success: true, message: "Holiday updated", holiday });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "A holiday already exists on this date" });
    console.error("Update holiday failed:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const deleteHoliday = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return notFound(res);
    const holiday = await holidayModel.findByIdAndDelete(req.params.id);
    if (!holiday) return notFound(res);
    return res.status(200).json({ success: true, message: "Holiday deleted" });
  } catch (error) {
    console.error("Delete holiday failed:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
