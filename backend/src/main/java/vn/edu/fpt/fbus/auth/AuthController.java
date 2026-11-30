package vn.edu.fpt.fbus.auth;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.user.User;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register/request-otp")
    public ResponseEntity<AuthDtos.RequestOtpResponse> registerRequestOtp(
            @Valid @RequestBody AuthDtos.RegisterRequestOtp req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.registerRequestOtp(req));
    }

    @PostMapping("/register/verify-otp")
    public ResponseEntity<AuthDtos.AuthResponse> registerVerifyOtp(
            @Valid @RequestBody AuthDtos.RegisterVerifyOtp req) {
        return ResponseEntity.ok(authService.registerVerifyOtp(req));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthDtos.AuthResponse> login(@Valid @RequestBody AuthDtos.LoginRequest req) {
        return ResponseEntity.ok(authService.login(req));
    }

    @GetMapping("/me")
    public ResponseEntity<AuthDtos.UserSummary> me(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(AuthDtos.UserSummary.from(user));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout() {
        return ResponseEntity.ok(Map.of("message", "Đã đăng xuất"));
    }
}
