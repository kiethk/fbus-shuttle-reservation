package vn.edu.fpt.fbus.trip.entity;

import jakarta.persistence.*;
import vn.edu.fpt.fbus.trip.enums.RouteMode;
import vn.edu.fpt.fbus.trip.enums.RouteServiceType;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "routes")
public class Route {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(nullable = false, length = 150)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RouteMode mode = RouteMode.FBUS;

    @Enumerated(EnumType.STRING)
    @Column(name = "service_type", nullable = false, length = 20)
    private RouteServiceType serviceType = RouteServiceType.STANDARD;

    @Column(name = "total_distance_km", nullable = false)
    private double totalDistanceKm = 0.0;

    @Column(name = "base_fare_vnd", nullable = false)
    private int baseFareVnd = 7000;

    @Column(name = "headway_mins", nullable = false)
    private int headwayMins = 15;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public RouteMode getMode() { return mode; }
    public void setMode(RouteMode mode) { this.mode = mode; }
    public RouteServiceType getServiceType() { return serviceType; }
    public void setServiceType(RouteServiceType serviceType) { this.serviceType = serviceType; }
    public double getTotalDistanceKm() { return totalDistanceKm; }
    public void setTotalDistanceKm(double totalDistanceKm) { this.totalDistanceKm = totalDistanceKm; }
    public int getBaseFareVnd() { return baseFareVnd; }
    public void setBaseFareVnd(int baseFareVnd) { this.baseFareVnd = baseFareVnd; }
    public int getHeadwayMins() { return headwayMins; }
    public void setHeadwayMins(int headwayMins) { this.headwayMins = headwayMins; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getCreatedAt() { return createdAt; }
}
