package vn.edu.fpt.fbus.telemetry.entity;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "trip_telemetry")
public class TripTelemetry {

    @Id
    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    @Column(name = "vehicle_code", nullable = false, length = 20)
    private String vehicleCode;

    @Column(nullable = false)
    private double lat;

    @Column(nullable = false)
    private double lng;

    @Column(name = "speed_kmh")
    private Double speedKmh;

    @Column(name = "fuel_level_pct")
    private Double fuelLevelPct;

    @Column(name = "current_stop_order")
    private Integer currentStopOrder;

    @Column(name = "heading_deg")
    private Double headingDeg;

    @Column(name = "status", length = 24)
    private String status;

    @Column(name = "dispatch_phase", length = 32)
    private String dispatchPhase;

    @Column(name = "progress_km")
    private Double progressKm;

    @Column(name = "total_distance_km")
    private Double totalDistanceKm;

    @Column(name = "remaining_dwell_sec")
    private Double remainingDwellSec;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getTripId() { return tripId; }
    public void setTripId(UUID tripId) { this.tripId = tripId; }
    public String getVehicleCode() { return vehicleCode; }
    public void setVehicleCode(String vehicleCode) { this.vehicleCode = vehicleCode; }
    public double getLat() { return lat; }
    public void setLat(double lat) { this.lat = lat; }
    public double getLng() { return lng; }
    public void setLng(double lng) { this.lng = lng; }
    public Double getSpeedKmh() { return speedKmh; }
    public void setSpeedKmh(Double speedKmh) { this.speedKmh = speedKmh; }
    public Double getFuelLevelPct() { return fuelLevelPct; }
    public void setFuelLevelPct(Double fuelLevelPct) { this.fuelLevelPct = fuelLevelPct; }
    public Integer getCurrentStopOrder() { return currentStopOrder; }
    public void setCurrentStopOrder(Integer currentStopOrder) { this.currentStopOrder = currentStopOrder; }
    public Double getHeadingDeg() { return headingDeg; }
    public void setHeadingDeg(Double headingDeg) { this.headingDeg = headingDeg; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getDispatchPhase() { return dispatchPhase; }
    public void setDispatchPhase(String dispatchPhase) { this.dispatchPhase = dispatchPhase; }
    public Double getProgressKm() { return progressKm; }
    public void setProgressKm(Double progressKm) { this.progressKm = progressKm; }
    public Double getTotalDistanceKm() { return totalDistanceKm; }
    public void setTotalDistanceKm(Double totalDistanceKm) { this.totalDistanceKm = totalDistanceKm; }
    public Double getRemainingDwellSec() { return remainingDwellSec; }
    public void setRemainingDwellSec(Double remainingDwellSec) { this.remainingDwellSec = remainingDwellSec; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
