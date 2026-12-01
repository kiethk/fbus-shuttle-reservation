package vn.edu.fpt.fbus.auth.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.auth.dto.*;
import vn.edu.fpt.fbus.auth.service.AuthService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register/request-otp")
    public ResponseEntity<RequestOtpResponse> registerRequestOtp(
            @Valid @RequestBody RegisterRequestOtp req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.registerRequestOtp(req));
    }

    @PostMapping("/register/verify-otp")
    public ResponseEntity<AuthResponse> registerVerifyOtp(
            @Valid @RequestBody RegisterVerifyOtp req) {
        return ResponseEntity.ok(authService.registerVerifyOtp(req));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
        return ResponseEntity.ok(authService.login(req));
    }

    @GetMapping("/me")
    public ResponseEntity<UserSummary> me(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(UserSummary.from(user));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout() {
        return ResponseEntity.ok(Map.of("message", "Đã đăng xuất"));
    }
}
