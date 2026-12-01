package vn.edu.fpt.fbus.admin.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.admin.dto.CreateCoordinatorRequest;
import vn.edu.fpt.fbus.admin.dto.UpdateCoordinatorStatusRequest;
import vn.edu.fpt.fbus.auth.dto.UserSummary;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.enums.UserRole;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/coordinators")
public class AdminCoordinatorController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminCoordinatorController(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping
    public List<UserSummary> list() {
        return userRepository.findAllByRoleOrderByCreatedAtDesc(UserRole.COORDINATOR)
                .stream()
                .map(UserSummary::from)
                .toList();
    }

    @PostMapping
    public ResponseEntity<UserSummary> create(@Valid @RequestBody CreateCoordinatorRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email đã tồn tại trong hệ thống");
        }
        User coord = new User();
        coord.setEmail(normalizedEmail);
        coord.setFullName(req.fullName().trim());
        coord.setPasswordHash(passwordEncoder.encode(req.password()));
        coord.setRole(UserRole.COORDINATOR);
        coord.setEmailVerified(true);
        coord.setActive(true);
        userRepository.save(coord);
        return ResponseEntity.status(HttpStatus.CREATED).body(UserSummary.from(coord));
    }

    @PatchMapping("/{id}/status")
    public UserSummary updateStatus(@PathVariable UUID id, @Valid @RequestBody UpdateCoordinatorStatusRequest req) {
        User coord = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy điều phối viên"));
        if (coord.getRole() != UserRole.COORDINATOR) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chỉ được cập nhật tài khoản Điều phối viên");
        }
        coord.setActive(req.active());
        userRepository.save(coord);
        return UserSummary.from(coord);
    }
}
