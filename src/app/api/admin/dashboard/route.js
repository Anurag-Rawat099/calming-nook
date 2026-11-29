
import connectDB from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Room from "@/models/Room";
import { requireAuth } from "@/lib/auth";

export async function GET(request) {
  try {
    // Protect dashboard statistics
    const auth = await requireAuth(request);

    if (!auth.success) {
      return Response.json(
        {
          success: false,
          message: auth.message || "Not authenticated.",
        },
        { status: auth.status || 401 }
      );
    }

    await connectDB();

    // Booking statistics
    const totalBookings = await Booking.countDocuments();

    const pendingBookings = await Booking.countDocuments({
      bookingStatus: "pending",
    });

    // Revenue from paid bookings only
    const revenueResult = await Booking.aggregate([
      {
        $match: {
          paymentStatus: "paid",
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$totalAmount" },
        },
      },
    ]);

    const totalRevenue = revenueResult[0]?.total || 0;

    // Total physical room inventory
    const roomInventory = await Room.find({
      available: true,
    })
      .select("totalRooms")
      .lean();

    const totalRooms = roomInventory.reduce((total, room) => {
      const count = Number(room.totalRooms);

      return total + (
        Number.isSafeInteger(count) && count > 0 ? count : 0
      );
    }, 0);

    // Today's date boundaries (UTC)
    const now = new Date();

    const todayStart = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
      )
    );

    const tomorrowStart = new Date(
      todayStart.getTime() + 24 * 60 * 60 * 1000
    );

    // Find bookings occupying rooms today
    const todayBookings = await Booking.find({
      bookingStatus: {
        $in: ["pending", "confirmed"],
      },
      checkIn: {
        $lt: tomorrowStart,
      },
      checkOut: {
        $gt: todayStart,
      },
    })
      .select("roomsNeeded")
      .lean();

    const occupiedRooms = todayBookings.reduce((total, booking) => {
      const count = Number(booking.roomsNeeded);

      return total + (
        Number.isSafeInteger(count) && count > 0 ? count : 0
      );
    }, 0);

    const availableRooms = Math.max(
      0,
      totalRooms - occupiedRooms
    );

    const occupancyRate =
      totalRooms > 0
        ? Math.round((occupiedRooms / totalRooms) * 100)
        : 0;

    // Five most recent bookings
    const recentBookings = await Booking.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select(
        "bookingId guestName checkIn checkOut bookingStatus paymentStatus totalAmount createdAt"
      )
      .lean();

    return Response.json({
      success: true,

      stats: {
        totalBookings,
        pendingBookings,
        totalRevenue,
        totalRooms,
        occupiedRooms,
        availableRooms,
        occupancyRate,
      },

      recentBookings,
    });
  } catch (error) {
    console.error("Dashboard API error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to load dashboard statistics.",
      },
      { status: 500 }
    );
  }
}