package vn.edu.fpt.fbus.pass.repository;

import vn.edu.fpt.fbus.pass.entity.MonthlyPass;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface MonthlyPassRepository extends JpaRepository<MonthlyPass, UUID> {
    Optional<MonthlyPass> findTopByUserIdOrderByValidUntilDesc(UUID userId);
}
