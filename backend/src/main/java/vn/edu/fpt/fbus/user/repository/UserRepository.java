package vn.edu.fpt.fbus.user.repository;

import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.enums.UserRole;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByStudentIdIgnoreCase(String studentId);
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByStudentIdIgnoreCaseOrEmailIgnoreCase(String studentId, String email);
    List<User> findAllByRoleOrderByCreatedAtDesc(UserRole role);
    boolean existsByEmailIgnoreCase(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.id = :id")
    Optional<User> findByIdForUpdate(@Param("id") UUID id);

    @Query("""
        SELECT u FROM User u
        WHERE u.role = 'STUDENT'
          AND (u.strikeCount > 0 OR (u.lockedUntil IS NOT NULL AND u.lockedUntil > :now))
        ORDER BY u.lockedUntil DESC NULLS LAST, u.strikeCount DESC
        """)
    List<User> findStudentsWithStrikesOrLocked(@Param("now") Instant now);
}
