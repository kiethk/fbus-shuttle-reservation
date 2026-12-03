package vn.edu.fpt.fbus.trip.entity;

import jakarta.persistence.*;

import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "coordinator_vehicles")
@IdClass(CoordinatorVehicle.PK.class)
public class CoordinatorVehicle {

    @Id
    @Column(name = "coordinator_id", nullable = false)
    private UUID coordinatorId;

    @Id
    @Column(name = "vehicle_id", nullable = false)
    private UUID vehicleId;

    @Column(name = "assigned_at", nullable = false, updatable = false)
    private Instant assignedAt = Instant.now();

    public CoordinatorVehicle() {}

    public CoordinatorVehicle(UUID coordinatorId, UUID vehicleId) {
        this.coordinatorId = coordinatorId;
        this.vehicleId = vehicleId;
    }

    public UUID getCoordinatorId() { return coordinatorId; }
    public void setCoordinatorId(UUID coordinatorId) { this.coordinatorId = coordinatorId; }
    public UUID getVehicleId() { return vehicleId; }
    public void setVehicleId(UUID vehicleId) { this.vehicleId = vehicleId; }
    public Instant getAssignedAt() { return assignedAt; }

    public static class PK implements Serializable {
        private UUID coordinatorId;
        private UUID vehicleId;

        public PK() {}

        public PK(UUID coordinatorId, UUID vehicleId) {
            this.coordinatorId = coordinatorId;
            this.vehicleId = vehicleId;
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof PK pk)) return false;
            return Objects.equals(coordinatorId, pk.coordinatorId) && Objects.equals(vehicleId, pk.vehicleId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(coordinatorId, vehicleId);
        }
    }
}
