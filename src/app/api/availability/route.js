import connectDB from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Room from "@/models/Room";
import { requireAuth } from "@/lib/auth";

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

    if (!checkInParam || !checkOutParam) {
      return Response.json(
        {
          success: false,
          message: "Check-in and check-out required.",
        },
        { status: 400 },
      );
    }

    // Validate date format
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!datePattern.test(checkInParam) || !datePattern.test(checkOutParam)) {
      return Response.json(
        {
          success: false,
          message: "Invalid date format. Use YYYY-MM-DD.",
        },
        { status: 400 },
      );
    }

    const checkIn = new Date(`${checkInParam}T00:00:00.000Z`);
    const checkOut = new Date(`${checkOutParam}T00:00:00.000Z`);

    if (
      checkIn.toISOString().slice(0, 10) !== checkInParam ||
      checkOut.toISOString().slice(0, 10) !== checkOutParam ||
      checkOut <= checkIn
    ) {
      return Response.json(
        {
          success: false,
          message: "Check-out date must be after check-in date.",
        },
        { status: 400 },
      );
    }

    await connectDB();

    // Get physical room inventory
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

    // Find overlapping active bookings
    const bookings = await Booking.find({
      bookingStatus: {
        $in: ["pending", "confirmed"],
      },
      checkIn: {
        $lt: checkOut,
      },
      checkOut: {
        $gt: checkIn,
      },
    })
      .select("roomsNeeded")
      .lean();

    // Calculate booked rooms
    const bookedRooms = bookings.reduce((sum, booking) => {
      const count = Number(booking.roomsNeeded);

      return sum + (Number.isSafeInteger(count) && count > 0 ? count : 0);
    }, 0);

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
