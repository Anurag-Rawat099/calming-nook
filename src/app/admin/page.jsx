
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const statusStyles = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-green-100 text-green-700",
  completed: "bg-blue-100 text-blue-700",
  cancelled: "bg-red-100 text-red-700",
};

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState({
    totalBookings: 0,
    pendingBookings: 0,
    totalRevenue: 0,
    totalRooms: 0,
    occupiedRooms: 0,
    availableRooms: 0,
    occupancyRate: 0,
  });

  const [recentBookings, setRecentBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [availability, setAvailability] = useState(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, "0")}`;
  });

  const [calendarData, setCalendarData] = useState([]);
  const [calendarTotalRooms, setCalendarTotalRooms] = useState(0);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState("");
  const [selectedCalendarDate, setSelectedCalendarDate] = useState("");
  const [selectedDateBookings, setSelectedDateBookings] = useState([]);
  const [selectedDateLoading, setSelectedDateLoading] = useState(false);
  const [selectedDateError, setSelectedDateError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/admin/dashboard", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to load dashboard data."
          );
        }

        if (active) {
          setDashboard(data.stats);
          setRecentBookings(data.recentBookings || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Something went wrong.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;

    async function loadCalendar() {
      try {
        setCalendarLoading(true);
        setCalendarError("");

        const response = await fetch(
          `/api/availability?month=${calendarMonth}`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to load availability calendar."
          );
        }

        if (active) {
          setCalendarData(data.dailyAvailability || []);
          setCalendarTotalRooms(data.totalRooms || 0);
          setSelectedCalendarDate("");
        }
      } catch (err) {
        if (active) {
          setCalendarError(err.message);
          setCalendarData([]);
        }
      } finally {
        if (active) {
          setCalendarLoading(false);
        }
      }
    }

    loadCalendar();

    return () => {
      active = false;
    };
  }, [calendarMonth]);
  const checkRoomAvailability = async () => {
    if (!checkIn || !checkOut) {
      setAvailabilityError("Please select both dates.");
      return;
    }

    if (checkOut <= checkIn) {
      setAvailabilityError("Check-out must be after check-in.");
      return;
    }

    try {
      setAvailabilityLoading(true);
      setAvailabilityError("");
      setAvailability(null);

      const response = await fetch(
        `/api/availability?checkIn=${checkIn}&checkOut=${checkOut}`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to check room availability."
        );
      }

      setAvailability(data.availability);

    } catch (err) {
      setAvailabilityError(
        err.message || "Something went wrong."
      );
    } finally {
      setAvailabilityLoading(false);
    }
  };

  // Booking and revenue statistics
  const stats = [
    {
      title: "Total Bookings",
      value: dashboard.totalBookings,
    },
    {
      title: "Revenue",
      value: formatCurrency(dashboard.totalRevenue),
    },
    {
      title: "Pending Bookings",
      value: dashboard.pendingBookings,
    },
  ];

  // Room availability statistics
  const roomStats = [
    {
      title: "Total Rooms",
      value: dashboard.totalRooms,
      description: "Total room inventory",
    },
    {
      title: "Occupied Rooms",
      value: dashboard.occupiedRooms,
      description: "Rooms occupied today",
    },
    {
      title: "Available Rooms",
      value: dashboard.availableRooms,
      description: "Rooms available today",
    },
  ];
  // Calendar date calculations
  const [calendarYear, calendarMonthNumber] =
    calendarMonth.split("-").map(Number);

  const daysInMonth = new Date(
    Date.UTC(calendarYear, calendarMonthNumber, 0)
  ).getUTCDate();

  const firstDayOffset =
    (new Date(
      Date.UTC(calendarYear, calendarMonthNumber - 1, 1)
    ).getUTCDay() + 6) % 7;

  const calendarCells = [
    ...Array(firstDayOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1;

      return {
        day,
        date: `${calendarMonth}-${String(day).padStart(2, "0")}`,
      };
    }),
  ];

  const selectedDayData = calendarData.find(
    (item) => item.date === selectedCalendarDate
  );

  const calendarMonthLabel = new Date(
    Date.UTC(calendarYear, calendarMonthNumber - 1, 1)
  ).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const changeCalendarMonth = (direction) => {
    const date = new Date(
      Date.UTC(calendarYear, calendarMonthNumber - 1 + direction, 1)
    );

    setCalendarMonth(
      `${date.getUTCFullYear()}-${String(
        date.getUTCMonth() + 1
      ).padStart(2, "0")}`
    );
  };

  useEffect(() => {
    if (!selectedCalendarDate) {
      setSelectedDateBookings([]);
      setSelectedDateError("");
      setSelectedDateLoading(false);
      return;
    }

    let active = true;

    async function loadSelectedDateBookings() {
      try {
        setSelectedDateLoading(true);
        setSelectedDateError("");
        setSelectedDateBookings([]);

        const response = await fetch(
          `/api/availability?date=${selectedCalendarDate}`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to load booking details."
          );
        }

        if (active) {
          setSelectedDateBookings(data.bookings || []);
        }
      } catch (err) {
        if (active) {
          setSelectedDateError(
            err.message || "Something went wrong."
          );
        }
      } finally {
        if (active) {
          setSelectedDateLoading(false);
        }
      }
    }

    loadSelectedDateBookings();

    return () => {
      active = false;
    };
  }, [selectedCalendarDate]);

  return (
    <div className="text-black">
      {/* Heading */}
      <div className="mb-10">
        <p className="uppercase tracking-[6px] text-[var(--primary)] text-sm">
          Dashboard Overview
        </p>

        <h1 className="text-4xl sm:text-5xl font-bold mt-4">
          Welcome Back 👋
        </h1>

        <p className="text-black/50 mt-4">
          Here’s what’s happening at Calming Nook today.
        </p>
      </div>

      {/* Booking Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
        {stats.map((item) => (
          <div
            key={item.title}
            className="bg-white p-7 rounded-xl border border-black/5 shadow-sm"
          >
            <p className="text-black/50">{item.title}</p>

            <h2 className="text-3xl sm:text-4xl font-bold mt-4 text-[var(--primary)] break-words">
              {loading ? "..." : item.value}
            </h2>
          </div>
        ))}
      </div>

      {/* Room Availability */}
      <div className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <p className="uppercase tracking-[4px] text-[var(--primary)] text-xs">
              Room Management
            </p>

            <h2 className="text-2xl sm:text-3xl font-bold mt-2">
              Room Availability
            </h2>
          </div>

          <span className="text-sm text-black/50">
            Today's occupancy
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
          {roomStats.map((item) => (
            <div
              key={item.title}
              className="bg-white p-7 rounded-xl border border-black/5 shadow-sm"
            >
              <p className="text-black/50">{item.title}</p>

              <h2 className="text-3xl sm:text-4xl font-bold mt-4 text-[var(--primary)]">
                {loading ? "..." : item.value}
              </h2>

              <p className="text-sm text-black/40 mt-2">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        {/* Occupancy Progress */}
        <div className="bg-white p-7 rounded-xl border border-black/5 shadow-sm mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold">
                Occupancy Rate
              </h3>

              <p className="text-sm text-black/50 mt-1">
                Percentage of rooms occupied today
              </p>
            </div>

            <h3 className="text-3xl font-bold text-[var(--primary)]">
              {loading ? "..." : `${dashboard.occupancyRate}%`}
            </h3>
          </div>

          <div className="w-full h-3 bg-[#f3eee6] rounded-full overflow-hidden mt-5">
            <div
              className="h-full bg-[var(--primary)] rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(
                  100,
                  Math.max(0, dashboard.occupancyRate || 0)
                )}%`,
              }}
            />
          </div>
        </div>
        {/* Date-Based Room Availability Checker */}
        <div className="bg-white p-7 rounded-xl border border-black/5 shadow-sm mt-6">

          <div className="mb-6">
            <p className="uppercase tracking-[4px] text-[var(--primary)] text-xs">
              Booking Management
            </p>

            <h3 className="text-xl sm:text-2xl font-bold mt-2">
              Check Room Availability
            </h3>

            <p className="text-sm text-black/50 mt-2">
              Select your dates to check available rooms.
            </p>
          </div>

          {/* Date Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

            <div>
              <label className="block text-sm font-medium mb-2">
                Check-in Date
              </label>

              <input
                type="date"
                value={checkIn}
                min={new Date().toLocaleDateString("en-CA")}
                onChange={(e) => {
                  setCheckIn(e.target.value);
                  setAvailability(null);
                  setAvailabilityError("");

                  if (checkOut && e.target.value >= checkOut) {
                    setCheckOut("");
                  }
                }}
                className="w-full border border-black/10 rounded-lg px-4 py-3 outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Check-out Date
              </label>

              <input
                type="date"
                value={checkOut}
                min={
                  checkIn
                    ? (() => {
                      const date = new Date(`${checkIn}T00:00:00`);
                      date.setDate(date.getDate() + 1);
                      return [
                        date.getFullYear(),
                        String(date.getMonth() + 1).padStart(2, "0"),
                        String(date.getDate()).padStart(2, "0"),
                      ].join("-");
                    })()
                    : new Date().toLocaleDateString("en-CA")
                }
                onChange={(e) => {
                  setCheckOut(e.target.value);
                  setAvailability(null);
                  setAvailabilityError("");
                }}
                className="w-full border border-black/10 rounded-lg px-4 py-3 outline-none focus:border-[var(--primary)]"
              />
            </div>

          </div>

          {/* Check Availability Button */}
          <button
            type="button"
            onClick={checkRoomAvailability}
            disabled={availabilityLoading || !checkIn || !checkOut}
            className="w-full sm:w-auto mt-6 px-8 py-3 bg-[var(--primary)] text-white rounded-lg font-medium hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {availabilityLoading
              ? "Checking Availability..."
              : "Check Availability"}
          </button>

          {/* Availability Error */}
          {availabilityError && (
            <div className="mt-5 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
              {availabilityError}
            </div>
          )}

          {/* Availability Results */}
          {availability && (
            <div className="mt-8">

              <div className="border-t border-black/5 pt-6 mb-5">
                <h4 className="text-lg font-bold">
                  Availability Results
                </h4>

                <p className="text-sm text-black/50 mt-1">
                  {formatDate(checkIn)} - {formatDate(checkOut)}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

                {[
                  {
                    title: "Total Rooms",
                    value: availability.totalRooms,
                  },
                  {
                    title: "Booked Rooms",
                    value: availability.bookedRooms,
                  },
                  {
                    title: "Available Rooms",
                    value: availability.availableRooms,
                  },
                  {
                    title: "Occupancy Rate",
                    value: `${availability.occupancyRate}%`,
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="bg-[#faf7f2] p-5 rounded-lg border border-black/5"
                  >
                    <p className="text-sm text-black/50">
                      {item.title}
                    </p>

                    <h4 className="text-2xl font-bold mt-3 text-[var(--primary)]">
                      {item.value}
                    </h4>
                  </div>
                ))}

              </div>

              {/* Availability Status */}
              <div
                className={`mt-5 p-4 rounded-lg border ${availability.availableRooms > 0
                  ? "bg-green-50 border-green-200 text-green-700"
                  : "bg-red-50 border-red-200 text-red-700"
                  }`}
              >
                <p className="font-semibold">
                  {availability.availableRooms > 0
                    ? `${availability.availableRooms} room(s) available for these dates.`
                    : "No rooms available for these dates."}
                </p>
              </div>

            </div>
          )}

        </div>

        {/* Monthly Room Availability Calendar */}
        <div className="bg-white p-5 sm:p-7 rounded-xl border border-black/5 shadow-sm mt-8">

          {/* Heading */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
            <div>
              <p className="uppercase tracking-[4px] text-[var(--primary)] text-xs">
                Room Management
              </p>

              <h2 className="text-2xl font-bold mt-2">
                Monthly Availability Calendar
              </h2>

              <p className="text-sm text-black/50 mt-2">
                View room occupancy for each day.
              </p>
            </div>

            <div className="text-sm bg-[#faf7f2] px-4 py-2 rounded-lg">
              Total Rooms: <strong>{calendarTotalRooms}</strong>
            </div>
          </div>

          {/* Month Navigation */}
          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={() => changeCalendarMonth(-1)}
              disabled={calendarLoading}
              className="p-3 rounded-lg border border-black/10 hover:bg-[#faf7f2] disabled:opacity-50"
              aria-label="Previous month"
            >
              ←
            </button>

            <h3 className="text-lg sm:text-xl font-bold">
              {calendarMonthLabel}
            </h3>

            <button
              type="button"
              onClick={() => changeCalendarMonth(1)}
              disabled={calendarLoading}
              className="p-3 rounded-lg border border-black/10 hover:bg-[#faf7f2] disabled:opacity-50"
              aria-label="Next month"
            >
              →
            </button>
          </div>

          {/* Calendar Legend */}
          <div className="flex flex-wrap gap-4 mb-5 text-xs sm:text-sm">

            <span className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-green-500" />
              Available
            </span>

            <span className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-amber-400" />
              Limited
            </span>

            <span className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-500" />
              Fully Booked
            </span>

          </div>

          {/* Calendar */}
          {calendarLoading ? (
            <div className="py-12 text-center text-black/50">
              Loading calendar availability...
            </div>
          ) : calendarError ? (
            <div className="p-4 bg-red-50 text-red-700 rounded-lg">
              {calendarError}
            </div>
          ) : (
            <div>

              {/* Week Days */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                  (day) => (
                    <div
                      key={day}
                      className="text-center text-xs sm:text-sm font-semibold text-black/50 py-2"
                    >
                      {day}
                    </div>
                  )
                )}
              </div>

              {/* Calendar Dates */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2">

                {calendarCells.map((cell, index) => {
                  if (!cell) {
                    return (
                      <div key={`empty-${index}`} />
                    );
                  }

                  const dayData = calendarData.find(
                    (item) => item.date === cell.date
                  );

                  const available = dayData?.availableRooms ?? 0;

                  const isFullyBooked =
                    dayData && available === 0;

                  const isLimited =
                    dayData &&
                    available > 0 &&
                    available <= Math.ceil(calendarTotalRooms / 2);

                  const colorClass = !dayData
                    ? "bg-gray-100"
                    : isFullyBooked
                      ? "bg-red-50 border-red-200 text-red-700"
                      : isLimited
                        ? "bg-amber-50 border-amber-200 text-amber-700"
                        : "bg-green-50 border-green-200 text-green-700";

                  const isSelected =
                    selectedCalendarDate === cell.date;

                  return (
                    <button
                      key={cell.date}
                      type="button"
                      disabled={!dayData}
                      onClick={() =>
                        setSelectedCalendarDate(cell.date)
                      }
                      className={`min-w-0 min-h-[75px] sm:min-h-[95px] p-1 sm:p-3 rounded-lg border text-left transition-all hover:shadow-sm disabled:cursor-not-allowed ${colorClass} ${isSelected
                        ? "ring-2 ring-[var(--primary)]"
                        : "border-transparent"
                        }`}
                    >

                      <span className="text-xs sm:text-sm font-bold">
                        {cell.day}
                      </span>

                      {dayData && (
                        <div className="mt-2">
                          <p className="text-[10px] sm:text-xs font-semibold">
                            {available}/{calendarTotalRooms}
                          </p>

                          <p className="hidden sm:block text-[10px] mt-1">
                            Available
                          </p>
                        </div>
                      )}

                    </button>
                  );
                })}

              </div>

              {/* Selected Date Details */}
              {selectedDayData && (
                <div className="mt-7 p-5 sm:p-6 bg-[#faf7f2] rounded-xl border border-black/5">

                  <h3 className="text-lg font-bold">
                    {formatDate(selectedDayData.date)}
                  </h3>

                  <p className="text-sm text-black/50 mt-1">
                    Room occupancy details
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">

                    {[
                      {
                        title: "Total Rooms",
                        value: selectedDayData.totalRooms,
                      },
                      {
                        title: "Booked Rooms",
                        value: selectedDayData.bookedRooms,
                      },
                      {
                        title: "Available Rooms",
                        value: selectedDayData.availableRooms,
                      },
                      {
                        title: "Occupancy",
                        value: `${selectedDayData.occupancyRate}%`,
                      },
                    ].map((item) => (
                      <div key={item.title}>
                        <p className="text-xs text-black/50">
                          {item.title}
                        </p>

                        <h4 className="text-xl sm:text-2xl font-bold mt-2 text-[var(--primary)]">
                          {item.value}
                        </h4>
                      </div>
                    ))}

                  </div>

                  <div className="mt-5 text-sm font-medium">
                    {selectedDayData.availableRooms > 0
                      ? `${selectedDayData.availableRooms} rooms available on this date.`
                      : "All rooms are booked on this date."}
                  </div>

                  <div className="mt-7 pt-6 border-t border-black/10">
                    <h4 className="text-base font-bold text-black">
                      Booking Details
                    </h4>

                    <p className="text-sm text-black/50 mt-1">
                      Reservations overlapping this date
                    </p>

                    {selectedDateLoading ? (
                      <p className="text-sm text-black/50 mt-5">
                        Loading booking details...
                      </p>
                    ) : selectedDateError ? (
                      <p className="text-sm text-red-600 mt-5">
                        {selectedDateError}
                      </p>
                    ) : selectedDateBookings.length === 0 ? (
                      <div className="mt-5 p-5 bg-white rounded-xl border border-black/5">
                        <p className="text-sm text-black/50">
                          No bookings found for this date.
                        </p>
                      </div>
                    ) : (
                      <div className="mt-5 space-y-4">
                        {selectedDateBookings.map((booking) => (
                          <div
                            key={booking._id || booking.bookingId}
                            className="p-5 bg-white rounded-xl border border-black/5"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                              <div>
                                <h5 className="font-bold text-black">
                                  {booking.guestName}
                                </h5>

                                <p className="text-xs text-black/50 mt-1">
                                  Booking ID: {booking.bookingId}
                                </p>
                              </div>

                              <div className="flex flex-wrap gap-2">
                                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                                  {booking.bookingStatus}
                                </span>

                                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                                  Payment: {booking.paymentStatus}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
                              <div>
                                <p className="text-xs text-black/40">Email</p>
                                <p className="text-sm font-medium break-all">
                                  {booking.guestEmail || "N/A"}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-black/40">Phone</p>
                                <p className="text-sm font-medium">
                                  {booking.guestPhone || "N/A"}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-black/40">Stay</p>
                                <p className="text-sm font-medium">
                                  {formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-black/40">Rooms</p>
                                <p className="text-sm font-medium">
                                  {booking.roomsNeeded}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-black/40">Guests</p>
                                <p className="text-sm font-medium">
                                  {booking.guests}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-black/40">Total Amount</p>
                                <p className="text-sm font-bold text-[var(--primary)]">
                                  {formatCurrency(booking.totalAmount || 0)}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          )}

        </div>

      </div>

      {/* API Errors */}
      {error && (
        <div
          role="alert"
          className="mt-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg"
        >
          <p className="font-semibold">
            Dashboard could not be loaded
          </p>
          <p className="text-sm mt-1">{error}</p>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mt-8">
        {/* Recent Bookings */}
        <div className="xl:col-span-2 bg-white p-5 sm:p-7 border border-black/5 rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-2xl font-bold">
              Recent Bookings
            </h3>

            <Link
              href="/admin/bookings"
              className="text-[var(--primary)] font-medium hover:underline"
            >
              View All
            </Link>
          </div>

          <div className="mt-8 space-y-5">
            {loading ? (
              <p className="text-black/50">
                Loading bookings...
              </p>
            ) : error ? (
              <p className="text-black/50">
                Booking information is temporarily unavailable.
              </p>
            ) : recentBookings.length === 0 ? (
              <p className="text-black/50 bg-[#faf7f2] p-5">
                No bookings yet. New reservations will appear here.
              </p>
            ) : (
              recentBookings.map((booking) => (
                <div
                  key={booking._id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#faf7f2] p-5"
                >
                  <div className="min-w-0">
                    <h4 className="font-semibold break-words">
                      {booking.guestName}
                    </h4>

                    <p className="text-sm text-black/50 mt-1">
                      Booking ID: {booking.bookingId}
                    </p>

                    <p className="text-sm text-black/50 mt-1">
                      Check-in: {formatDate(booking.checkIn)}
                    </p>

                    <p className="text-sm text-black/50 mt-1">
                      Check-out: {formatDate(booking.checkOut)}
                    </p>

                    <p className="text-sm font-medium mt-2">
                      {formatCurrency(booking.totalAmount)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 sm:flex-col sm:items-end">
                    <span
                      className={`px-3 py-2 text-sm font-medium rounded-md ${statusStyles[booking.bookingStatus] ||
                        "bg-gray-100 text-gray-700"
                        }`}
                    >
                      {booking.bookingStatus
                        ? booking.bookingStatus.charAt(0).toUpperCase() +
                        booking.bookingStatus.slice(1)
                        : "Unknown"}
                    </span>

                    <span className="text-xs text-black/50">
                      Payment: {booking.paymentStatus || "Unknown"}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white p-7 border border-black/5 rounded-xl">
          <h3 className="text-2xl font-bold">
            Quick Actions
          </h3>

          <div className="mt-6 space-y-4">
            {[
              { label: "View Bookings", href: "/admin/bookings" },
              { label: "Manage Payments", href: "/admin/payments" },
              { label: "Upload Images", href: "/admin/gallery" },
              { label: "Website Settings", href: "/admin/setting" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="block w-full text-center bg-[var(--primary)] text-white py-4 px-3 font-medium hover:opacity-90 transition-opacity rounded-md"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Sections not yet connected to real data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
        <div className="bg-white p-7 border border-black/5 rounded-xl">
          <h3 className="text-2xl font-bold">
            Latest Reviews
          </h3>

          <p className="text-black/50 mt-4 leading-relaxed">
            Reviews will appear here when a review collection or review
            provider is connected.
          </p>
        </div>

        <div className="bg-white p-7 border border-black/5 rounded-xl">
          <h3 className="text-2xl font-bold">
            Recent Activity
          </h3>

          <p className="text-black/50 mt-4 leading-relaxed">
            Activity updates will appear here once dashboard activity
            tracking is implemented.
          </p>
        </div>
      </div>
    </div>
  );
}
