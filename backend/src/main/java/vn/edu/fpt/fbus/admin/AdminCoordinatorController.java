package vn.edu.fpt.fbus.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.auth.AuthDtos;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.user.User;
import vn.edu.fpt.fbus.user.UserRepository;
import vn.edu.fpt.fbus.user.UserRole;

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

    public record CreateCoordinatorRequest(
            @NotBlank(message = "Email không được trống")
            @Pattern(regexp = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$", message = "Email không hợp lệ")
            @Size(max = 255)
            String email,
            @NotBlank(message = "Họ tên không được trống")
            @Size(min = 2, max = 100, message = "Họ tên phải từ 2 đến 100 ký tự")
            @Pattern(regexp = "^[\\p{L}\\s'.-]+$", message = "Họ tên chỉ được chứa chữ cái và khoảng trắng")
            String fullName,
            @NotBlank(message = "Mật khẩu không được trống")
            @Size(min = 6, max = 100, message = "Mật khẩu phải từ 6 ký tự trở lên")
            String password
    ) {}

    public record UpdateStatusRequest(
            @NotNull(message = "Thiếu trạng thái active")
            Boolean active
    ) {}

    @GetMapping
    public List<AuthDtos.UserSummary> list() {
        return userRepository.findAllByRoleOrderByCreatedAtDesc(UserRole.COORDINATOR)
                .stream()
                .map(AuthDtos.UserSummary::from)
                .toList();
    }

    @PostMapping
    public ResponseEntity<AuthDtos.UserSummary> create(@Valid @RequestBody CreateCoordinatorRequest req) {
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
        return ResponseEntity.status(HttpStatus.CREATED).body(AuthDtos.UserSummary.from(coord));
    }

    @PatchMapping("/{id}/status")
    public AuthDtos.UserSummary updateStatus(@PathVariable UUID id, @Valid @RequestBody UpdateStatusRequest req) {
        User coord = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy điều phối viên"));
        if (coord.getRole() != UserRole.COORDINATOR) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chỉ được cập nhật tài khoản Điều phối viên");
        }
        coord.setActive(req.active());
        userRepository.save(coord);
        return AuthDtos.UserSummary.from(coord);
    }
}
