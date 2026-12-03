import {
  checkInAttendance,
  checkOutAttendance,
} from "../api/auth.api";

function readBestLocation() {
  return new Promise((resolve, reject) => {
    const attempts = 3;
    let bestPosition = null;
    let lastError = null;

    const read = (attempt) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (
            !bestPosition ||
            position.coords.accuracy < bestPosition.coords.accuracy
          ) {
            bestPosition = position;
          }
          if (bestPosition.coords.accuracy <= 100 || attempt >= attempts) {
            resolve(bestPosition);
          } else {
            window.setTimeout(() => read(attempt + 1), 1200);
          }
        },
        (geoError) => {
          lastError = geoError;
          if (
            geoError.code === geoError.PERMISSION_DENIED ||
            attempt >= attempts
          ) {
            reject(lastError);
          } else {
            window.setTimeout(() => read(attempt + 1), 1200);
          }
        },
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
      );
    };

    read(1);
  });
}

export async function submitAttendanceAction(
  action,
  { coordinates: retainedCoordinates, remoteWorkConfirmed = false } = {},
) {
  if (action !== "in" && action !== "out") {
    throw new Error("This attendance action is not available.");
  }

  let coordinates = retainedCoordinates;
  if (coordinates === undefined) {
    let position = null;
    if (navigator.geolocation) {
      try {
        position = await readBestLocation();
      } catch {
        position = null;
      }
    }

    coordinates = position ? {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: position.coords.accuracy,
    } : {};
  }

  const payload = {
    ...coordinates,
    ...(remoteWorkConfirmed ? { remoteWorkConfirmed: true } : {}),
  };
  try {
    const result = action === "in"
      ? await checkInAttendance(payload)
      : await checkOutAttendance(payload);
    if (result?.remoteConfirmationRequired) {
      return { ...result, coordinates };
    }
    if (!result?.success || !result.attendance) {
      throw new Error(result?.message || "Attendance action could not be completed.");
    }
    return { ...result, coordinates };
  } catch (requestError) {
    const responseData = requestError.response?.data;
    if (responseData?.remoteConfirmationRequired) {
      return { ...responseData, coordinates };
    }
    const actionError = new Error(
      responseData?.message ||
        requestError.message ||
        "Attendance action could not be completed.",
      { cause: requestError },
    );
    actionError.debugInfo = responseData?.debugInfo || null;
    throw actionError;
  }
}
