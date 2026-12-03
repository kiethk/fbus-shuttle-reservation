package vn.edu.fpt.fbus.trip.entity;

import vn.edu.fpt.fbus.trip.enums.TripStatus;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "trips")
public class Trip {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "origin_id", nullable = false)
    private Location origin;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "destination_id", nullable = false)
    private Location destination;

    @Column(name = "departure_time", nullable = false)
    private Instant departureTime;

    @Column(nullable = false)
    private int capacity;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false, columnDefinition = "trip_status")
    private TripStatus status = TripStatus.OPEN;

    @Column(name = "boarding_opened_at")
    private Instant boardingOpenedAt;

    @Column(name = "waitlist_seq_counter", nullable = false)
    private int waitlistSeqCounter = 0;

    @Column(name = "cancel_reason")
    private String cancelReason;

    @Column(name = "is_backup", nullable = false)
    private boolean backup = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_trip_id")
    private Trip parentTrip;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "route_id")
    private Route route;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vehicle_id")
    private Vehicle vehicle;

    @Column(name = "vehicle_code", length = 20)
    private String vehicleCode;

    @Column(name = "current_boarding_stop_order", nullable = false)
    private int currentBoardingStopOrder = 1;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public Location getOrigin() { return origin; }
    public void setOrigin(Location origin) { this.origin = origin; }
    public Location getDestination() { return destination; }
    public void setDestination(Location destination) { this.destination = destination; }
    public Instant getDepartureTime() { return departureTime; }
    public void setDepartureTime(Instant departureTime) { this.departureTime = departureTime; }
    public int getCapacity() { return capacity; }
    public void setCapacity(int capacity) { this.capacity = capacity; }
    public TripStatus getStatus() { return status; }
    public void setStatus(TripStatus status) { this.status = status; }
    public Instant getBoardingOpenedAt() { return boardingOpenedAt; }
    public void setBoardingOpenedAt(Instant boardingOpenedAt) { this.boardingOpenedAt = boardingOpenedAt; }
    public int getWaitlistSeqCounter() { return waitlistSeqCounter; }
    public void setWaitlistSeqCounter(int waitlistSeqCounter) { this.waitlistSeqCounter = waitlistSeqCounter; }
    public String getCancelReason() { return cancelReason; }
    public void setCancelReason(String cancelReason) { this.cancelReason = cancelReason; }
    public boolean isBackup() { return backup; }
    public void setBackup(boolean backup) { this.backup = backup; }
    public Trip getParentTrip() { return parentTrip; }
    public void setParentTrip(Trip parentTrip) { this.parentTrip = parentTrip; }
    public Route getRoute() { return route; }
    public void setRoute(Route route) { this.route = route; }
    public Vehicle getVehicle() { return vehicle; }
    public void setVehicle(Vehicle vehicle) { this.vehicle = vehicle; }
    public String getVehicleCode() { return vehicleCode; }
    public void setVehicleCode(String vehicleCode) { this.vehicleCode = vehicleCode; }
    public int getCurrentBoardingStopOrder() { return currentBoardingStopOrder; }
    public void setCurrentBoardingStopOrder(int currentBoardingStopOrder) { this.currentBoardingStopOrder = currentBoardingStopOrder; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public static String resolvePhase(Trip trip, Instant now) {
        if (trip == null || trip.getStatus() == null) {
            return "OPEN";
        }
        if (trip.getStatus() == TripStatus.CANCELLED) {
            return "CANCELLED";
        }
        if (trip.getStatus() == TripStatus.DEPARTED) {
            return "COMPLETED";
        }
        if (trip.getCurrentBoardingStopOrder() > 1) {
            return "IN_TRANSIT";
        }
        if (trip.getBoardingOpenedAt() != null
                || (trip.getDepartureTime() != null && !now.isBefore(trip.getDepartureTime().minusSeconds(15L * 60)))) {
            return "BOARDING";
        }
        return "OPEN";
    }
}
