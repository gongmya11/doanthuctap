import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { listCourts, listBookings, createBooking } from '../api/pickleball-api';
import type { BookingInput } from '../types/court';

export function useCourts() {
  return useQuery({
    queryKey: ['courts'],
    queryFn: listCourts,
  });
}

export function useCourtBookings(courtId?: number, bookingDate?: string) {
  return useQuery({
    queryKey: ['bookings', courtId, bookingDate],
    queryFn: () => listBookings(courtId, bookingDate),
    enabled: !!courtId && !!bookingDate,
  });
}

export function useAllBookings() {
  return useQuery({
    queryKey: ['all-bookings'],
    queryFn: () => listBookings(),
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: BookingInput) => createBooking(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courts'] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['all-bookings'] });
    },
  });
}
