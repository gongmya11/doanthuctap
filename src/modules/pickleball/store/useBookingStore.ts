import { create } from 'zustand';
import type { Court } from '../types/court';

interface BookingStoreState {
  selectedCourt: Court | null;
  selectedDate: string;
  selectedSlots: string[]; // Các khung giờ đã chọn, ví dụ ['08:00', '09:00']
  note: string;
  
  setSelectedCourt: (court: Court | null) => void;
  setSelectedDate: (date: string) => void;
  toggleSlot: (slotStart: string) => void;
  clearSlots: () => void;
  setNote: (note: string) => void;
  resetBooking: () => void;
}

const getTodayDateString = () => {
  const d = new Date();
  return d.toISOString().split('T')[0];
};

export const useBookingStore = create<BookingStoreState>((set) => ({
  selectedCourt: null,
  selectedDate: getTodayDateString(),
  selectedSlots: [],
  note: '',

  setSelectedCourt: (court) => set({ selectedCourt: court, selectedSlots: [] }),
  setSelectedDate: (date) => set({ selectedDate: date, selectedSlots: [] }),

  toggleSlot: (slotStart) =>
    set((state) => {
      const exists = state.selectedSlots.includes(slotStart);
      const updated = exists
        ? state.selectedSlots.filter((s) => s !== slotStart)
        : [...state.selectedSlots, slotStart].sort();
      return { selectedSlots: updated };
    }),

  clearSlots: () => set({ selectedSlots: [] }),
  setNote: (note) => set({ note }),
  resetBooking: () =>
    set({
      selectedCourt: null,
      selectedDate: getTodayDateString(),
      selectedSlots: [],
      note: '',
    }),
}));

