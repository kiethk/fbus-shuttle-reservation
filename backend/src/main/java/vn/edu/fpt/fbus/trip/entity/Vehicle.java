package vn.edu.fpt.fbus.trip.entity;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "vehicles")
public class Vehicle {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "vehicle_code", nullable = false, unique = true, length = 20)
    private String vehicleCode;

    @Column(name = "license_plate", length = 30)
    private String licensePlate;

    @Column(nullable = false)
    private int capacity;

    @Column(name = "avg_speed_kmh", nullable = false)
    private double avgSpeedKmh = 38.0;

    @Column(name = "fuel_cost_per_km", nullable = false)
    private int fuelCostPerKm = 3500;

    @Column(name = "fuel_level_pct", nullable = false)
    private double fuelLevelPct = 100.0;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public String getVehicleCode() { return vehicleCode; }
    public void setVehicleCode(String vehicleCode) { this.vehicleCode = vehicleCode; }
    public String getLicensePlate() { return licensePlate; }
    public void setLicensePlate(String licensePlate) { this.licensePlate = licensePlate; }
    public int getCapacity() { return capacity; }
    public void setCapacity(int capacity) { this.capacity = capacity; }
    public double getAvgSpeedKmh() { return avgSpeedKmh; }
    public void setAvgSpeedKmh(double avgSpeedKmh) { this.avgSpeedKmh = avgSpeedKmh; }
    public int getFuelCostPerKm() { return fuelCostPerKm; }
    public void setFuelCostPerKm(int fuelCostPerKm) { this.fuelCostPerKm = fuelCostPerKm; }
    public double getFuelLevelPct() { return fuelLevelPct; }
    public void setFuelLevelPct(double fuelLevelPct) { this.fuelLevelPct = fuelLevelPct; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getCreatedAt() { return createdAt; }
}
