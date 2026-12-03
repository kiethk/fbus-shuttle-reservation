package vn.edu.fpt.fbus.reservation.service;

import vn.edu.fpt.fbus.reservation.entity.Reservation;

import java.util.Collection;

public final class SegmentOccupancyHelper {

    private static final double EARTH_RADIUS_KM = 6371.0;

    private SegmentOccupancyHelper() {}

    public static int maxOccupiedOnRange(Collection<Reservation> occupied, int boardingStopOrder, int alightingStopOrder) {
        if (occupied == null || occupied.isEmpty() || boardingStopOrder >= alightingStopOrder) {
            return 0;
        }
        int maxCount = 0;
        for (int k = boardingStopOrder; k < alightingStopOrder; k++) {
            int count = 0;
            for (Reservation r : occupied) {
                if (r.getBoardingStopOrder() <= k && r.getAlightingStopOrder() > k) {
                    count++;
                }
            }
            if (count > maxCount) {
                maxCount = count;
            }
        }
        return maxCount;
    }

    public static int maxOccupiedOverall(Collection<Reservation> occupied) {
        if (occupied == null || occupied.isEmpty()) {
            return 0;
        }
        int minStop = Integer.MAX_VALUE;
        int maxStop = Integer.MIN_VALUE;
        for (Reservation r : occupied) {
            minStop = Math.min(minStop, r.getBoardingStopOrder());
            maxStop = Math.max(maxStop, r.getAlightingStopOrder());
        }
        return maxOccupiedOnRange(occupied, minStop, maxStop);
    }

    public static double haversineKm(Double lat1, Double lng1, Double lat2, Double lng2) {
        if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) {
            return Double.MAX_VALUE;
        }
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return EARTH_RADIUS_KM * c;
    }
}
