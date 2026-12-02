package vn.edu.fpt.fbus.trip.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.fpt.fbus.trip.entity.Vehicle;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VehicleRepository extends JpaRepository<Vehicle, UUID> {
    List<Vehicle> findAllByActiveTrueOrderByVehicleCodeAsc();
    Optional<Vehicle> findByVehicleCode(String vehicleCode);
}
