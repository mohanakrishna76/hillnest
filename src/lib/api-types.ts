export type BookingStatus = 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

export interface ResortRoom {
  id: string;
  roomNumber: string;
  roomType: string;
  description: string;
  maxGuests: number;
  nightlyRate: number;
  amenities: string[];
  imageUrl: string;
  isActive: boolean;
  createdAt: string;
}

export interface RoomAvailabilityResponse {
  checkinDate: string;
  checkoutDate: string;
  nights: number;
  totalActiveRooms: number;
  availableCount: number;
  availableRooms: Array<{
    id: string;
    roomNumber: string;
    roomType: string;
    maxGuests: number;
    nightlyRate: number;
  }>;
  occupiedRooms: Array<{
    id: string;
    roomNumber: string;
  }>;
}

export interface BookingConfirmation {
  id: string;
  bookingReference: string;
  guestName: string;
  mobileNumber: string;
  checkinDate: string;
  checkoutDate: string;
  roomsRequired: number;
  allocatedRooms: string[];
  status: BookingStatus;
  createdAt: string;
}

export interface AdminBookingItem {
  id: string;
  bookingReference: string;
  guestName: string;
  mobileNumber: string;
  checkinDate: string;
  checkoutDate: string;
  roomsRequired: number;
  allocatedRoomIds: string[];
  allocatedRooms: string[];
  status: BookingStatus;
  consentAccepted: boolean;
  createdAt: string;
  updatedAt: string;
  documentId: string | null;
  documentFilename: string | null;
  documentMimeType: string | null;
  documentFileSize: number | null;
  documentUploadedAt: string | null;
}

export interface DashboardStatsResponse {
  totalBookings: number;
  todaysCheckins: number;
  todaysCheckouts: number;
  availableRooms: number;
  occupiedRooms: number;
  totalActiveRooms: number;
  todayDate: string;
  recentBookings: AdminBookingItem[];
}

export interface AdminRoomStatusItem extends ResortRoom {
  availabilityStatus: 'Available' | 'Booked' | 'Inactive';
  overlappingBooking: {
    id: string;
    bookingReference: string;
    guestName: string;
    checkinDate: string;
    checkoutDate: string;
    status: string;
  } | null;
}

export interface OwnerProfileResponse {
  user: {
    uid: string;
    email: string;
    displayName: string;
    role: string;
  };
  ownerConfigured: boolean;
}
