package vn.edu.fpt.fbus.admin.repository;

import vn.edu.fpt.fbus.admin.entity.StrikeAppeal;
import vn.edu.fpt.fbus.admin.enums.AppealStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface StrikeAppealRepository extends JpaRepository<StrikeAppeal, UUID> {
    boolean existsByUserIdAndStatus(UUID userId, AppealStatus status);
    List<StrikeAppeal> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Page<StrikeAppeal> findByStatusOrderByCreatedAtDesc(AppealStatus status, Pageable pageable);
    Page<StrikeAppeal> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
