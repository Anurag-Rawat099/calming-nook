import connectDB from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Room from "@/models/Room";
import { requireAuth } from "@/lib/auth";

// Convert YYYY-MM-DD into a validated UTC date
function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (date.toISOString().slice(0, 10) !== value) {
    return null;
  }

  return date;
}

// Format UTC date as YYYY-MM-DD
function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

// Get every night in a date range (checkout is exclusive)
function getDates(start, end) {
  const dates = [];

  for (
    let current = new Date(start);
    current < end;
    current.setUTCDate(current.getUTCDate() + 1)
  ) {
    dates.push(new Date(current));
  }

  return dates;
}

// Calculate occupancy independently for each night
function calculateDailyAvailability(dates, totalRooms, bookings) {
  return dates.map((date) => {
    const nextDate = new Date(date);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    const bookedRooms = bookings.reduce((sum, booking) => {
      const bookingCheckIn = new Date(booking.checkIn);
      const bookingCheckOut = new Date(booking.checkOut);

      const overlaps = bookingCheckIn < nextDate && bookingCheckOut > date;

      return overlaps
        ? sum + Math.max(0, Number(booking.roomsNeeded) || 0)
        : sum;
    }, 0);

    const availableRooms = Math.max(0, totalRooms - bookedRooms);

    const occupancyRate =
      totalRooms > 0 ? Math.round((bookedRooms / totalRooms) * 100) : 0;

    return {
      date: formatDate(date),
      totalRooms,
      bookedRooms,
      availableRooms,
      occupancyRate,
      isAvailable: availableRooms > 0,
    };
  });
}

export async function GET(request) {
  try {
    // Admin authentication
    const auth = await requireAuth(request);

    if (!auth.success) {
      return Response.json(
        {
          success: false,
          message: auth.message || "Not authenticated.",
        },
        { status: auth.status || 401 },
      );
    }

    const { searchParams } = new URL(request.url);

    const checkInParam = searchParams.get("checkIn");
    const checkOutParam = searchParams.get("checkOut");
    const monthParam = searchParams.get("month");
    const dateParam = searchParams.get("date");

    let startDate;
    let endDate;
    let mode;

    // MONTHLY CALENDAR MODE
    if (monthParam) {
      if (!/^\d{4}-\d{2}$/.test(monthParam)) {
        return Response.json(
          {
            success: false,
            message: "Invalid month format. Use YYYY-MM.",
          },
          { status: 400 },
        );
      }

      const [year, month] = monthParam.split("-").map(Number);

      startDate = new Date(Date.UTC(year, month - 1, 1));
      endDate = new Date(Date.UTC(year, month, 1));

      if (
        startDate.getUTCFullYear() !== year ||
        startDate.getUTCMonth() !== month - 1
      ) {
        return Response.json(
          {
            success: false,
            message: "Invalid calendar month.",
          },
          { status: 400 },
        );
      }

      mode = "calendar";
    }

    // SELECTED DATE MODE
    else if (dateParam) {
      startDate = parseDate(dateParam);

      if (!startDate) {
        return Response.json(
          {
            success: false,
            message: "Invalid date. Use YYYY-MM-DD.",
          },
          { status: 400 },
        );
      }

      endDate = new Date(startDate);
      endDate.setUTCDate(endDate.getUTCDate() + 1);

      mode = "date";
    }

    // EXISTING DATE-RANGE MODE
    else {
      if (!checkInParam || !checkOutParam) {
        return Response.json(
          {
            success: false,
            message: "Check-in and check-out required.",
          },
          { status: 400 },
        );
      }

      startDate = parseDate(checkInParam);
      endDate = parseDate(checkOutParam);

      if (!startDate || !endDate || endDate <= startDate) {
        return Response.json(
          {
            success: false,
            message: "Invalid dates. Check-out must be after check-in.",
          },
          { status: 400 },
        );
      }

      const days = getDates(startDate, endDate);

      if (days.length > 366) {
        return Response.json(
          {
            success: false,
            message: "Date range cannot exceed 366 nights.",
          },
          { status: 400 },
        );
      }

      mode = "range";
    }

    await connectDB();

    // Get total physical room inventory
    const roomInventory = await Room.find({
      available: true,
    })
      .select("totalRooms")
      .lean();

    const totalRooms = roomInventory.reduce((total, room) => {
      const count = Number(room.totalRooms);

      return total + (Number.isSafeInteger(count) && count > 0 ? count : 0);
    }, 0);

    if (totalRooms < 1) {
      return Response.json(
        {
          success: false,
          message: "No rooms are currently configured.",
        },
        { status: 409 },
      );
    }

    // Fetch bookings overlapping the requested period
    const bookings = await Booking.find({
      bookingStatus: {
        $in: ["pending", "confirmed"],
      },
      checkIn: {
        $lt: endDate,
      },
      checkOut: {
        $gt: startDate,
      },
    })
      .select(
        mode === "date"
          ? "bookingId guestName guestEmail guestPhone checkIn checkOut roomsNeeded guests totalAmount bookingStatus paymentStatus paymentMethod createdAt"
          : "checkIn checkOut roomsNeeded",
      )
      .sort({ checkIn: 1 })
      .lean();

    // Calculate occupancy separately for every night
    const dates = getDates(startDate, endDate);

    const dailyAvailability = calculateDailyAvailability(
      dates,
      totalRooms,
      bookings,
    );

    // MONTHLY CALENDAR RESPONSE
    if (mode === "calendar") {
      return Response.json({
        success: true,
        mode: "calendar",
        month: monthParam,
        totalRooms,
        dailyAvailability,
      });
    }

    // SELECTED DATE RESPONSE WITH BOOKING DETAILS
    if (mode === "date") {
      return Response.json({
        success: true,
        mode: "date",
        selectedDate: dateParam,
        availability: dailyAvailability[0],
        totalBookings: bookings.length,
        bookings: bookings.map((booking) => ({
          bookingId: booking.bookingId,
          guestName: booking.guestName,
          guestEmail: booking.guestEmail,
          guestPhone: booking.guestPhone,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          roomsNeeded: booking.roomsNeeded,
          guests: booking.guests,
          totalAmount: booking.totalAmount,
          bookingStatus: booking.bookingStatus,
          paymentStatus: booking.paymentStatus,
          paymentMethod: booking.paymentMethod,
          createdAt: booking.createdAt,
        })),
      });
    }

    // EXISTING DATE-RANGE RESPONSE
    const bookedRooms = Math.max(
      ...dailyAvailability.map((day) => day.bookedRooms),
    );

    const availableRooms = Math.max(0, totalRooms - bookedRooms);

    const occupancyRate = Math.round((bookedRooms / totalRooms) * 100);

    return Response.json({
      success: true,
      dates: {
        checkIn: checkInParam,
        checkOut: checkOutParam,
      },
      availability: {
        totalRooms,
        bookedRooms,
        availableRooms,
        occupancyRate,
        isAvailable: availableRooms > 0,
      },
      dailyAvailability,
    });
  } catch (error) {
    console.error("Availability API error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to check availability.",
      },
      { status: 500 },
    );
  }
}
