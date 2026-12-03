package vn.edu.fpt.fbus.trip.entity;

import jakarta.persistence.*;

import java.util.UUID;

@Entity
@Table(name = "route_stops")
public class RouteStop {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "route_id", nullable = false)
    private Route route;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "location_id", nullable = false)
    private Location location;

    @Column(name = "stop_order", nullable = false)
    private int stopOrder;

    @Column(name = "distance_from_start_km", nullable = false)
    private double distanceFromStartKm = 0.0;

    @Column(name = "estimated_offset_mins", nullable = false)
    private int estimatedOffsetMins = 0;

    public UUID getId() { return id; }
    public Route getRoute() { return route; }
    public void setRoute(Route route) { this.route = route; }
    public Location getLocation() { return location; }
    public void setLocation(Location location) { this.location = location; }
    public int getStopOrder() { return stopOrder; }
    public void setStopOrder(int stopOrder) { this.stopOrder = stopOrder; }
    public double getDistanceFromStartKm() { return distanceFromStartKm; }
    public void setDistanceFromStartKm(double distanceFromStartKm) { this.distanceFromStartKm = distanceFromStartKm; }
    public int getEstimatedOffsetMins() { return estimatedOffsetMins; }
    public void setEstimatedOffsetMins(int estimatedOffsetMins) { this.estimatedOffsetMins = estimatedOffsetMins; }
}
