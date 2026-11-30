package vn.edu.fpt.fbus.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByStudentIdIgnoreCase(String studentId);
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByStudentIdIgnoreCaseOrEmailIgnoreCase(String studentId, String email);
    List<User> findAllByRoleOrderByCreatedAtDesc(UserRole role);
    boolean existsByEmailIgnoreCase(String email);
}
