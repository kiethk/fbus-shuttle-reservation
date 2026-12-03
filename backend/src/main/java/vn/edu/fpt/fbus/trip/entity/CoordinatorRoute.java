package vn.edu.fpt.fbus.trip.entity;

import jakarta.persistence.*;

import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "coordinator_routes")
@IdClass(CoordinatorRoute.PK.class)
public class CoordinatorRoute {

    @Id
    @Column(name = "coordinator_id", nullable = false)
    private UUID coordinatorId;

    @Id
    @Column(name = "route_id", nullable = false)
    private UUID routeId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public CoordinatorRoute() {}

    public CoordinatorRoute(UUID coordinatorId, UUID routeId) {
        this.coordinatorId = coordinatorId;
        this.routeId = routeId;
    }

    public UUID getCoordinatorId() { return coordinatorId; }
    public void setCoordinatorId(UUID coordinatorId) { this.coordinatorId = coordinatorId; }
    public UUID getRouteId() { return routeId; }
    public void setRouteId(UUID routeId) { this.routeId = routeId; }
    public Instant getCreatedAt() { return createdAt; }

    public static class PK implements Serializable {
        private UUID coordinatorId;
        private UUID routeId;

        public PK() {}

        public PK(UUID coordinatorId, UUID routeId) {
            this.coordinatorId = coordinatorId;
            this.routeId = routeId;
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof PK pk)) return false;
            return Objects.equals(coordinatorId, pk.coordinatorId) && Objects.equals(routeId, pk.routeId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(coordinatorId, routeId);
        }
    }
}
